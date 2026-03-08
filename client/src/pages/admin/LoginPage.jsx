import { useState } from 'react';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ username: '', password: '' });
  const [loading, setLoading] = useState(false);

  const redirectTo = location.state?.from || '/admin';

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      await login(form);
      navigate(redirectTo, { replace: true });
    } catch {
      toast.error('Invalid username or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0f172a] px-4">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-[#f97316]/20 blur-3xl" />

      <div className="card-base relative w-full max-w-md p-7">
        <p className="mb-2 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#94a3b8]">Admin Portal</p>
        <h1 className="mb-1 text-center text-3xl font-semibold text-[#f97316]">Smart QR Cafe</h1>
        <p className="mb-6 text-center text-sm text-[#94a3b8]">Sign in to manage orders, menu, tables, and analytics.</p>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="mb-2 block text-sm text-[#94a3b8]">Username</label>
            <input
              className="input-base"
              value={form.username}
              onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))}
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-[#94a3b8]">Password</label>
            <input
              type="password"
              className="input-base"
              value={form.password}
              onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              required
            />
          </div>

          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;