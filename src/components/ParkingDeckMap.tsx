import {
  ArrowRight,
  Bike,
  Car,
  CarFront,
  CheckCircle2,
  Clock,
  Search,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react';
import type { EffectiveSlotStatus, PublicParkingSlot, SlotType } from '../types';

interface ParkingDeckMapProps {
  slots: PublicParkingSlot[];
  selectedLevel: 1 | 2 | 3;
  onSelectLevel: (level: 1 | 2 | 3) => void;
  selectedSlotId: string | null;
  onSelectSlot: (slot: PublicParkingSlot) => void;
  typeFilter: SlotType | 'all';
  onChangeTypeFilter: (type: SlotType | 'all') => void;
  availableOnly: boolean;
  onToggleAvailableOnly: (val: boolean) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  loading: boolean;
}

const LEVELS: Array<{ level: 1 | 2 | 3; label: string; subtitle: string }> = [
  { level: 1, label: 'Level 1', subtitle: 'Street Access' },
  { level: 2, label: 'Level 2', subtitle: 'Covered Deck' },
  { level: 3, label: 'Level 3', subtitle: 'EV & Rooftop' },
];

interface VehicleSectionConfig {
  id: Exclude<SlotType, 'standard'>;
  filterLabel: string;
  sectionTitle: string;
  description: string;
  Icon: typeof Car;
  accentClass: string;
  headerBgClass: string;
}

const VEHICLE_SECTIONS: VehicleSectionConfig[] = [
  {
    id: 'sedan',
    filterLabel: 'Sedan',
    sectionTitle: 'Sedan Parking',
    description: 'Standard passenger cars',
    Icon: Car,
    accentClass: 'text-slate-700',
    headerBgClass: 'border-slate-200 bg-slate-50/70',
  },
  {
    id: 'suv',
    filterLabel: 'SUV / Pickup',
    sectionTitle: 'SUV & Pickup Parking',
    description: 'Wide-track bays for SUVs & pickups',
    Icon: Truck,
    accentClass: 'text-indigo-700',
    headerBgClass: 'border-indigo-200 bg-indigo-50/60',
  },
  {
    id: 'compact',
    filterLabel: 'Compact',
    sectionTitle: 'Compact & Hatchback Parking',
    description: 'Dedicated city subcompact & hatchback bays',
    Icon: CarFront,
    accentClass: 'text-teal-700',
    headerBgClass: 'border-teal-200 bg-teal-50/60',
  },
  {
    id: 'mpv',
    filterLabel: 'Van / MPV',
    sectionTitle: 'Van & MPV Parking',
    description: 'High-clearance long-wheelbase bays',
    Icon: Truck,
    accentClass: 'text-amber-700',
    headerBgClass: 'border-amber-200 bg-amber-50/60',
  },
  {
    id: 'motorcycle',
    filterLabel: 'Motorcycle',
    sectionTitle: 'Motorcycle Parking',
    description: 'Separated two-wheeler bays',
    Icon: Bike,
    accentClass: 'text-emerald-700',
    headerBgClass: 'border-emerald-200 bg-emerald-50/60',
  },
  {
    id: 'ev',
    filterLabel: 'EV',
    sectionTitle: 'Electric Vehicle (EV) Parking',
    description: 'Dedicated bays with AC/DC charging pedestals',
    Icon: Zap,
    accentClass: 'text-blue-700',
    headerBgClass: 'border-sky-200 bg-sky-50/70',
  },
];

function normalizeSlotCategory(type: SlotType): Exclude<SlotType, 'standard'> {
  return type === 'standard' ? 'sedan' : type;
}

function getTypeMeta(type: SlotType, powerKw?: number) {
  switch (normalizeSlotCategory(type)) {
    case 'ev':
      return {
        label: powerKw ? `EV ${powerKw} kW` : 'Electric Vehicle',
        Icon: Zap,
        iconClass: 'text-blue-600',
      };
    case 'compact':
      return {
        label: 'Compact',
        Icon: CarFront,
        iconClass: 'text-teal-600',
      };
    case 'suv':
      return {
        label: 'SUV / Pickup',
        Icon: Truck,
        iconClass: 'text-indigo-600',
      };
    case 'mpv':
      return {
        label: 'Van / MPV',
        Icon: Truck,
        iconClass: 'text-amber-600',
      };
    case 'motorcycle':
      return {
        label: 'Motorcycle',
        Icon: Bike,
        iconClass: 'text-emerald-600',
      };
    default:
      return {
        label: 'Sedan',
        Icon: Car,
        iconClass: 'text-slate-600',
      };
  }
}

function getStatusMeta(status: EffectiveSlotStatus) {
  switch (status) {
    case 'available':
      return {
        label: 'Open',
        Icon: CheckCircle2,
        cardClasses:
          'border-emerald-300 bg-emerald-50/75 hover:border-emerald-500 hover:bg-emerald-100/80 text-slate-900',
        statusTextClass: 'text-emerald-800',
        rateClass: 'text-emerald-900',
      };
    case 'reserved':
      return {
        label: 'Reserved',
        Icon: Clock,
        cardClasses: 'border-amber-300 bg-amber-50/90 text-amber-950',
        statusTextClass: 'text-amber-800',
        rateClass: 'text-amber-900',
      };
    case 'occupied':
      return {
        label: 'Occupied',
        Icon: Car,
        cardClasses: 'border-slate-300 bg-slate-200/75 text-slate-700',
        statusTextClass: 'text-slate-700',
        rateClass: 'text-slate-600',
      };
    case 'maintenance':
      return {
        label: 'Maintenance',
        Icon: Wrench,
        cardClasses: 'border-rose-300 bg-rose-50/85 text-rose-900',
        statusTextClass: 'text-rose-700',
        rateClass: 'text-rose-800',
      };
  }
}

function formatTimeShort(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ParkingDeckMap({
  slots,
  selectedLevel,
  onSelectLevel,
  selectedSlotId,
  onSelectSlot,
  typeFilter,
  onChangeTypeFilter,
  availableOnly,
  onToggleAvailableOnly,
  searchQuery,
  onChangeSearchQuery,
  loading,
}: ParkingDeckMapProps) {
  const levelSlots = slots.filter((s) => s.level === selectedLevel);
  const query = searchQuery.trim().toLowerCase();

  const filteredSlots = levelSlots.filter((s) => {
    const category = normalizeSlotCategory(s.type);
    if (typeFilter !== 'all' && category !== normalizeSlotCategory(typeFilter)) return false;
    if (availableOnly && s.effectiveStatus !== 'available') return false;
    if (query) {
      const matchesCode = s.code.toLowerCase().includes(query) || s.id.toLowerCase().includes(query);
      const matchesZone = s.zone.toLowerCase().includes(query);
      if (!matchesCode && !matchesZone) return false;
    }
    return true;
  });

  const sectionsWithSlots = VEHICLE_SECTIONS.map((section) => ({
    section,
    bays: filteredSlots.filter((s) => normalizeSlotCategory(s.type) === section.id),
  })).filter((group) => group.bays.length > 0);

  return (
    <section
      aria-label="Interactive Parking Deck Map"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      {/* Level Selector Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800 bg-slate-900 px-6 py-5 text-white lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-white">Deck Floor Plan</h2>
          <p className="mt-0.5 text-sm text-slate-300">
            Parking bays are separated by vehicle type. Select an open bay to reserve.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-800 p-1">
          {LEVELS.map(({ level, label, subtitle }) => {
            const slotsOnLevel = slots.filter((s) => s.level === level);
            const openCount = slotsOnLevel.filter((s) => s.effectiveStatus === 'available').length;
            const isActive = selectedLevel === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => onSelectLevel(level)}
                className={`whitespace-nowrap rounded-md px-3.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>{label}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      isActive ? 'text-blue-100' : 'text-emerald-400'
                    }`}
                  >
                    {openCount}/{slotsOnLevel.length}
                  </span>
                </div>
                <div className={`mt-0.5 text-[11px] ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
                  {subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-sky-50/60 px-6 py-3.5">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/80 p-1">
          <button
            type="button"
            onClick={() => onChangeTypeFilter('all')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              typeFilter === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            All Vehicles
          </button>
          {VEHICLE_SECTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeTypeFilter(opt.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                normalizeSlotCategory(typeFilter === 'all' ? 'standard' : typeFilter) === opt.id &&
                typeFilter !== 'all'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {opt.filterLabel}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onToggleAvailableOnly(!availableOnly)}
            aria-pressed={availableOnly}
            className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              availableOnly
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {availableOnly ? 'Showing Open Only' : 'Open Bays Only'}
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Find bay (e.g. M01)"
              aria-label="Search parking bay by code"
              className="w-44 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>
      </div>

      {/* Vehicle-Separated Parking Zones */}
      <div className="p-6">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-lg border border-slate-200 bg-slate-100"
              />
            ))}
          </div>
        ) : sectionsWithSlots.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No parking bays match your current filters on Level {selectedLevel}.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing the search query, switching vehicle parking zones, or checking another deck level.
            </p>
            <button
              type="button"
              onClick={() => {
                onChangeTypeFilter('all');
                onToggleAvailableOnly(false);
                onChangeSearchQuery('');
              }}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              Reset Deck Filters
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {sectionsWithSlots.map(({ section, bays }, idx) => {
              const SectionIcon = section.Icon;
              const openCount = bays.filter((b) => b.effectiveStatus === 'available').length;
              const showDriveAisleAfter =
                sectionsWithSlots.length > 2 && idx === Math.floor(sectionsWithSlots.length / 2) - 1;

              return (
                <div key={section.id} className="space-y-5">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 ${section.headerBgClass}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <SectionIcon className={`h-4 w-4 shrink-0 ${section.accentClass}`} />
                        <h3 className="text-sm font-semibold text-slate-900">
                          {section.sectionTitle}
                        </h3>
                        <span className="hidden text-xs text-slate-500 sm:inline">
                          · {section.description}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                        {openCount} / {bays.length} open
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 xl:grid-cols-6">
                      {bays.map((slot) => (
                        <BayTile
                          key={slot.id}
                          slot={slot}
                          selected={slot.id === selectedSlotId}
                          onSelect={onSelectSlot}
                        />
                      ))}
                    </div>
                  </div>

                  {showDriveAisleAfter && (
                    <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-xs text-slate-200">
                      <span className="flex items-center gap-1.5 font-medium text-emerald-400">
                        <ArrowRight className="h-3.5 w-3.5" />
                        Entry Ramp
                      </span>
                      <span className="font-mono tracking-wider text-amber-300">
                        MAIN DRIVE AISLE · ONE-WAY
                      </span>
                      <span className="flex items-center gap-1.5 font-medium text-sky-300">
                        Exit Gate
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-200 pt-4 text-xs text-slate-700">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs border border-emerald-500 bg-emerald-200" />
            <span>Open — Ready to reserve</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs border border-amber-500 bg-amber-200" />
            <span>Reserved — Booked for window</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs border border-slate-400 bg-slate-300" />
            <span>Occupied — Vehicle parked</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs border border-rose-500 bg-rose-200" />
            <span>Maintenance — Closed</span>
          </span>
        </div>
      </div>
    </section>
  );
}

interface BayTileProps {
  slot: PublicParkingSlot;
  selected: boolean;
  onSelect: (slot: PublicParkingSlot) => void;
}

function BayTile({ slot, selected, onSelect }: BayTileProps) {
  const typeMeta = getTypeMeta(slot.type, slot.powerKw);
  const statusMeta = getStatusMeta(slot.effectiveStatus);
  const TypeIcon = typeMeta.Icon;
  const StatusIcon = statusMeta.Icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(slot)}
      aria-pressed={selected}
      className={`group flex min-h-[122px] flex-col justify-between rounded-lg border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-blue-600 ${
        selected
          ? 'border-blue-600 bg-blue-50 text-slate-900 ring-2 ring-blue-600'
          : statusMeta.cardClasses
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-sm font-bold tracking-tight text-slate-900 tabular-nums">
          {slot.code}
        </span>
        <span className={`font-mono text-xs font-semibold tabular-nums ${statusMeta.rateClass}`}>
          ₱{slot.hourlyRate.toFixed(2)}/h
        </span>
      </div>

      <div className="my-2 flex items-center gap-1.5 text-xs text-slate-700">
        <TypeIcon className={`h-3.5 w-3.5 shrink-0 ${typeMeta.iconClass}`} />
        <span className="truncate">{typeMeta.label}</span>
      </div>

      <div className="border-t border-slate-900/10 pt-2">
        <div className={`flex items-center gap-1.5 text-xs font-semibold ${statusMeta.statusTextClass}`}>
          <StatusIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{statusMeta.label}</span>
        </div>
        {slot.reservedUntil && (
          <div className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
            Until {formatTimeShort(slot.reservedUntil)}
          </div>
        )}
      </div>
    </button>
  );
}