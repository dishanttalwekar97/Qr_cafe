import { useEffect, useState } from 'react';
import { LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ cafeCode: '', username: '', password: '' });
  const [loading, setLoading] = useState(false);

  const redirectTo = location.state?.from || '/admin';

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const code = params.get('cafeCode') || params.get('code') || '';
    const user = params.get('username') || params.get('user') || '';
    if (code || user) {
      setForm((prev) => ({
        ...prev,
        cafeCode: code || prev.cafeCode,
        username: user || prev.username,
      }));
    }
  }, [location.search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      await login(form);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      const backendMessage = error?.response?.data?.message;
      const fallbackMessage = error?.response
        ? 'Invalid credentials or cafe code'
        : 'Cannot reach server. Please check backend URL and deployment status.';

      toast.error(backendMessage || fallbackMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_10%_10%,rgba(34,211,238,0.14),transparent_34%),radial-gradient(circle_at_85%_5%,rgba(139,92,246,0.14),transparent_34%),#070b16] px-4 py-10 text-[#e6eefc]">
      <div className="mx-auto grid w-full max-w-5xl gap-5 rounded-3xl border border-[#2a3552] bg-[#0f1628]/90 p-5 shadow-[0_25px_60px_rgba(0,0,0,0.42)] md:grid-cols-2 md:p-6">
        <div className="rounded-2xl border border-[#2c4262] bg-[#0d1c33] p-6">
          <div className="mb-6 inline-flex rounded-2xl border border-[#3d5480] bg-[#10203b] p-3 text-[#67e8f9]">
            <Sparkles size={22} />
          </div>

          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8ea2c1]">Admin Portal</p>
          <h1 className="mt-2 text-3xl font-semibold text-[#e6eefc]">Smart QR Cafe</h1>
          <p className="mt-3 text-sm text-[#9fb2ce]">
            Sign in to monitor operations, manage menu items, and track orders in real time.
          </p>

          <div className="mt-8 space-y-3 text-sm">
            <div className="flex items-center gap-2 rounded-xl border border-[#2f4668] bg-[#101b31] px-3 py-2">
              <ShieldCheck size={16} className="text-[#a5b4fc]" />
              <span className="text-[#bfd0ea]">Secure role-based admin access</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-[#2f4668] bg-[#101b31] px-3 py-2">
              <LockKeyhole size={16} className="text-[#67e8f9]" />
              <span className="text-[#bfd0ea]">Protected management dashboard</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#2c4262] bg-[#0d1c33] p-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#8ea2c1]">Sign in</p>
          <h2 className="mb-1 text-2xl font-semibold text-[#e6eefc]">Welcome back</h2>
          <p className="mb-6 text-sm text-[#9fb2ce]">Use your admin credentials to continue.</p>


          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="mb-2 block text-sm text-[#9fb2ce]">Cafe Code</label>
              <input
                className="w-full rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3 text-[#e6eefc] outline-none transition-all placeholder:text-[#667ea3] focus:border-[#4a6ea2] focus:ring-2 focus:ring-[#4a6ea2]/25"
                value={form.cafeCode}
                onChange={(e) => setForm((prev) => ({ ...prev, cafeCode: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-[#9fb2ce]">Username</label>
              <input
                className="w-full rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3 text-[#e6eefc] outline-none transition-all placeholder:text-[#667ea3] focus:border-[#4a6ea2] focus:ring-2 focus:ring-[#4a6ea2]/25"
                value={form.username}
                onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-[#9fb2ce]">Password</label>
              <input
                type="password"
                className="w-full rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3 text-[#e6eefc] outline-none transition-all placeholder:text-[#667ea3] focus:border-[#4a6ea2] focus:ring-2 focus:ring-[#4a6ea2]/25"
                value={form.password}
                onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                required
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-[#06b6d4] to-[#6366f1] px-4 py-3 font-semibold text-white shadow-[0_12px_24px_rgba(99,102,241,0.35)] transition-all hover:brightness-105 disabled:opacity-70"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;