import { useEffect, useMemo, useState } from 'react';
import { Clock3, Phone, ReceiptText, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import Sidebar from '../../components/Sidebar';
import { useOrder } from '../../context/OrderContext';
import useSocket from '../../hooks/useSocket';
import useSound from '../../hooks/useSound';

const filters = [
  { key: 'all', label: 'All' },
  { key: 'placed', label: 'New' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'delivered', label: 'Delivered' },
];

const statusIndex = {
  placed: 1,
  preparing: 2,
  ready: 3,
  delivered: 4,
};

const actionMap = {
  placed: { next: 'preparing', label: 'Accept order' },
  preparing: { next: 'ready', label: 'Mark as ready' },
  ready: { next: 'delivered', label: 'Mark delivered' },
};

const formatTimeAgo = (dateValue) => {
  const diffMs = Date.now() - new Date(dateValue).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0);

function OrdersPage() {
  const { orders, fetchOrders, setOrders, updateStatus } = useOrder();
  const socket = useSocket();
  const { playAlert } = useSound();
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    socket.emit('joinAdmin');

    const onNewOrder = (order) => {
      setOrders((prev) => [order, ...prev]);
      setSelectedOrderId(order._id);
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

  useEffect(() => {
    if (!filteredOrders.length) {
      setSelectedOrderId(null);
      return;
    }

    const selectedExists = filteredOrders.some((order) => order._id === selectedOrderId);
    if (!selectedExists) {
      setSelectedOrderId(filteredOrders[0]._id);
    }
  }, [filteredOrders, selectedOrderId]);

  const selectedOrder = useMemo(
    () => filteredOrders.find((order) => order._id === selectedOrderId) || null,
    [filteredOrders, selectedOrderId]
  );

  const selectedAction = selectedOrder ? actionMap[selectedOrder.status] : null;
  const selectedProgress = selectedOrder ? statusIndex[selectedOrder.status] || 1 : 1;
  const progressPercent = Math.round((selectedProgress / 4) * 100);

  return (
    <Sidebar>
      <div className="space-y-5">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] px-5 py-4 shadow-[0_10px_35px_rgba(58,42,29,0.09)] md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">Operations</p>
              <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Task Dashboard</h1>
            </div>
            <p className="rounded-full border border-[#ddd2c6] bg-[#f9f5f0] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
              Live orders • {orders.length}
            </p>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
          <aside className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-[0_10px_35px_rgba(58,42,29,0.09)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">Task list</h2>
              <ReceiptText size={18} className="text-[var(--text-muted)]" />
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              {filters.map((filter) => {
                const active = activeFilter === filter.key;
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setActiveFilter(filter.key)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-gradient-to-r from-[#4f65d5] to-[#4f7cff] text-white shadow-md shadow-[#4f65d5]/25'
                        : 'bg-[#f4f0ea] text-[var(--text-muted)] hover:bg-[#ece5dd]'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <div className="hide-scrollbar max-h-[410px] space-y-2 overflow-y-auto pr-1">
              {filteredOrders.map((order) => {
                const active = selectedOrderId === order._id;
                return (
                  <button
                    key={order._id}
                    type="button"
                    onClick={() => setSelectedOrderId(order._id)}
                    className={`w-full rounded-2xl border p-3 text-left transition-all ${
                      active
                        ? 'border-[#4f65d5]/40 bg-[#eef2ff]'
                        : 'border-[#ebe2d8] bg-[#fbf8f4] hover:border-[#ddd2c6]'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="text-lg font-semibold text-[var(--text-primary)]">Order #{order._id.slice(-4)}</p>
                      <p className="text-lg font-bold text-[var(--accent)]">{formatCurrency(order.totalPrice)}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Table #{order.tableNumber}</span>
                      <span>{formatTimeAgo(order.createdAt)}</span>
                    </div>
                  </button>
                );
              })}
              {!filteredOrders.length && (
                <div className="rounded-2xl border border-dashed border-[#ddd2c6] bg-[#fbf8f4] px-3 py-6 text-center text-sm text-[var(--text-muted)]">
                  No orders in this state yet.
                </div>
              )}
            </div>

            <div className="mt-4 rounded-3xl bg-gradient-to-br from-[#3a58c8] to-[#496cff] p-4 text-white">
              <p className="text-sm opacity-90">Check out your</p>
              <p className="text-2xl font-semibold">statistics</p>
              <p className="mt-2 text-xs opacity-80">Track preparation speed and delivery performance in real time.</p>
            </div>
          </aside>

          <section className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-[0_10px_35px_rgba(58,42,29,0.09)] md:p-6">
            {!selectedOrder ? (
              <div className="flex min-h-[520px] items-center justify-center rounded-2xl border border-dashed border-[#ddd2c6] bg-[#fbf8f4] text-[var(--text-muted)]">
                Select an order to view details.
              </div>
            ) : (
              <>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ebe2d8] bg-[#faf6f1] p-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="relative grid h-14 w-14 place-items-center rounded-full bg-[conic-gradient(#4f65d5_var(--progress),#d9dbe6_var(--progress))]"
                      style={{ '--progress': `${progressPercent}%` }}
                    >
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-sm font-semibold text-[#4254b9]">
                        {selectedProgress}/4
                      </span>
                    </div>
                    <div>
                      <p className="text-2xl font-semibold text-[#4254b9]">
                        {selectedOrder.status[0].toUpperCase() + selectedOrder.status.slice(1)}
                      </p>
                      <p className="text-sm text-[var(--text-muted)]">Order execution starts automatically</p>
                    </div>
                  </div>
                  <p className="text-sm text-[var(--text-muted)]">Manager · Anna</p>
                </div>

                <div className="mb-4 rounded-2xl border border-[#ebe2d8] bg-white p-4">
                  <h3 className="mb-3 text-2xl font-semibold text-[var(--text-primary)]">Task info</h3>
                  <div className="grid gap-3 text-sm text-[var(--text-muted)] md:grid-cols-3">
                    <div className="rounded-xl border border-[#f0e8df] bg-[#fbf8f4] px-3 py-2">
                      <p className="text-xs uppercase tracking-wide">Preparing time</p>
                      <p className="mt-1 text-base font-semibold text-[var(--text-primary)]">
                        {Math.max(
                          0,
                          Math.floor((Date.now() - new Date(selectedOrder.createdAt).getTime()) / 60000)
                        )}{' '}
                        mins
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#f0e8df] bg-[#fbf8f4] px-3 py-2">
                      <p className="text-xs uppercase tracking-wide">Table</p>
                      <p className="mt-1 text-base font-semibold text-[var(--text-primary)]">#{selectedOrder.tableNumber}</p>
                    </div>
                    <div className="rounded-xl border border-[#f0e8df] bg-[#fbf8f4] px-3 py-2">
                      <p className="text-xs uppercase tracking-wide">Contact</p>
                      <p className="mt-1 text-base font-semibold text-[var(--text-primary)]">{selectedOrder.phone}</p>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#ebe2d8]">
                  <div className="grid grid-cols-[1.6fr_80px_1.4fr_120px] gap-2 bg-[#fbf8f4] px-4 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    <p>Item</p>
                    <p>Qty</p>
                    <p>Notes</p>
                    <p className="text-right">Price</p>
                  </div>

                  {selectedOrder.items.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="grid grid-cols-[1.6fr_80px_1.4fr_120px] items-center gap-2 border-t border-[#f1ebe4] px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-[#ffe9d3] to-[#ffd8b2] text-lg">
                          🍽️
                        </div>
                        <p className="font-semibold text-[var(--text-primary)]">{item.name}</p>
                      </div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">x{item.quantity}</p>
                      <p className="text-sm text-[var(--text-muted)]">{selectedOrder.instructions || 'No special notes'}</p>
                      <p className="text-right text-sm font-semibold text-[var(--text-primary)]">
                        {formatCurrency(item.price * item.quantity)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Customer</p>
                    <div className="flex items-center gap-4 text-sm text-[var(--text-primary)]">
                      <span className="inline-flex items-center gap-1.5"><UserRound size={14} /> {selectedOrder.customerName}</span>
                      <span className="inline-flex items-center gap-1.5"><Phone size={14} /> {selectedOrder.phone}</span>
                      <span className="inline-flex items-center gap-1.5"><Clock3 size={14} /> {formatTimeAgo(selectedOrder.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <p className="text-4xl font-bold text-[var(--text-primary)]">{formatCurrency(selectedOrder.totalPrice)}</p>
                    {selectedAction ? (
                      <button
                        type="button"
                        onClick={() => updateStatus(selectedOrder._id, selectedAction.next)}
                        className="rounded-2xl bg-gradient-to-r from-[#ff9728] to-[#ff8a00] px-8 py-4 text-lg font-semibold text-white shadow-[0_12px_26px_rgba(255,138,0,0.26)] transition-all hover:brightness-105 active:scale-[0.98]"
                      >
                        {selectedAction.label}
                      </button>
                    ) : (
                      <span className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">
                        Completed ✅
                      </span>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </Sidebar>
  );
}

export default OrdersPage;