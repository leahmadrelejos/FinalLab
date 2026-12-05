import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  clearAllDeletedAdmins,
  clearAllDeletedReservations,
  deleteAdminCredentialById,
  deleteSlotById,
  deleteTrashedReservationsForSlot,
  findAdminByEmail,
  findOverlappingReservation,
  findUserByEmail,
  getActiveReservations,
  getAdminById,
  getAllAdmins,
  getAllReservations,
  getAllSlots,
  getDeletedAdmins,
  getDeletedReservations,
  getDeletedSlots,
  getReservationById,
  getReservationsByUser,
  getSlotById,
  hasActiveReservationForSlot,
  hasAnyAdminCredential,
  hasAnyReservationForSlot,
  initDatabase,
  insertAdminCredential,
  insertReservation,
  insertSlot,
  insertUser,
  permanentlyDeleteReservationById,
  restoreAdminCredentialById,
  restoreReservationById,
  restoreSlotById,
  runInTransaction,
  softDeleteAdminCredentialById,
  softDeleteReservationById,
  softDeleteSlotById,
  updateReservationRow,
  updateSlotFields,
} from './db/database.ts';
import type {
  AdminStatusResponse,
  AuthUser,
  EffectiveSlotStatus,
  OnlineProvider,
  ParkingSlot,
  PaymentMethod,
  PublicParkingSlot,
  Reservation,
  SlotOperationalStatus,
  SlotType,
  UserRole,
  VehicleType,
} from './src/types.ts';

dotenv.config({ override: true });

interface SessionTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  defaultPlate?: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const LEVEL_NAMES: Record<1 | 2 | 3, string> = {
  1: 'Level 1 · Street Access',
  2: 'Level 2 · Covered Deck',
  3: 'Level 3 · EV & Rooftop',
};

const VALID_SLOT_TYPES: ReadonlySet<SlotType> = new Set([
  'standard',
  'sedan',
  'suv',
  'compact',
  'mpv',
  'motorcycle',
  'ev',
]);
const VALID_OPERATIONAL_STATUSES: ReadonlySet<SlotOperationalStatus> = new Set([
  'available',
  'occupied',
  'maintenance',
]);
const VALID_ONLINE_PROVIDERS: ReadonlySet<OnlineProvider> = new Set([
  'gcash',
  'maya',
  'card',
  'qrph',
]);
const VALID_VEHICLE_TYPES: ReadonlySet<VehicleType> = new Set([
  'sedan',
  'suv',
  'hatchback',
  'mpv',
  'motorcycle',
  'ev',
]);

function sanitizePaymentAccount(provider: OnlineProvider, raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const digits = trimmed.replace(/\D/g, '');
  if (provider === 'card' || provider === 'gcash' || provider === 'maya') {
    if (digits.length >= 4) {
      return `•••• ${digits.slice(-4)}`;
    }
  }
  return trimmed.slice(0, 32);
}

function generatePaymentReference(provider: OnlineProvider): string {
  const prefixMap: Record<OnlineProvider, string> = {
    gcash: 'GC',
    maya: 'MY',
    card: 'CD',
    qrph: 'QR',
  };
  return `PAY-${prefixMap[provider]}-${crypto.randomInt(100000, 999999)}`;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signToken(user: AuthUser): string {
  const now = Date.now();
  const payload: SessionTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    defaultPlate: user.defaultPlate,
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyToken(token: string): AuthUser | null {
  const segments = token.split('.');
  if (segments.length !== 2) return null;
  const [encodedPayload, providedSig] = segments;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const bufProvided = Buffer.from(providedSig, 'utf8');
  const bufExpected = Buffer.from(expectedSig, 'utf8');
  if (bufProvided.length !== bufExpected.length || !crypto.timingSafeEqual(bufProvided, bufExpected)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as SessionTokenPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    if (parsed.role !== 'user' && parsed.role !== 'admin') {
      return null;
    }
    return {
      id: parsed.sub,
      email: parsed.email,
      name: parsed.name,
      role: parsed.role,
      defaultPlate: parsed.defaultPlate,
    };
  } catch {
    return null;
  }
}

function extractBearerUser(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;
  return verifyToken(token);
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges are required for this action.' });
    return;
  }
  req.user = user;
  next();
}

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 120) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return trimmed;
}

function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 80) return null;
  return trimmed;
}

function normalizePlate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  if (normalized.length < 2 || normalized.length > 16) return null;
  if (!/^[A-Z0-9 -]+$/.test(normalized)) return null;
  return normalized;
}

function rangesOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA;
}

async function computePublicSlots(
  windowStartMs: number,
  windowEndMs: number,
): Promise<PublicParkingSlot[]> {
  const [slots, activeReservations] = await Promise.all([getAllSlots(), getActiveReservations()]);

  return slots.map((slot) => {
    if (slot.operationalStatus === 'maintenance') {
      return { ...slot, effectiveStatus: 'maintenance', reservedUntil: null };
    }
    if (slot.operationalStatus === 'occupied') {
      return { ...slot, effectiveStatus: 'occupied', reservedUntil: null };
    }

    const overlapping = activeReservations.find((r) => {
      if (r.slotId !== slot.id) return false;
      return rangesOverlap(
        windowStartMs,
        windowEndMs,
        Date.parse(r.startTime),
        Date.parse(r.endTime),
      );
    });

    if (overlapping) {
      const effectiveStatus: EffectiveSlotStatus =
        overlapping.status === 'checked_in' ? 'occupied' : 'reserved';
      return {
        ...slot,
        effectiveStatus,
        reservedUntil: overlapping.endTime,
      };
    }

    return {
      ...slot,
      effectiveStatus: 'available',
      reservedUntil: null,
    };
  });
}

function getEnvAdminPasscode(): string | null {
  const raw = process.env.ADMIN_PASSCODE;
  if (!raw || raw.trim().length === 0) return null;
  return raw.trim();
}


async function startServer(): Promise<void> {
  await initDatabase();

  const app = express();

  // CORS: Allow the deployed Vercel frontend
  const allowedOrigins = new Set([
    'https://final-lab-iwdm.vercel.app',
  ]);

  app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PATCH, DELETE, OPTIONS',
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization',
      );
    }

    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }

    next();
  });

  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });


  // --- Auth Routes ---
  app.get('/api/auth/admin/status', async (_req, res) => {
    try {
      const envPasscode = getEnvAdminPasscode();
      const hasAdmin = await hasAnyAdminCredential();
      const response: AdminStatusResponse = envPasscode
        ? { configured: true, mode: 'passcode' }
        : hasAdmin
          ? { configured: true, mode: 'claimed' }
          : { configured: false, mode: 'setup_required' };
      res.json(response);
    } catch {
      res.status(500).json({ error: 'Unable to check admin status.' });
    }
  });

  app.post('/api/auth/admin/claim', async (req, res) => {
    if (getEnvAdminPasscode()) {
      res.status(403).json({
        error: 'Admin access is configured via server passcode. Please use the Admin Sign In form.',
      });
      return;
    }

    const name = normalizeName(req.body?.name);
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name) {
      res.status(400).json({ error: 'Please enter an admin name (2–80 characters).' });
      return;
    }
    if (!email) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
      return;
    }

    try {
      const result = await runInTransaction(async () => {
        if (await hasAnyAdminCredential()) {
          return { conflict: true as const };
        }
        const admin = {
          id: `adm-${crypto.randomUUID().slice(0, 8)}`,
          name,
          email,
          passwordHash: hashPassword(password),
          createdAt: new Date().toISOString(),
        };
        await insertAdminCredential(admin);
        const user: AuthUser = {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: 'admin',
        };
        return { conflict: false as const, user };
      });

      if (result.conflict) {
        res.status(403).json({ error: 'Admin access has already been claimed. Please sign in.' });
        return;
      }

      res.status(201).json({ token: signToken(result.user), user: result.user });
    } catch {
      res.status(500).json({ error: 'Unable to complete admin setup.' });
    }
  });

  app.post('/api/auth/admin/login', async (req, res) => {
    const envPasscode = getEnvAdminPasscode();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const emailInput =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!password) {
      res.status(400).json({ error: 'Password or passcode is required.' });
      return;
    }

    if (envPasscode) {
      if (!constantTimeStringEqual(password, envPasscode)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
      const user: AuthUser = {
        id: 'admin-env',
        name: 'Facility Admin',
        email:
          emailInput && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput)
            ? emailInput
            : 'admin@civicdeck.local',
        role: 'admin',
      };
      res.json({ token: signToken(user), user });
      return;
    }

    try {
      if (!(await hasAnyAdminCredential())) {
        res
          .status(400)
          .json({ error: 'Admin access has not been claimed yet. Complete first-run setup first.' });
        return;
      }

      const adminRow = emailInput ? await findAdminByEmail(emailInput) : null;
      if (!adminRow || !verifyPassword(password, adminRow.passwordHash)) {
        res.status(401).json({ error: 'Invalid admin email or password.' });
        return;
      }

      const user: AuthUser = {
        id: adminRow.id,
        name: adminRow.name,
        email: adminRow.email,
        role: 'admin',
      };
      res.json({ token: signToken(user), user });
    } catch {
      res.status(500).json({ error: 'Unable to sign in as admin.' });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    const name = normalizeName(req.body?.name);
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawPlate = req.body?.defaultPlate;
    const defaultPlate =
      typeof rawPlate === 'string' && rawPlate.trim().length > 0
        ? normalizePlate(rawPlate)
        : undefined;

    if (!name) {
      res.status(400).json({ error: 'Please enter your full name (2–80 characters).' });
      return;
    }
    if (!email) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (typeof rawPlate === 'string' && rawPlate.trim().length > 0 && !defaultPlate) {
      res
        .status(400)
        .json({ error: 'Vehicle plate must be 2–16 letters, numbers, spaces, or hyphens.' });
      return;
    }

    try {
      const outcome = await runInTransaction(async () => {
        if (await findUserByEmail(email)) {
          return { duplicate: true as const };
        }
        const created = {
          id: `usr-${crypto.randomUUID().slice(0, 8)}`,
          name,
          email,
          passwordHash: hashPassword(password),
          defaultPlate: defaultPlate ?? undefined,
          createdAt: new Date().toISOString(),
        };
        await insertUser(created);
        const user: AuthUser = {
          id: created.id,
          name: created.name,
          email: created.email,
          role: 'user',
          defaultPlate: created.defaultPlate,
        };
        return { duplicate: false as const, user };
      });

      if (outcome.duplicate) {
        res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
        return;
      }

      res.status(201).json({ token: signToken(outcome.user), user: outcome.user });
    } catch {
      res.status(500).json({ error: 'Unable to create driver account.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    try {
      const record = await findUserByEmail(email);
      if (!record || !verifyPassword(password, record.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const user: AuthUser = {
        id: record.id,
        name: record.name,
        email: record.email,
        role: 'user',
        defaultPlate: record.defaultPlate,
      };
      res.json({ token: signToken(user), user });
    } catch {
      res.status(500).json({ error: 'Unable to sign in.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // --- Public Parking Availability Route ---
  app.get('/api/parking/overview', async (req, res) => {
    const now = Date.now();
    const startRaw = typeof req.query.startTime === 'string' ? Date.parse(req.query.startTime) : now;
    const endRaw =
      typeof req.query.endTime === 'string'
        ? Date.parse(req.query.endTime)
        : startRaw + 2 * 60 * 60 * 1000;

    if (Number.isNaN(startRaw) || Number.isNaN(endRaw) || endRaw <= startRaw) {
      res.status(400).json({ error: 'Invalid startTime or endTime window.' });
      return;
    }

    try {
      const slots = await computePublicSlots(startRaw, endRaw);
      const rates = slots.map((s) => s.hourlyRate);
      const summary = {
        total: slots.length,
        available: slots.filter((s) => s.effectiveStatus === 'available').length,
        reserved: slots.filter((s) => s.effectiveStatus === 'reserved').length,
        occupied: slots.filter((s) => s.effectiveStatus === 'occupied').length,
        maintenance: slots.filter((s) => s.effectiveStatus === 'maintenance').length,
        evAvailable: slots.filter((s) => s.type === 'ev' && s.effectiveStatus === 'available').length,
        motorcycleAvailable: slots.filter(
          (s) => s.type === 'motorcycle' && s.effectiveStatus === 'available',
        ).length,
        minRate: rates.length > 0 ? Math.min(...rates) : 0,
        maxRate: rates.length > 0 ? Math.max(...rates) : 0,
      };

      res.json({
        slots,
        summary,
        window: {
          startTime: new Date(startRaw).toISOString(),
          endTime: new Date(endRaw).toISOString(),
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to load parking overview.' });
    }
  });

  // --- Driver Reservations Routes ---
  app.get('/api/reservations/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const reservations = await getReservationsByUser(req.user!.id);
      res.json({ reservations });
    } catch {
      res.status(500).json({ error: 'Unable to load your reservations.' });
    }
  });

  app.post('/api/reservations', requireAuth, async (req: AuthenticatedRequest, res) => {
    const slotId = typeof req.body?.slotId === 'string' ? req.body.slotId.trim() : '';
    const vehiclePlate = normalizePlate(req.body?.vehiclePlate);
    const vehicleTypeRaw = req.body?.vehicleType;
    const vehicleType: VehicleType =
      typeof vehicleTypeRaw === 'string' && VALID_VEHICLE_TYPES.has(vehicleTypeRaw as VehicleType)
        ? (vehicleTypeRaw as VehicleType)
        : 'sedan';
    const vehicleModelRaw =
      typeof req.body?.vehicleModel === 'string' ? req.body.vehicleModel.trim().slice(0, 60) : '';
    const startTimeRaw = typeof req.body?.startTime === 'string' ? req.body.startTime : '';
    const durationHours = Number(req.body?.durationHours);
    const paymentMethodRaw = req.body?.paymentMethod;
    const onlineProviderRaw = req.body?.onlineProvider;

    if (
      vehicleTypeRaw !== undefined &&
      (typeof vehicleTypeRaw !== 'string' || !VALID_VEHICLE_TYPES.has(vehicleTypeRaw as VehicleType))
    ) {
      res.status(400).json({ error: 'Please select a valid vehicle type.' });
      return;
    }

    if (paymentMethodRaw !== 'cash' && paymentMethodRaw !== 'online') {
      res.status(400).json({ error: 'Please select a payment method (cash or online).' });
      return;
    }
    const paymentMethod: PaymentMethod = paymentMethodRaw;

    let onlineProvider: OnlineProvider | undefined;
    let paymentAccount: string | undefined;
    if (paymentMethod === 'online') {
      const candidate =
        typeof onlineProviderRaw === 'string' ? (onlineProviderRaw as OnlineProvider) : 'gcash';
      if (!VALID_ONLINE_PROVIDERS.has(candidate)) {
        res.status(400).json({ error: 'Please select a valid online payment method.' });
        return;
      }
      onlineProvider = candidate;
      paymentAccount = sanitizePaymentAccount(onlineProvider, req.body?.paymentAccount);
    }

    if (!slotId) {
      res.status(400).json({ error: 'Please select a valid parking bay.' });
      return;
    }
    if (!vehiclePlate) {
      res.status(400).json({ error: 'License plate is required (2–16 letters, numbers, or hyphens).' });
      return;
    }
    const startMs = Date.parse(startTimeRaw);
    if (Number.isNaN(startMs)) {
      res.status(400).json({ error: 'Please choose a valid arrival date and time.' });
      return;
    }
    if (startMs < Date.now() - 15 * 60 * 1000) {
      res.status(400).json({ error: 'Arrival time cannot be more than 15 minutes in the past.' });
      return;
    }
    if (!Number.isFinite(durationHours) || durationHours < 1 || durationHours > 24) {
      res.status(400).json({ error: 'Duration must be between 1 and 24 hours.' });
      return;
    }

    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(startMs + durationHours * 60 * 60 * 1000).toISOString();

    try {
      const outcome = await runInTransaction(async () => {
        const slot = await getSlotById(slotId);
        if (!slot) {
          return { status: 404 as const, error: 'Selected parking bay was not found.' };
        }
        if (slot.operationalStatus !== 'available') {
          return {
            status: 409 as const,
            error: `Bay ${slot.code} is currently marked ${slot.operationalStatus} and cannot be reserved.`,
          };
        }

        const expectedVehicleMap: Record<SlotType, { type: VehicleType; label: string }> = {
          standard: { type: 'sedan', label: 'Sedan' },
          sedan: { type: 'sedan', label: 'Sedan' },
          suv: { type: 'suv', label: 'SUV / Pickup' },
          compact: { type: 'hatchback', label: 'Hatchback / Compact' },
          mpv: { type: 'mpv', label: 'Van / MPV' },
          motorcycle: { type: 'motorcycle', label: 'Motorcycle' },
          ev: { type: 'ev', label: 'Electric Vehicle' },
        };
        const expectedVehicle = expectedVehicleMap[slot.type];
        if (vehicleType !== expectedVehicle.type) {
          return {
            status: 400 as const,
            error: `Vehicle type mismatch: Bay ${slot.code} is designated for ${expectedVehicle.label} vehicles only.`,
          };
        }

        const conflict = await findOverlappingReservation(slot.id, startIso, endIso);
        if (conflict) {
          return {
            status: 409 as const,
            error: `Bay ${slot.code} is already booked for that time window. Please choose another bay or time.`,
          };
        }

        const nowIso = new Date().toISOString();
        const totalAmount = Number((slot.hourlyRate * durationHours).toFixed(2));
        const reservation: Reservation = {
          id: `RES-${crypto.randomInt(100000, 999999)}`,
          slotId: slot.id,
          slotCode: slot.code,
          level: slot.level,
          userId: req.user!.id,
          userName: req.user!.name,
          userEmail: req.user!.email,
          vehiclePlate,
          vehicleType,
          vehicleModel: vehicleModelRaw || 'Standard Vehicle',
          startTime: startIso,
          endTime: endIso,
          durationHours,
          hourlyRate: slot.hourlyRate,
          totalAmount,
          paymentMethod,
          onlineProvider,
          paymentReference: onlineProvider ? generatePaymentReference(onlineProvider) : undefined,
          paymentAccount,
          paymentStatus: paymentMethod === 'online' ? 'paid' : 'pending',
          status: 'confirmed',
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        await insertReservation(reservation);
        return { status: 201 as const, reservation };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      res.status(201).json({ reservation: outcome.reservation });
    } catch {
      res.status(500).json({ error: 'Unable to save reservation.' });
    }
  });

  app.patch('/api/reservations/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const reservationId = String(req.params.id);
    const action = typeof req.body?.action === 'string' ? req.body.action : '';

    if (!['cancel', 'extend', 'check_in', 'complete', 'mark_paid', 'pay_online'].includes(action)) {
      res.status(400).json({ error: 'Unsupported reservation action.' });
      return;
    }

    try {
      const outcome = await runInTransaction(async () => {
        const reservation = await getReservationById(reservationId);
        if (!reservation) {
          return { status: 404 as const, error: 'Reservation not found.' };
        }

        const isOwner = reservation.userId === req.user!.id;
        const isAdmin = req.user!.role === 'admin';
        if (!isOwner && !isAdmin) {
          return { status: 403 as const, error: 'You do not have permission to modify this reservation.' };
        }

        const nowIso = new Date().toISOString();

        if (action === 'pay_online') {
          if (reservation.status === 'cancelled') {
            return { status: 409 as const, error: 'Cancelled reservations cannot be paid.' };
          }
          if (reservation.paymentStatus === 'paid') {
            return { status: 409 as const, error: 'This reservation is already paid.' };
          }
          const providerRaw = req.body?.onlineProvider as OnlineProvider;
          if (!VALID_ONLINE_PROVIDERS.has(providerRaw)) {
            return { status: 400 as const, error: 'Please select a valid online payment method.' };
          }
          const accountLabel = sanitizePaymentAccount(providerRaw, req.body?.paymentAccount);
          const updated = await updateReservationRow(reservation.id, {
            paymentMethod: 'online',
            onlineProvider: providerRaw,
            paymentAccount: accountLabel ?? null,
            paymentReference: generatePaymentReference(providerRaw),
            paymentStatus: 'paid',
            updatedAt: nowIso,
          });
          return { status: 200 as const, reservation: updated! };
        }

        if (action === 'mark_paid') {
          if (!isAdmin) {
            return { status: 403 as const, error: 'Only facility admins can mark a payment as paid.' };
          }
          if (reservation.status === 'cancelled') {
            return { status: 409 as const, error: 'Cannot mark a cancelled reservation as paid.' };
          }
          const updated = await updateReservationRow(reservation.id, {
            paymentStatus: 'paid',
            updatedAt: nowIso,
          });
          return { status: 200 as const, reservation: updated! };
        }

        if (action === 'cancel') {
          if (reservation.status !== 'confirmed') {
            return {
              status: 409 as const,
              error: 'Only confirmed reservations that have not checked in can be cancelled.',
            };
          }
          const updated = await updateReservationRow(reservation.id, {
            status: 'cancelled',
            updatedAt: nowIso,
          });
          return { status: 200 as const, reservation: updated! };
        }

        if (action === 'check_in') {
          if (reservation.status !== 'confirmed') {
            return { status: 409 as const, error: 'Reservation must be in confirmed state to check in.' };
          }
          const updated = await updateReservationRow(reservation.id, {
            status: 'checked_in',
            updatedAt: nowIso,
          });
          return { status: 200 as const, reservation: updated! };
        }

        if (action === 'complete') {
          if (!isAdmin) {
            return { status: 403 as const, error: 'Only facility admins can complete a reservation.' };
          }
          if (reservation.status !== 'confirmed' && reservation.status !== 'checked_in') {
            return { status: 409 as const, error: 'Reservation is already closed.' };
          }
          const updated = await updateReservationRow(reservation.id, {
            status: 'completed',
            paymentStatus: 'paid',
            updatedAt: nowIso,
          });
          return { status: 200 as const, reservation: updated! };
        }

        if (reservation.status !== 'confirmed' && reservation.status !== 'checked_in') {
          return { status: 409 as const, error: 'Only active reservations can be extended.' };
        }

        const extraHours = Number(req.body?.extraHours ?? 1);
        if (!Number.isFinite(extraHours) || extraHours < 1 || extraHours > 4) {
          return { status: 400 as const, error: 'Extension must be between 1 and 4 hours.' };
        }

        const currentEndMs = Date.parse(reservation.endTime);
        const newEndIso = new Date(currentEndMs + extraHours * 60 * 60 * 1000).toISOString();
        const conflict = await findOverlappingReservation(
          reservation.slotId,
          reservation.endTime,
          newEndIso,
          reservation.id,
        );
        if (conflict) {
          return {
            status: 409 as const,
            error: 'Cannot extend: another driver has reserved this bay immediately after your window.',
          };
        }

        const nextDuration = reservation.durationHours + extraHours;
        const nextTotal = Number((nextDuration * reservation.hourlyRate).toFixed(2));
        const updated = await updateReservationRow(reservation.id, {
          endTime: newEndIso,
          durationHours: nextDuration,
          totalAmount: nextTotal,
          updatedAt: nowIso,
        });
        return { status: 200 as const, reservation: updated! };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ reservation: outcome.reservation });
    } catch {
      res.status(500).json({ error: 'Unable to update reservation.' });
    }
  });

  // --- Admin Console Routes ---
  app.get('/api/admin/dashboard', requireAdmin, async (_req, res) => {
    try {
      const now = Date.now();
      const [slots, reservations, deletedSlots, deletedReservations, deletedAdmins, admins] =
        await Promise.all([
          computePublicSlots(now, now + 60 * 60 * 1000),
          getAllReservations(),
          getDeletedSlots(),
          getDeletedReservations(),
          getDeletedAdmins(),
          getAllAdmins(),
        ]);

      const nonCancelled = reservations.filter((r) => r.status !== 'cancelled');
      const totalRevenue = Number(nonCancelled.reduce((sum, r) => sum + r.totalAmount, 0).toFixed(2));
      const activeReservations = reservations.filter(
        (r) => r.status === 'confirmed' || r.status === 'checked_in',
      ).length;
      const maintenanceCount = slots.filter((s) => s.effectiveStatus === 'maintenance').length;
      const availableBays = slots.filter((s) => s.effectiveStatus === 'available').length;
      const occupiedOrReserved = slots.filter(
        (s) => s.effectiveStatus === 'occupied' || s.effectiveStatus === 'reserved',
      ).length;
      const occupancyRate =
        slots.length > 0 ? Math.round((occupiedOrReserved / slots.length) * 100) : 0;

      res.json({
        slots,
        reservations,
        admins,
        recycleBin: {
          slots: deletedSlots,
          reservations: deletedReservations,
          admins: deletedAdmins,
        },
        metrics: {
          totalRevenue,
          occupancyRate,
          activeReservations,
          maintenanceCount,
          totalBays: slots.length,
          availableBays,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to load admin dashboard.' });
    }
  });

  app.post('/api/admin/admins', requireAdmin, async (req, res) => {
    const name = normalizeName(req.body?.name);
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name) {
      res.status(400).json({ error: 'Please enter an admin name (2–80 characters).' });
      return;
    }
    if (!email) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
      return;
    }

    try {
      const outcome = await runInTransaction(async () => {
        const existing = await findAdminByEmail(email, true);
        if (existing) {
          return {
            conflict: true as const,
            error: existing.deletedAt
              ? 'An administrator account with this email is in the Recycle Bin. Restore or permanently delete it first.'
              : 'An administrator account with this email already exists.',
          };
        }
        const admin = {
          id: `adm-${crypto.randomUUID().slice(0, 8)}`,
          name,
          email,
          passwordHash: hashPassword(password),
          createdAt: new Date().toISOString(),
        };
        await insertAdminCredential(admin);
        return {
          conflict: false as const,
          admin: {
            id: admin.id,
            name: admin.name,
            email: admin.email,
            createdAt: admin.createdAt,
          },
        };
      });

      if (outcome.conflict) {
        res.status(409).json({ error: outcome.error });
        return;
      }

      res.status(201).json({ admin: outcome.admin });
    } catch {
      res.status(500).json({ error: 'Unable to create administrator account.' });
    }
  });

  app.delete('/api/admin/admins/:adminId', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const adminId = String(req.params.adminId);
    if (adminId === req.user?.id) {
      res
        .status(409)
        .json({ error: 'You cannot move your currently active administrator account to the Recycle Bin.' });
      return;
    }

    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getAdminById(adminId);
        if (!existing) {
          return { status: 404 as const, error: 'Administrator account not found.' };
        }
        const allAdmins = await getAllAdmins();
        if (allAdmins.length <= 1 && !getEnvAdminPasscode()) {
          return { status: 409 as const, error: 'At least one administrator account must remain active.' };
        }
        await softDeleteAdminCredentialById(adminId, new Date().toISOString());
        return { status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to move administrator account to Recycle Bin.' });
    }
  });

  app.post('/api/admin/admins/:adminId/restore', requireAdmin, async (req, res) => {
    const adminId = String(req.params.adminId);
    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getAdminById(adminId, true);
        if (!existing || !existing.deletedAt) {
          return { status: 404 as const, error: 'Administrator account not found in Recycle Bin.' };
        }
        await restoreAdminCredentialById(adminId);
        const restored = (await getAdminById(adminId))!;
        return {
          status: 200 as const,
          admin: {
            id: restored.id,
            name: restored.name,
            email: restored.email,
            createdAt: restored.createdAt,
          },
        };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ admin: outcome.admin });
    } catch {
      res.status(500).json({ error: 'Unable to restore administrator account.' });
    }
  });

  app.delete('/api/admin/admins/:adminId/permanent', requireAdmin, async (req, res) => {
    const adminId = String(req.params.adminId);
    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getAdminById(adminId, true);
        if (!existing || !existing.deletedAt) {
          return { status: 404 as const, error: 'Administrator account not found in Recycle Bin.' };
        }
        await deleteAdminCredentialById(adminId);
        return { status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to permanently delete administrator account.' });
    }
  });

  app.patch('/api/admin/slots/:slotId', requireAdmin, async (req, res) => {
    const slotId = String(req.params.slotId);
    const operationalStatus = req.body?.operationalStatus as SlotOperationalStatus | undefined;
    const hourlyRateRaw = req.body?.hourlyRate;
    const typeRaw = req.body?.type as SlotType | undefined;
    const notesRaw = req.body?.notes;

    if (operationalStatus !== undefined && !VALID_OPERATIONAL_STATUSES.has(operationalStatus)) {
      res.status(400).json({ error: 'Invalid operational status.' });
      return;
    }
    if (typeRaw !== undefined && !VALID_SLOT_TYPES.has(typeRaw)) {
      res.status(400).json({ error: 'Invalid bay type.' });
      return;
    }
    if (hourlyRateRaw !== undefined) {
      const rate = Number(hourlyRateRaw);
      if (!Number.isFinite(rate) || rate < 0.5 || rate > 100) {
        res.status(400).json({ error: 'Hourly rate must be between ₱0.50 and ₱100.00.' });
        return;
      }
    }

    try {
      const updated = await updateSlotFields(slotId, {
        operationalStatus,
        hourlyRate: hourlyRateRaw !== undefined ? Number(Number(hourlyRateRaw).toFixed(2)) : undefined,
        type: typeRaw,
        powerKw: typeRaw !== undefined ? (typeRaw === 'ev' ? 22 : null) : undefined,
        notes: typeof notesRaw === 'string' ? notesRaw.trim().slice(0, 120) || null : undefined,
      });

      if (!updated) {
        res.status(404).json({ error: 'Parking bay not found.' });
        return;
      }
      res.json({ slot: updated });
    } catch {
      res.status(500).json({ error: 'Unable to update bay configuration.' });
    }
  });

  app.post('/api/admin/slots', requireAdmin, async (req, res) => {
    const codeRaw = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const levelRaw = Number(req.body?.level);
    const zoneRaw = typeof req.body?.zone === 'string' ? req.body.zone.trim() : 'Row A';
    const typeRaw = req.body?.type as SlotType;
    const hourlyRate = Number(req.body?.hourlyRate);
    const covered = Boolean(req.body?.covered);
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 120) : undefined;

    if (!/^[A-Z0-9]{2,6}$/.test(codeRaw)) {
      res.status(400).json({ error: 'Bay code must be 2–6 alphanumeric characters (e.g., C01).' });
      return;
    }
    if (levelRaw !== 1 && levelRaw !== 2 && levelRaw !== 3) {
      res.status(400).json({ error: 'Level must be 1, 2, or 3.' });
      return;
    }
    if (!VALID_SLOT_TYPES.has(typeRaw)) {
      res.status(400).json({ error: 'Invalid bay type.' });
      return;
    }
    if (!Number.isFinite(hourlyRate) || hourlyRate < 0.5 || hourlyRate > 100) {
      res.status(400).json({ error: 'Hourly rate must be between ₱0.50 and ₱100.00.' });
      return;
    }

    const level = levelRaw as 1 | 2 | 3;
    const id = `L${level}-${codeRaw}`;

    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getSlotById(id, true);
        if (existing) {
          return {
            status: 409 as const,
            error: existing.deletedAt
              ? `Bay ${id} is currently in the Recycle Bin. Restore or permanently delete it first.`
              : `Bay ${id} already exists.`,
          };
        }
        const newSlot: ParkingSlot = {
          id,
          code: codeRaw,
          level,
          levelName: LEVEL_NAMES[level],
          zone: zoneRaw.slice(0, 24) || 'Row A',
          type: typeRaw,
          hourlyRate: Number(hourlyRate.toFixed(2)),
          covered,
          powerKw: typeRaw === 'ev' ? 22 : undefined,
          operationalStatus: 'available',
          notes: notes || undefined,
        };
        await insertSlot(newSlot);
        return { status: 201 as const, slot: newSlot };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.status(201).json({ slot: outcome.slot });
    } catch {
      res.status(500).json({ error: 'Unable to create parking bay.' });
    }
  });

  app.delete('/api/admin/slots/:slotId', requireAdmin, async (req, res) => {
    const slotId = String(req.params.slotId);
    try {
      const outcome = await runInTransaction(async () => {
        if (!(await getSlotById(slotId))) {
          return { status: 404 as const, error: 'Parking bay not found.' };
        }
        if (await hasActiveReservationForSlot(slotId)) {
          return {
            status: 409 as const,
            error: 'Cannot move a bay to the Recycle Bin while it has active or upcoming reservations.',
          };
        }
        await softDeleteSlotById(slotId, new Date().toISOString());
        return { status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to move parking bay to Recycle Bin.' });
    }
  });

  app.post('/api/admin/slots/:slotId/restore', requireAdmin, async (req, res) => {
    const slotId = String(req.params.slotId);
    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getSlotById(slotId, true);
        if (!existing || !existing.deletedAt) {
          return { status: 404 as const, error: 'Parking bay not found in Recycle Bin.' };
        }
        await restoreSlotById(slotId);
        return { status: 200 as const, slot: (await getSlotById(slotId))! };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ slot: outcome.slot });
    } catch {
      res.status(500).json({ error: 'Unable to restore parking bay.' });
    }
  });

  app.delete('/api/admin/slots/:slotId/permanent', requireAdmin, async (req, res) => {
    const slotId = String(req.params.slotId);
    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getSlotById(slotId, true);
        if (!existing || !existing.deletedAt) {
          return { status: 404 as const, error: 'Parking bay not found in Recycle Bin.' };
        }
        await deleteTrashedReservationsForSlot(slotId);
        if (await hasAnyReservationForSlot(slotId)) {
          return {
            status: 409 as const,
            error: `Cannot permanently delete bay ${slotId} while reservation records still reference it. Move those reservations to the Recycle Bin first.`,
          };
        }
        await deleteSlotById(slotId);
        return { status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to permanently delete parking bay.' });
    }
  });

  app.delete('/api/admin/reservations/:id', requireAdmin, async (req, res) => {
    const reservationId = String(req.params.id);
    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getReservationById(reservationId);
        if (!existing) {
          return { status: 404 as const, error: 'Reservation not found.' };
        }
        if (existing.status === 'confirmed' || existing.status === 'checked_in') {
          return {
            status: 409 as const,
            error: 'Cancel or complete an active reservation before moving it to the Recycle Bin.',
          };
        }
        await softDeleteReservationById(reservationId, new Date().toISOString());
        return { status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to move reservation to Recycle Bin.' });
    }
  });

  app.post('/api/admin/reservations/:id/restore', requireAdmin, async (req, res) => {
    const reservationId = String(req.params.id);
    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getReservationById(reservationId, true);
        if (!existing || !existing.deletedAt) {
          return { status: 404 as const, error: 'Reservation not found in Recycle Bin.' };
        }
        const parentSlot = await getSlotById(existing.slotId, true);
        if (!parentSlot || parentSlot.deletedAt) {
          return {
            status: 409 as const,
            error: `Restore bay ${existing.slotId} from the Recycle Bin before restoring this reservation.`,
          };
        }
        await restoreReservationById(reservationId, new Date().toISOString());
        return { status: 200 as const, reservation: (await getReservationById(reservationId))! };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ reservation: outcome.reservation });
    } catch {
      res.status(500).json({ error: 'Unable to restore reservation.' });
    }
  });

  app.delete('/api/admin/reservations/:id/permanent', requireAdmin, async (req, res) => {
    const reservationId = String(req.params.id);
    try {
      const outcome = await runInTransaction(async () => {
        const existing = await getReservationById(reservationId, true);
        if (!existing || !existing.deletedAt) {
          return { status: 404 as const, error: 'Reservation not found in Recycle Bin.' };
        }
        await permanentlyDeleteReservationById(reservationId);
        return { status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to permanently delete reservation.' });
    }
  });

  app.delete('/api/admin/recycle-bin', requireAdmin, async (_req, res) => {
    try {
      const summary = await runInTransaction(async () => {
        const deletedReservations = await clearAllDeletedReservations();
        const deletedAdmins = await clearAllDeletedAdmins();
        const trashedSlots = await getDeletedSlots();
        let deletedSlots = 0;
        const skippedSlots: string[] = [];

        for (const slot of trashedSlots) {
          if (await hasAnyReservationForSlot(slot.id)) {
            skippedSlots.push(slot.id);
          } else if (await deleteSlotById(slot.id)) {
            deletedSlots += 1;
          }
        }

        return { deletedReservations, deletedSlots, deletedAdmins, skippedSlots };
      });

      res.json(summary);
    } catch {
      res.status(500).json({ error: 'Unable to empty Recycle Bin.' });
    }
  });

  // --- Frontend Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicDeck MySQL Parking Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});