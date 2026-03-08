import { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, ChefHat, CircleDot, PackageCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useParams } from 'react-router-dom';
import useSocket from '../../hooks/useSocket';
import { getOrderById } from '../../services/orderService';

const steps = [
  { key: 'placed', label: 'Order Placed', icon: CircleDot },
  { key: 'preparing', label: 'Preparing', icon: ChefHat },
  { key: 'ready', label: 'Ready', icon: PackageCheck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
];

function OrderStatusPage() {
  const { id } = useParams();
  const socket = useSocket();
  const [order, setOrder] = useState(null);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const data = await getOrderById(id);
        setOrder(data);
        socket.emit('joinTable', { tableNumber: data.tableNumber });
      } catch {
        toast.error('Unable to fetch order status');
      }
    };

    fetchOrder();
    const interval = setInterval(fetchOrder, 10000);

    return () => clearInterval(interval);
  }, [id, socket]);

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

  if (!order) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f172a] text-[#94a3b8]">
        Loading order status...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] px-4 py-8 text-white md:px-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="card-base p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold">Order Status</h1>
              <p className="text-sm text-[#94a3b8]">
                Order #{order._id.slice(-6)} • Table #{order.tableNumber}
              </p>
            </div>

            <button
              type="button"
              className="rounded-xl border border-[#334155] bg-[#1e293b] px-4 py-2 text-sm font-semibold hover:bg-[#273548]"
              onClick={() => {
                socket.emit('callWaiter', { tableNumber: order.tableNumber });
                toast.success('Waiter has been notified');
              }}
            >
              <Bell className="mr-1 inline" size={16} /> Call Waiter
            </button>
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
                      ? 'border-green-500/40 bg-green-500/10'
                      : active
                        ? 'border-[#f97316]/40 bg-[#f97316]/10 shadow-[0_0_30px_rgba(249,115,22,0.25)]'
                        : 'border-[#334155] bg-[#0f172a]'
                  }`}
                >
                  <div className="mb-2 flex items-center gap-2">
                    <Icon size={16} className={completed ? 'text-green-400' : active ? 'text-[#f97316]' : 'text-[#94a3b8]'} />
                    <p className="text-sm font-semibold">{step.label}</p>
                  </div>
                  <p className="text-xs text-[#94a3b8]">
                    {index === 0
                      ? new Date(order.createdAt).toLocaleTimeString()
                      : index <= currentStepIndex
                        ? new Date(order.updatedAt || order.createdAt).toLocaleTimeString()
                        : 'Pending'}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div className="card-base p-6">
          <h2 className="mb-4 text-lg font-semibold">Order Items</h2>
          <ul className="space-y-2 text-sm text-[#cbd5e1]">
            {order.items.map((item, idx) => (
              <li key={`${item.name}-${idx}`} className="flex justify-between">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span>₹{item.price * item.quantity}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-[#334155] pt-4 text-right text-lg font-bold text-[#f97316]">
            Total: ₹{order.totalPrice}
          </p>
        </div>
      </div>
    </div>
  );
}

export default OrderStatusPage;