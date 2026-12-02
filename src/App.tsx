import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { AdminPage } from './pages/AdminPage';
import { BookingsPage } from './pages/BookingsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { useParkingStore } from './store/useParkingStore';

export default function App() {
  const hydrateAuth = useParkingStore((s) => s.hydrateAuth);

  useEffect(() => {
    hydrateAuth();
  }, [hydrateAuth]);

  return (
    <div className="flex min-h-screen flex-col bg-sky-50/35 text-slate-900">
      <Navbar />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-8">
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/spaces" element={<HomePage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-2 px-6 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-medium text-slate-700">CivicDeck Parking Reservation System</span>
          <span>24/7 Automated Gate Access · Level 1–3</span>
        </div>
      </footer>
    </div>
  );
}