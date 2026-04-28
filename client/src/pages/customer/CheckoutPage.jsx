import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useOrder } from '../../context/OrderContext';
import UpiPaymentButton from '../../components/UpiPaymentButton';

const paymentMethodLabels = {
  upi: 'UPI',
  razorpay: 'All online methods',
};

function CheckoutPage() {
  const navigate = useNavigate();
  const { items, tableNumber, qrToken, subtotal, clearCart } = useCart();
  const { setCurrentOrder } = useOrder();

  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    instructions: '',
    paymentMethod: 'upi',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Only redirect if cart is empty and user is still on the checkout page
    // Prevent redirect if cart is cleared after successful order (since navigate to order-status already happens)
    if (!items.length) {
      // Check if current path is /checkout (to avoid redirecting from order-status page)
      if (window.location.pathname.includes('/checkout')) {
        navigate(qrToken ? `/scan/${qrToken}` : '/admin/login', { replace: true });
      }
    }
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);

      const payload = {
        customerName: form.customerName,
        phone: form.phone,
        instructions: form.instructions,
        paymentMethod: form.paymentMethod,
        items: items.map((item) => ({
          menuItem: item._id,
          quantity: item.quantity,
        })),
      };

      const scriptLoaded = await loadRazorpayCheckout();
      if (!scriptLoaded || !window.Razorpay) {
        throw new Error('Unable to load Razorpay checkout.');
      }

      const razorpayConfig = await createRazorpayOrder(qrToken, payload);

      await new Promise((resolve, reject) => {
        const finalizeFailure = async (paymentStatus, failureReason, razorpayPaymentId = '') => {
          try {
            await updatePendingPaymentStatus(qrToken, {
              orderId: razorpayConfig.orderId,
              paymentStatus,
              razorpayPaymentId,
              failureReason,
            });
          } catch {
            // Best-effort status sync only.
          }
        };

        const isUpiCheckout = form.paymentMethod === 'upi';

        const razorpay = new window.Razorpay({
          return (
            <div className="page-shell px-4 py-6 md:px-6">
              <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[1.2fr,1fr]">
                <form className="card-base p-5">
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

                    {/* UPI Payment Button */}
                    <div className="mt-6">
                      <UpiPaymentButton />
                    </div>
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
      toast.error(error?.message || 'Failed to place order');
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
              <label className="mb-2 block text-sm text-[var(--text-muted)]">Payment Method</label>
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(paymentMethodLabels).map(([value, label]) => {
                  const active = form.paymentMethod === value;
                  return (
                    <label
                      key={value}
                      className={`cursor-pointer rounded-2xl border p-4 transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border)] bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={value}
                        checked={active}
                        onChange={handleChange}
                        className="sr-only"
                      />
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium text-[var(--text-primary)]">{label}</span>
                        <span className="text-xs uppercase tracking-wide text-[var(--text-muted)]">
                          {value === 'upi' ? 'App / QR' : 'Cards / UPI / more'}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-[var(--text-muted)]">
                        {value === 'upi'
                          ? 'On mobile, Razorpay will open supported UPI apps. On desktop, customers can scan the QR code.'
                          : 'Show the full Razorpay checkout with all enabled payment options.'}
                      </p>
                    </label>
                  );
                })}
              </div>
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
              {submitting ? 'Processing...' : 'Pay & Confirm Order'}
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
            <div className="mt-2 flex justify-between text-sm text-[var(--text-muted)]">
              <span>Payment</span>
              <span>{paymentMethodLabels[form.paymentMethod]}</span>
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
