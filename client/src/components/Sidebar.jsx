import { useState } from 'react';
import {
  Activity,
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Megaphone,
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
  { label: 'Order Tracking', to: '/admin/order-tracking', icon: Activity },
  { label: 'Menu', to: '/admin/menu', icon: Pizza },
  { label: 'Tables', to: '/admin/tables', icon: QrCode },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Marketing & Offers', to: '/admin/marketing', icon: Megaphone },
  { label: 'Kitchen', to: '/kitchen', icon: Soup },
];

function Sidebar({ children, hideSidebar = false }) {
  const [open, setOpen] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="page-shell">
      {!hideSidebar && (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="fixed left-4 top-4 z-40 rounded-xl border border-[#35527c] bg-[#1d3356]/95 p-2.5 text-[#f5f9ff] shadow-lg md:hidden"
          >
            <Menu size={18} />
          </button>

          {open && (
            <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setOpen(false)} aria-hidden="true" />
          )}

          <aside
            className={`fixed left-0 top-0 z-50 h-full w-[290px] border-r border-[#35527c] bg-[#1d3356] p-6 text-[#f5f9ff] transition-transform md:translate-x-0 ${
              open ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="mb-8 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="rounded-2xl bg-gradient-to-br from-[#ff9a3e] to-[#ff7f1f] p-2.5 text-white shadow-[0_10px_22px_rgba(255,145,55,0.35)]">
                  <Sparkles size={15} />
                </div>
                <div>
                  <h2 className="text-xl font-semibold leading-tight tracking-tight text-[#f5f9ff]">Smart QR Cafe</h2>
                  <p className="text-sm font-medium leading-tight tracking-tight text-[#b8cdf1]">Admin Console</p>
                </div>
              </div>
              <button
                type="button"
                className="rounded-lg p-1 text-[#d4e3fb] hover:bg-[#29456f] md:hidden"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <nav className="space-y-2.5">
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/admin'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-2xl px-4 py-3 text-base font-semibold leading-tight transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-[#ff9330] to-[#ff8122] !text-white shadow-[0_12px_24px_rgba(255,138,38,0.35)]'
                        : '!text-[#d9e6ff] hover:bg-[#29456f] hover:!text-white'
                    }`
                  }
                >
                  <Icon size={18} className="transition-transform group-hover:scale-105" />
                  {label}
                </NavLink>
              ))}
            </nav>

            <button
              type="button"
              onClick={handleLogout}
              className="absolute bottom-6 left-6 right-6 flex items-center justify-center gap-2 rounded-2xl border border-[#e58b97] bg-[#6b384a] px-3 py-3 text-base font-semibold leading-tight text-[#ffe4e7] transition-all hover:bg-[#7c4557]"
            >
              <LogOut size={19} /> Logout
            </button>
          </aside>
        </>
      )}

      <main className={`p-4 ${hideSidebar ? 'pt-4 md:ml-0 md:p-6' : 'pt-16 md:ml-[290px] md:p-6'}`}>
        <div className={`mx-auto w-full ${hideSidebar ? 'max-w-none' : 'max-w-[1200px]'}`}>{children}</div>
      </main>
    </div>
  );
}

export default Sidebar;
