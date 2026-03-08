import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import Sidebar from '../../components/Sidebar';
import OrderCard from '../../components/OrderCard';
import { useOrder } from '../../context/OrderContext';
import useSocket from '../../hooks/useSocket';
import useSound from '../../hooks/useSound';

const filters = ['all', 'placed', 'preparing', 'ready', 'delivered'];

function OrdersPage() {
  const { orders, fetchOrders, setOrders, updateStatus } = useOrder();
  const socket = useSocket();
  const { playAlert } = useSound();
  const [activeFilter, setActiveFilter] = useState('all');

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    socket.emit('joinAdmin');

    const onNewOrder = (order) => {
      setOrders((prev) => [order, ...prev]);
      toast.success(`New order received for Table #${order.tableNumber}`);
      playAlert();
    };

    const onOrderUpdated = ({ orderId, status }) => {
      setOrders((prev) =>
        prev.map((order) => (order._id === orderId ? { ...order, status } : order))
      );
    };

    const onCallWaiter = ({ tableNumber }) => {
      toast(`Table #${tableNumber} is calling a waiter`, { icon: '🔔' });
    };

    socket.on('newOrder', onNewOrder);
    socket.on('orderUpdated', onOrderUpdated);
    socket.on('callWaiter', onCallWaiter);

    return () => {
      socket.off('newOrder', onNewOrder);
      socket.off('orderUpdated', onOrderUpdated);
      socket.off('callWaiter', onCallWaiter);
    };
  }, [socket, setOrders, playAlert]);

  const filteredOrders = useMemo(
    () =>
      activeFilter === 'all'
        ? orders
        : orders.filter((order) => order.status === activeFilter),
    [orders, activeFilter]
  );

  return (
    <Sidebar>
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#94a3b8]">Operations</p>
          <h1 className="section-title">Orders</h1>
        </div>
        <p className="rounded-full border border-[#334155] bg-[#1e293b]/80 px-3 py-1 text-xs text-[#94a3b8]">
          Real-time updates enabled
        </p>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {filters.map((filter) => {
          const active = activeFilter === filter;
          return (
            <button
              key={filter}
              type="button"
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
                active
                  ? 'border-[#f97316] bg-gradient-to-r from-[#f97316] to-[#fb923c] text-white shadow-md shadow-[#f97316]/20'
                  : 'border-[#334155] bg-[#1e293b]/80 text-[#94a3b8] hover:bg-[#273548] hover:text-white'
              }`}
              onClick={() => setActiveFilter(filter)}
            >
              {filter[0].toUpperCase() + filter.slice(1)}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <AnimatePresence>
          {filteredOrders.map((order) => (
            <motion.div
              key={order._id}
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              layout
            >
              <OrderCard order={order} onStatusChange={updateStatus} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Sidebar>
  );
}

export default OrdersPage;