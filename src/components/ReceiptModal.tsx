import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Banknote,
  CheckCircle2,
  Clock,
  Download,
  Printer,
  Smartphone,
  X,
  XCircle,
} from 'lucide-react';
import type { Reservation } from '../types';
import { getFullPaymentLabel } from '../utils/paymentLabels';
import { getVehicleTypeLabel } from '../utils/vehicleLabels';

interface ReceiptModalProps {
  reservation: Reservation | null;
  onClose: () => void;
}

function formatReceiptDateTime(iso: string): string {
  return new Date(iso).toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getBookingStateLabel(status: Reservation['status']): string {
  switch (status) {
    case 'confirmed':
      return 'Confirmed';
    case 'checked_in':
      return 'Checked In';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildPrintableReceiptHtml(reservation: Reservation, receiptNumber: string): string {
  const paymentMethodLabel = getFullPaymentLabel(
    reservation.paymentMethod,
    reservation.onlineProvider,
  );
  const paymentStatusLabel =
    reservation.status === 'cancelled'
      ? 'Cancelled'
      : reservation.paymentStatus === 'paid'
        ? 'Paid'
        : 'Pending · Pay at Gate';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>CivicDeck Receipt ${escapeHtml(receiptNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
    }
    .sheet {
      max-width: 440px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 28px 24px;
    }
    .header {
      text-align: center;
      border-bottom: 1px dashed #cbd5e1;
      padding-bottom: 16px;
    }
    .brand { font-size: 18px; font-weight: 700; }
    .subtitle { font-size: 12px; color: #64748b; margin-top: 2px; }
    .meta { font-family: ui-monospace, monospace; font-size: 12px; color: #475569; margin-top: 8px; }
    .section {
      border-bottom: 1px dashed #cbd5e1;
      padding: 14px 0;
      font-size: 13px;
    }
    .section.last { border-bottom: none; padding-bottom: 0; }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 8px;
    }
    .row:last-child { margin-bottom: 0; }
    .label { color: #64748b; }
    .val { font-weight: 600; text-align: right; }
    .mono { font-family: ui-monospace, monospace; }
    .total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid #e2e8f0;
      margin-top: 12px;
      padding-top: 12px;
      font-size: 15px;
      font-weight: 700;
    }
    .total-amount { font-family: ui-monospace, monospace; font-size: 20px; }
    .actions {
      max-width: 440px;
      margin: 16px auto 0;
      text-align: center;
    }
    .btn {
      background: #2563eb;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { border: none; max-width: 100%; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">CivicDeck Parking Facility</div>
      <div class="subtitle">Official Parking Reservation Receipt</div>
      <div class="meta">${escapeHtml(receiptNumber)} · Issued ${escapeHtml(formatReceiptDateTime(reservation.createdAt))}</div>
    </div>
    <div class="section">
      <div class="row"><span class="label">Pass Reference</span><span class="val mono">${escapeHtml(reservation.id)}</span></div>
      <div class="row"><span class="label">Driver</span><span class="val">${escapeHtml(reservation.userName)}</span></div>
      <div class="row"><span class="label">Account Email</span><span class="val">${escapeHtml(reservation.userEmail)}</span></div>
      <div class="row"><span class="label">Vehicle Plate</span><span class="val mono">${escapeHtml(reservation.vehiclePlate)}</span></div>
      <div class="row"><span class="label">Vehicle Type</span><span class="val">${escapeHtml(getVehicleTypeLabel(reservation.vehicleType))}</span></div>
      ${reservation.vehicleModel ? `<div class="row"><span class="label">Vehicle Model</span><span class="val">${escapeHtml(reservation.vehicleModel)}</span></div>` : ''}
    </div>
    <div class="section">
      <div class="row"><span class="label">Assigned Bay</span><span class="val mono">Level ${reservation.level} · ${escapeHtml(reservation.slotCode)}</span></div>
      <div class="row"><span class="label">Arrival Time</span><span class="val mono">${escapeHtml(formatReceiptDateTime(reservation.startTime))}</span></div>
      <div class="row"><span class="label">Departure Time</span><span class="val mono">${escapeHtml(formatReceiptDateTime(reservation.endTime))}</span></div>
      <div class="row"><span class="label">Booking Status</span><span class="val">${escapeHtml(getBookingStateLabel(reservation.status))}</span></div>
    </div>
    <div class="section last">
      <div class="row"><span class="label">Parking Rate (${reservation.durationHours} ${reservation.durationHours === 1 ? 'hr' : 'hrs'} × ₱${reservation.hourlyRate.toFixed(2)})</span><span class="val mono">₱${reservation.totalAmount.toFixed(2)}</span></div>
      <div class="row"><span class="label">Payment Method</span><span class="val">${escapeHtml(paymentMethodLabel)}${reservation.paymentAccount ? ` (${escapeHtml(reservation.paymentAccount)})` : ''}</span></div>
      ${reservation.paymentReference ? `<div class="row"><span class="label">Payment Reference</span><span class="val mono">${escapeHtml(reservation.paymentReference)}</span></div>` : ''}
      <div class="row"><span class="label">Payment Status</span><span class="val">${escapeHtml(paymentStatusLabel)}</span></div>
      <div class="total"><span>Total Amount</span><span class="total-amount">₱${reservation.totalAmount.toFixed(2)}</span></div>
    </div>
  </div>
  <div class="actions">
    <button class="btn" onclick="window.print()">Print Receipt</button>
  </div>
</body>
</html>`;
}

function ReceiptSheetContent({
  reservation,
  receiptNumber,
}: {
  reservation: Reservation;
  receiptNumber: string;
}) {
  return (
    <div className="bg-white px-6 py-5 text-sm text-slate-800">
      <div className="border-b border-dashed border-slate-300 pb-4 text-center">
        <div className="text-base font-bold tracking-tight text-slate-900">
          CivicDeck Parking Facility
        </div>
        <div className="mt-0.5 text-xs text-slate-500">Official Parking Reservation Receipt</div>
        <div className="mt-2 font-mono text-xs text-slate-600 tabular-nums">
          {receiptNumber} · Issued {formatReceiptDateTime(reservation.createdAt)}
        </div>
      </div>

      <div className="space-y-2.5 border-b border-dashed border-slate-300 py-4 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Pass Reference</span>
          <span className="font-mono font-semibold text-blue-700 tabular-nums">
            {reservation.id}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Driver</span>
          <span className="text-right font-medium text-slate-900">{reservation.userName}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Account Email</span>
          <span className="truncate text-right text-slate-700">{reservation.userEmail}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Vehicle Plate</span>
          <span className="font-mono font-semibold text-slate-900">
            {reservation.vehiclePlate}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Vehicle Type</span>
          <span className="text-right font-medium text-slate-800">
            {getVehicleTypeLabel(reservation.vehicleType)}
          </span>
        </div>
        {reservation.vehicleModel && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500">Vehicle Model</span>
            <span className="text-right text-slate-700">{reservation.vehicleModel}</span>
          </div>
        )}
      </div>

      <div className="space-y-2.5 border-b border-dashed border-slate-300 py-4 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Assigned Bay</span>
          <span className="font-mono font-semibold text-slate-900">
            Level {reservation.level} · {reservation.slotCode}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Arrival Time</span>
          <span className="font-mono text-slate-800 tabular-nums">
            {formatReceiptDateTime(reservation.startTime)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Departure Time</span>
          <span className="font-mono text-slate-800 tabular-nums">
            {formatReceiptDateTime(reservation.endTime)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Booking Status</span>
          <span className="font-medium text-slate-900">
            {getBookingStateLabel(reservation.status)}
          </span>
        </div>
      </div>

      <div className="space-y-2.5 pt-4 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">
            Parking Rate ({reservation.durationHours}{' '}
            {reservation.durationHours === 1 ? 'hr' : 'hrs'} × ₱
            {reservation.hourlyRate.toFixed(2)})
          </span>
          <span className="font-mono text-slate-900 tabular-nums">
            ₱{reservation.totalAmount.toFixed(2)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Payment Method</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
            {reservation.paymentMethod === 'online' ? (
              <>
                <Smartphone className="h-3.5 w-3.5 text-blue-600" />
                {getFullPaymentLabel(reservation.paymentMethod, reservation.onlineProvider)}
                {reservation.paymentAccount ? ` (${reservation.paymentAccount})` : ''}
              </>
            ) : (
              <>
                <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                Cash (Pay at Gate)
              </>
            )}
          </span>
        </div>
        {reservation.paymentReference && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500">Payment Reference</span>
            <span className="font-mono font-medium text-slate-800 tabular-nums">
              {reservation.paymentReference}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Payment Status</span>
          {reservation.status === 'cancelled' ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">
              <XCircle className="h-3.5 w-3.5" />
              Cancelled
            </span>
          ) : reservation.paymentStatus === 'paid' ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Paid
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
              <Clock className="h-3.5 w-3.5" />
              Pending · Pay at Gate
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
          <span className="text-sm font-semibold text-slate-900">Total Amount</span>
          <span className="font-mono text-lg font-bold text-slate-950 tabular-nums">
            ₱{reservation.totalAmount.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ReceiptModal({ reservation, onClose }: ReceiptModalProps) {
  const [printBlockedNotice, setPrintBlockedNotice] = useState(false);

  useEffect(() => {
    setPrintBlockedNotice(false);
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

  const receiptNumber = `RCP-${reservation.id.replace(/^RES-/, '')}`;

  function handleDownloadReceipt() {
    if (!reservation) return;
    const html = buildPrintableReceiptHtml(reservation, receiptNumber);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CivicDeck-${receiptNumber}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handlePrintReceipt() {
    setPrintBlockedNotice(false);
    let beforePrintTriggered = false;
    const onBeforePrint = () => {
      beforePrintTriggered = true;
    };

    window.addEventListener('beforeprint', onBeforePrint, { once: true });
    try {
      window.focus();
      window.print();
    } catch {
      beforePrintTriggered = false;
    }

    setTimeout(() => {
      window.removeEventListener('beforeprint', onBeforePrint);
      if (!beforePrintTriggered) {
        setPrintBlockedNotice(true);
        handleDownloadReceipt();
      }
    }, 250);
  }

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px] print:hidden"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-modal-title"
      >
        <div
          className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-6 py-4 text-white">
            <div>
              <h2 id="receipt-modal-title" className="text-base font-semibold text-white">
                Reservation Receipt
              </h2>
              <p className="mt-0.5 font-mono text-xs text-slate-300 tabular-nums">
                {receiptNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <ReceiptSheetContent reservation={reservation} receiptNumber={receiptNumber} />

          {printBlockedNotice && (
            <div className="border-t border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900">
              Embedded preview blocked the browser print dialog, so a printable receipt file was downloaded instead. Open the downloaded file to print.
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
            <button
              type="button"
              onClick={handleDownloadReceipt}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handlePrintReceipt}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="hidden print:block">
        <div className="mx-auto max-w-md rounded-lg border border-slate-300 bg-white">
          <ReceiptSheetContent reservation={reservation} receiptNumber={receiptNumber} />
        </div>
      </div>
    </>,
    document.body,
  );
}