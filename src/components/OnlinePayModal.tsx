import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Building2, CreditCard, Smartphone, Wallet, X } from 'lucide-react';
import { useParkingStore } from '../store/useParkingStore';
import type { OnlineProvider, Reservation } from '../types';
import { ONLINE_PROVIDER_OPTIONS, getOnlineProviderMeta } from '../utils/paymentLabels';

interface OnlinePayModalProps {
  reservation: Reservation | null;
  onClose: () => void;
  onPaid: (updated: Reservation) => void;
}

function ProviderIcon({ provider }: { provider: OnlineProvider }) {
  switch (provider) {
    case 'gcash':
      return <Smartphone className="h-4 w-4 shrink-0 text-blue-600" />;
    case 'maya':
      return <Wallet className="h-4 w-4 shrink-0 text-emerald-600" />;
    case 'card':
      return <CreditCard className="h-4 w-4 shrink-0 text-indigo-600" />;
    case 'qrph':
      return <Building2 className="h-4 w-4 shrink-0 text-sky-600" />;
  }
}

export function OnlinePayModal({ reservation, onClose, onPaid }: OnlinePayModalProps) {
  const payBookingOnline = useParkingStore((s) => s.payBookingOnline);
  const [provider, setProvider] = useState<OnlineProvider>('gcash');
  const [accountInput, setAccountInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setAccountInput('');
    setProvider('gcash');
    if (!reservation) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reservation, onClose]);

  if (!reservation) return null;

  const activeMeta = getOnlineProviderMeta(provider);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reservation) return;
    setError(null);
    setSubmitting(true);
    try {
      const updated = await payBookingOnline(reservation.id, {
        onlineProvider: provider,
        paymentAccount: accountInput.trim() || undefined,
      });
      onPaid(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete online payment.');
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="online-pay-title"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-6 py-4 text-white">
          <div>
            <h2 id="online-pay-title" className="text-base font-semibold text-white">
              Pay Reservation Online
            </h2>
            <p className="mt-0.5 font-mono text-xs text-slate-300 tabular-nums">
              {reservation.id} · Level {reservation.level} Bay {reservation.slotCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close online payment"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <span className="text-xs font-medium text-slate-600">Amount Due</span>
            <span className="font-mono text-lg font-bold text-slate-950 tabular-nums">
              ₱{reservation.totalAmount.toFixed(2)}
            </span>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700">
              Select Online Payment Method
            </span>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Online Payment Channel">
              {ONLINE_PROVIDER_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={provider === option.id}
                  onClick={() => setProvider(option.id)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                    provider === option.id
                      ? 'border-blue-600 bg-blue-50 text-blue-950 ring-1 ring-blue-600'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <ProviderIcon provider={option.id} />
                  <div>
                    <div className="font-semibold">{option.label}</div>
                    <div className="text-[11px] text-slate-500">{option.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="online-pay-account"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              {activeMeta.inputLabel}
            </label>
            <input
              id="online-pay-account"
              type="text"
              required
              maxLength={32}
              value={accountInput}
              onChange={(e) => setAccountInput(e.target.value)}
              placeholder={activeMeta.placeholder}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">{activeMeta.helperText}</p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting
                ? 'Processing...'
                : `Pay ₱${reservation.totalAmount.toFixed(2)} via ${activeMeta.label}`}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}