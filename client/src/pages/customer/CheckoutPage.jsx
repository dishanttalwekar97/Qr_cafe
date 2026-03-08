import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useOrder } from '../../context/OrderContext';
import { placeOrder } from '../../services/orderService';

function CheckoutPage() {
  const navigate = useNavigate();
  const { items, tableNumber, subtotal, clearCart } = useCart();
  const { setCurrentOrder } = useOrder();

  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    instructions: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!items.length) {
      navigate(`/table/${tableNumber || 1}`, { replace: true });
    }
  }, [items.length, navigate, tableNumber]);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);

      const payload = {
        tableNumber,
        customerName: form.customerName,
        phone: form.phone,
        instructions: form.instructions,
        totalPrice: subtotal,
        items: items.map((item) => ({
          menuItem: item._id,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
        })),
      };

      const order = await placeOrder(payload);
      setCurrentOrder(order);
      clearCart();
      toast.success('Order placed successfully!');
      navigate(`/order-status/${order._id}`);
    } catch {
      toast.error('Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell px-4 py-6 md:px-6">
      <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[1.2fr,1fr]">
        <form onSubmit={handleSubmit} className="card-base p-5">
          <h1 className="mb-5 text-2xl font-semibold text-[var(--text-primary)]">Checkout</h1>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm text-[var(--text-muted)]">Customer Name *</label>
              <input
                required
                name="customerName"
                value={form.customerName}
                onChange={handleChange}
                className="input-base"
                placeholder="Enter your name"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-[var(--text-muted)]">Phone *</label>
              <input
                required
                name="phone"
                value={form.phone}
                onChange={handleChange}
                className="input-base"
                placeholder="Enter phone number"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-[var(--text-muted)]">Special Instructions</label>
              <textarea
                rows={4}
                name="instructions"
                value={form.instructions}
                onChange={handleChange}
                className="input-base"
                placeholder="No onions, extra spicy, etc."
              />
            </div>

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? 'Confirming...' : 'Confirm Order'}
            </button>
          </div>
        </form>

        <aside className="card-base h-fit p-5">
          <h2 className="mb-4 text-lg font-semibold text-[var(--text-primary)]">Order Summary</h2>
          <ul className="space-y-2 text-sm text-[var(--text-primary)]">
            {items.map((item) => (
              <li key={item._id} className="flex justify-between">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span>₹{item.quantity * item.price}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <div className="flex justify-between text-sm text-[var(--text-muted)]">
              <span>Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="mt-2 flex justify-between text-lg font-bold text-[var(--accent)]">
              <span>Total</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default CheckoutPage;