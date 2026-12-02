import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Banknote,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Receipt,
  ShieldAlert,
  Smartphone,
  Ticket,
  Wallet,
  Zap,
} from 'lucide-react';
import { ReceiptModal } from './ReceiptModal';
import { useParkingStore } from '../store/useParkingStore';
import type {
  OnlineProvider,
  PaymentMethod,
  PublicParkingSlot,
  Reservation,
  VehicleType,
} from '../types';
import {
  ONLINE_PROVIDER_OPTIONS,
  getFullPaymentLabel,
  getOnlineProviderMeta,
} from '../utils/paymentLabels';
import {
  VEHICLE_TYPE_OPTIONS,
  getExpectedVehicleTypeForSlot,
  getVehicleTypeLabel,
  isVehicleTypeCompatible,
} from '../utils/vehicleLabels';

interface ReservationPanelProps {
  selectedSlot: PublicParkingSlot | null;
}

const DURATION_OPTIONS = [1, 2, 3, 4, 6, 8, 12, 24];

function formatDateTimeDisplay(iso: string): string {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ReservationPanel({ selectedSlot }: ReservationPanelProps) {
  const navigate = useNavigate();
  const user = useParkingStore((s) => s.user);
  const arrivalInput = useParkingStore((s) => s.arrivalInput);
  const durationHours = useParkingStore((s) => s.durationHours);
  const setArrivalInput = useParkingStore((s) => s.setArrivalInput);
  const setDurationHours = useParkingStore((s) => s.setDurationHours);
  const createBooking = useParkingStore((s) => s.createBooking);

  const [vehiclePlate, setVehiclePlate] = useState(user?.defaultPlate ?? '');
  const [vehicleType, setVehicleType] = useState<VehicleType>('sedan');
  const [vehicleModel, setVehicleModel] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [onlineProvider, setOnlineProvider] = useState<OnlineProvider>('gcash');
  const [paymentAccount, setPaymentAccount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedPass, setConfirmedPass] = useState<Reservation | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    if (user?.defaultPlate && !vehiclePlate) {
      setVehiclePlate(user.defaultPlate);
    }
  }, [user?.defaultPlate, vehiclePlate]);

  useEffect(() => {
    setError(null);
    if (selectedSlot) {
      setConfirmedPass(null);
      setVehicleType(getExpectedVehicleTypeForSlot(selectedSlot.type));
    }
  }, [selectedSlot?.id, selectedSlot?.type]);

  const expectedVehicleType = selectedSlot
    ? getExpectedVehicleTypeForSlot(selectedSlot.type)
    : null;
  const hasVehicleMismatch = selectedSlot
    ? !isVehicleTypeCompatible(selectedSlot.type, vehicleType)
    : false;

  async function handleConfirm(e: FormEvent) {
    e.preventDefault();
    if (!selectedSlot) return;
    if (!user) {
      navigate('/');
      return;
    }

    if (!isVehicleTypeCompatible(selectedSlot.type, vehicleType)) {
      setError(
        `Vehicle type mismatch: Bay ${selectedSlot.code} is designated for ${getVehicleTypeLabel(getExpectedVehicleTypeForSlot(selectedSlot.type))} vehicles only.`,
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const startIso = new Date(arrivalInput).toISOString();
      const reservation = await createBooking({
        slotId: selectedSlot.id,
        vehiclePlate,
        vehicleType,
        vehicleModel,
        startTime: startIso,
        durationHours,
        paymentMethod,
        onlineProvider: paymentMethod === 'online' ? onlineProvider : undefined,
        paymentAccount:
          paymentMethod === 'online' ? paymentAccount.trim() || undefined : undefined,
      });
      setConfirmedPass(reservation);
      setPaymentAccount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete reservation.');
    } finally {
      setSubmitting(false);
    }
  }

  const estimatedTotal = selectedSlot ? selectedSlot.hourlyRate * durationHours : 0;

  return (
    <aside
      aria-label="Reservation Inspector"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:sticky lg:top-6"
    >
      <div className="border-b border-blue-100 bg-blue-50/75 px-6 py-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-blue-950">
          <CalendarClock className="h-4 w-4 text-blue-600" />
          <h3>Parking Time Window</h3>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Deck availability updates automatically for your selected arrival and duration.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div>
            <label htmlFor="arrival-input" className="mb-1 block text-xs font-medium text-slate-700">
              Arrival Date & Time
            </label>
            <input
              id="arrival-input"
              type="datetime-local"
              value={arrivalInput}
              onChange={(e) => setArrivalInput(e.target.value)}
              className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <div>
            <label htmlFor="duration-select" className="mb-1 block text-xs font-medium text-slate-700">
              Duration
            </label>
            <select
              id="duration-select"
              value={durationHours}
              onChange={(e) => setDurationHours(Number(e.target.value))}
              className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {DURATION_OPTIONS.map((hrs) => (
                <option key={hrs} value={hrs}>
                  {hrs} {hrs === 1 ? 'hour' : 'hours'}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {confirmedPass ? (
        <div className="p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">Reservation Confirmed</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Present this pass ID at the entry gate or view it anytime in My Bookings.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm">
            <div className="flex items-center justify-between border-b border-emerald-200 pb-2.5">
              <span className="text-xs text-emerald-900">Pass Reference</span>
              <span className="font-mono text-sm font-semibold text-emerald-950 tabular-nums">
                {confirmedPass.id}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-emerald-900">Assigned Bay</span>
              <span className="font-mono font-semibold text-slate-900">
                Level {confirmedPass.level} · {confirmedPass.slotCode}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-emerald-900">Vehicle</span>
              <span className="font-mono font-medium text-slate-900">
                {confirmedPass.vehiclePlate} · {getVehicleTypeLabel(confirmedPass.vehicleType)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-emerald-900">Window</span>
              <span className="font-mono text-xs text-slate-700 tabular-nums">
                {formatDateTimeDisplay(confirmedPass.startTime)} ({confirmedPass.durationHours}h)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-emerald-900">Payment</span>
              <span className="text-xs font-medium text-slate-900">
                {getFullPaymentLabel(confirmedPass.paymentMethod, confirmedPass.onlineProvider)} ·{' '}
                <span
                  className={
                    confirmedPass.paymentStatus === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                  }
                >
                  {confirmedPass.paymentStatus === 'paid' ? 'Paid' : 'Pay at Gate'}
                </span>
              </span>
            </div>
            {confirmedPass.paymentReference && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-900">Payment Ref</span>
                <span className="font-mono text-xs font-medium text-slate-800 tabular-nums">
                  {confirmedPass.paymentReference}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-emerald-200 pt-2.5">
              <span className="text-xs font-medium text-emerald-950">Total Fee</span>
              <span className="font-mono text-base font-bold text-emerald-900 tabular-nums">
                ₱{confirmedPass.totalAmount.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setShowReceipt(true)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              <Receipt className="h-4 w-4" />
              View Receipt
            </button>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate('/bookings')}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
              >
                <Ticket className="h-4 w-4" />
                My Bookings
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmedPass(null);
                  setShowReceipt(false);
                }}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Book Another
              </button>
            </div>
          </div>
          {showReceipt && (
            <ReceiptModal reservation={confirmedPass} onClose={() => setShowReceipt(false)} />
          )}
        </div>
      ) : !selectedSlot ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-800">No parking bay selected</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Click any <span className="font-semibold text-emerald-700">Open</span> bay on the floor plan to inspect its specs and complete your reservation.
          </p>
        </div>
      ) : (
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Level {selectedSlot.level}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedSlot.zone}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedSlot.covered ? 'Covered' : 'Open-Air'}</span>
              </div>
              <h3 className="mt-1 font-mono text-2xl font-bold tracking-tight text-slate-900">
                Bay {selectedSlot.code}
              </h3>
              {selectedSlot.notes && (
                <p className="mt-1 text-xs text-slate-600">{selectedSlot.notes}</p>
              )}
            </div>
            <div className="text-right">
              <div className="font-mono text-lg font-bold text-blue-700 tabular-nums">
                ₱{selectedSlot.hourlyRate.toFixed(2)}
              </div>
              <div className="text-xs text-slate-500">per hour</div>
            </div>
          </div>

          {selectedSlot.type === 'ev' && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
              <Zap className="h-4 w-4 shrink-0 text-blue-600" />
              <span>Equipped with {selectedSlot.powerKw ?? 22} kW EV charging pedestal.</span>
            </div>
          )}

          {selectedSlot.effectiveStatus !== 'available' ? (
            <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="text-sm font-medium text-amber-950">
                    Bay {selectedSlot.code} is currently {selectedSlot.effectiveStatus}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900/80">
                    {selectedSlot.reservedUntil
                      ? `Booked until ${formatDateTimeDisplay(selectedSlot.reservedUntil)}. Adjust your arrival window or select an open bay on the deck map.`
                      : 'Please choose an open bay from the deck map to reserve.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirm} className="mt-5 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                >
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="plate-input" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Vehicle License Plate
                </label>
                <input
                  id="plate-input"
                  type="text"
                  required
                  minLength={2}
                  maxLength={16}
                  value={vehiclePlate}
                  onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                  placeholder="ABC-1234"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div>
                  <label htmlFor="vehicle-type-select" className="mb-1.5 block text-xs font-medium text-slate-700">
                    Vehicle Type
                  </label>
                  <select
                    id="vehicle-type-select"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    {VEHICLE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="model-input" className="mb-1.5 block text-xs font-medium text-slate-700">
                    Make & Model (Optional)
                  </label>
                  <input
                    id="model-input"
                    type="text"
                    maxLength={60}
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    placeholder="e.g. Honda Civic"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              {hasVehicleMismatch && expectedVehicleType && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Cannot reserve: Bay {selectedSlot.code} is for{' '}
                    <strong>{getVehicleTypeLabel(expectedVehicleType)}</strong> vehicles only. Switch
                    your vehicle type or pick a matching parking bay.
                  </span>
                </div>
              )}

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  Payment Method
                </span>
                <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Payment Method">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'cash'}
                    onClick={() => setPaymentMethod('cash')}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                      paymentMethod === 'cash'
                        ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Banknote className="h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <div>Cash</div>
                      <div className="text-[11px] font-normal text-slate-500">Pay at gate</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'online'}
                    onClick={() => setPaymentMethod('online')}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                      paymentMethod === 'online'
                        ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="h-4 w-4 shrink-0 text-blue-600" />
                    <div>
                      <div>Online</div>
                      <div className="text-[11px] font-normal text-slate-500">GCash / Maya / Card</div>
                    </div>
                  </button>
                </div>

                {paymentMethod === 'online' ? (
                  <div className="mt-3 space-y-3 rounded-lg border border-blue-200 bg-blue-50/50 p-3.5">
                    <div>
                      <span className="mb-1.5 block text-[11px] font-medium text-slate-700">
                        Online Payment Channel
                      </span>
                      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Online Payment Channel">
                        {ONLINE_PROVIDER_OPTIONS.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            role="radio"
                            aria-checked={onlineProvider === option.id}
                            onClick={() => setOnlineProvider(option.id)}
                            className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors ${
                              onlineProvider === option.id
                                ? 'border-blue-600 bg-white font-semibold text-blue-950 ring-1 ring-blue-600'
                                : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white'
                            }`}
                          >
                            {option.id === 'gcash' && (
                              <Smartphone className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                            )}
                            {option.id === 'maya' && (
                              <Wallet className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            )}
                            {option.id === 'card' && (
                              <CreditCard className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                            )}
                            {option.id === 'qrph' && (
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                            )}
                            <div className="min-w-0">
                              <div className="truncate">{option.label}</div>
                              <div className="truncate text-[10px] font-normal text-slate-500">
                                {option.subtitle}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="online-account-input"
                        className="mb-1 block text-[11px] font-medium text-slate-700"
                      >
                        {getOnlineProviderMeta(onlineProvider).inputLabel}
                      </label>
                      <input
                        id="online-account-input"
                        type="text"
                        required
                        maxLength={32}
                        value={paymentAccount}
                        onChange={(e) => setPaymentAccount(e.target.value)}
                        placeholder={getOnlineProviderMeta(onlineProvider).placeholder}
                        className="w-full rounded-md border border-blue-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        {getOnlineProviderMeta(onlineProvider).helperText}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Settle your cash balance at the entrance cashier booth on arrival.
                  </p>
                )}
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>
                    Rate ({durationHours} {durationHours === 1 ? 'hr' : 'hrs'} × ₱
                    {selectedSlot.hourlyRate.toFixed(2)})
                  </span>
                  <span className="font-mono tabular-nums">₱{estimatedTotal.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
                  <span>Estimated Total</span>
                  <span className="font-mono text-blue-700 tabular-nums">
                    ₱{estimatedTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {user ? (
                <button
                  type="submit"
                  disabled={submitting || hasVehicleMismatch}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <CreditCard className="h-4 w-4" />
                  {submitting
                    ? 'Reserving Bay...'
                    : hasVehicleMismatch
                      ? `Vehicle Type Not Allowed in Bay ${selectedSlot.code}`
                      : `Reserve Bay ${selectedSlot.code}`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
                >
                  Sign In to Reserve Bay {selectedSlot.code}
                </button>
              )}
            </form>
          )}
        </div>
      )}
    </aside>
  );
}