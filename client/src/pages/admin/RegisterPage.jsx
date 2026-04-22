import { useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';

function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '',
    password: '',
    tenantName: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/api/auth/register', form);
      toast.success('Registration successful! Please log in.');
      navigate('/admin/login');
    } catch (error) {
      const backendMessage = error?.response?.data?.message;
      toast.error(backendMessage || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#070b16] px-4 py-10 text-[#e6eefc]">
      <form
        className="w-full max-w-md space-y-6 rounded-2xl border border-[#2a3552] bg-[#0f1628]/90 p-8 shadow-lg"
        onSubmit={handleSubmit}
      >
        <h2 className="text-2xl font-bold mb-2">Create Your Cafe Workspace</h2>
        <p className="mb-6 text-[#9fb2ce]">Sign up to start managing your cafe as a SaaS tenant.</p>
        <div>
          <label className="block mb-1 text-[#9fb2ce]">Cafe Name</label>
          <input
            className="w-full rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3 text-[#e6eefc] outline-none placeholder:text-[#667ea3]"
            value={form.tenantName}
            onChange={(e) => setForm((prev) => ({ ...prev, tenantName: e.target.value }))}
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-[#9fb2ce]">Admin Username</label>
          <input
            className="w-full rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3 text-[#e6eefc] outline-none placeholder:text-[#667ea3]"
            value={form.username}
            onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))}
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-[#9fb2ce]">Admin Password</label>
          <input
            type="password"
            className="w-full rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3 text-[#e6eefc] outline-none placeholder:text-[#667ea3]"
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
            required
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-xl bg-[#67e8f9] py-3 font-semibold text-[#0f1628] transition-all hover:bg-[#38bdf8] disabled:opacity-60"
          disabled={loading}
        >
          {loading ? 'Registering...' : 'Register'}
        </button>
        <p className="text-center text-[#8ea2c1] text-sm mt-4">
          Already have an account?{' '}
          <a href="/admin/login" className="text-[#67e8f9] hover:underline">
            Log in
          </a>
        </p>
      </form>
    </div>
  );
}

export default RegisterPage;
