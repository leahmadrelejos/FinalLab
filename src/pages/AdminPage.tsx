import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Banknote,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldPlus,
  Smartphone,
  Trash2,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { ReceiptModal } from '../components/ReceiptModal';
import { useParkingStore } from '../store/useParkingStore';
import type {
  OnlineProvider,
  PaymentStatus,
  Reservation,
  ReservationStatus,
  SlotOperationalStatus,
  SlotType,
} from '../types';
import { getShortPaymentLabel } from '../utils/paymentLabels';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getReservationStatusBadge(status: ReservationStatus) {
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

export function AdminPage() {
  const user = useParkingStore((s) => s.user);
  const initializingAuth = useParkingStore((s) => s.initializingAuth);
  const adminDashboard = useParkingStore((s) => s.adminDashboard);
  const loadingAdmin = useParkingStore((s) => s.loadingAdmin);
  const adminError = useParkingStore((s) => s.adminError);
  const fetchAdminDashboard = useParkingStore((s) => s.fetchAdminDashboard);
  const updateSlot = useParkingStore((s) => s.updateSlot);
  const addSlot = useParkingStore((s) => s.addSlot);
  const removeSlot = useParkingStore((s) => s.removeSlot);
  const restoreSlot = useParkingStore((s) => s.restoreSlot);
  const permanentlyDeleteSlot = useParkingStore((s) => s.permanentlyDeleteSlot);
  const updateBooking = useParkingStore((s) => s.updateBooking);
  const removeReservation = useParkingStore((s) => s.removeReservation);
  const restoreReservation = useParkingStore((s) => s.restoreReservation);
  const permanentlyDeleteReservation = useParkingStore((s) => s.permanentlyDeleteReservation);
  const emptyRecycleBin = useParkingStore((s) => s.emptyRecycleBin);
  const addAdmin = useParkingStore((s) => s.addAdmin);
  const removeAdmin = useParkingStore((s) => s.removeAdmin);
  const restoreAdmin = useParkingStore((s) => s.restoreAdmin);
  const permanentlyDeleteAdmin = useParkingStore((s) => s.permanentlyDeleteAdmin);

  const [section, setSection] = useState<'bays' | 'reservations' | 'payments' | 'admins' | 'recycleBin'>('bays');
  const [levelFilter, setLevelFilter] = useState<0 | 1 | 2 | 3>(0);
  const [recycleFilter, setRecycleFilter] = useState<'all' | 'slots' | 'reservations' | 'admins'>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<
    'all' | 'cash' | 'online' | OnlineProvider
  >('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<PaymentStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<Reservation | null>(null);
  const [confirmPermanentId, setConfirmPermanentId] = useState<string | null>(null);
  const [confirmEmptyBin, setConfirmEmptyBin] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newLevel, setNewLevel] = useState<1 | 2 | 3>(1);
  const [newZone, setNewZone] = useState('Sedan Zone');
  const [newType, setNewType] = useState<SlotType>('sedan');
  const [newRate, setNewRate] = useState('4.50');
  const [newCovered, setNewCovered] = useState(true);

  const [showAddAdminForm, setShowAddAdminForm] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchAdminDashboard();
    }
  }, [user, fetchAdminDashboard]);

  if (initializingAuth) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Facility Operations & Admin Console
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Control bay availability, walk-in occupancy, pricing rates, and active customer passes.
          </p>
        </div>
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (user?.role !== 'admin') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Facility Operations & Admin Console
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Control bay availability, walk-in occupancy, pricing rates, and active customer passes.
          </p>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <Lock className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Administrator Console</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            Sign in with an administrator account to configure parking bays, adjust hourly pricing, manage walk-in occupancy, and inspect all facility reservations.
          </p>
          <Link
            to="/?tab=admin"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            <Lock className="h-4 w-4" />
            Admin Sign In
          </Link>
        </section>
      </div>
    );
  }

  async function handleSlotStatusChange(slotId: string, operationalStatus: SlotOperationalStatus) {
    setBusyId(slotId);
    setActionError(null);
    setActionNotice(null);
    try {
      await updateSlot(slotId, { operationalStatus });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update bay status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSlotRateChange(slotId: string, rateStr: string) {
    const rate = Number(rateStr);
    if (!Number.isFinite(rate) || rate < 0.5 || rate > 100) return;
    setBusyId(slotId);
    setActionError(null);
    setActionNotice(null);
    try {
      await updateSlot(slotId, { hourlyRate: rate });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update bay rate.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddSlot(e: FormEvent) {
    e.preventDefault();
    setBusyId('add-slot');
    setActionError(null);
    setActionNotice(null);
    try {
      await addSlot({
        code: newCode,
        level: newLevel,
        zone: newZone,
        type: newType,
        hourlyRate: Number(newRate),
        covered: newCovered,
      });
      setNewCode('');
      setShowAddForm(false);
      setActionNotice('New parking bay added.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to add bay.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleTrashSlot(slotId: string) {
    setBusyId(slotId);
    setActionError(null);
    setActionNotice(null);
    try {
      await removeSlot(slotId);
      setActionNotice(`Bay ${slotId} moved to Recycle Bin.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to move bay to Recycle Bin.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRestoreSlot(slotId: string) {
    setBusyId(`restore-slot-${slotId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await restoreSlot(slotId);
      setActionNotice(`Bay ${slotId} restored to active deck.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to restore bay.');
    } finally {
      setBusyId(null);
    }
  }

  async function handlePermanentDeleteSlot(slotId: string) {
    setBusyId(`perm-slot-${slotId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await permanentlyDeleteSlot(slotId);
      setConfirmPermanentId(null);
      setActionNotice(`Bay ${slotId} permanently deleted.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to permanently delete bay.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReservationAction(
    reservationId: string,
    action: 'check_in' | 'complete' | 'cancel' | 'mark_paid',
  ) {
    setBusyId(reservationId);
    setActionError(null);
    setActionNotice(null);
    try {
      await updateBooking(reservationId, action);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update reservation.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleTrashReservation(reservationId: string, source: 'reservation' | 'payment' = 'reservation') {
    setBusyId(`trash-res-${reservationId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await removeReservation(reservationId);
      setActionNotice(
        source === 'payment'
          ? `Payment record ${reservationId} moved to Recycle Bin.`
          : `Reservation ${reservationId} moved to Recycle Bin.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to move record to Recycle Bin.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRestoreReservation(reservationId: string) {
    setBusyId(`restore-res-${reservationId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await restoreReservation(reservationId);
      setActionNotice(`Reservation ${reservationId} restored.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to restore reservation.');
    } finally {
      setBusyId(null);
    }
  }

  async function handlePermanentDeleteReservation(reservationId: string) {
    setBusyId(`perm-res-${reservationId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await permanentlyDeleteReservation(reservationId);
      setConfirmPermanentId(null);
      setActionNotice(`Reservation ${reservationId} permanently deleted.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to permanently delete reservation.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleEmptyRecycleBin() {
    setBusyId('empty-bin');
    setActionError(null);
    setActionNotice(null);
    try {
      const result = await emptyRecycleBin();
      setConfirmEmptyBin(false);
      if (result.skippedSlots.length > 0) {
        setActionNotice(
          `Emptied ${result.deletedReservations} reservation(s), ${result.deletedSlots} bay(s), and ${result.deletedAdmins} admin(s). Skipped bay(s) still linked to kept reservations: ${result.skippedSlots.join(', ')}.`,
        );
      } else {
        setActionNotice(
          `Recycle Bin emptied (${result.deletedSlots} bay(s), ${result.deletedReservations} reservation(s), and ${result.deletedAdmins} admin(s) permanently deleted).`,
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to empty Recycle Bin.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddAdmin(e: FormEvent) {
    e.preventDefault();
    setBusyId('add-admin');
    setActionError(null);
    setActionNotice(null);
    try {
      await addAdmin({
        name: newAdminName,
        email: newAdminEmail,
        password: newAdminPassword,
      });
      setActionNotice(`Administrator ${newAdminEmail.trim().toLowerCase()} added.`);
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setShowAddAdminForm(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to add administrator.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleTrashAdmin(adminId: string, email: string) {
    setBusyId(`remove-admin-${adminId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await removeAdmin(adminId);
      setActionNotice(`Administrator ${email} moved to Recycle Bin.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to move administrator to Recycle Bin.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleRestoreAdmin(adminId: string, email: string) {
    setBusyId(`restore-admin-${adminId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await restoreAdmin(adminId);
      setActionNotice(`Administrator ${email} restored.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to restore administrator.');
    } finally {
      setBusyId(null);
    }
  }

  async function handlePermanentDeleteAdmin(adminId: string, email: string) {
    setBusyId(`perm-admin-${adminId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await permanentlyDeleteAdmin(adminId);
      setConfirmPermanentId(null);
      setActionNotice(`Administrator ${email} permanently deleted.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to permanently delete administrator.',
      );
    } finally {
      setBusyId(null);
    }
  }

  const metrics = adminDashboard?.metrics;
  const q = searchQuery.trim().toLowerCase();

  const filteredSlots = (adminDashboard?.slots ?? []).filter((slot) => {
    if (levelFilter !== 0 && slot.level !== levelFilter) return false;
    if (q) {
      return (
        slot.code.toLowerCase().includes(q) ||
        slot.id.toLowerCase().includes(q) ||
        slot.zone.toLowerCase().includes(q) ||
        slot.type.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredReservations = (adminDashboard?.reservations ?? []).filter((res) => {
    if (!q) return true;
    return (
      res.id.toLowerCase().includes(q) ||
      res.slotCode.toLowerCase().includes(q) ||
      res.vehiclePlate.toLowerCase().includes(q) ||
      res.userName.toLowerCase().includes(q) ||
      res.userEmail.toLowerCase().includes(q)
    );
  });

  const admins = adminDashboard?.admins ?? [];
  const filteredAdmins = admins.filter((adm) => {
    if (!q) return true;
    return (
      adm.name.toLowerCase().includes(q) ||
      adm.email.toLowerCase().includes(q) ||
      adm.id.toLowerCase().includes(q)
    );
  });

  const trashedSlots = adminDashboard?.recycleBin?.slots ?? [];
  const trashedReservations = adminDashboard?.recycleBin?.reservations ?? [];
  const trashedAdmins = adminDashboard?.recycleBin?.admins ?? [];
  const recycleBinCount = trashedSlots.length + trashedReservations.length + trashedAdmins.length;

  const filteredTrashedSlots = trashedSlots.filter((slot) => {
    if (!q) return true;
    return (
      slot.code.toLowerCase().includes(q) ||
      slot.id.toLowerCase().includes(q) ||
      slot.zone.toLowerCase().includes(q) ||
      slot.type.toLowerCase().includes(q)
    );
  });

  const filteredTrashedReservations = trashedReservations.filter((res) => {
    if (!q) return true;
    return (
      res.id.toLowerCase().includes(q) ||
      res.slotCode.toLowerCase().includes(q) ||
      res.vehiclePlate.toLowerCase().includes(q) ||
      res.userName.toLowerCase().includes(q) ||
      res.userEmail.toLowerCase().includes(q) ||
      res.paymentMethod.toLowerCase().includes(q) ||
      (res.onlineProvider ?? '').toLowerCase().includes(q) ||
      (res.paymentReference ?? '').toLowerCase().includes(q)
    );
  });

  const filteredTrashedAdmins = trashedAdmins.filter((adm) => {
    if (!q) return true;
    return (
      adm.name.toLowerCase().includes(q) ||
      adm.email.toLowerCase().includes(q) ||
      adm.id.toLowerCase().includes(q)
    );
  });

  const allNonCancelled = (adminDashboard?.reservations ?? []).filter(
    (r) => r.status !== 'cancelled',
  );
  const collectedTotal = allNonCancelled
    .filter((r) => r.paymentStatus === 'paid')
    .reduce((sum, r) => sum + r.totalAmount, 0);
  const pendingCashItems = allNonCancelled.filter((r) => r.paymentStatus === 'pending');
  const pendingCashTotal = pendingCashItems.reduce((sum, r) => sum + r.totalAmount, 0);
  const onlineItems = allNonCancelled.filter((r) => r.paymentMethod === 'online');
  const onlineTotal = onlineItems.reduce((sum, r) => sum + r.totalAmount, 0);
  const cashItems = allNonCancelled.filter((r) => r.paymentMethod === 'cash');
  const cashTotal = cashItems.reduce((sum, r) => sum + r.totalAmount, 0);

  const filteredPayments = filteredReservations.filter((res) => {
    if (paymentMethodFilter === 'cash' && res.paymentMethod !== 'cash') return false;
    if (paymentMethodFilter === 'online' && res.paymentMethod !== 'online') return false;
    if (
      (paymentMethodFilter === 'gcash' ||
        paymentMethodFilter === 'maya' ||
        paymentMethodFilter === 'card' ||
        paymentMethodFilter === 'qrph') &&
      (res.paymentMethod !== 'online' || res.onlineProvider !== paymentMethodFilter)
    ) {
      return false;
    }
    if (paymentStatusFilter !== 'all' && res.paymentStatus !== paymentStatusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Facility Operations & Admin Console
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Control bay availability, walk-in occupancy, administrator access, and deleted item recovery.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4">
          <div className="text-xs font-medium text-emerald-900">Booked Revenue</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-950 tabular-nums">
            ₱{(metrics?.totalRevenue ?? 0).toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-emerald-800">Non-cancelled passes</div>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-5 py-4">
          <div className="text-xs font-medium text-sky-900">Live Occupancy</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-sky-950 tabular-nums">
            {metrics?.occupancyRate ?? 0}%
          </div>
          <div className="mt-1 text-xs text-sky-800">
            {metrics ? `${metrics.availableBays} of ${metrics.totalBays} bays open` : 'Loading...'}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-5 py-4">
          <div className="text-xs font-medium text-indigo-900">Active Reservations</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-indigo-950 tabular-nums">
            {metrics?.activeReservations ?? 0}
          </div>
          <div className="mt-1 text-xs text-indigo-800">Confirmed & checked-in</div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-5 py-4">
          <div className="text-xs font-medium text-rose-900">Maintenance Bays</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-rose-950 tabular-nums">
            {metrics?.maintenanceCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-rose-800">Closed for service</div>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-slate-800 bg-slate-900 px-6 py-5 text-white xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setSection('bays');
                setConfirmPermanentId(null);
                setConfirmEmptyBin(false);
              }}
              className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                section === 'bays'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Bay Operations ({adminDashboard?.slots.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('reservations');
                setConfirmPermanentId(null);
                setConfirmEmptyBin(false);
              }}
              className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                section === 'reservations'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Reservations ({adminDashboard?.reservations.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('payments');
                setConfirmPermanentId(null);
                setConfirmEmptyBin(false);
              }}
              className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                section === 'payments'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Payments ({allNonCancelled.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('admins');
                setConfirmPermanentId(null);
                setConfirmEmptyBin(false);
              }}
              className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                section === 'admins'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Admins ({admins.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('recycleBin');
                setConfirmPermanentId(null);
                setConfirmEmptyBin(false);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                section === 'recycleBin'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Recycle Bin ({recycleBinCount})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {section === 'bays' && (
              <select
                aria-label="Filter by level"
                value={levelFilter}
                onChange={(e) => setLevelFilter(Number(e.target.value) as 0 | 1 | 2 | 3)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
              >
                <option value={0}>All Levels</option>
                <option value={1}>Level 1 · Street</option>
                <option value={2}>Level 2 · Covered</option>
                <option value={3}>Level 3 · Rooftop</option>
              </select>
            )}

            {section === 'recycleBin' && (
              <select
                aria-label="Filter recycle bin items"
                value={recycleFilter}
                onChange={(e) =>
                  setRecycleFilter(e.target.value as 'all' | 'slots' | 'reservations' | 'admins')
                }
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Deleted Items</option>
                <option value="slots">Parking Bays ({trashedSlots.length})</option>
                <option value="reservations">
                  Reservations & Payments ({trashedReservations.length})
                </option>
                <option value="admins">Administrators ({trashedAdmins.length})</option>
              </select>
            )}

            {section === 'payments' && (
              <>
                <select
                  aria-label="Filter by payment method"
                  value={paymentMethodFilter}
                  onChange={(e) =>
                    setPaymentMethodFilter(
                      e.target.value as 'all' | 'cash' | 'online' | OnlineProvider,
                    )
                  }
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">All Methods</option>
                  <option value="cash">Cash</option>
                  <option value="online">Online (All)</option>
                  <option value="gcash">GCash</option>
                  <option value="maya">Maya</option>
                  <option value="card">Card</option>
                  <option value="qrph">QR Ph</option>
                </select>
                <select
                  aria-label="Filter by payment status"
                  value={paymentStatusFilter}
                  onChange={(e) => setPaymentStatusFilter(e.target.value as PaymentStatus | 'all')}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                </select>
              </>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  section === 'bays'
                    ? 'Search bay or zone...'
                    : section === 'admins'
                      ? 'Search admin name or email...'
                      : section === 'recycleBin'
                        ? 'Search deleted items...'
                        : 'Search plate, pass, driver...'
                }
                className="w-56 rounded-lg border border-slate-700 bg-slate-800 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {section === 'bays' && (
              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Bay
              </button>
            )}

            {section === 'admins' && (
              <button
                type="button"
                onClick={() => setShowAddAdminForm(!showAddAdminForm)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Admin
              </button>
            )}

            <button
              type="button"
              onClick={() => fetchAdminDashboard()}
              aria-label="Refresh admin data"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {(adminError || actionError) && (
          <div
            role="alert"
            className="mx-6 mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {actionError || adminError}
          </div>
        )}

        {actionNotice && (
          <div
            role="status"
            className="mx-6 mt-5 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {section === 'bays' && showAddForm && (
          <form onSubmit={handleAddSlot} className="border-b border-blue-100 bg-sky-50/60 px-6 py-4">
            <div className="mb-3 text-xs font-semibold text-slate-800">Add New Parking Bay</div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Bay Code
                </label>
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="C01"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">Level</label>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(Number(e.target.value) as 1 | 2 | 3)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                >
                  <option value={1}>Level 1</option>
                  <option value={2}>Level 2</option>
                  <option value={3}>Level 3</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Zone / Row
                </label>
                <input
                  type="text"
                  required
                  value={newZone}
                  onChange={(e) => setNewZone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as SlotType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="sedan">Sedan</option>
                  <option value="suv">SUV / Pickup</option>
                  <option value="compact">Compact</option>
                  <option value="mpv">Van / MPV</option>
                  <option value="motorcycle">Motorcycle</option>
                  <option value="ev">EV Charger</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Rate (₱/hr)
                </label>
                <input
                  type="number"
                  step="0.50"
                  min="0.50"
                  max="100"
                  required
                  value={newRate}
                  onChange={(e) => setNewRate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="flex items-end gap-2">
                <label className="flex items-center gap-1.5 pb-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={newCovered}
                    onChange={(e) => setNewCovered(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Covered
                </label>
                <button
                  type="submit"
                  disabled={busyId === 'add-slot'}
                  className="ml-auto rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Save
                </button>
              </div>
            </div>
          </form>
        )}

        {section === 'admins' && showAddAdminForm && (
          <form onSubmit={handleAddAdmin} className="border-b border-blue-100 bg-sky-50/60 px-6 py-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-800">
              <ShieldPlus className="h-4 w-4 text-blue-600" />
              Add Facility Administrator Account
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Operations Lead"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="ops@civicdeck.local"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Password (min. 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Create password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  disabled={busyId === 'add-admin'}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {busyId === 'add-admin' ? 'Adding...' : 'Create Admin'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddAdminForm(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}

        {loadingAdmin && !adminDashboard ? (
          <div className="space-y-3 p-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
          ) : section === 'bays' ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-sky-50/60 text-xs font-medium text-slate-600">
                  <th className="px-6 py-3">Bay ID</th>
                  <th className="px-4 py-3">Level & Zone</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Live Window State</th>
                  <th className="px-4 py-3">Operational Control</th>
                  <th className="px-4 py-3 text-right">Hourly Rate</th>
                  <th className="px-6 py-3 text-right">Move to Bin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredSlots.map((slot) => (
                  <tr key={slot.id} className="hover:bg-sky-50/40">
                    <td className="whitespace-nowrap px-6 py-3 font-mono text-xs font-semibold text-blue-700">
                      {slot.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      Level {slot.level} · {slot.zone}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs capitalize text-slate-700">
                      {slot.type === 'ev'
                        ? `EV (${slot.powerKw ?? 22} kW)`
                        : slot.type === 'suv'
                          ? 'SUV / Pickup'
                          : slot.type === 'mpv'
                            ? 'Van / MPV'
                            : slot.type}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium capitalize text-slate-700">
                      {slot.effectiveStatus}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <select
                        aria-label={`Operational status for ${slot.id}`}
                        disabled={busyId === slot.id}
                        value={slot.operationalStatus}
                        onChange={(e) =>
                          handleSlotStatusChange(slot.id, e.target.value as SlotOperationalStatus)
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                      >
                        <option value="available">Available</option>
                        <option value="occupied">Occupied (Walk-in)</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <span className="font-mono text-xs text-slate-500">₱</span>
                        <input
                          type="number"
                          step="0.50"
                          min="0.50"
                          max="100"
                          aria-label={`Hourly rate for ${slot.id}`}
                          defaultValue={slot.hourlyRate.toFixed(2)}
                          onBlur={(e) => {
                            if (Number(e.target.value) !== slot.hourlyRate) {
                              handleSlotRateChange(slot.id, e.target.value);
                            }
                          }}
                          className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right">
                      <button
                        type="button"
                        disabled={busyId === slot.id}
                        onClick={() => handleTrashSlot(slot.id)}
                        title={`Move bay ${slot.id} to Recycle Bin`}
                        aria-label={`Move bay ${slot.id} to Recycle Bin`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : section === 'admins' ? (
          <div>
            <div className="flex flex-col gap-2 border-b border-slate-200 bg-sky-50/40 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">Administrator Accounts</div>
                <p className="text-xs text-slate-600">
                  Any administrator listed here can sign in with their email and password on the Admin Login tab.
                </p>
              </div>
              <div className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                {admins.length} active administrator{admins.length === 1 ? '' : 's'}
              </div>
            </div>

            {filteredAdmins.length === 0 ? (
              <div className="px-6 py-16 text-center text-sm text-slate-500">
                {admins.length === 0
                  ? 'Signed in via server passcode. Add individual administrator accounts above to allow email & password sign-in for multiple operators.'
                  : 'No administrator accounts match your search.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-sky-50/60 text-xs font-medium text-slate-600">
                      <th className="px-6 py-3">Administrator</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Account ID</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-6 py-3 text-right">Move to Bin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredAdmins.map((adm) => {
                      const isSelf = adm.id === user.id;
                      const isBusy = busyId === `remove-admin-${adm.id}`;
                      return (
                        <tr key={adm.id} className="hover:bg-sky-50/40">
                          <td className="whitespace-nowrap px-6 py-3.5 text-xs font-semibold text-slate-900">
                            {adm.name}
                            {isSelf && (
                              <span className="ml-2 font-normal text-blue-700">· Current session</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-700">
                            {adm.email}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-500">
                            {adm.id}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                            {formatDateTime(adm.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-6 py-3.5 text-right">
                            {isSelf ? (
                              <span className="text-xs text-slate-400">Active</span>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleTrashAdmin(adm.id, adm.email)}
                                title={`Move administrator ${adm.email} to Recycle Bin`}
                                aria-label={`Move administrator ${adm.email} to Recycle Bin`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : section === 'recycleBin' ? (
          <div>
            <div className="flex flex-col gap-3 border-b border-slate-200 bg-sky-50/40 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">Recycle Bin</div>
                <p className="text-xs text-slate-600">
                  {trashedSlots.length} deleted bay{trashedSlots.length === 1 ? '' : 's'} ·{' '}
                  {trashedReservations.length} archived reservation
                  {trashedReservations.length === 1 ? '' : 's'} · {trashedAdmins.length} deleted
                  admin{trashedAdmins.length === 1 ? '' : 's'} ready for restore or permanent
                  removal.
                </p>
              </div>
              {recycleBinCount > 0 && (
                <div className="flex items-center gap-2">
                  {confirmEmptyBin ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === 'empty-bin'}
                        onClick={handleEmptyRecycleBin}
                        className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        {busyId === 'empty-bin' ? 'Emptying...' : 'Confirm Empty Bin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmEmptyBin(false)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmEmptyBin(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Empty Recycle Bin
                    </button>
                  )}
                </div>
              )}
            </div>

            {recycleBinCount === 0 ? (
              <div className="px-6 py-16 text-center">
                <Trash2 className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-800">Recycle Bin is empty</p>
                <p className="mt-1 text-xs text-slate-500">
                  Deleted parking bays, closed reservations, and administrator accounts moved to the bin appear here for recovery.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {(recycleFilter === 'all' || recycleFilter === 'slots') &&
                  filteredTrashedSlots.length > 0 && (
                    <div>
                      <div className="border-b border-slate-200 bg-slate-50 px-6 py-2.5 text-xs font-semibold text-slate-700">
                        Deleted Parking Bays ({filteredTrashedSlots.length})
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 bg-sky-50/40 text-xs font-medium text-slate-600">
                              <th className="px-6 py-3">Bay ID</th>
                              <th className="px-4 py-3">Level & Zone</th>
                              <th className="px-4 py-3">Type</th>
                              <th className="px-4 py-3 text-right">Hourly Rate</th>
                              <th className="px-4 py-3">Deleted At</th>
                              <th className="px-6 py-3 text-right">Recovery</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {filteredTrashedSlots.map((slot) => {
                              const confirmKey = `perm-slot-${slot.id}`;
                              const isConfirming = confirmPermanentId === confirmKey;
                              const isBusy =
                                busyId === `restore-slot-${slot.id}` ||
                                busyId === `perm-slot-${slot.id}`;
                              return (
                                <tr key={slot.id} className="hover:bg-sky-50/40">
                                  <td className="whitespace-nowrap px-6 py-3 font-mono text-xs font-semibold text-slate-900">
                                    {slot.id}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                                    Level {slot.level} · {slot.zone}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-xs capitalize text-slate-700">
                                    {slot.type === 'ev'
                                      ? `EV (${slot.powerKw ?? 22} kW)`
                                      : slot.type === 'suv'
                                        ? 'SUV / Pickup'
                                        : slot.type === 'mpv'
                                          ? 'Van / MPV'
                                          : slot.type}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                                    ₱{slot.hourlyRate.toFixed(2)}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                                    {slot.deletedAt ? formatDateTime(slot.deletedAt) : '—'}
                                  </td>
                                  <td className="whitespace-nowrap px-6 py-3 text-right">
                                    <div className="inline-flex items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleRestoreSlot(slot.id)}
                                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                        Restore
                                      </button>
                                      {isConfirming ? (
                                        <>
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handlePermanentDeleteSlot(slot.id)}
                                            className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                                          >
                                            Confirm Delete
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmPermanentId(null)}
                                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                          >
                                            Cancel
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => setConfirmPermanentId(confirmKey)}
                                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                          Delete Forever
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
                    </div>
                  )}

                {(recycleFilter === 'all' || recycleFilter === 'reservations') &&
                  filteredTrashedReservations.length > 0 && (
                    <div>
                      <div className="border-b border-slate-200 bg-slate-50 px-6 py-2.5 text-xs font-semibold text-slate-700">
                        Deleted Reservations & Payments ({filteredTrashedReservations.length})
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 bg-sky-50/40 text-xs font-medium text-slate-600">
                              <th className="px-6 py-3">Pass ID</th>
                              <th className="px-4 py-3">Driver</th>
                              <th className="px-4 py-3">Bay & Plate</th>
                              <th className="px-4 py-3">Payment</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3 text-right">Amount</th>
                              <th className="px-4 py-3">Deleted At</th>
                              <th className="px-6 py-3 text-right">Recovery</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {filteredTrashedReservations.map((res) => {
                              const statusMeta = getReservationStatusBadge(res.status);
                              const confirmKey = `perm-res-${res.id}`;
                              const isConfirming = confirmPermanentId === confirmKey;
                              const isBusy =
                                busyId === `restore-res-${res.id}` ||
                                busyId === `perm-res-${res.id}`;
                              return (
                                <tr key={res.id} className="hover:bg-sky-50/40">
                                  <td className="whitespace-nowrap px-6 py-3 font-mono text-xs font-semibold text-slate-900">
                                    {res.id}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3">
                                    <div className="text-xs font-medium text-slate-900">
                                      {res.userName}
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {res.userEmail}
                                    </div>
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                                    L{res.level}-{res.slotCode} · {res.vehiclePlate}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                                    <span className="font-medium">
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
                                      {res.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                                    </span>
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                                    {statusMeta.label}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                    ₱{res.totalAmount.toFixed(2)}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                                    {res.deletedAt ? formatDateTime(res.deletedAt) : '—'}
                                  </td>
                                  <td className="whitespace-nowrap px-6 py-3 text-right">
                                    <div className="inline-flex items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleRestoreReservation(res.id)}
                                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                        Restore
                                      </button>
                                      {isConfirming ? (
                                        <>
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handlePermanentDeleteReservation(res.id)}
                                            className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                                          >
                                            Confirm Delete
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmPermanentId(null)}
                                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                          >
                                            Cancel
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => setConfirmPermanentId(confirmKey)}
                                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                          Delete Forever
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
                    </div>
                  )}

                {(recycleFilter === 'all' || recycleFilter === 'admins') &&
                  filteredTrashedAdmins.length > 0 && (
                    <div>
                      <div className="border-b border-slate-200 bg-slate-50 px-6 py-2.5 text-xs font-semibold text-slate-700">
                        Deleted Administrators ({filteredTrashedAdmins.length})
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 bg-sky-50/40 text-xs font-medium text-slate-600">
                              <th className="px-6 py-3">Administrator</th>
                              <th className="px-4 py-3">Email</th>
                              <th className="px-4 py-3">Account ID</th>
                              <th className="px-4 py-3">Deleted At</th>
                              <th className="px-6 py-3 text-right">Recovery</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {filteredTrashedAdmins.map((adm) => {
                              const confirmKey = `perm-admin-${adm.id}`;
                              const isConfirming = confirmPermanentId === confirmKey;
                              const isBusy =
                                busyId === `restore-admin-${adm.id}` ||
                                busyId === `perm-admin-${adm.id}`;
                              return (
                                <tr key={adm.id} className="hover:bg-sky-50/40">
                                  <td className="whitespace-nowrap px-6 py-3 text-xs font-semibold text-slate-900">
                                    {adm.name}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                                    {adm.email}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                                    {adm.id}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                                    {adm.deletedAt ? formatDateTime(adm.deletedAt) : '—'}
                                  </td>
                                  <td className="whitespace-nowrap px-6 py-3 text-right">
                                    <div className="inline-flex items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleRestoreAdmin(adm.id, adm.email)}
                                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                        Restore
                                      </button>
                                      {isConfirming ? (
                                        <>
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() =>
                                              handlePermanentDeleteAdmin(adm.id, adm.email)
                                            }
                                            className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                                          >
                                            Confirm Delete
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmPermanentId(null)}
                                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                          >
                                            Cancel
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => setConfirmPermanentId(confirmKey)}
                                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                          Delete Forever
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
                    </div>
                  )}

                {((recycleFilter === 'slots' && filteredTrashedSlots.length === 0) ||
                  (recycleFilter === 'reservations' && filteredTrashedReservations.length === 0) ||
                  (recycleFilter === 'admins' && filteredTrashedAdmins.length === 0) ||
                  (recycleFilter === 'all' &&
                    filteredTrashedSlots.length === 0 &&
                    filteredTrashedReservations.length === 0 &&
                    filteredTrashedAdmins.length === 0)) && (
                  <div className="px-6 py-16 text-center text-sm text-slate-500">
                    No deleted items match the current filter.
                  </div>
                )}
              </div>
            )}
          </div>
        ) : section === 'payments' ? (
          <div>
            <div className="grid grid-cols-2 gap-4 border-b border-slate-200 bg-sky-50/40 px-6 py-4 lg:grid-cols-4">
              <div>
                <div className="text-xs font-medium text-slate-500">Collected Total</div>
                <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
                  ₱{collectedTotal.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-500">Settled online & paid cash</div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">Pending Cash at Gate</div>
                <div className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">
                  ₱{pendingCashTotal.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-500">
                  {pendingCashItems.length} awaiting collection
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">Online Payments</div>
                <div className="mt-1 font-mono text-lg font-bold text-blue-700 tabular-nums">
                  ₱{onlineTotal.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-500">
                  {onlineItems.length} GCash / card bookings
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">Cash Bookings</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  ₱{cashTotal.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-500">
                  {cashItems.length} cash reservations
                </div>
              </div>
            </div>

            {filteredPayments.length === 0 ? (
              <div className="px-6 py-16 text-center text-sm text-slate-500">
                No payment records match the current filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-sky-50/60 text-xs font-medium text-slate-600">
                      <th className="px-6 py-3">Pass ID</th>
                      <th className="px-4 py-3">Driver</th>
                      <th className="px-4 py-3">Bay & Duration</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3">Payment Status</th>
                      <th className="px-4 py-3">Booking State</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredPayments.map((res) => {
                      const statusMeta = getReservationStatusBadge(res.status);
                      const isBusy = busyId === res.id || busyId === `trash-res-${res.id}`;
                      const canMoveToBin = res.status === 'cancelled' || res.status === 'completed';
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
                            <div className="text-xs font-medium text-slate-900">{res.userName}</div>
                            <div className="text-[11px] text-slate-500">{res.vehiclePlate}</div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                            L{res.level}-{res.slotCode} · {res.durationHours}h
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                              {res.paymentMethod === 'online' ? (
                                <>
                                  <Smartphone className="h-3.5 w-3.5 text-blue-600" />
                                  {getShortPaymentLabel(res.paymentMethod, res.onlineProvider)}
                                </>
                              ) : (
                                <>
                                  <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                                  Cash
                                </>
                              )}
                            </div>
                            {(res.paymentReference || res.paymentAccount) && (
                              <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                                {[res.paymentReference, res.paymentAccount].filter(Boolean).join(' · ')}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            {res.paymentStatus === 'paid' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Paid
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                                <Clock className="h-3.5 w-3.5" />
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600">
                            {statusMeta.label}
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
                                  disabled={isBusy}
                                  onClick={() => handleReservationAction(res.id, 'mark_paid')}
                                  className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                                >
                                  Mark Paid
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleTrashReservation(res.id, 'payment')}
                                title={
                                  canMoveToBin
                                    ? `Move payment ${res.id} to Recycle Bin`
                                    : 'Complete or cancel active booking before moving to Recycle Bin'
                                }
                                aria-label={`Move payment ${res.id} to Recycle Bin`}
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-md disabled:opacity-40 ${
                                  canMoveToBin
                                    ? 'text-slate-400 hover:bg-rose-50 hover:text-rose-700'
                                    : 'text-slate-300 hover:bg-slate-100 hover:text-slate-500'
                                }`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : filteredReservations.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-slate-500">
            No facility reservations recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-sky-50/60 text-xs font-medium text-slate-600">
                  <th className="px-6 py-3">Pass ID</th>
                  <th className="px-4 py-3">Driver</th>
                  <th className="px-4 py-3">Bay</th>
                  <th className="px-4 py-3">Plate</th>
                  <th className="px-4 py-3">Arrival</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-6 py-3 text-right">Operations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredReservations.map((res) => {
                  const statusMeta = getReservationStatusBadge(res.status);
                  const StatusIcon = statusMeta.Icon;
                  const isBusy = busyId === res.id || busyId === `trash-res-${res.id}`;
                  const canMoveToBin = res.status === 'cancelled' || res.status === 'completed';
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
                        <div className="text-xs font-medium text-slate-900">{res.userName}</div>
                        <div className="text-[11px] text-slate-500">{res.userEmail}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-800">
                        L{res.level}-{res.slotCode}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-800">
                        {res.vehiclePlate}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                        {formatDateTime(res.startTime)} · {res.durationHours}h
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
                          {res.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusMeta.textClass}`}>
                          <StatusIcon className="h-3.5 w-3.5" />
                          {statusMeta.label}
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
                              disabled={isBusy}
                              onClick={() => handleReservationAction(res.id, 'mark_paid')}
                              className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                            >
                              Mark Paid
                            </button>
                          )}
                          {res.status === 'confirmed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReservationAction(res.id, 'check_in')}
                              className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                            >
                              Check In
                            </button>
                          )}
                          {(res.status === 'confirmed' || res.status === 'checked_in') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReservationAction(res.id, 'complete')}
                              className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                            >
                              Complete
                            </button>
                          )}
                          {res.status === 'confirmed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReservationAction(res.id, 'cancel')}
                              className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                            >
                              Cancel
                            </button>
                          )}
                          {canMoveToBin && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleTrashReservation(res.id)}
                              title={`Move reservation ${res.id} to Recycle Bin`}
                              aria-label={`Move reservation ${res.id} to Recycle Bin`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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

      <ReceiptModal reservation={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}