import { useEffect, useState } from 'react';
import { Bike, Car, DollarSign, Zap } from 'lucide-react';
import { ParkingDeckMap } from '../components/ParkingDeckMap';
import { ReservationPanel } from '../components/ReservationPanel';
import { useParkingStore } from '../store/useParkingStore';
import type { SlotType } from '../types';

export function HomePage() {
  const user = useParkingStore((s) => s.user);
  const slots = useParkingStore((s) => s.slots);
  const summary = useParkingStore((s) => s.summary);
  const loadingSlots = useParkingStore((s) => s.loadingSlots);
  const slotsError = useParkingStore((s) => s.slotsError);
  const selectedLevel = useParkingStore((s) => s.selectedLevel);
  const selectedSlotId = useParkingStore((s) => s.selectedSlotId);
  const arrivalInput = useParkingStore((s) => s.arrivalInput);
  const durationHours = useParkingStore((s) => s.durationHours);

  const setSelectedLevel = useParkingStore((s) => s.setSelectedLevel);
  const setSelectedSlotId = useParkingStore((s) => s.setSelectedSlotId);
  const fetchSlots = useParkingStore((s) => s.fetchSlots);

  const [typeFilter, setTypeFilter] = useState<SlotType | 'all'>('all');
  const [availableOnly, setAvailableOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    fetchSlots();
  }, [arrivalInput, durationHours, fetchSlots]);

  const selectedSlot = slots.find((s) => s.id === selectedSlotId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
            Parking Availability & Bay Reservation
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Civic Center Deck · 3 Levels · Instant Bay Hold & Gate Pass
          </p>
        </div>
        {user && (
          <div className="text-xs text-slate-600">
            Signed in as <span className="font-semibold text-blue-700">{user.name}</span>
            {user.role === 'admin' ? ' · Administrator' : ' · Driver'}
          </div>
        )}
      </div>

      {slotsError && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm text-rose-700"
        >
          <span>{slotsError}</span>
          <button
            type="button"
            onClick={() => fetchSlots()}
            className="rounded-md border border-rose-300 bg-white px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-900">Available Bays</span>
            <Car className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-950 tabular-nums">
            {summary ? `${summary.available} / ${summary.total}` : '—'}
          </div>
          <div className="mt-1 text-xs text-emerald-800">For selected arrival window</div>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-sky-900">EV Charging Ready</span>
            <Zap className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-sky-950 tabular-nums">
            {summary ? `${summary.evAvailable} open` : '—'}
          </div>
          <div className="mt-1 text-xs text-sky-800">22 kW AC & 50 kW DC bays</div>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-indigo-900">Motorcycle Bays</span>
            <Bike className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-indigo-950 tabular-nums">
            {summary ? `${summary.motorcycleAvailable} open` : '—'}
          </div>
          <div className="mt-1 text-xs text-indigo-800">Separated two-wheeler zones</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-900">Hourly Rate Range</span>
            <DollarSign className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-950 tabular-nums">
            {summary ? `₱${summary.minRate.toFixed(2)}–₱${summary.maxRate.toFixed(2)}` : '—'}
          </div>
          <div className="mt-1 text-xs text-amber-800">Per hour · No hidden fees</div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ParkingDeckMap
            slots={slots}
            selectedLevel={selectedLevel}
            onSelectLevel={setSelectedLevel}
            selectedSlotId={selectedSlotId}
            onSelectSlot={(slot) => setSelectedSlotId(slot.id)}
            typeFilter={typeFilter}
            onChangeTypeFilter={setTypeFilter}
            availableOnly={availableOnly}
            onToggleAvailableOnly={setAvailableOnly}
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            loading={loadingSlots && slots.length === 0}
          />
        </div>

        <div className="lg:col-span-4">
          <ReservationPanel selectedSlot={selectedSlot} />
        </div>
      </div>
    </div>
  );
}