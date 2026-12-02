import { create } from 'zustand';
import { apiClient, getErrorMessage, setApiToken, setUnauthorizedHandler } from '../api/client';
import type {
  AdminDashboardResponse,
  AdminStatusResponse,
  AuthUser,
  OnlineProvider,
  ParkingOverviewResponse,
  ParkingSummary,
  PaymentMethod,
  PublicParkingSlot,
  Reservation,
  SlotOperationalStatus,
  SlotType,
} from '../types';
import type { VehicleType } from '../types';

function getDefaultArrivalInput(): string {
  const now = new Date();
  now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours(),
  )}:${pad(now.getMinutes())}`;
}

const AUTH_TOKEN_KEY = 'civicdeck_auth_token';

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

interface ParkingStoreState {
  // Auth state
  user: AuthUser | null;
  token: string | null;
  initializingAuth: boolean;
  adminStatus: AdminStatusResponse | null;

  // Parking overview state
  slots: PublicParkingSlot[];
  summary: ParkingSummary | null;
  loadingSlots: boolean;
  slotsError: string | null;

  // Selection & filter state
  selectedLevel: 1 | 2 | 3;
  selectedSlotId: string | null;
  arrivalInput: string;
  durationHours: number;

  // Driver bookings state
  myReservations: Reservation[];
  loadingBookings: boolean;
  bookingsError: string | null;

  // Admin state
  adminDashboard: AdminDashboardResponse | null;
  loadingAdmin: boolean;
  adminError: string | null;

  // Auth actions
  setAuth: (token: string, user: AuthUser) => void;
  hydrateAuth: () => Promise<void>;
  logout: () => void;
  fetchAdminStatus: () => Promise<void>;
  loginDriver: (email: string, password: string) => Promise<AuthUser>;
  registerDriver: (payload: {
    name: string;
    email: string;
    password: string;
    defaultPlate?: string;
  }) => Promise<AuthUser>;
  loginAdmin: (payload: { email?: string; password: string }) => Promise<AuthUser>;
  claimAdmin: (payload: { name: string; email: string; password: string }) => Promise<AuthUser>;

  // Parking actions
  setSelectedLevel: (level: 1 | 2 | 3) => void;
  setSelectedSlotId: (slotId: string | null) => void;
  setArrivalInput: (val: string) => void;
  setDurationHours: (hours: number) => void;
  fetchSlots: () => Promise<void>;

  // Bookings actions
  fetchMyReservations: () => Promise<void>;
  createBooking: (payload: {
    slotId: string;
    vehiclePlate: string;
    vehicleType: VehicleType;
    vehicleModel: string;
    startTime: string;
    durationHours: number;
    paymentMethod: PaymentMethod;
    onlineProvider?: OnlineProvider;
    paymentAccount?: string;
  }) => Promise<Reservation>;
  payBookingOnline: (
    reservationId: string,
    payload: { onlineProvider: OnlineProvider; paymentAccount?: string },
  ) => Promise<Reservation>;
  updateBooking: (
    reservationId: string,
    action: 'cancel' | 'extend' | 'check_in' | 'complete' | 'mark_paid',
    extraHours?: number,
  ) => Promise<void>;

  // Admin actions
  fetchAdminDashboard: () => Promise<void>;
  updateSlot: (
    slotId: string,
    payload: { operationalStatus?: SlotOperationalStatus; hourlyRate?: number; type?: SlotType },
  ) => Promise<void>;
  addSlot: (payload: {
    code: string;
    level: 1 | 2 | 3;
    zone: string;
    type: SlotType;
    hourlyRate: number;
    covered: boolean;
  }) => Promise<void>;
  removeSlot: (slotId: string) => Promise<void>;
  restoreSlot: (slotId: string) => Promise<void>;
  permanentlyDeleteSlot: (slotId: string) => Promise<void>;
  removeReservation: (reservationId: string) => Promise<void>;
  restoreReservation: (reservationId: string) => Promise<void>;
  permanentlyDeleteReservation: (reservationId: string) => Promise<void>;
  emptyRecycleBin: () => Promise<{
    deletedReservations: number;
    deletedSlots: number;
    deletedAdmins: number;
    skippedSlots: string[];
  }>;
  addAdmin: (payload: { name: string; email: string; password: string }) => Promise<void>;
  removeAdmin: (adminId: string) => Promise<void>;
  restoreAdmin: (adminId: string) => Promise<void>;
  permanentlyDeleteAdmin: (adminId: string) => Promise<void>;
}

export const useParkingStore = create<ParkingStoreState>((set, get) => ({
  user: null,
  token: null,
  initializingAuth: Boolean(readStoredToken()),
  adminStatus: null,

  slots: [],
  summary: null,
  loadingSlots: false,
  slotsError: null,

  selectedLevel: 1,
  selectedSlotId: null,
  arrivalInput: getDefaultArrivalInput(),
  durationHours: 2,

  myReservations: [],
  loadingBookings: false,
  bookingsError: null,

  adminDashboard: null,
  loadingAdmin: false,
  adminError: null,

  setAuth: (token, user) => {
    writeStoredToken(token);
    setApiToken(token);
    set({ token, user, initializingAuth: false });
  },

  hydrateAuth: async () => {
    const stored = readStoredToken();
    if (!stored) {
      set({ initializingAuth: false });
      return;
    }

    setApiToken(stored);
    try {
      const { data } = await apiClient.get<{ user: AuthUser }>('/auth/me');
      set({ token: stored, user: data.user, initializingAuth: false });
    } catch {
      writeStoredToken(null);
      setApiToken(null);
      set({ token: null, user: null, initializingAuth: false });
    }
  },

  logout: () => {
    writeStoredToken(null);
    setApiToken(null);
    set({
      token: null,
      user: null,
      initializingAuth: false,
      myReservations: [],
      adminDashboard: null,
      selectedSlotId: null,
    });
  },

  fetchAdminStatus: async () => {
    try {
      const { data } = await apiClient.get<AdminStatusResponse>('/auth/admin/status');
      set({ adminStatus: data });
    } catch {
      set({ adminStatus: { configured: false, mode: 'setup_required' } });
    }
  },

  loginDriver: async (email, password) => {
    try {
      const { data } = await apiClient.post<{ token: string; user: AuthUser }>('/auth/login', {
        email,
        password,
      });
      get().setAuth(data.token, data.user);
      return data.user;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to sign in.'));
    }
  },

  registerDriver: async (payload) => {
    try {
      const { data } = await apiClient.post<{ token: string; user: AuthUser }>(
        '/auth/register',
        payload,
      );
      get().setAuth(data.token, data.user);
      return data.user;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to create account.'));
    }
  },

  loginAdmin: async (payload) => {
    try {
      const { data } = await apiClient.post<{ token: string; user: AuthUser }>(
        '/auth/admin/login',
        payload,
      );
      get().setAuth(data.token, data.user);
      return data.user;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to sign in as admin.'));
    }
  },

  claimAdmin: async (payload) => {
    try {
      const { data } = await apiClient.post<{ token: string; user: AuthUser }>(
        '/auth/admin/claim',
        payload,
      );
      get().setAuth(data.token, data.user);
      return data.user;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to claim admin access.'));
    }
  },

  setSelectedLevel: (level) => set({ selectedLevel: level, selectedSlotId: null }),
  setSelectedSlotId: (slotId) => set({ selectedSlotId: slotId }),
  setArrivalInput: (val) => set({ arrivalInput: val }),
  setDurationHours: (hours) => set({ durationHours: hours }),

  fetchSlots: async () => {
    const { arrivalInput, durationHours } = get();
    const parsedStart = Date.parse(arrivalInput);
    const startMs = Number.isNaN(parsedStart) ? Date.now() : parsedStart;
    const endMs = startMs + durationHours * 60 * 60 * 1000;

    set({ loadingSlots: true, slotsError: null });
    try {
      const { data } = await apiClient.get<ParkingOverviewResponse>('/parking/overview', {
        params: {
          startTime: new Date(startMs).toISOString(),
          endTime: new Date(endMs).toISOString(),
        },
      });
      set({ slots: data.slots, summary: data.summary, loadingSlots: false });
    } catch (err) {
      set({
        loadingSlots: false,
        slotsError: getErrorMessage(err, 'Unable to load parking spaces.'),
      });
    }
  },

  fetchMyReservations: async () => {
    if (!get().user) return;
    set({ loadingBookings: true, bookingsError: null });
    try {
      const { data } = await apiClient.get<{ reservations: Reservation[] }>('/reservations/mine');
      set({ myReservations: data.reservations, loadingBookings: false });
    } catch (err) {
      set({
        loadingBookings: false,
        bookingsError: getErrorMessage(err, 'Unable to load bookings.'),
      });
    }
  },

  createBooking: async (payload) => {
    try {
      const { data } = await apiClient.post<{ reservation: Reservation }>('/reservations', payload);
      await get().fetchSlots();
      return data.reservation;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to reserve parking bay.'));
    }
  },

  payBookingOnline: async (reservationId, payload) => {
    try {
      const { data } = await apiClient.patch<{ reservation: Reservation }>(
        `/reservations/${encodeURIComponent(reservationId)}`,
        {
          action: 'pay_online',
          onlineProvider: payload.onlineProvider,
          paymentAccount: payload.paymentAccount,
        },
      );
      await Promise.all([get().fetchSlots(), get().fetchMyReservations()]);
      if (get().user?.role === 'admin') {
        await get().fetchAdminDashboard();
      }
      return data.reservation;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to complete online payment.'));
    }
  },

  updateBooking: async (reservationId, action, extraHours) => {
    try {
      await apiClient.patch(`/reservations/${encodeURIComponent(reservationId)}`, {
        action,
        extraHours,
      });
      await Promise.all([get().fetchSlots(), get().fetchMyReservations()]);
      if (get().user?.role === 'admin') {
        await get().fetchAdminDashboard();
      }
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to update reservation.'));
    }
  },

  fetchAdminDashboard: async () => {
    if (get().user?.role !== 'admin') return;
    set({ loadingAdmin: true, adminError: null });
    try {
      const { data } = await apiClient.get<AdminDashboardResponse>('/admin/dashboard');
      set({ adminDashboard: data, loadingAdmin: false });
    } catch (err) {
      set({
        loadingAdmin: false,
        adminError: getErrorMessage(err, 'Unable to load admin dashboard.'),
      });
    }
  },

  updateSlot: async (slotId, payload) => {
    try {
      await apiClient.patch(`/admin/slots/${encodeURIComponent(slotId)}`, payload);
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to update parking bay.'));
    }
  },

  addSlot: async (payload) => {
    try {
      await apiClient.post('/admin/slots', payload);
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to add parking bay.'));
    }
  },

  removeSlot: async (slotId) => {
    try {
      await apiClient.delete(`/admin/slots/${encodeURIComponent(slotId)}`);
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to move parking bay to Recycle Bin.'));
    }
  },

  restoreSlot: async (slotId) => {
    try {
      await apiClient.post(`/admin/slots/${encodeURIComponent(slotId)}/restore`);
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to restore parking bay.'));
    }
  },

  permanentlyDeleteSlot: async (slotId) => {
    try {
      await apiClient.delete(`/admin/slots/${encodeURIComponent(slotId)}/permanent`);
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to permanently delete parking bay.'));
    }
  },

  removeReservation: async (reservationId) => {
    try {
      await apiClient.delete(`/admin/reservations/${encodeURIComponent(reservationId)}`);
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to move reservation to Recycle Bin.'));
    }
  },

  restoreReservation: async (reservationId) => {
    try {
      await apiClient.post(`/admin/reservations/${encodeURIComponent(reservationId)}/restore`);
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to restore reservation.'));
    }
  },

  permanentlyDeleteReservation: async (reservationId) => {
    try {
      await apiClient.delete(`/admin/reservations/${encodeURIComponent(reservationId)}/permanent`);
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to permanently delete reservation.'));
    }
  },

  emptyRecycleBin: async () => {
    try {
      const { data } = await apiClient.delete<{
        deletedReservations: number;
        deletedSlots: number;
        deletedAdmins: number;
        skippedSlots: string[];
      }>('/admin/recycle-bin');
      await Promise.all([get().fetchAdminDashboard(), get().fetchSlots()]);
      return data;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to empty Recycle Bin.'));
    }
  },

  addAdmin: async (payload) => {
    try {
      await apiClient.post('/admin/admins', payload);
      await get().fetchAdminDashboard();
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to add administrator account.'));
    }
  },

  removeAdmin: async (adminId) => {
    try {
      await apiClient.delete(`/admin/admins/${encodeURIComponent(adminId)}`);
      await get().fetchAdminDashboard();
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to move administrator account to Recycle Bin.'));
    }
  },

  restoreAdmin: async (adminId) => {
    try {
      await apiClient.post(`/admin/admins/${encodeURIComponent(adminId)}/restore`);
      await get().fetchAdminDashboard();
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to restore administrator account.'));
    }
  },

  permanentlyDeleteAdmin: async (adminId) => {
    try {
      await apiClient.delete(`/admin/admins/${encodeURIComponent(adminId)}/permanent`);
      await get().fetchAdminDashboard();
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Unable to permanently delete administrator account.'));
    }
  },
}));

setUnauthorizedHandler(() => {
  useParkingStore.getState().logout();
});