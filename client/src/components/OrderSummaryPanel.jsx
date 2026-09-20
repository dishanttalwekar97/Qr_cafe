import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { createCashOrder, createRazorpayOrder, updatePendingPaymentStatus, verifyRazorpayPayment } from '../services/orderService';
import { loadRazorpayCheckout } from '../utils/loadRazorpayCheckout';

const currencyFormatter = (value) => `Rs ${Number(value || 0).toFixed(2)}`;

export default function OrderSummaryPanel({
  customerName = '',
  phone = '',
  email = '',
  instructions = '',
}) {
  const navigate = useNavigate();
  const { items, subtotal, qrToken } = useCart();
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [loading, setLoading] = useState(false);

  const total = subtotal;

  const handlePayNow = async () => {
    if (!qrToken) {
      alert('QR token missing. Open the menu via the QR link first.');
      return;
    }

    if (!customerName.trim() || !phone.trim() || !email.trim()) {
      alert('Please enter your Name, Phone Number, and Email Address to place your order and receive your food bill.');
      return;
    }

    if (!items.length) {
      alert('Your cart is empty.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        instructions: instructions.trim(),
        items: items.map((item) => ({
          menuItem: item._id,
          quantity: item.quantity,
        })),
        paymentMethod,
      };

      if (paymentMethod === 'cod') {
        const order = await createCashOrder(qrToken, payload);
        navigate(`/order-status/${order.orderId}`);
        return;
      }

      const createResp = await createRazorpayOrder(qrToken, payload);
      const { amount, keyId, orderId, razorpayOrderId } = createResp;

      const loaded = await loadRazorpayCheckout();
      if (!loaded) {
        throw new Error('Failed to load Razorpay checkout script');
      }

      const options = {
        key: keyId,
        amount,
        currency: createResp.currency || 'INR',
        name: 'Cafe Order',
        description: createResp.description || `Table order - ${orderId}`,
        order_id: razorpayOrderId,
        prefill: {
          name: customerName.trim(),
          contact: phone.trim(),
          email: email.trim(),
        },
        handler: async (resp) => {
          try {
            await verifyRazorpayPayment(qrToken, {
              orderId,
              razorpayOrderId,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            navigate(`/order-status/${orderId}`);
          } catch (err) {
            await updatePendingPaymentStatus(qrToken, {
              orderId,
              paymentStatus: 'failed',
              failureReason: err.message || 'verification_failed',
            }).catch(() => { });
            alert(`Payment verification failed: ${err.message || ''}`);
          }
        },
        modal: {
          ondismiss: async () => {
            try {
              await updatePendingPaymentStatus(qrToken, {
                orderId,
                paymentStatus: 'cancelled',
              });
            } catch (_) { }
          },
        },
        theme: { color: '#7b4b28' },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (resp) => {
        try {
          await updatePendingPaymentStatus(qrToken, {
            orderId,
            paymentStatus: 'failed',
            razorpayPaymentId: resp.error?.metadata?.payment_id || '',
            failureReason: resp.error?.description || 'payment_failed',
          });
        } catch (_) { }

        alert(`Payment failed: ${resp.error?.description || 'Unknown'}`);
      });

      rzp.open();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || err.message || 'Payment flow failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="border-b border-[var(--border)] pb-4">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Order Summary</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Review your items and select a payment method.
        </p>
      </div>

      <div className="mt-5 space-y-5">
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item._id} className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
              <div>
                <div className="font-medium text-[var(--text-primary)]">{item.name}</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">
                  Qty {item.quantity} | {currencyFormatter(item.price)} each
                </div>
              </div>
              <div className="text-sm font-semibold text-[var(--accent)]">
                {currencyFormatter(item.quantity * item.price)}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
          <div className="flex justify-between text-sm text-[var(--text-muted)]">
            <span>Subtotal</span>
            <span>{currencyFormatter(subtotal)}</span>
          </div>
          <div className="mt-2 flex justify-between text-sm text-[var(--text-muted)]">
            <span>Service Fee</span>
            <span>Free</span>
          </div>
          <div className="mt-4 flex justify-between border-t border-[var(--border)] pt-4 text-base font-semibold text-[var(--text-primary)]">
            <span>Total</span>
            <span className="text-[var(--accent)]">{currencyFormatter(total)}</span>
          </div>
        </div>

        <div>
          <div className="mb-3 text-sm font-medium text-[var(--text-primary)]">Payment Method</div>
          <div className="space-y-3">
            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${paymentMethod === 'razorpay' ? 'border-[var(--accent-soft)] bg-[var(--bg-elevated)]' : 'border-[var(--border)] bg-[var(--bg-card)]'}`}>
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === 'razorpay'}
                onChange={() => setPaymentMethod('razorpay')}
                className="mt-1"
              />
              <div>
                <div className="font-medium text-[var(--text-primary)]">Pay Online</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">UPI, card, or net banking</div>
              </div>
            </label>

            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${paymentMethod === 'cod' ? 'border-[var(--accent-soft)] bg-[var(--bg-elevated)]' : 'border-[var(--border)] bg-[var(--bg-card)]'}`}>
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === 'cod'}
                onChange={() => setPaymentMethod('cod')}
                className="mt-1"
              />
              <div>
                <div className="font-medium text-[var(--text-primary)]">Cash on Counter</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">Place the order now and pay at the cafe</div>
              </div>
            </label>
          </div>
        </div>

        <button
          onClick={handlePayNow}
          disabled={loading}
          className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? 'Processing...' : paymentMethod === 'cod' ? 'Place Order' : 'Continue to Payment'}
        </button>
      </div>
    </div>
  );
}
