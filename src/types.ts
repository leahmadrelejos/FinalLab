export type SlotType =
  | 'standard'
  | 'sedan'
  | 'suv'
  | 'compact'
  | 'mpv'
  | 'motorcycle'
  | 'ev';

export type SlotOperationalStatus = 'available' | 'occupied' | 'maintenance';

export type EffectiveSlotStatus = 'available' | 'reserved' | 'occupied' | 'maintenance';

export interface ParkingSlot {
  id: string;
  code: string;
  level: 1 | 2 | 3;
  levelName: string;
  zone: string;
  type: SlotType;
  hourlyRate: number;
  covered: boolean;
  powerKw?: number;
  operationalStatus: SlotOperationalStatus;
  notes?: string;
  deletedAt?: string;
}

export interface PublicParkingSlot extends ParkingSlot {
  effectiveStatus: EffectiveSlotStatus;
  reservedUntil: string | null;
}

export type ReservationStatus = 'confirmed' | 'checked_in' | 'completed' | 'cancelled';

export type PaymentMethod = 'cash' | 'online';

export type OnlineProvider = 'gcash' | 'maya' | 'card' | 'qrph';

export type PaymentStatus = 'pending' | 'paid';

export type VehicleType = 'sedan' | 'suv' | 'hatchback' | 'mpv' | 'motorcycle' | 'ev';

export interface Reservation {
  id: string;
  slotId: string;
  slotCode: string;
  level: 1 | 2 | 3;
  userId: string;
  userName: string;
  userEmail: string;
  vehiclePlate: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  hourlyRate: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  onlineProvider?: OnlineProvider;
  paymentReference?: string;
  paymentAccount?: string;
  paymentStatus: PaymentStatus;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  defaultPlate?: string;
}

export interface ParkingSummary {
  total: number;
  available: number;
  reserved: number;
  occupied: number;
  maintenance: number;
  evAvailable: number;
  motorcycleAvailable: number;
  minRate: number;
  maxRate: number;
}

export interface ParkingOverviewResponse {
  slots: PublicParkingSlot[];
  summary: ParkingSummary;
  window: {
    startTime: string;
    endTime: string;
  };
}

export interface AdminStatusResponse {
  configured: boolean;
  mode: 'passcode' | 'claimed' | 'setup_required';
}

export interface AdminAccount {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  deletedAt?: string;
}

export interface AdminDashboardResponse {
  slots: PublicParkingSlot[];
  reservations: Reservation[];
  admins: AdminAccount[];
  recycleBin: {
    slots: ParkingSlot[];
    reservations: Reservation[];
    admins: AdminAccount[];
  };
  metrics: {
    totalRevenue: number;
    occupancyRate: number;
    activeReservations: number;
    maintenanceCount: number;
    totalBays: number;
    availableBays: number;
  };
}