import { AsyncLocalStorage } from 'node:async_hooks';
import dotenv from 'dotenv';
import mysql, {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from 'mysql2/promise';
import type {
  OnlineProvider,
  ParkingSlot,
  PaymentMethod,
  PaymentStatus,
  Reservation,
  ReservationStatus,
  SlotOperationalStatus,
  SlotType,
  VehicleType,
} from '../src/types.ts';

dotenv.config({ override: true });

export interface UserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  defaultPlate?: string;
  createdAt: string;
}

export interface AdminRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  deletedAt?: string;
}

const MYSQL_HOST = process.env.MYSQL_HOST || '127.0.0.1';
const MYSQL_PORT = Number(process.env.MYSQL_PORT || '3306');
const MYSQL_USER = process.env.MYSQL_USER || 'root';
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD ?? '';
const MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'civicdeck_parking';

let pool: Pool | null = null;
const txStorage = new AsyncLocalStorage<PoolConnection>();

function getPool(): Pool {
  if (!pool) {
    throw new Error('MySQL database pool has not been initialized.');
  }
  return pool;
}

function getExecutor(): Pool | PoolConnection {
  return txStorage.getStore() ?? getPool();
}

const LEVEL_NAMES: Record<1 | 2 | 3, string> = {
  1: 'Level 1 · Street Access',
  2: 'Level 2 · Covered Deck',
  3: 'Level 3 · EV & Rooftop',
};

const VEHICLE_BAY_SEED: Array<{
  level: 1 | 2 | 3;
  code: string;
  zone: string;
  type: SlotType;
  rate: number;
  covered: boolean;
  powerKw?: number;
  status?: SlotOperationalStatus;
  notes?: string;
}> = [
  // Level 1 · Street Access
  { level: 1, code: 'A01', zone: 'Sedan Zone', type: 'sedan', rate: 4.5, covered: true },
  { level: 1, code: 'A02', zone: 'Sedan Zone', type: 'sedan', rate: 4.5, covered: true },
  { level: 1, code: 'A03', zone: 'Sedan Zone', type: 'sedan', rate: 4.5, covered: true },
  { level: 1, code: 'A04', zone: 'Sedan Zone', type: 'sedan', rate: 4.5, covered: true, status: 'occupied', notes: 'Walk-in ticket active' },
  { level: 1, code: 'A05', zone: 'Sedan Zone', type: 'sedan', rate: 4.5, covered: true },
  { level: 1, code: 'A06', zone: 'Compact Zone', type: 'compact', rate: 4.0, covered: true },
  { level: 1, code: 'B01', zone: 'EV Charging Zone', type: 'ev', rate: 6.0, covered: true, powerKw: 22, notes: 'Type 2 · 22 kW AC charger' },
  { level: 1, code: 'B02', zone: 'EV Charging Zone', type: 'ev', rate: 6.0, covered: true, powerKw: 22, notes: 'Type 2 · 22 kW AC charger' },
  { level: 1, code: 'B03', zone: 'Van & MPV Zone', type: 'mpv', rate: 5.5, covered: true, notes: 'High-clearance bay' },
  { level: 1, code: 'B04', zone: 'Van & MPV Zone', type: 'mpv', rate: 5.5, covered: true, notes: 'High-clearance bay' },
  { level: 1, code: 'B05', zone: 'SUV & Pickup Zone', type: 'suv', rate: 5.0, covered: true, status: 'occupied', notes: 'Wide-track SUV bay' },
  { level: 1, code: 'B06', zone: 'SUV & Pickup Zone', type: 'suv', rate: 5.0, covered: true, notes: 'Wide-track SUV bay' },
  { level: 1, code: 'M01', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.5, covered: true, notes: 'Dedicated two-wheeler bay' },
  { level: 1, code: 'M02', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.5, covered: true, notes: 'Dedicated two-wheeler bay' },
  { level: 1, code: 'M03', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.5, covered: true, notes: 'Dedicated two-wheeler bay' },
  { level: 1, code: 'M04', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.5, covered: true, notes: 'Dedicated two-wheeler bay' },

  // Level 2 · Covered Deck
  { level: 2, code: 'A01', zone: 'EV Charging Zone', type: 'ev', rate: 5.5, covered: true, powerKw: 22, notes: 'Covered · 22 kW AC charger' },
  { level: 2, code: 'A02', zone: 'EV Charging Zone', type: 'ev', rate: 5.5, covered: true, powerKw: 22, notes: 'Covered · 22 kW AC charger' },
  { level: 2, code: 'A03', zone: 'Sedan Zone', type: 'sedan', rate: 4.0, covered: true },
  { level: 2, code: 'A04', zone: 'Sedan Zone', type: 'sedan', rate: 4.0, covered: true },
  { level: 2, code: 'A05', zone: 'Sedan Zone', type: 'sedan', rate: 4.0, covered: true, status: 'maintenance', notes: 'Lighting sensor calibration' },
  { level: 2, code: 'A06', zone: 'Compact Zone', type: 'compact', rate: 3.5, covered: true },
  { level: 2, code: 'B01', zone: 'SUV & Pickup Zone', type: 'suv', rate: 4.5, covered: true, notes: 'Wide-track SUV bay' },
  { level: 2, code: 'B02', zone: 'SUV & Pickup Zone', type: 'suv', rate: 4.5, covered: true, notes: 'Wide-track SUV bay' },
  { level: 2, code: 'B03', zone: 'SUV & Pickup Zone', type: 'suv', rate: 4.5, covered: true, status: 'occupied', notes: 'Wide-track SUV bay' },
  { level: 2, code: 'B04', zone: 'Van & MPV Zone', type: 'mpv', rate: 5.0, covered: true, notes: 'Long-wheelbase MPV bay' },
  { level: 2, code: 'B05', zone: 'Compact Zone', type: 'compact', rate: 3.5, covered: true },
  { level: 2, code: 'B06', zone: 'Compact Zone', type: 'compact', rate: 3.5, covered: true },
  { level: 2, code: 'M01', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.0, covered: true, notes: 'Covered two-wheeler bay' },
  { level: 2, code: 'M02', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.0, covered: true, notes: 'Covered two-wheeler bay' },
  { level: 2, code: 'M03', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.0, covered: true, notes: 'Covered two-wheeler bay' },
  { level: 2, code: 'M04', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.0, covered: true, notes: 'Covered two-wheeler bay' },

  // Level 3 · EV & Rooftop
  { level: 3, code: 'A01', zone: 'EV Charging Zone', type: 'ev', rate: 6.0, covered: true, powerKw: 50, notes: 'Fast DC 50 kW bay' },
  { level: 3, code: 'A02', zone: 'EV Charging Zone', type: 'ev', rate: 6.0, covered: true, powerKw: 50, notes: 'Fast DC 50 kW bay' },
  { level: 3, code: 'A03', zone: 'EV Charging Zone', type: 'ev', rate: 5.5, covered: true, powerKw: 22, notes: 'Rooftop solar canopy · 22 kW' },
  { level: 3, code: 'A04', zone: 'Sedan Zone', type: 'sedan', rate: 3.5, covered: false },
  { level: 3, code: 'A05', zone: 'Sedan Zone', type: 'sedan', rate: 3.5, covered: false },
  { level: 3, code: 'A06', zone: 'Compact Zone', type: 'compact', rate: 3.0, covered: false },
  { level: 3, code: 'B01', zone: 'Van & MPV Zone', type: 'mpv', rate: 4.5, covered: false, notes: 'Open-air high-clearance bay' },
  { level: 3, code: 'B02', zone: 'Van & MPV Zone', type: 'mpv', rate: 4.5, covered: false, notes: 'Open-air high-clearance bay' },
  { level: 3, code: 'B03', zone: 'Compact Zone', type: 'compact', rate: 3.0, covered: false },
  { level: 3, code: 'B04', zone: 'Compact Zone', type: 'compact', rate: 3.0, covered: false },
  { level: 3, code: 'B05', zone: 'SUV & Pickup Zone', type: 'suv', rate: 4.0, covered: false, notes: 'Wide-track rooftop bay' },
  { level: 3, code: 'B06', zone: 'SUV & Pickup Zone', type: 'suv', rate: 4.0, covered: false, notes: 'Wide-track rooftop bay' },
  { level: 3, code: 'M01', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.0, covered: false, notes: 'Rooftop two-wheeler bay' },
  { level: 3, code: 'M02', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.0, covered: false, notes: 'Rooftop two-wheeler bay' },
  { level: 3, code: 'M03', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.0, covered: false, notes: 'Rooftop two-wheeler bay' },
  { level: 3, code: 'M04', zone: 'Motorcycle Zone', type: 'motorcycle', rate: 2.0, covered: false, notes: 'Rooftop two-wheeler bay' },
];

async function ensureColumnExists(
  conn: PoolConnection,
  tableName: string,
  columnName: string,
  definitionSql: string,
): Promise<void> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [MYSQL_DATABASE, tableName, columnName],
  );
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${definitionSql}`);
  }
}

async function seedInitialSlotsIfEmpty(): Promise<void> {
  const [rows] = await getPool().query<RowDataPacket[]>(
    'SELECT COUNT(*) AS count FROM parking_slots',
  );
  const count = Number(rows[0]?.count ?? 0);
  if (count > 0) return;

  await runInTransaction(async () => {
    const exec = getExecutor();
    for (const s of VEHICLE_BAY_SEED) {
      await exec.query(
        `INSERT INTO parking_slots (
          id, code, level, level_name, zone, type, hourly_rate, covered, power_kw, operational_status, notes, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          `L${s.level}-${s.code}`,
          s.code,
          s.level,
          LEVEL_NAMES[s.level],
          s.zone,
          s.type,
          s.rate,
          s.covered ? 1 : 0,
          s.powerKw ?? null,
          s.status ?? 'available',
          s.notes ?? null,
        ],
      );
    }
  });
}

async function ensureSeparatedVehicleBays(): Promise<void> {
  const [motoRows] = await getPool().query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM parking_slots WHERE type = 'motorcycle'",
  );
  const [accessibleRows] = await getPool().query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM parking_slots WHERE type = 'accessible'",
  );
  if (Number(motoRows[0]?.count ?? 0) > 0 && Number(accessibleRows[0]?.count ?? 0) === 0) {
    return;
  }

  await runInTransaction(async () => {
    const exec = getExecutor();
    for (const s of VEHICLE_BAY_SEED) {
      const id = `L${s.level}-${s.code}`;
      await exec.query('UPDATE parking_slots SET zone = ?, type = ?, notes = ? WHERE id = ?', [
        s.zone,
        s.type,
        s.notes ?? null,
        id,
      ]);
      await exec.query(
        `INSERT IGNORE INTO parking_slots (
          id, code, level, level_name, zone, type, hourly_rate, covered, power_kw, operational_status, notes, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          id,
          s.code,
          s.level,
          LEVEL_NAMES[s.level],
          s.zone,
          s.type,
          s.rate,
          s.covered ? 1 : 0,
          s.powerKw ?? null,
          s.status ?? 'available',
          s.notes ?? null,
        ],
      );
    }
  });
}

export async function initDatabase(): Promise<void> {
  const bootstrapConn = await mysql.createConnection({
    host: MYSQL_HOST,
    port: MYSQL_PORT,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
  });
  try {
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${MYSQL_DATABASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await bootstrapConn.end();
  }

  pool = mysql.createPool({
    host: MYSQL_HOST,
    port: MYSQL_PORT,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    database: MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  const conn = await pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        default_plate VARCHAR(32) NULL,
        created_at VARCHAR(64) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS admin_credentials (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at VARCHAR(64) NOT NULL,
        deleted_at VARCHAR(64) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS parking_slots (
        id VARCHAR(64) PRIMARY KEY,
        code VARCHAR(16) NOT NULL,
        level INT NOT NULL,
        level_name VARCHAR(120) NOT NULL,
        zone VARCHAR(64) NOT NULL,
        type VARCHAR(32) NOT NULL,
        hourly_rate DECIMAL(10, 2) NOT NULL,
        covered TINYINT(1) NOT NULL,
        power_kw INT NULL,
        operational_status VARCHAR(32) NOT NULL DEFAULT 'available',
        notes VARCHAR(255) NULL,
        deleted_at VARCHAR(64) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS reservations (
        id VARCHAR(64) PRIMARY KEY,
        slot_id VARCHAR(64) NOT NULL,
        slot_code VARCHAR(16) NOT NULL,
        level INT NOT NULL,
        user_id VARCHAR(64) NOT NULL,
        user_name VARCHAR(120) NOT NULL,
        user_email VARCHAR(160) NOT NULL,
        vehicle_plate VARCHAR(32) NOT NULL,
        vehicle_type VARCHAR(32) NOT NULL DEFAULT 'sedan',
        vehicle_model VARCHAR(120) NOT NULL,
        start_time VARCHAR(64) NOT NULL,
        end_time VARCHAR(64) NOT NULL,
        duration_hours INT NOT NULL,
        hourly_rate DECIMAL(10, 2) NOT NULL,
        total_amount DECIMAL(10, 2) NOT NULL,
        payment_method VARCHAR(32) NOT NULL DEFAULT 'cash',
        online_provider VARCHAR(32) NULL,
        payment_reference VARCHAR(64) NULL,
        payment_account VARCHAR(64) NULL,
        payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
        status VARCHAR(32) NOT NULL,
        created_at VARCHAR(64) NOT NULL,
        updated_at VARCHAR(64) NOT NULL,
        deleted_at VARCHAR(64) NULL,
        CONSTRAINT fk_reservations_slot FOREIGN KEY (slot_id) REFERENCES parking_slots(id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await ensureColumnExists(conn, 'parking_slots', 'deleted_at', 'VARCHAR(64) NULL');
    await ensureColumnExists(conn, 'admin_credentials', 'deleted_at', 'VARCHAR(64) NULL');
    await ensureColumnExists(conn, 'reservations', 'vehicle_type', "VARCHAR(32) NOT NULL DEFAULT 'sedan'");
    await ensureColumnExists(conn, 'reservations', 'payment_method', "VARCHAR(32) NOT NULL DEFAULT 'cash'");
    await ensureColumnExists(conn, 'reservations', 'online_provider', 'VARCHAR(32) NULL');
    await ensureColumnExists(conn, 'reservations', 'payment_reference', 'VARCHAR(64) NULL');
    await ensureColumnExists(conn, 'reservations', 'payment_account', 'VARCHAR(64) NULL');
    await ensureColumnExists(conn, 'reservations', 'payment_status', "VARCHAR(32) NOT NULL DEFAULT 'pending'");
    await ensureColumnExists(conn, 'reservations', 'deleted_at', 'VARCHAR(64) NULL');
  } finally {
    conn.release();
  }

  await seedInitialSlotsIfEmpty();
  await ensureSeparatedVehicleBays();
}

function mapSlotRow(row: RowDataPacket): ParkingSlot {
  return {
    id: String(row.id),
    code: String(row.code),
    level: Number(row.level) as 1 | 2 | 3,
    levelName: String(row.level_name),
    zone: String(row.zone),
    type: String(row.type) as SlotType,
    hourlyRate: Number(row.hourly_rate),
    covered: Boolean(row.covered),
    powerKw: row.power_kw != null ? Number(row.power_kw) : undefined,
    operationalStatus: String(row.operational_status) as SlotOperationalStatus,
    notes: row.notes != null ? String(row.notes) : undefined,
    deletedAt: row.deleted_at != null ? String(row.deleted_at) : undefined,
  };
}

function mapReservationRow(row: RowDataPacket): Reservation {
  const providerRaw = row.online_provider != null ? String(row.online_provider) : undefined;
  const onlineProvider: OnlineProvider | undefined =
    providerRaw === 'gcash' ||
    providerRaw === 'maya' ||
    providerRaw === 'card' ||
    providerRaw === 'qrph'
      ? providerRaw
      : undefined;

  const vehicleTypeRaw = row.vehicle_type != null ? String(row.vehicle_type) : 'sedan';
  const vehicleType: VehicleType =
    vehicleTypeRaw === 'sedan' ||
    vehicleTypeRaw === 'suv' ||
    vehicleTypeRaw === 'hatchback' ||
    vehicleTypeRaw === 'mpv' ||
    vehicleTypeRaw === 'motorcycle' ||
    vehicleTypeRaw === 'ev'
      ? vehicleTypeRaw
      : 'sedan';

  return {
    id: String(row.id),
    slotId: String(row.slot_id),
    slotCode: String(row.slot_code),
    level: Number(row.level) as 1 | 2 | 3,
    userId: String(row.user_id),
    userName: String(row.user_name),
    userEmail: String(row.user_email),
    vehiclePlate: String(row.vehicle_plate),
    vehicleType,
    vehicleModel: String(row.vehicle_model),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    durationHours: Number(row.duration_hours),
    hourlyRate: Number(row.hourly_rate),
    totalAmount: Number(row.total_amount),
    paymentMethod: (row.payment_method === 'online' ? 'online' : 'cash') as PaymentMethod,
    onlineProvider,
    paymentReference: row.payment_reference != null ? String(row.payment_reference) : undefined,
    paymentAccount: row.payment_account != null ? String(row.payment_account) : undefined,
    paymentStatus: (row.payment_status === 'paid' ? 'paid' : 'pending') as PaymentStatus,
    status: String(row.status) as ReservationStatus,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    deletedAt: row.deleted_at != null ? String(row.deleted_at) : undefined,
  };
}

function mapAdminRow(row: RowDataPacket): AdminRow {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    createdAt: String(row.created_at),
    deletedAt: row.deleted_at != null ? String(row.deleted_at) : undefined,
  };
}

export async function runInTransaction<T>(fn: () => Promise<T>): Promise<T> {
  const existingConn = txStorage.getStore();
  if (existingConn) {
    return fn();
  }

  const conn = await getPool().getConnection();
  await conn.beginTransaction();
  try {
    const result = await txStorage.run(conn, fn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function getAllSlots(): Promise<ParkingSlot[]> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT * FROM parking_slots WHERE deleted_at IS NULL ORDER BY level ASC, zone ASC, code ASC',
  );
  return rows.map(mapSlotRow);
}

export async function getDeletedSlots(): Promise<ParkingSlot[]> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT * FROM parking_slots WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC',
  );
  return rows.map(mapSlotRow);
}

export async function getSlotById(
  slotId: string,
  includeDeleted = false,
): Promise<ParkingSlot | null> {
  const sql = includeDeleted
    ? 'SELECT * FROM parking_slots WHERE id = ?'
    : 'SELECT * FROM parking_slots WHERE id = ? AND deleted_at IS NULL';
  const [rows] = await getExecutor().query<RowDataPacket[]>(sql, [slotId]);
  return rows[0] ? mapSlotRow(rows[0]) : null;
}

export async function insertSlot(slot: ParkingSlot): Promise<void> {
  await getExecutor().query(
    `INSERT INTO parking_slots (
      id, code, level, level_name, zone, type, hourly_rate, covered, power_kw, operational_status, notes, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      slot.id,
      slot.code,
      slot.level,
      slot.levelName,
      slot.zone,
      slot.type,
      slot.hourlyRate,
      slot.covered ? 1 : 0,
      slot.powerKw ?? null,
      slot.operationalStatus,
      slot.notes ?? null,
    ],
  );
}

export async function updateSlotFields(
  slotId: string,
  fields: {
    operationalStatus?: SlotOperationalStatus;
    hourlyRate?: number;
    type?: SlotType;
    powerKw?: number | null;
    notes?: string | null;
  },
): Promise<ParkingSlot | null> {
  const current = await getSlotById(slotId);
  if (!current) return null;

  const nextStatus = fields.operationalStatus ?? current.operationalStatus;
  const nextRate = fields.hourlyRate ?? current.hourlyRate;
  const nextType = fields.type ?? current.type;
  const nextPowerKw =
    fields.powerKw !== undefined ? fields.powerKw : current.powerKw ?? null;
  const nextNotes = fields.notes !== undefined ? fields.notes : current.notes ?? null;

  await getExecutor().query(
    `UPDATE parking_slots
     SET operational_status = ?, hourly_rate = ?, type = ?, power_kw = ?, notes = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [nextStatus, nextRate, nextType, nextPowerKw, nextNotes, slotId],
  );

  return getSlotById(slotId);
}

export async function softDeleteSlotById(slotId: string, deletedAt: string): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'UPDATE parking_slots SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL',
    [deletedAt, slotId],
  );
  return res.affectedRows > 0;
}

export async function restoreSlotById(slotId: string): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'UPDATE parking_slots SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL',
    [slotId],
  );
  return res.affectedRows > 0;
}

export async function deleteSlotById(slotId: string): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'DELETE FROM parking_slots WHERE id = ? AND deleted_at IS NOT NULL',
    [slotId],
  );
  return res.affectedRows > 0;
}

export async function hasAnyReservationForSlot(slotId: string): Promise<boolean> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT COUNT(*) AS count FROM reservations WHERE slot_id = ?',
    [slotId],
  );
  return Number(rows[0]?.count ?? 0) > 0;
}

export async function deleteTrashedReservationsForSlot(slotId: string): Promise<number> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'DELETE FROM reservations WHERE slot_id = ? AND deleted_at IS NOT NULL',
    [slotId],
  );
  return res.affectedRows;
}

export async function getActiveReservations(): Promise<Reservation[]> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    "SELECT * FROM reservations WHERE deleted_at IS NULL AND status IN ('confirmed', 'checked_in')",
  );
  return rows.map(mapReservationRow);
}

export async function getReservationsByUser(userId: string): Promise<Reservation[]> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT * FROM reservations WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC',
    [userId],
  );
  return rows.map(mapReservationRow);
}

export async function getAllReservations(): Promise<Reservation[]> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT * FROM reservations WHERE deleted_at IS NULL ORDER BY created_at DESC',
  );
  return rows.map(mapReservationRow);
}

export async function getDeletedReservations(): Promise<Reservation[]> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT * FROM reservations WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC',
  );
  return rows.map(mapReservationRow);
}

export async function getReservationById(
  id: string,
  includeDeleted = false,
): Promise<Reservation | null> {
  const sql = includeDeleted
    ? 'SELECT * FROM reservations WHERE id = ?'
    : 'SELECT * FROM reservations WHERE id = ? AND deleted_at IS NULL';
  const [rows] = await getExecutor().query<RowDataPacket[]>(sql, [id]);
  return rows[0] ? mapReservationRow(rows[0]) : null;
}

export async function softDeleteReservationById(id: string, deletedAt: string): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'UPDATE reservations SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [deletedAt, deletedAt, id],
  );
  return res.affectedRows > 0;
}

export async function restoreReservationById(id: string, updatedAt: string): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'UPDATE reservations SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL',
    [updatedAt, id],
  );
  return res.affectedRows > 0;
}

export async function permanentlyDeleteReservationById(id: string): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'DELETE FROM reservations WHERE id = ? AND deleted_at IS NOT NULL',
    [id],
  );
  return res.affectedRows > 0;
}

export async function clearAllDeletedReservations(): Promise<number> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'DELETE FROM reservations WHERE deleted_at IS NOT NULL',
  );
  return res.affectedRows;
}

export async function hasActiveReservationForSlot(slotId: string): Promise<boolean> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM reservations WHERE slot_id = ? AND deleted_at IS NULL AND status IN ('confirmed', 'checked_in')",
    [slotId],
  );
  return Number(rows[0]?.count ?? 0) > 0;
}

export async function findOverlappingReservation(
  slotId: string,
  startIso: string,
  endIso: string,
  excludeReservationId?: string,
): Promise<Reservation | null> {
  const sql = excludeReservationId
    ? `SELECT * FROM reservations
       WHERE slot_id = ? AND id != ? AND deleted_at IS NULL AND status IN ('confirmed', 'checked_in')
       AND start_time < ? AND ? < end_time
       LIMIT 1`
    : `SELECT * FROM reservations
       WHERE slot_id = ? AND deleted_at IS NULL AND status IN ('confirmed', 'checked_in')
       AND start_time < ? AND ? < end_time
       LIMIT 1`;

  const params = excludeReservationId
    ? [slotId, excludeReservationId, endIso, startIso]
    : [slotId, endIso, startIso];
  const [rows] = await getExecutor().query<RowDataPacket[]>(sql, params);
  return rows[0] ? mapReservationRow(rows[0]) : null;
}

export async function insertReservation(res: Reservation): Promise<void> {
  await getExecutor().query(
    `INSERT INTO reservations (
      id, slot_id, slot_code, level, user_id, user_name, user_email,
      vehicle_plate, vehicle_type, vehicle_model, start_time, end_time, duration_hours,
      hourly_rate, total_amount, payment_method, online_provider, payment_reference,
      payment_account, payment_status, status, created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      res.id,
      res.slotId,
      res.slotCode,
      res.level,
      res.userId,
      res.userName,
      res.userEmail,
      res.vehiclePlate,
      res.vehicleType,
      res.vehicleModel,
      res.startTime,
      res.endTime,
      res.durationHours,
      res.hourlyRate,
      res.totalAmount,
      res.paymentMethod,
      res.onlineProvider ?? null,
      res.paymentReference ?? null,
      res.paymentAccount ?? null,
      res.paymentStatus,
      res.status,
      res.createdAt,
      res.updatedAt,
    ],
  );
}

export async function updateReservationRow(
  id: string,
  fields: {
    status?: ReservationStatus;
    paymentMethod?: PaymentMethod;
    onlineProvider?: OnlineProvider | null;
    paymentReference?: string | null;
    paymentAccount?: string | null;
    paymentStatus?: PaymentStatus;
    endTime?: string;
    durationHours?: number;
    totalAmount?: number;
    updatedAt: string;
  },
): Promise<Reservation | null> {
  const current = await getReservationById(id);
  if (!current) return null;

  await getExecutor().query(
    `UPDATE reservations
     SET status = ?,
         payment_method = ?,
         online_provider = ?,
         payment_reference = ?,
         payment_account = ?,
         payment_status = ?,
         end_time = ?,
         duration_hours = ?,
         total_amount = ?,
         updated_at = ?
     WHERE id = ?`,
    [
      fields.status ?? current.status,
      fields.paymentMethod ?? current.paymentMethod,
      fields.onlineProvider !== undefined ? fields.onlineProvider : current.onlineProvider ?? null,
      fields.paymentReference !== undefined
        ? fields.paymentReference
        : current.paymentReference ?? null,
      fields.paymentAccount !== undefined ? fields.paymentAccount : current.paymentAccount ?? null,
      fields.paymentStatus ?? current.paymentStatus,
      fields.endTime ?? current.endTime,
      fields.durationHours ?? current.durationHours,
      fields.totalAmount ?? current.totalAmount,
      fields.updatedAt,
      id,
    ],
  );

  return getReservationById(id);
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT * FROM users WHERE email = ? LIMIT 1',
    [email],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    defaultPlate: row.default_plate != null ? String(row.default_plate) : undefined,
    createdAt: String(row.created_at),
  };
}

export async function insertUser(user: UserRow): Promise<void> {
  await getExecutor().query(
    `INSERT INTO users (id, name, email, password_hash, default_plate, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      user.name,
      user.email,
      user.passwordHash,
      user.defaultPlate ?? null,
      user.createdAt,
    ],
  );
}

export async function getAdminCredential(): Promise<AdminRow | null> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT * FROM admin_credentials WHERE deleted_at IS NULL ORDER BY created_at ASC LIMIT 1',
  );
  return rows[0] ? mapAdminRow(rows[0]) : null;
}

export async function hasAnyAdminCredential(): Promise<boolean> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT COUNT(*) AS count FROM admin_credentials WHERE deleted_at IS NULL',
  );
  return Number(rows[0]?.count ?? 0) > 0;
}

export async function getAllAdmins(): Promise<Array<Omit<AdminRow, 'passwordHash'>>> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT id, name, email, created_at, deleted_at FROM admin_credentials WHERE deleted_at IS NULL ORDER BY created_at ASC',
  );
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    createdAt: String(row.created_at),
  }));
}

export async function getDeletedAdmins(): Promise<Array<Omit<AdminRow, 'passwordHash'>>> {
  const [rows] = await getExecutor().query<RowDataPacket[]>(
    'SELECT id, name, email, created_at, deleted_at FROM admin_credentials WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC',
  );
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    createdAt: String(row.created_at),
    deletedAt: row.deleted_at != null ? String(row.deleted_at) : undefined,
  }));
}

export async function findAdminByEmail(
  email: string,
  includeDeleted = false,
): Promise<AdminRow | null> {
  const sql = includeDeleted
    ? 'SELECT * FROM admin_credentials WHERE email = ? LIMIT 1'
    : 'SELECT * FROM admin_credentials WHERE email = ? AND deleted_at IS NULL LIMIT 1';
  const [rows] = await getExecutor().query<RowDataPacket[]>(sql, [email]);
  return rows[0] ? mapAdminRow(rows[0]) : null;
}

export async function getAdminById(id: string, includeDeleted = false): Promise<AdminRow | null> {
  const sql = includeDeleted
    ? 'SELECT * FROM admin_credentials WHERE id = ? LIMIT 1'
    : 'SELECT * FROM admin_credentials WHERE id = ? AND deleted_at IS NULL LIMIT 1';
  const [rows] = await getExecutor().query<RowDataPacket[]>(sql, [id]);
  return rows[0] ? mapAdminRow(rows[0]) : null;
}

export async function insertAdminCredential(admin: AdminRow): Promise<void> {
  await getExecutor().query(
    `INSERT INTO admin_credentials (id, name, email, password_hash, created_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, NULL)`,
    [admin.id, admin.name, admin.email, admin.passwordHash, admin.createdAt],
  );
}

export async function softDeleteAdminCredentialById(
  id: string,
  deletedAt: string,
): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'UPDATE admin_credentials SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL',
    [deletedAt, id],
  );
  return res.affectedRows > 0;
}

export async function restoreAdminCredentialById(id: string): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'UPDATE admin_credentials SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL',
    [id],
  );
  return res.affectedRows > 0;
}

export async function deleteAdminCredentialById(id: string): Promise<boolean> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'DELETE FROM admin_credentials WHERE id = ? AND deleted_at IS NOT NULL',
    [id],
  );
  return res.affectedRows > 0;
}

export async function clearAllDeletedAdmins(): Promise<number> {
  const [res] = await getExecutor().query<ResultSetHeader>(
    'DELETE FROM admin_credentials WHERE deleted_at IS NOT NULL',
  );
  return res.affectedRows;
}