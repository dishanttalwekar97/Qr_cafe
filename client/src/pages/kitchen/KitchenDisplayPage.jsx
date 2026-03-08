import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import KitchenOrderCard from '../../components/KitchenOrderCard';
import useSocket from '../../hooks/useSocket';
import useSound from '../../hooks/useSound';
import { getKitchenOrders, updateOrderStatus } from '../../services/orderService';

function KitchenDisplayPage() {
  const socket = useSocket();
  const { playAlert } = useSound();
  const [orders, setOrders] = useState([]);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const data = await getKitchenOrders();
        setOrders(data);
      } catch {
        setOrders([]);
      }
    };

    fetchOrders();
    const interval = setInterval(fetchOrders, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    socket.emit('joinAdmin');

    const onNewOrder = (order) => {
      setOrders((prev) => [order, ...prev]);
      playAlert();
      toast.success(`Kitchen: New order for Table #${order.tableNumber}`);
    };

    const onOrderUpdated = ({ orderId, status }) => {
      setOrders((prev) =>
        prev
          .map((order) => (order._id === orderId ? { ...order, status } : order))
          .filter((order) => ['placed', 'preparing'].includes(order.status))
      );
    };

    socket.on('newOrder', onNewOrder);
    socket.on('orderUpdated', onOrderUpdated);

    return () => {
      socket.off('newOrder', onNewOrder);
      socket.off('orderUpdated', onOrderUpdated);
    };
  }, [socket, playAlert]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const placedOrders = useMemo(
    () => orders.filter((order) => order.status === 'placed'),
    [orders]
  );
  const preparingOrders = useMemo(
    () => orders.filter((order) => order.status === 'preparing'),
    [orders]
  );

  const handleStatusChange = async (orderId, status) => {
    try {
      const updated = await updateOrderStatus(orderId, status);
      setOrders((prev) =>
        prev
          .map((order) => (order._id === updated._id ? updated : order))
          .filter((order) => ['placed', 'preparing'].includes(order.status))
      );
    } catch {
      toast.error('Failed to update order status');
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] px-4 py-5 text-white md:px-6">
      <header className="mb-5 flex items-center justify-between rounded-2xl border border-[#334155] bg-[#1e293b] px-5 py-4">
        <h1 className="text-3xl font-semibold">Kitchen Display</h1>
        <p className="text-xl font-bold text-[#f97316]">{now.toLocaleTimeString()}</p>
      </header>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card-base p-4">
          <h2 className="mb-4 text-xl font-semibold text-yellow-300">NEW ORDERS</h2>
          <div className="space-y-4">
            <AnimatePresence>
              {placedOrders.map((order) => (
                <KitchenOrderCard
                  key={order._id}
                  order={order}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </AnimatePresence>
          </div>
        </section>

        <section className="card-base p-4">
          <h2 className="mb-4 text-xl font-semibold text-blue-300">PREPARING</h2>
          <div className="space-y-4">
            <AnimatePresence>
              {preparingOrders.map((order) => (
                <KitchenOrderCard
                  key={order._id}
                  order={order}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  );
}

export default KitchenDisplayPage;