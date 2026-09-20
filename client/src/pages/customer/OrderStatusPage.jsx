import { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, ChefHat, CircleDot, PackageCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useParams } from 'react-router-dom';
import useSocket from '../../hooks/useSocket';
import { useCart } from '../../context/CartContext';
import { getOrderById } from '../../services/orderService';

const steps = [
  { key: 'confirmed', label: 'Order Confirmed', icon: CircleDot },
  { key: 'preparing', label: 'Preparing', icon: ChefHat },
  { key: 'ready', label: 'Ready', icon: PackageCheck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
];

const statusPillStyles = {
  pending_payment: 'border-slate-400/40 bg-slate-400/15 text-slate-200',
  confirmed: 'border-amber-400/40 bg-amber-400/15 text-amber-200',
  failed: 'border-red-400/40 bg-red-400/15 text-red-200',
  cancelled: 'border-slate-400/40 bg-slate-400/15 text-slate-200',
  preparing: 'border-blue-400/40 bg-blue-400/15 text-blue-200',
  ready: 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200',
  delivered: 'border-green-400/40 bg-green-400/15 text-green-200',
};

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const formatTime = (value) => new Date(value).toLocaleTimeString();

const paymentMethodLabels = {
  razorpay: 'Razorpay',
  upi: 'UPI',
};

const paymentStatusLabels = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

function OrderStatusPage() {
  const { id } = useParams();
  const socket = useSocket();
  const { qrToken } = useCart();
  const [order, setOrder] = useState(null);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const data = await getOrderById(id, qrToken);
        setOrder(data);
        socket.emit('joinTable', { qrToken });
      } catch {
        toast.error('Unable to fetch order status');
      }
    };

    if (!qrToken) {
      toast.error('QR session expired. Please rescan the table QR code.');
      return undefined;
    }

    fetchOrder();
    const interval = setInterval(fetchOrder, 10000);

    return () => clearInterval(interval);
  }, [id, qrToken, socket]);

  useEffect(() => {
    const onOrderUpdate = ({ orderId, status }) => {
      if (orderId === id) {
        setOrder((prev) => (prev ? { ...prev, status, updatedAt: new Date().toISOString() } : prev));
      }
    };

    socket.on('orderUpdated', onOrderUpdate);
    return () => socket.off('orderUpdated', onOrderUpdate);
  }, [socket, id]);

  const currentStepIndex = useMemo(() => {
    if (!order) return 0;
    return Math.max(0, steps.findIndex((step) => step.key === order.status));
  }, [order]);

  const progress = useMemo(() => ((currentStepIndex + 1) / steps.length) * 100, [currentStepIndex]);

  if (!order) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1321] text-[#8fa2bd]">
        <div className="rounded-2xl border border-[#223350] bg-[#111c2f] px-6 py-4 text-sm font-semibold">
          Loading order status...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_10%_10%,rgba(59,130,246,0.16),transparent_35%),radial-gradient(circle_at_90%_0%,rgba(249,115,22,0.1),transparent_30%),#070d19] px-4 py-8 text-white md:px-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="rounded-3xl border border-[#223350] bg-[#111c2f]/90 p-6 shadow-[0_20px_55px_rgba(0,0,0,0.35)]">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7f94b1]">Live Tracking</p>
              <h1 className="mt-1 text-3xl font-semibold">Order Status</h1>
              <p className="mt-1 text-sm text-[#8fa2bd]">
                Order #{order._id.slice(-6)} • Table #{order.tableNumber}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${statusPillStyles[order.status] || statusPillStyles.confirmed}`}
              >
                {order.status}
              </span>

              <button
                type="button"
                className="rounded-xl border border-[#315384] bg-[#1a2d49] px-4 py-2 text-sm font-semibold text-[#dce7ff] transition-all hover:border-[#4d6fa3] hover:bg-[#203557]"
                onClick={() => {
                  socket.emit('callWaiter', { qrToken });
                  toast.success('Waiter has been notified');
                }}
              >
                <Bell className="mr-1 inline" size={16} /> Call Waiter
              </button>
            </div>
          </div>

          <div className="mb-4 h-2 overflow-hidden rounded-full bg-[#1b2941]">
            <div className="h-full rounded-full bg-gradient-to-r from-[#3b82f6] to-[#60a5fa] transition-all" style={{ width: `${progress}%` }} />
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const completed = index < currentStepIndex;
              const active = index === currentStepIndex;

              return (
                <motion.div
                  key={step.key}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-xl border p-4 transition-all ${
                    completed
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : active
                        ? 'border-[#4f8cff]/45 bg-[#1d3254] shadow-[0_0_22px_rgba(59,130,246,0.3)]'
                        : 'border-[#263a58] bg-[#0f1a2d]'
                  }`}
                >
                  <div className="mb-2 flex items-center gap-2">
                    <Icon size={16} className={completed ? 'text-emerald-300' : active ? 'text-[#7eb0ff]' : 'text-[#88a0bd]'} />
                    <p className="text-sm font-semibold text-[#dce7f7]">{step.label}</p>
                  </div>
                  <p className="text-xs text-[#8fa2bd]">
                    {index === 0
                      ? formatTime(order.createdAt)
                      : index <= currentStepIndex
                        ? formatTime(order.updatedAt || order.createdAt)
                        : 'Pending'}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-[#223350] bg-[#111c2f]/90 p-6 shadow-[0_20px_55px_rgba(0,0,0,0.35)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-[#eaf1ff]">Order Items</h2>
            <p className="rounded-full border border-[#2a4368] bg-[#13243b] px-3 py-1 text-xs font-semibold text-[#97abd0]">
              {order.items.length} item{order.items.length > 1 ? 's' : ''}
            </p>
          </div>

          <div className="space-y-2">
            {order.items.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-[#263a58] bg-[#0f1a2d] px-4 py-3"
              >
                <p className="text-sm text-[#d8e4f8]">
                  <span className="font-semibold">{item.quantity} ×</span> {item.name}
                </p>
                <p className="text-sm font-semibold text-[#c8d8f4]">{formatCurrency(item.price * item.quantity)}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#263a58] pt-4">
            <div className="text-sm text-[#90a3bf]">
              <p>Thank you! Your order is being tracked in real-time.</p>
              {order.customerEmail && (
                <p className="mt-1 font-medium text-emerald-400">
                  ✉️ Food bill receipt sent to: <span className="underline">{order.customerEmail}</span>
                </p>
              )}
              <p className="mt-1">Payment method: {paymentMethodLabels[order.paymentMethod] || 'Razorpay'}</p>
              <p className="mt-1">Payment status: {paymentStatusLabels[order.paymentStatus] || 'Pending'}</p>
            </div>
            <p className="text-2xl font-bold text-[#60a5fa]">Total: {formatCurrency(order.totalPrice)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrderStatusPage;
