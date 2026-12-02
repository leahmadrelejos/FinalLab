import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useParkingStore } from '../store/useParkingStore';

type LoginTab = 'driver_login' | 'driver_register' | 'admin';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab: LoginTab = tabParam === 'admin' ? 'admin' : 'driver_login';

  const user = useParkingStore((s) => s.user);
  const initializingAuth = useParkingStore((s) => s.initializingAuth);
  const adminStatus = useParkingStore((s) => s.adminStatus);
  const fetchAdminStatus = useParkingStore((s) => s.fetchAdminStatus);
  const loginDriver = useParkingStore((s) => s.loginDriver);
  const registerDriver = useParkingStore((s) => s.registerDriver);
  const loginAdmin = useParkingStore((s) => s.loginAdmin);
  const claimAdmin = useParkingStore((s) => s.claimAdmin);

  const [activeTab, setActiveTab] = useState<LoginTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPlate, setRegPlate] = useState('');

  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  useEffect(() => {
    if (tabParam === 'admin') {
      setActiveTab('admin');
      setError(null);
    } else if (tabParam === 'register') {
      setActiveTab('driver_register');
      setError(null);
    } else if (tabParam === 'driver') {
      setActiveTab('driver_login');
      setError(null);
    }
  }, [tabParam]);

  useEffect(() => {
    if (activeTab === 'admin') {
      fetchAdminStatus();
    }
  }, [activeTab, fetchAdminStatus]);

  if (initializingAuth) {
    return (
      <div className="mx-auto max-w-md py-12">
        <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/spaces'} replace />;
  }

  async function handleDriverLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await loginDriver(loginEmail, loginPassword);
      navigate('/spaces');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDriverRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await registerDriver({
        name: regName,
        email: regEmail,
        password: regPassword,
        defaultPlate: regPlate.trim() || undefined,
      });
      navigate('/spaces');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (adminStatus?.mode === 'setup_required') {
        await claimAdmin({
          name: adminName,
          email: adminEmail,
          password: adminPassword,
        });
      } else {
        await loginAdmin({
          email: adminStatus?.mode === 'passcode' ? undefined : adminEmail,
          password: adminPassword,
        });
      }
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate as admin.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          CivicDeck Account Access
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Sign in as a driver to reserve parking bays, or access the facility admin console.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-800 bg-slate-900 p-4">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('driver_login');
                setError(null);
              }}
              className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                activeTab === 'driver_login'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Driver Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('driver_register');
                setError(null);
              }}
              className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                activeTab === 'driver_register'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('admin');
                setError(null);
              }}
              className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                activeTab === 'admin'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Admin Login
            </button>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {activeTab === 'driver_login' && (
            <form onSubmit={handleDriverLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="driver@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4" />
                {loading ? 'Signing In...' : 'Sign In as Driver'}
              </button>
              <p className="text-center text-xs text-slate-500">
                New driver?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('driver_register');
                    setError(null);
                  }}
                  className="font-medium text-blue-600 hover:underline"
                >
                  Create an account
                </button>
              </p>
            </form>
          )}

          {activeTab === 'driver_register' && (
            <form onSubmit={handleDriverRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min. 8 chars"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div>
                  <label htmlFor="reg-plate" className="mb-1.5 block text-sm font-medium text-slate-700">
                    License Plate (Optional)
                  </label>
                  <input
                    id="reg-plate"
                    type="text"
                    maxLength={16}
                    value={regPlate}
                    onChange={(e) => setRegPlate(e.target.value.toUpperCase())}
                    placeholder="ABC-1234"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {loading ? 'Creating Account...' : 'Create Driver Account'}
              </button>
            </form>
          )}

          {activeTab === 'admin' && (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              {adminStatus?.mode === 'setup_required' ? (
                <>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
                    First-run setup: claim facility administrator access by setting your operator email and password. Setup locks automatically once claimed.
                  </div>
                  <div>
                    <label htmlFor="admin-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Administrator Name
                    </label>
                    <input
                      id="admin-name"
                      type="text"
                      required
                      minLength={2}
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Facility Manager"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Admin Email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@civicdeck.local"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Set Admin Password
                    </label>
                    <input
                      id="admin-password"
                      type="password"
                      required
                      minLength={8}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Min. 8 characters"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                </>
              ) : adminStatus?.mode === 'passcode' ? (
                <>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
                    Server passcode authentication is active. Enter the facility admin passcode to continue.
                  </div>
                  <div>
                    <label htmlFor="admin-passcode" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Admin Passcode
                    </label>
                    <input
                      id="admin-passcode"
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter admin passcode"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="admin-login-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Admin Email
                    </label>
                    <input
                      id="admin-login-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@civicdeck.local"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-login-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Admin Password
                    </label>
                    <input
                      id="admin-login-password"
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading || !adminStatus}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
              >
                {adminStatus?.mode === 'setup_required' ? (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    {loading ? 'Claiming Access...' : 'Claim Admin Access'}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    {loading ? 'Verifying...' : 'Sign In to Admin Console'}
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}