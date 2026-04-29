import React, { useState } from 'react';

const RAZORPAY_KEY = import.meta.env.VITE_RAZORPAY_KEY || '';

const UpiPaymentButton = () => {
  const [loading, setLoading] = useState(false);

  // Load Razorpay script
  const loadRazorpayScript = () =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handlePayment = async () => {
    setLoading(true);
    try {
      if (!RAZORPAY_KEY) {
        throw new Error('Razorpay key is missing. Set VITE_RAZORPAY_KEY in the client environment.');
      }

      // 1. Create order on backend
      const res = await fetch('/api/create-order', { method: 'POST' });
      const data = await res.json();
      if (!data.order_id || !data.amount) throw new Error('Order creation failed');

      // 2. Load Razorpay script
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error('Failed to load Razorpay');

      // 3. Open Razorpay checkout
      const options = {
        key: RAZORPAY_KEY,
        amount: data.amount,
        currency: 'INR',
        order_id: data.order_id,
        name: 'Cafe Order',
        description: 'Pay via UPI',
        method: {
          upi: true,
          card: false,
          netbanking: false,
          wallet: false,
        },
        handler: function (response) {
          alert('Payment Success!');
          // Log details
          console.log('Payment ID:', response.razorpay_payment_id);
          console.log('Order ID:', response.razorpay_order_id);
          console.log('Signature:', response.razorpay_signature);
        },
        modal: {
          ondismiss: function () {
            alert('Payment popup closed');
          },
        },
        theme: { color: '#06b6d4' },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        alert('Payment Failed: ' + response.error.description);
      });
      rzp.open();
    } catch (err) {
      alert(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handlePayment}
      disabled={loading}
      style={{
        background: 'linear-gradient(90deg,#06b6d4,#6366f1)',
        color: '#fff',
        padding: '1rem 2rem',
        border: 'none',
        borderRadius: '0.75rem',
        fontWeight: 'bold',
        fontSize: '1.1rem',
        cursor: loading ? 'not-allowed' : 'pointer',
        boxShadow: '0 4px 16px rgba(99,102,241,0.15)',
        transition: '0.2s',
        opacity: loading ? 0.7 : 1,
      }}
    >
      {loading ? 'Processing...' : 'Pay via UPI'}
    </button>
  );
};

export default UpiPaymentButton;
