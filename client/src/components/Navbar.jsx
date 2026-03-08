import { ShoppingCart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';

function Navbar({ title, rightContent }) {
  const navigate = useNavigate();
  const { items } = useCart();

  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[#faf6f1]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">Smart QR Cafe</p>
          <h1 className="text-lg font-semibold text-[var(--accent)]">{title}</h1>
        </div>

        <div className="flex items-center gap-3">
          {rightContent}
          <button
            type="button"
            onClick={() => navigate('/cart')}
            className="relative rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-2.5 text-[var(--text-primary)] transition-all hover:-translate-y-0.5 hover:bg-[var(--bg-elevated)]"
          >
            <ShoppingCart size={18} />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-[#fffaf5] shadow shadow-[#5a3214]/30">
                {count}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

export default Navbar;