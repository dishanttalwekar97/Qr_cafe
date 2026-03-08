import { useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Pizza,
  QrCode,
  Soup,
  Sparkles,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const links = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
  { label: 'Orders', to: '/admin/orders', icon: ClipboardList },
  { label: 'Menu', to: '/admin/menu', icon: Pizza },
  { label: 'Tables', to: '/admin/tables', icon: QrCode },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Kitchen', to: '/kitchen', icon: Soup },
];

function Sidebar({ children }) {
  const [open, setOpen] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="page-shell">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed left-4 top-4 z-40 rounded-xl border border-[#334155] bg-[#1e293b]/90 p-2.5 text-white shadow-lg md:hidden"
      >
        <Menu size={18} />
      </button>

      {open && (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setOpen(false)} aria-hidden="true" />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 h-full w-72 border-r border-[#334155] bg-[#111d33]/95 p-5 backdrop-blur-xl transition-transform md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-gradient-to-br from-[#f97316] to-[#fb923c] p-2 text-white">
              <Sparkles size={14} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#f97316]">Smart QR Cafe</h2>
              <p className="text-xs text-[#94a3b8]">Admin Console</p>
            </div>
          </div>
          <button type="button" className="md:hidden" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <nav className="space-y-2">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#f97316] to-[#fb923c] text-white shadow-lg shadow-[#f97316]/20'
                    : 'text-[#94a3b8] hover:bg-[#273548] hover:text-white'
                }`
              }
            >
              <Icon size={16} className="transition-transform group-hover:scale-110" />
              {label}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="absolute bottom-5 left-5 right-5 flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/20 px-3 py-2.5 text-sm font-semibold text-red-300 transition-all hover:bg-red-500/30"
        >
          <LogOut size={16} /> Logout
        </button>
      </aside>

      <main className="p-4 pt-16 md:ml-72 md:p-6">
        <div className="mx-auto w-full max-w-[1200px]">{children}</div>
      </main>
    </div>
  );
}

export default Sidebar;