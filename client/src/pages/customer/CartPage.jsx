import { Minus, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';

function CartPage() {
  const navigate = useNavigate();
  const { items, tableNumber, qrToken, subtotal, removeItem, updateQuantity } = useCart();

  const serviceCharge = subtotal * 0.05;
  const total = subtotal + serviceCharge;

  return (
    <div className="page-shell px-4 py-6 md:px-6">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-1 text-2xl font-semibold text-[var(--text-primary)]">Your Cart</h1>
        <p className="mb-6 text-sm text-[var(--text-muted)]">Table #{tableNumber || 'N/A'}</p>

        {items.length === 0 ? (
          <div className="card-base p-6 text-center">
            <p className="text-[var(--text-muted)]">No items in cart yet.</p>
            <button
              type="button"
              className="btn-primary mt-4"
              onClick={() => navigate(qrToken ? `/scan/${qrToken}` : '/admin/login')}
            >
              Browse Menu
            </button>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[2fr,1fr]">
            <div className="space-y-3">
              {items.map((item) => (
                <div key={item._id} className="card-base p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-[var(--text-primary)]">{item.name}</h3>
                      <p className="text-sm text-[var(--text-muted)]">₹{item.price} each</p>
                    </div>
                    <button
                      type="button"
                      className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                      onClick={() => removeItem(item._id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item._id, item.quantity - 1)}
                        className="rounded-lg border border-[var(--border)] p-1 hover:bg-[var(--bg-elevated)]"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="min-w-8 text-center font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item._id, item.quantity + 1)}
                        className="rounded-lg border border-[var(--border)] p-1 hover:bg-[var(--bg-elevated)]"
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    <p className="font-bold text-[var(--accent)]">₹{item.price * item.quantity}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="card-base h-fit p-5">
              <h2 className="mb-4 text-lg font-semibold text-[var(--text-primary)]">Bill Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>Subtotal</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>Service Charge (5%)</span>
                  <span>₹{serviceCharge.toFixed(2)}</span>
                </div>
                <div className="mt-3 flex justify-between border-t border-[var(--border)] pt-3 text-base font-bold text-[var(--text-primary)]">
                  <span>Total</span>
                  <span className="text-[var(--accent)]">₹{total.toFixed(2)}</span>
                </div>
              </div>

              <button type="button" className="btn-primary mt-5 w-full" onClick={() => navigate('/checkout')}>
                Place Order
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default CartPage;
