import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import KitchenOrderCard from '../../components/KitchenOrderCard';
import useSocket from '../../hooks/useSocket';
import useSound from '../../hooks/useSound';
import { useAuth } from '../../context/AuthContext';
import { getKitchenOrders, updateOrderStatus } from '../../services/orderService';

function KitchenDisplayPage() {
  const socket = useSocket();
  const { playAlert } = useSound();
  const { admin } = useAuth();
  const [orders, setOrders] = useState([]);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const loadOrders = async () => {
      try {
        const data = await getKitchenOrders();
        setOrders(data);
      } catch {
        setOrders([]);
      }
    };

    loadOrders();
    const interval = setInterval(loadOrders, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!admin?.tenantId) {
      return undefined;
    }

    socket.emit('joinAdmin', { tenantId: admin.tenantId });

    const onNewOrder = (order) => {
      setOrders((prev) => [order, ...prev]);
      playAlert();
      toast.success(`Kitchen: New order for Table #${order.tableNumber}`);
    };

    const onOrderUpdated = ({ orderId, status }) => {
      setOrders((prev) =>
        prev
          .map((order) => (order._id === orderId ? { ...order, status } : order))
          .filter((order) => ['confirmed', 'preparing'].includes(order.status))
      );
    };

    socket.on('newOrder', onNewOrder);
    socket.on('orderUpdated', onOrderUpdated);

    return () => {
      socket.off('newOrder', onNewOrder);
      socket.off('orderUpdated', onOrderUpdated);
    };
  }, [socket, playAlert, admin]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const placedOrders = useMemo(
    () => orders.filter((order) => order.status === 'confirmed'),
    [orders]
  );
  const preparingOrders = useMemo(
    () => orders.filter((order) => order.status === 'preparing'),
    [orders]
  );

  const totalRevenue = useMemo(
    () => orders.reduce((sum, order) => sum + Number(order.totalPrice || 0), 0),
    [orders]
  );

  const handleStatusChange = async (orderId, status) => {
    try {
      const updated = await updateOrderStatus(orderId, status);
      setOrders((prev) =>
        prev
          .map((order) => (order._id === updated._id ? updated : order))
          .filter((order) => ['confirmed', 'preparing'].includes(order.status))
      );
    } catch {
      toast.error('Failed to update order status');
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_10%_10%,rgba(34,211,238,0.15),transparent_34%),radial-gradient(circle_at_90%_0%,rgba(139,92,246,0.14),transparent_34%),#070b16] px-4 py-5 text-[#e6ecff] md:px-6">
      <header className="mb-5 rounded-2xl border border-[#2a3552] bg-[#0f1628]/95 px-5 py-4 shadow-[0_15px_35px_rgba(0,0,0,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8ba0c5]">Operations</p>
            <h1 className="text-3xl font-semibold">Kitchen Command Center</h1>
          </div>
          <p className="rounded-xl border border-[#31507f] bg-[#10203b] px-4 py-2 text-xl font-bold text-[#6ee7ff] shadow-[0_0_20px_rgba(34,211,238,0.2)]">
            {now.toLocaleTimeString()}
          </p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#2c4262] bg-[#0d1c33] px-4 py-3">
            <p className="text-xs uppercase tracking-[0.1em] text-[#8ba0c5]">New Orders</p>
            <p className="mt-1 text-2xl font-semibold text-[#a5b4fc]">{placedOrders.length}</p>
          </div>
          <div className="rounded-xl border border-[#2c4262] bg-[#0d1c33] px-4 py-3">
            <p className="text-xs uppercase tracking-[0.1em] text-[#8ba0c5]">Preparing</p>
            <p className="mt-1 text-2xl font-semibold text-[#67e8f9]">{preparingOrders.length}</p>
          </div>
          <div className="rounded-xl border border-[#2c4262] bg-[#0d1c33] px-4 py-3">
            <p className="text-xs uppercase tracking-[0.1em] text-[#8ba0c5]">Active Revenue</p>
            <p className="mt-1 text-2xl font-semibold text-[#c4b5fd]">Rs {totalRevenue}</p>
          </div>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-[#2a3552] bg-[#0f1628]/95 p-4 shadow-[0_15px_35px_rgba(0,0,0,0.35)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-[#a5b4fc]">NEW ORDERS</h2>
            <span className="rounded-full border border-[#4f4a85] bg-[#252442] px-3 py-1 text-xs font-semibold text-[#c4b5fd]">
              {placedOrders.length}
            </span>
          </div>
          <div className="hide-scrollbar max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            <AnimatePresence>
              {placedOrders.map((order) => (
                <KitchenOrderCard
                  key={order._id}
                  order={order}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </AnimatePresence>
            {!placedOrders.length && (
              <div className="rounded-xl border border-dashed border-[#314a71] bg-[#0d1c33] px-4 py-8 text-center text-sm text-[#97accc]">
                No new orders right now.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-[#2a3552] bg-[#0f1628]/95 p-4 shadow-[0_15px_35px_rgba(0,0,0,0.35)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-[#67e8f9]">PREPARING</h2>
            <span className="rounded-full border border-[#31507f] bg-[#10203b] px-3 py-1 text-xs font-semibold text-[#67e8f9]">
              {preparingOrders.length}
            </span>
          </div>
          <div className="hide-scrollbar max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            <AnimatePresence>
              {preparingOrders.map((order) => (
                <KitchenOrderCard
                  key={order._id}
                  order={order}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </AnimatePresence>
            {!preparingOrders.length && (
              <div className="rounded-xl border border-dashed border-[#314a71] bg-[#0d1c33] px-4 py-8 text-center text-sm text-[#97accc]">
                No orders are currently being prepared.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default KitchenDisplayPage;
