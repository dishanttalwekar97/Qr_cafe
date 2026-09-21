import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Clock3,
  Coffee,
  IndianRupee,
  PackageCheck,
  Phone,
  ReceiptText,
  RefreshCw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserRound,
  Utensils,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';

import { useOrder } from '../../context/OrderContext';
import useSocket from '../../hooks/useSocket';
import useSound from '../../hooks/useSound';
import { useAuth } from '../../context/AuthContext';

const filters = [
  { key: 'all', label: 'All Orders' },
  { key: 'confirmed', label: 'New' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'delivered', label: 'Delivered' },
];

const statusIndex = {
  confirmed: 1,
  accepted: 2,
  preparing: 3,
  ready: 4,
  delivered: 5,
};

const actionMap = {
  confirmed: { next: 'accepted', label: 'Accept Order', bg: 'from-amber-500 to-orange-600' },
  accepted: { next: 'preparing', label: 'Send to Kitchen', bg: 'from-blue-600 to-indigo-700' },
  preparing: { next: 'ready', label: 'Mark as Ready', bg: 'from-emerald-600 to-teal-700' },
  ready: { next: 'delivered', label: 'Mark Delivered', bg: 'from-purple-600 to-indigo-800' },
};

const statusDisplayNames = {
  confirmed: 'NEW',
  accepted: 'ACCEPTED',
  preparing: 'PREPARING',
  ready: 'READY',
  delivered: 'DELIVERED',
};

const statusPills = {
  confirmed: 'border-amber-400 bg-amber-100 text-amber-950 font-extrabold shadow-sm',
  accepted: 'border-cyan-400 bg-cyan-100 text-cyan-950 font-extrabold shadow-sm',
  preparing: 'border-blue-400 bg-blue-100 text-blue-950 font-extrabold shadow-sm',
  ready: 'border-emerald-400 bg-emerald-100 text-emerald-950 font-extrabold shadow-sm',
  delivered: 'border-slate-400 bg-slate-200 text-slate-900 font-extrabold shadow-sm',
};

const paymentStatusPills = {
  paid: 'border-emerald-400 bg-emerald-100 text-emerald-950 font-extrabold',
  pending: 'border-amber-400 bg-amber-100 text-amber-950 font-extrabold',
  failed: 'border-red-400 bg-red-100 text-red-950 font-extrabold',
  cancelled: 'border-slate-400 bg-slate-100 text-slate-800 font-extrabold',
};

const sortOptions = [
  { key: 'newest', label: 'Newest first' },
  { key: 'oldest', label: 'Oldest first' },
  { key: 'highValue', label: 'Highest value' },
  { key: 'table', label: 'Table number' },
];

const paymentMethodLabels = {
  razorpay: 'Razorpay Online',
  upi: 'UPI',
  cash: 'Cash',
};

const paymentStatusLabels = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled',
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
  const { admin } = useAuth();
  const [activeFilter, setActiveFilter] = useState('confirmed');
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const load = async () => {
      setIsRefreshing(true);
      try {
        await fetchOrders();
      } finally {
        setIsRefreshing(false);
      }
    };

    load();
  }, [fetchOrders]);

  useEffect(() => {
    if (!admin || !admin.tenantId) return;
    socket.emit('joinAdmin', { tenantId: admin.tenantId });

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
  }, [socket, setOrders, playAlert, admin]);

  const filteredOrders = useMemo(
    () => {
      const statusScoped =
        activeFilter === 'all'
          ? orders
          : orders.filter((order) => order.status === activeFilter);

      const searched = !searchTerm.trim()
        ? statusScoped
        : statusScoped.filter((order) => {
          const haystack = [
            order.customerName,
            order.phone,
            order.tableNumber,
            order.status,
            order.paymentMethod,
            ...(order.items || []).map((item) => item.name),
          ]
            .join(' ')
            .toLowerCase();

          return haystack.includes(searchTerm.trim().toLowerCase());
        });

      const sorted = [...searched];
      sorted.sort((a, b) => {
        if (sortBy === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (sortBy === 'highValue') {
          return Number(b.totalPrice || 0) - Number(a.totalPrice || 0);
        }
        if (sortBy === 'table') {
          return Number(a.tableNumber || 0) - Number(b.tableNumber || 0);
        }

        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      return sorted;
    },
    [orders, activeFilter, searchTerm, sortBy]
  );

  const summary = useMemo(() => {
    const openOrders = orders.filter((order) => ['confirmed', 'preparing'].includes(order.status)).length;
    const readyOrders = orders.filter((order) => order.status === 'ready').length;
    const avgTicket = orders.length
      ? orders.reduce((sum, order) => sum + Number(order.totalPrice || 0), 0) / orders.length
      : 0;

    const urgent = orders.filter((order) => {
      if (!['confirmed', 'preparing'].includes(order.status)) {
        return false;
      }
      const mins = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000);
      return mins >= 20;
    }).length;

    return {
      openOrders,
      readyOrders,
      avgTicket,
      urgent,
    };
  }, [orders]);

  const refreshOrders = async () => {
    setIsRefreshing(true);
    try {
      await fetchOrders();
      toast.success('Orders workspace refreshed');
    } finally {
      setIsRefreshing(false);
    }
  };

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
      <div className="grid gap-5 xl:grid-cols-[340px_1fr] items-start">
        {/* Left Column: Task List starting at top */}
        <aside className="card-base p-4 border border-slate-200 shadow-sm flex flex-col justify-between h-[calc(100vh-3.2rem)] sticky top-6 overflow-hidden">
          <div className="flex flex-col h-full min-h-0">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5 shrink-0">
              <h2 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
                <ReceiptText size={18} className="text-[#5a3214]" /> Task List
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-extrabold text-slate-800">
                {filteredOrders.length}
              </span>
            </div>

            {/* Status Filter Tabs */}
            <div className="mb-3 flex flex-wrap gap-1.5 shrink-0">
              {filters.map((filter) => {
                const active = activeFilter === filter.key;
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setActiveFilter(filter.key)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      active
                        ? 'bg-[#5a3214] text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            {/* Search & Sort Controls */}
            <div className="mb-3 space-y-2 shrink-0">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search table, customer, item..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs font-semibold text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7b4b28] focus:ring-1 focus:ring-[#7b4b28]"
                />
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700">
                <SlidersHorizontal size={13} className="text-slate-400" />
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="w-full bg-transparent text-xs font-bold text-slate-900 outline-none"
                >
                  {sortOptions.map((option) => (
                    <option key={option.key} value={option.key}>
                      Sort: {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Order Cards List with Flex-1 Scroll Area */}
            <div className="hide-scrollbar flex-1 min-h-0 space-y-2 overflow-y-auto pr-1">
              {filteredOrders.map((order) => {
                const active = selectedOrderId === order._id;
                return (
                  <button
                    key={order._id}
                    type="button"
                    onClick={() => setSelectedOrderId(order._id)}
                    className={`w-full rounded-2xl border p-3 text-left transition-all ${
                      active
                        ? 'border-[#5a3214] bg-[#fdf8f5] shadow-md ring-2 ring-[#5a3214]/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-slate-950">
                        Order #{order._id.slice(-4)}
                      </span>
                      <span className="text-sm font-black text-[#5a3214]">
                        {formatCurrency(order.totalPrice)}
                      </span>
                    </div>

                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>Table #{order.tableNumber} • {order.customerName}</span>
                      <span className="text-slate-600 font-semibold">{formatTimeAgo(order.createdAt)}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-wider ${
                          statusPills[order.status] || statusPills.confirmed
                        }`}
                      >
                        {statusDisplayNames[order.status] || order.status.toUpperCase()}
                      </span>
                      <span className="inline-block rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-800">
                        {paymentMethodLabels[order.paymentMethod] || 'Razorpay Online'}
                      </span>
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-wide ${
                          paymentStatusPills[order.paymentStatus] || paymentStatusPills.pending
                        }`}
                      >
                        {(paymentStatusLabels[order.paymentStatus] || 'PENDING').toUpperCase()}
                      </span>
                    </div>
                  </button>
                );
              })}

              {!filteredOrders.length && (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs font-bold text-slate-600">
                  {isRefreshing ? 'Loading live orders...' : 'No orders found matching this filter.'}
                </div>
              )}
            </div>

            {/* Bottom Cafe Analytics Promo Card - Always Visible directly on screen */}
            <div className="mt-3 shrink-0 rounded-2xl bg-gradient-to-br from-[#5a3214] to-[#7b4b28] p-3 text-white shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-200">Analytics</span>
                <Sparkles size={14} className="text-amber-300" />
              </div>
              <p className="mt-0.5 text-xs font-extrabold text-white">Live Kitchen Performance</p>
              <Link
                to="/admin/analytics"
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-white underline hover:text-amber-200"
              >
                View Analytics <ArrowRight size={11} />
              </Link>
            </div>
          </div>
        </aside>

        {/* Right Column: Header + Stats + Order Execution Detail */}
        <div className="space-y-4">
          {/* Compact Header & Integrated Small Metric Cards Bar */}
          <div className="card-base p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#5a3214]">OPERATIONS</span>
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                </div>
                <h1 className="text-2xl font-extrabold text-slate-950 tracking-tight flex items-center gap-3">
                  Orders Workspace
                </h1>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900 shadow-sm">
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Live Orders: {orders.length}
                </div>

                <button
                  type="button"
                  onClick={refreshOrders}
                  disabled={isRefreshing}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-60 transition-all"
                >
                  <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
                  Refresh
                </button>
              </div>
            </div>

            {/* Small Compact Stat Cards */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 pt-1">
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 flex items-center justify-between shadow-xs">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">Open Orders</p>
                  <p className="text-lg font-black text-indigo-950 leading-none mt-0.5">{summary.openOrders}</p>
                </div>
                <ShoppingBag size={18} className="text-indigo-600" />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 flex items-center justify-between shadow-xs">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">Ready Dispatch</p>
                  <p className="text-lg font-black text-emerald-700 leading-none mt-0.5">{summary.readyOrders}</p>
                </div>
                <PackageCheck size={18} className="text-emerald-600" />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 flex items-center justify-between shadow-xs">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">Urgent (20M+)</p>
                  <p className="text-lg font-black text-red-600 leading-none mt-0.5">{summary.urgent}</p>
                </div>
                <AlertTriangle size={18} className="text-red-600 animate-pulse" />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 flex items-center justify-between shadow-xs">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">Avg Ticket Size</p>
                  <p className="text-lg font-black text-amber-700 leading-none mt-0.5">{formatCurrency(summary.avgTicket)}</p>
                </div>
                <TrendingUp size={18} className="text-amber-600" />
              </div>
            </div>
          </div>

          {/* Right Column: Order Detail Workspace */}
          <section className="card-base p-6 border border-slate-200 shadow-sm flex flex-col justify-between min-h-[560px]">
            {!selectedOrder ? (
              <div className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <Utensils size={44} className="mb-3 text-slate-400" />
                <h3 className="text-lg font-extrabold text-slate-900">No Order Selected</h3>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  Select any order from the left task list to view full itemized breakdown and action controls.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Header Execution Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
                  <div className="flex items-center gap-4">
                    <div
                      className="relative grid h-14 w-14 place-items-center rounded-full bg-[conic-gradient(#5a3214_var(--progress),#e2e8f0_var(--progress))]"
                      style={{ '--progress': `${progressPercent}%` }}
                    >
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-xs font-black text-slate-950 shadow-inner">
                        {selectedProgress}/4
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">Order Execution</span>
                      <h2 className="text-2xl font-black text-slate-950 uppercase tracking-wide">
                        {statusDisplayNames[selectedOrder.status] || selectedOrder.status.toUpperCase()}
                      </h2>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-black text-slate-950">Order #{selectedOrder._id.slice(-6)}</p>
                    <p className="text-xs font-bold text-slate-600">Placed {formatTimeAgo(selectedOrder.createdAt)}</p>
                  </div>
                </div>

                {/* Customer & Order Metadata Grid */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-2">
                    Customer & Table Information
                  </h3>
                  <div className="grid gap-3 text-xs md:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="font-extrabold text-slate-600 uppercase">Elapsed Time</p>
                      <p className="mt-1 text-base font-black text-slate-950">
                        {Math.max(
                          0,
                          Math.floor((Date.now() - new Date(selectedOrder.createdAt).getTime()) / 60000)
                        )}{' '}
                        mins
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="font-extrabold text-slate-600 uppercase">Table Number</p>
                      <p className="mt-1 text-base font-black text-amber-700">#{selectedOrder.tableNumber}</p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="font-extrabold text-slate-600 uppercase">Customer Phone</p>
                      <p className="mt-1 text-sm font-bold text-slate-950">{selectedOrder.phone || 'N/A'}</p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="font-extrabold text-slate-600 uppercase">Payment Status</p>
                      <p className="mt-1 text-sm font-bold text-emerald-800">
                        {paymentStatusLabels[selectedOrder.paymentStatus] || 'Pending'} ({paymentMethodLabels[selectedOrder.paymentMethod] || 'Razorpay'})
                      </p>
                    </div>
                  </div>
                </div>

                {/* Itemized Order Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-300 shadow-sm">
                  <div className="grid grid-cols-[1.6fr_80px_1.4fr_120px] gap-2 bg-[#0f172a] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white">
                    <p>Item Name</p>
                    <p>Qty</p>
                    <p>Notes</p>
                    <p className="text-right">Price</p>
                  </div>

                  <div className="divide-y divide-slate-200 bg-white text-xs font-bold text-slate-900">
                    {selectedOrder.items.map((item, idx) => (
                      <div
                        key={`${item.name}-${idx}`}
                        className="grid grid-cols-[1.6fr_80px_1.4fr_120px] items-center gap-2 px-4 py-3.5 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-lg border border-amber-200">
                            ☕
                          </div>
                          <p className="font-extrabold text-slate-950">{item.name}</p>
                        </div>
                        <p className="text-sm font-black text-slate-950">x{item.quantity}</p>
                        <p className="text-xs font-medium text-slate-600">{selectedOrder.instructions || 'Standard'}</p>
                        <p className="text-right text-sm font-black text-slate-950">
                          {formatCurrency(item.price * item.quantity)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Customer Info & Next Action Button */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
                  <div className="space-y-1">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">Guest Summary</p>
                    <div className="flex items-center gap-4 text-xs font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5"><UserRound size={14} className="text-[#5a3214]" /> {selectedOrder.customerName}</span>
                      <span className="inline-flex items-center gap-1.5"><Phone size={14} className="text-[#5a3214]" /> {selectedOrder.phone}</span>
                      <span className="inline-flex items-center gap-1.5"><Clock3 size={14} className="text-[#5a3214]" /> {formatTimeAgo(selectedOrder.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-5">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">Total Bill</p>
                      <p className="text-3xl font-black text-slate-950">{formatCurrency(selectedOrder.totalPrice)}</p>
                    </div>

                    {selectedAction ? (
                      <button
                        type="button"
                        onClick={() => updateStatus(selectedOrder._id, selectedAction.next)}
                        className={`rounded-2xl bg-gradient-to-r ${selectedAction.bg} px-8 py-3.5 text-sm font-extrabold text-white shadow-lg transition-all hover:scale-105 active:scale-95 flex items-center gap-2`}
                      >
                        {selectedAction.label} <ArrowRight size={16} />
                      </button>
                    ) : (
                      <span className="rounded-2xl border border-emerald-400 bg-emerald-100 px-5 py-3 text-xs font-black text-emerald-900 shadow-sm flex items-center gap-1.5">
                        <CheckCircle2 size={16} /> Order Completed
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </Sidebar>
  );
}

export default OrdersPage;

