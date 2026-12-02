import type { SlotType, VehicleType } from '../types';

export interface VehicleTypeOption {
  id: VehicleType;
  label: string;
}

export const VEHICLE_TYPE_OPTIONS: VehicleTypeOption[] = [
  { id: 'sedan', label: 'Sedan' },
  { id: 'suv', label: 'SUV / Pickup' },
  { id: 'hatchback', label: 'Hatchback / Compact' },
  { id: 'mpv', label: 'Van / MPV' },
  { id: 'motorcycle', label: 'Motorcycle' },
  { id: 'ev', label: 'Electric Vehicle' },
];

export function getVehicleTypeLabel(type?: VehicleType): string {
  return VEHICLE_TYPE_OPTIONS.find((opt) => opt.id === type)?.label ?? 'Sedan';
}

export function getExpectedVehicleTypeForSlot(slotType: SlotType): VehicleType {
  switch (slotType) {
    case 'ev':
      return 'ev';
    case 'compact':
      return 'hatchback';
    case 'suv':
      return 'suv';
    case 'mpv':
      return 'mpv';
    case 'motorcycle':
      return 'motorcycle';
    case 'standard':
    case 'sedan':
    default:
      return 'sedan';
  }
}

export function isVehicleTypeCompatible(slotType: SlotType, vehicleType: VehicleType): boolean {
  return getExpectedVehicleTypeForSlot(slotType) === vehicleType;
}