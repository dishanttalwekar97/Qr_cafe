import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import OrderSummaryPanel from '../../components/OrderSummaryPanel';
import { useCart } from '../../context/CartContext';

function CheckoutPage() {
  const navigate = useNavigate();
  const { items, tableNumber } = useCart();
  const [form, setForm] = useState({ customerName: '', phone: '', email: '', instructions: '' });

  useEffect(() => {
    if (!items.length && window.location.pathname.includes('/checkout')) {
      navigate('/cart', { replace: true });
    }
  }, [items, navigate]);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  return (
    <div className="page-shell px-4 py-6 md:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="order-2 sm:order-1">
            <h1 className="text-3xl font-semibold text-[var(--text-primary)]">Checkout</h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Review your order details and confirm payment for Table #{tableNumber || 'N/A'}.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/cart')}
            className="order-1 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)] sm:order-2 sm:w-auto"
          >
            <ArrowLeft size={16} />
            Back to Cart
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.15fr,0.85fr]">
          <form className="card-base p-6 md:p-7" onSubmit={(e) => e.preventDefault()}>
            <div className="border-b border-[var(--border)] pb-5">
              <p className="text-sm font-medium text-[var(--accent-soft)]">Customer Details</p>
              <h2 className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">Contact information</h2>
              <p className="mt-2 text-sm text-[var(--text-muted)]">
                The cafe will use these details to identify your order and send your food bill.
              </p>
            </div>

            <div className="mt-6 space-y-5">
              <div className="grid gap-5 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
                    Customer Name
                  </span>
                  <input
                    required
                    name="customerName"
                    value={form.customerName}
                    onChange={handleChange}
                    className="input-base"
                    placeholder="Enter your full name"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
                    Phone Number
                  </span>
                  <input
                    required
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    className="input-base"
                    placeholder="Enter your phone number"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
                  Email Address <span className="text-red-500">*</span> <span className="text-xs font-normal text-[var(--text-muted)]">(for sending your food bill receipt)</span>
                </span>
                <input
                  required
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  className="input-base"
                  placeholder="Enter your email to get the bill (e.g. name@example.com)"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
                  Special Instructions
                </span>
                <textarea
                  rows={4}
                  name="instructions"
                  value={form.instructions}
                  onChange={handleChange}
                  className="input-base"
                  placeholder="Any notes for the cafe, such as less spicy or no onion."
                />
              </label>

            </div>
          </form>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="card-base p-6">
              <OrderSummaryPanel
                customerName={form.customerName}
                phone={form.phone}
                email={form.email}
                instructions={form.instructions}
              />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default CheckoutPage;
