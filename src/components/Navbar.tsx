import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useParkingStore } from '../store/useParkingStore';

export function Navbar() {
  const user = useParkingStore((s) => s.user);
  const logout = useParkingStore((s) => s.logout);
  const navigate = useNavigate();

  function handleSignOut() {
    logout();
    navigate('/');
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
      isActive
        ? 'border-sky-400 text-white'
        : 'border-transparent text-slate-300 hover:text-white'
    }`;

  return (
    <header className="border-b border-slate-800 bg-slate-900 text-white">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-4">
        <Link
          to={user ? '/spaces' : '/'}
          className="whitespace-nowrap shrink-0 font-display text-lg font-bold tracking-tight text-white focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          CivicDeck
        </Link>

        <nav aria-label="Primary Navigation" className="flex items-center gap-6">
          <NavLink to="/spaces" className={navLinkClass}>
            Spaces
          </NavLink>
        </nav>

        {user && (
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700"
            >
              Sign Out ({user.role === 'admin' ? 'Admin' : user.name.split(' ')[0]})
            </button>
          </div>
        )}
      </div>
    </header>
  );
}