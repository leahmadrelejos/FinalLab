import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  LogIn,
  Plus,
  Receipt,
  RefreshCw,
  Smartphone,
  Ticket,
  XCircle,
} from 'lucide-react';
import { OnlinePayModal } from '../components/OnlinePayModal';
import { ReceiptModal } from '../components/ReceiptModal';
import { useParkingStore } from '../store/useParkingStore';
import type { Reservation, ReservationStatus } from '../types';
import { getShortPaymentLabel } from '../utils/paymentLabels';
import { getVehicleTypeLabel } from '../utils/vehicleLabels';

function formatWindow(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const datePart = start.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const startTime = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const endTime = end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${datePart} · ${startTime} – ${endTime}`;
}

function getStatusInfo(status: ReservationStatus) {
  switch (status) {
    case 'confirmed':
      return { label: 'Confirmed', Icon: Clock, textClass: 'text-blue-700' };
    case 'checked_in':
      return { label: 'Checked In', Icon: CheckCircle2, textClass: 'text-emerald-700' };
    case 'completed':
      return { label: 'Completed', Icon: CheckCircle2, textClass: 'text-slate-600' };
    case 'cancelled':
      return { label: 'Cancelled', Icon: XCircle, textClass: 'text-red-700' };
  }
}

export function BookingsPage() {
  const user = useParkingStore((s) => s.user);
  const initializingAuth = useParkingStore((s) => s.initializingAuth);
  const myReservations = useParkingStore((s) => s.myReservations);
  const loadingBookings = useParkingStore((s) => s.loadingBookings);
  const bookingsError = useParkingStore((s) => s.bookingsError);
  const fetchMyReservations = useParkingStore((s) => s.fetchMyReservations);
  const updateBooking = useParkingStore((s) => s.updateBooking);

  const [filter, setFilter] = useState<'active' | 'all'>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<Reservation | null>(null);
  const [payingReservation, setPayingReservation] = useState<Reservation | null>(null);

  useEffect(() => {
    if (user) {
      fetchMyReservations();
    }
  }, [user, fetchMyReservations]);

  async function handleAction(id: string, action: 'cancel' | 'extend' | 'check_in') {
    setBusyId(id);
    setActionError(null);
    try {
      await updateBooking(id, action, action === 'extend' ? 1 : undefined);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update reservation.');
    } finally {
      setBusyId(null);
    }
  }

  const visibleReservations = myReservations.filter((r) =>
    filter === 'active' ? r.status === 'confirmed' || r.status === 'checked_in' : true,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Driver Passes & Booking History
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage upcoming bay reservations, check in on arrival, or extend your session.
        </p>
      </div>

      {initializingAuth ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        </section>
      ) : !user ? (
        <section className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <Ticket className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Sign in to view your parking passes
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            Access upcoming bay reservations, check in at the gate, extend your stay, or cancel before arrival.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <LogIn className="h-4 w-4" />
            Sign In or Register
          </Link>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-4 border-b border-slate-800 bg-slate-900 px-6 py-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">My Parking Bookings</h2>
              <p className="mt-0.5 text-sm text-slate-300">
                Signed in as {user.name} · {user.email}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setFilter('active')}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    filter === 'active'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Active Passes
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    filter === 'all'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  All History
                </button>
              </div>

              <button
                type="button"
                onClick={() => fetchMyReservations()}
                aria-label="Refresh bookings"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {(bookingsError || actionError) && (
            <div
              role="alert"
              className="mx-6 mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {actionError || bookingsError}
            </div>
          )}

          {loadingBookings ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : visibleReservations.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-medium text-slate-800">
                {filter === 'active'
                  ? 'You have no active parking reservations.'
                  : 'You have not made any reservations yet.'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Select an open bay on the deck floor plan to reserve your spot.
              </p>
              <Link
                to="/spaces"
                className="mt-5 inline-block rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Browse Available Spaces
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-sky-50/60 text-xs font-medium text-slate-600">
                    <th className="px-6 py-3">Pass Reference</th>
                    <th className="px-4 py-3">Bay & Level</th>
                    <th className="px-4 py-3">Time Window</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Fee</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleReservations.map((res) => {
                    const statusInfo = getStatusInfo(res.status);
                    const StatusIcon = statusInfo.Icon;
                    const isBusy = busyId === res.id;
                    return (
                      <tr key={res.id} className="hover:bg-sky-50/40">
                        <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs font-semibold tabular-nums">
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(res)}
                            className="text-blue-700 hover:underline"
                          >
                            {res.id}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="font-mono font-semibold text-slate-900">
                            {res.slotCode}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">Level {res.level}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                          {formatWindow(res.startTime, res.endTime)}
                          <span className="ml-2 text-slate-400">({res.durationHours}h)</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="font-mono text-xs font-medium text-slate-900">
                            {res.vehiclePlate}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {getVehicleTypeLabel(res.vehicleType)}
                            {res.vehicleModel ? ` · ${res.vehicleModel}` : ''}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                          <span className="font-medium text-slate-800">
                            {getShortPaymentLabel(res.paymentMethod, res.onlineProvider)}
                          </span>
                          <span className="mx-1 text-slate-400">·</span>
                          <span
                            className={
                              res.paymentStatus === 'paid'
                                ? 'font-medium text-emerald-700'
                                : 'font-medium text-amber-700'
                            }
                          >
                            {res.paymentStatus === 'paid' ? 'Paid' : 'Pay at Gate'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusInfo.textClass}`}>
                            <StatusIcon className="h-3.5 w-3.5" />
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          ₱{res.totalAmount.toFixed(2)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveReceipt(res)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Receipt className="h-3 w-3" />
                              Receipt
                            </button>
                            {res.status !== 'cancelled' && res.paymentStatus === 'pending' && (
                              <button
                                type="button"
                                onClick={() => setPayingReservation(res)}
                                className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                              >
                                <Smartphone className="h-3 w-3" />
                                Pay Online
                              </button>
                            )}
                            {res.status === 'confirmed' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleAction(res.id, 'check_in')}
                                className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                              >
                                Check In
                              </button>
                            )}
                            {(res.status === 'confirmed' || res.status === 'checked_in') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleAction(res.id, 'extend')}
                                className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                              >
                                <Plus className="h-3 w-3" />
                                1h
                              </button>
                            )}
                            {res.status === 'confirmed' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleAction(res.id, 'cancel')}
                                className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <ReceiptModal reservation={activeReceipt} onClose={() => setActiveReceipt(null)} />
      <OnlinePayModal
        reservation={payingReservation}
        onClose={() => setPayingReservation(null)}
        onPaid={(updated) => {
          setPayingReservation(null);
          setActiveReceipt(updated);
        }}
      />
    </div>
  );
}