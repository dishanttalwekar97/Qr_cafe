import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Coffee,
  Eye,
  Filter,
  Flame,
  IndianRupee,
  Megaphone,
  MenuSquare,
  PackageCheck,
  Phone,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  TimerReset,
  Truck,
  User,
  Utensils,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';

import Sidebar from '../../components/Sidebar';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';

import { useAuth } from '../../context/AuthContext';
import useSocket from '../../hooks/useSocket';
import { getAllMenu } from '../../services/menuService';
import { getOrders, updateOrderStatus } from '../../services/orderService';
import { getTables } from '../../services/tableService';

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 6;

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatCompactCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Number(value || 0));

const getLocalDateKey = (value) => {
  const d = new Date(value);
  const year = d.getFullYear();
  const month = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const toTrendText = (current, previous) => {
  if (previous === 0 && current === 0) return '+0%';
  if (previous === 0) return '+100%';

  const delta = ((current - previous) / previous) * 100;
  const rounded = Math.round(delta);
  return `${rounded >= 0 ? '+' : ''}${rounded}%`;
};

const startOfDay = (dateValue) => {
  const d = new Date(dateValue);
  d.setHours(0, 0, 0, 0);
  return d;
};

const endOfDay = (dateValue) => {
  const d = new Date(dateValue);
  d.setHours(23, 59, 59, 999);
  return d;
};

const toDateInputValue = (dateValue) => {
  const d = new Date(dateValue);
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
};

const isWithinRange = (dateValue, start, end) => {
  const t = new Date(dateValue).getTime();
  return t >= start.getTime() && t <= end.getTime();
};

const createDailyAnalyticsSeries = (sourceOrders, start, end) => {
  const rows = [];
  const bucketMap = new Map();

  const cursor = startOfDay(start);
  const stop = startOfDay(end);

  while (cursor <= stop) {
    const key = getLocalDateKey(cursor);
    const row = {
      key,
      dateLabel: cursor.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      revenue: 0,
      ordersCount: 0,
    };
    rows.push(row);
    bucketMap.set(key, row);
    cursor.setDate(cursor.getDate() + 1);
  }

  sourceOrders.forEach((order) => {
    const key = getLocalDateKey(order.createdAt);
    const row = bucketMap.get(key);
    if (row) {
      row.ordersCount += 1;
      if (!['cancelled', 'failed'].includes(order.status)) {
        row.revenue += Number(order.totalPrice || 0);
      }
    }
  });

  return rows;
};

const getTrailingWindow = (days) => {
  const end = endOfDay(new Date());
  const start = startOfDay(new Date(Date.now() - (days - 1) * DAY_MS));
  return { start, end };
};

const getRangeSummary = (sourceOrders, start, end) => {
  const inRange = sourceOrders.filter((order) => isWithinRange(order.createdAt, start, end));
  const validOrders = inRange.filter((order) => !['cancelled', 'failed'].includes(order.status));
  const revenue = validOrders.reduce((sum, order) => sum + Number(order.totalPrice || 0), 0);
  return { count: inRange.length, revenue };
};

const statusNextAction = {
  confirmed: { next: 'accepted', label: 'Accept Order', icon: CheckCircle2, bg: 'bg-amber-500 hover:bg-amber-600 text-white' },
  accepted: { next: 'preparing', label: 'Send to Kitchen', icon: Utensils, bg: 'bg-blue-600 hover:bg-blue-700 text-white' },
  preparing: { next: 'ready', label: 'Mark Ready', icon: PackageCheck, bg: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  ready: { next: 'delivered', label: 'Mark Delivered', icon: Truck, bg: 'bg-indigo-600 hover:bg-indigo-700 text-white' },
};

const chartTooltipStyle = {
  background: '#ffffff',
  border: '1px solid #eadfce',
  borderRadius: '16px',
  boxShadow: '0 10px 30px rgba(90, 50, 20, 0.12)',
  color: '#1f1a16',
  padding: '12px 16px',
};

function DashboardPage() {
  const { admin } = useAuth();
  const socket = useSocket();

  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters & Controls
  const [searchQuery, setSearchQuery] = useState('');
  const [recentFilter, setRecentFilter] = useState('all');
  const [tableFilter, setTableFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [rangePreset, setRangePreset] = useState('7d');
  const [customStart, setCustomStart] = useState(toDateInputValue(new Date(Date.now() - 6 * DAY_MS)));
  const [customEnd, setCustomEnd] = useState(toDateInputValue(new Date()));
  const [chartMetric, setChartMetric] = useState('revenue');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Clock effect
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      else setRefreshing(true);

      const [ordersData, tablesData, menuData] = await Promise.all([
        getOrders(),
        getTables(),
        getAllMenu(),
      ]);
      setOrders(ordersData || []);
      setTables(tablesData || []);
      setMenu(menuData || []);
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  // Socket setup
  useEffect(() => {
    if (!admin || !admin.tenantId) return;
    socket.emit('joinAdmin', { tenantId: admin.tenantId });

    const onNewOrder = (order) => {
      toast.success(`🎉 New Order #${order.tableNumber ? `Table ${order.tableNumber}` : ''} received!`, {
        duration: 5000,
        position: 'top-right',
      });
      setOrders((prev) => {
        if (prev.some((o) => o._id === order._id)) return prev;
        return [order, ...prev];
      });
    };

    const onOrderUpdated = ({ orderId, status }) => {
      setOrders((prev) =>
        prev.map((order) => (order._id === orderId ? { ...order, status } : order))
      );
    };

    socket.on('newOrder', onNewOrder);
    socket.on('orderUpdated', onOrderUpdated);

    return () => {
      socket.off('newOrder', onNewOrder);
      socket.off('orderUpdated', onOrderUpdated);
    };
  }, [socket, admin]);

  // Status Change handler
  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await updateOrderStatus(orderId, newStatus);
      setOrders((prev) =>
        prev.map((ord) => (ord._id === orderId ? { ...ord, status: newStatus } : ord))
      );
      if (selectedOrder && selectedOrder._id === orderId) {
        setSelectedOrder((prev) => ({ ...prev, status: newStatus }));
      }
      toast.success(`Order status updated to "${newStatus}"`);
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [recentFilter, tableFilter, searchQuery, rangePreset, customStart, customEnd]);

  // Active Date Range computation
  const activeRange = useMemo(() => {
    if (rangePreset === 'today') {
      const now = new Date();
      return {
        label: 'Today',
        start: startOfDay(now),
        end: endOfDay(now),
      };
    }
    if (rangePreset === '30d') {
      const { start, end } = getTrailingWindow(30);
      return {
        label: 'Last 30 Days',
        start,
        end,
      };
    }
    if (rangePreset === 'custom') {
      const parsedStart = customStart ? new Date(`${customStart}T00:00:00`) : null;
      const parsedEnd = customEnd ? new Date(`${customEnd}T23:59:59.999`) : null;

      if (parsedStart && parsedEnd && parsedStart <= parsedEnd) {
        return {
          label: 'Custom Range',
          start: parsedStart,
          end: parsedEnd,
        };
      }
    }

    const { start, end } = getTrailingWindow(7);
    return {
      label: 'Last 7 Days',
      start,
      end,
    };
  }, [rangePreset, customStart, customEnd]);

  const previousRange = useMemo(() => {
    const duration = activeRange.end.getTime() - activeRange.start.getTime() + 1;
    return {
      start: new Date(activeRange.start.getTime() - duration),
      end: new Date(activeRange.start.getTime() - 1),
    };
  }, [activeRange]);

  const scopedOrders = useMemo(
    () => orders.filter((order) => isWithinRange(order.createdAt, activeRange.start, activeRange.end)),
    [orders, activeRange]
  );

  const previousScopedOrders = useMemo(
    () => orders.filter((order) => isWithinRange(order.createdAt, previousRange.start, previousRange.end)),
    [orders, previousRange]
  );

  const scopedRevenue = useMemo(
    () =>
      scopedOrders
        .filter((order) => !['cancelled', 'failed'].includes(order.status))
        .reduce((sum, order) => sum + Number(order.totalPrice || 0), 0),
    [scopedOrders]
  );

  const previousScopedRevenue = useMemo(
    () =>
      previousScopedOrders
        .filter((order) => !['cancelled', 'failed'].includes(order.status))
        .reduce((sum, order) => sum + Number(order.totalPrice || 0), 0),
    [previousScopedOrders]
  );

  const ordersTrend = useMemo(
    () => toTrendText(scopedOrders.length, previousScopedOrders.length),
    [scopedOrders.length, previousScopedOrders.length]
  );

  const revenueTrend = useMemo(
    () => toTrendText(scopedRevenue, previousScopedRevenue),
    [scopedRevenue, previousScopedRevenue]
  );

  // Active Kitchen Queue Count
  const activeKitchenOrdersCount = useMemo(
    () => scopedOrders.filter((order) => ['confirmed', 'accepted', 'preparing'].includes(order.status)).length,
    [scopedOrders]
  );

  const readyOrdersCount = useMemo(
    () => scopedOrders.filter((order) => order.status === 'ready').length,
    [scopedOrders]
  );

  const delayedOrdersCount = useMemo(
    () =>
      scopedOrders.filter((order) => {
        if (!['confirmed', 'accepted', 'preparing'].includes(order.status)) return false;
        const minutes = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000);
        return minutes >= 20;
      }).length,
    [scopedOrders]
  );

  // Chart data
  const chartData = useMemo(() => {
    return createDailyAnalyticsSeries(scopedOrders, activeRange.start, activeRange.end);
  }, [scopedOrders, activeRange]);

  // Table Occupancy computation
  const tableOccupancy = useMemo(() => {
    if (!tables.length) return { occupied: 0, total: 0, percentage: 0, activeOrdersMap: new Map() };

    const activeOrdersMap = new Map();
    orders.forEach((order) => {
      if (['confirmed', 'accepted', 'preparing', 'ready'].includes(order.status)) {
        const tableNum = String(order.tableNumber);
        const currentSum = activeOrdersMap.get(tableNum) || 0;
        activeOrdersMap.set(tableNum, currentSum + Number(order.totalPrice || 0));
      }
    });

    const occupiedCount = Array.from(activeOrdersMap.keys()).length;
    const total = tables.length;
    const percentage = total > 0 ? Math.round((occupiedCount / total) * 100) : 0;

    return { occupied: occupiedCount, total, percentage, activeOrdersMap };
  }, [tables, orders]);

  // Top Selling Items Aggregation
  const topSellingItems = useMemo(() => {
    const itemMap = new Map();

    scopedOrders.forEach((order) => {
      if (['cancelled', 'failed'].includes(order.status)) return;

      const itemsList = order.items || [];
      itemsList.forEach((it) => {
        const name = it.name || (it.item && it.item.name) || 'Unknown Item';
        const qty = Number(it.quantity || 1);
        const price = Number(it.price || (it.item && it.item.price) || 0);

        const existing = itemMap.get(name) || { name, totalQty: 0, totalRev: 0 };
        existing.totalQty += qty;
        existing.totalRev += price * qty;
        itemMap.set(name, existing);
      });
    });

    const sorted = Array.from(itemMap.values()).sort((a, b) => b.totalQty - a.totalQty);
    return sorted.slice(0, 5);
  }, [scopedOrders]);

  // Filtered recent orders
  const filteredRecentOrders = useMemo(() => {
    return scopedOrders.filter((order) => {
      if (recentFilter !== 'all' && order.status !== recentFilter) return false;
      if (tableFilter !== 'all' && String(order.tableNumber) !== String(tableFilter)) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = (order.customerName || '').toLowerCase().includes(query);
        const matchesPhone = (order.customerPhone || '').toLowerCase().includes(query);
        const matchesTable = String(order.tableNumber || '').includes(query);
        const matchesId = (order._id || '').toLowerCase().includes(query);
        if (!matchesName && !matchesPhone && !matchesTable && !matchesId) return false;
      }

      return true;
    });
  }, [scopedOrders, recentFilter, tableFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRecentOrders.length / PAGE_SIZE));

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRecentOrders.slice(start, start + PAGE_SIZE);
  }, [filteredRecentOrders, currentPage]);

  return (
    <Sidebar>
      {/* Top Header Welcome Banner */}
      <div className="mb-6 overflow-hidden rounded-[32px] border border-[#eadfce] bg-[linear-gradient(135deg,#fff9f1_0%,#fff6ee_40%,#fdf1e4_100%)] p-6 shadow-[0_18px_45px_rgba(90,50,20,0.08)] md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff9a3e] to-[#ff7f1f] text-white shadow-[0_10px_22px_rgba(255,145,55,0.35)]">
              <Sparkles size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-[#1f1a16] sm:text-3xl">
                  Welcome back, {admin?.username || 'Admin'}
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 shadow-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync Active
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#7b6f62] sm:text-sm">
                Real-time cafe operations overview: order queue, revenue performance, and table status.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Live Clock Badge */}
            <div className="hidden lg:flex items-center gap-2 rounded-2xl border border-[#ebdccb] bg-white/80 px-4 py-2 text-xs font-bold text-[#7b6f62] shadow-sm">
              <Clock size={15} className="text-[#ca7a22]" />
              <span>
                {currentTime.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })} •{' '}
                <span className="text-[#2a211b] font-mono">{currentTime.toLocaleTimeString()}</span>
              </span>
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={refreshing}
              className="flex items-center gap-2 rounded-2xl border border-[#ddd2c6] bg-white px-4 py-2.5 text-xs font-bold text-[#2a211b] shadow-sm transition-all hover:bg-[#fdf8f2] active:scale-95 disabled:opacity-50"
            >
              <RefreshCw size={14} className={`text-[#e96918] ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Syncing...' : 'Refresh'}
            </button>
          </div>
        </div>
      </div>

      {/* Date Range Preset & Scope Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ebdccb] bg-white/90 p-4 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-2 text-xs font-bold uppercase tracking-wider text-[#8d7966] flex items-center gap-1.5">
            <Filter size={14} /> Scope:
          </span>
          {[
            { key: 'today', label: 'Today' },
            { key: '7d', label: 'Last 7 Days' },
            { key: '30d', label: 'Last 30 Days' },
            { key: 'custom', label: 'Custom Range' },
          ].map((range) => (
            <button
              key={range.key}
              type="button"
              onClick={() => setRangePreset(range.key)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                rangePreset === range.key
                  ? 'bg-[#2a211b] text-white shadow-md'
                  : 'bg-white text-[#7b6f62] border border-[#eadfce] hover:bg-[#f7efe7]'
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>

        {rangePreset === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              className="rounded-xl border border-[#eadfce] bg-white px-3 py-1.5 text-xs font-bold text-[#2a211b] outline-none focus:border-[#ca7a22]"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
            <span className="text-[#8d7966] text-xs font-bold">to</span>
            <input
              type="date"
              className="rounded-xl border border-[#eadfce] bg-white px-3 py-1.5 text-xs font-bold text-[#2a211b] outline-none focus:border-[#ca7a22]"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-[#7b6f62]">
          <span className="rounded-full bg-[#fff2df] border border-[#fce3c4] px-3.5 py-1 font-bold text-[#ca7a22]">
            Viewing: {activeRange.label}
          </span>
        </div>
      </div>

      {/* Hero Stat Cards Grid */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={IndianRupee}
          label={`${activeRange.label} Revenue`}
          value={formatCurrency(scopedRevenue)}
          trend={revenueTrend}
          helperText="Total non-cancelled sales"
          tone="emerald"
        />
        <StatCard
          icon={ClipboardList}
          label={`${activeRange.label} Orders`}
          value={scopedOrders.length}
          trend={ordersTrend}
          helperText="All incoming customer orders"
          tone="violet"
        />
        <StatCard
          icon={Utensils}
          label="Active Kitchen Queue"
          value={activeKitchenOrdersCount}
          trend={`${readyOrdersCount} Ready`}
          helperText="Preparing or awaiting pickup"
          tone="amber"
          badge={delayedOrdersCount > 0 ? `${delayedOrdersCount} Delayed` : null}
        />
        <StatCard
          icon={QrCode}
          label="Table Occupancy"
          value={`${tableOccupancy.occupied} / ${tableOccupancy.total}`}
          trend={`${tableOccupancy.percentage}%`}
          helperText="Configured tables occupied"
          tone="cyan"
        />
      </div>

      {/* Analytics & Top Items Grid */}
      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        {/* Main Analytics Chart (2 Cols) */}
        <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#fffdfa_0%,#f9f3ec_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)] xl:col-span-2 flex flex-col justify-between">
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#ebdccb] pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Revenue Story</p>
                <h2 className="mt-1 text-xl font-bold text-[#1f1a16] flex items-center gap-2">
                  <BarChart3 size={20} className="text-[#e96918]" /> Sales & Order Flow Trend
                </h2>
              </div>

              <div className="flex items-center gap-2 rounded-2xl border border-[#eadfce] bg-white/90 p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setChartMetric('revenue')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                    chartMetric === 'revenue'
                      ? 'bg-[#2a211b] text-white shadow-md'
                      : 'text-[#7b6f62] hover:text-[#2a211b]'
                  }`}
                >
                  Revenue (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric('orders')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                    chartMetric === 'orders'
                      ? 'bg-[#2a211b] text-white shadow-md'
                      : 'text-[#7b6f62] hover:text-[#2a211b]'
                  }`}
                >
                  Order Volume
                </button>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashboardRevenueArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ff9d4d" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#ff9d4d" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="dashboardOrdersArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#e7dbcf" />
                  <XAxis dataKey="dateLabel" stroke="#9a8573" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#9a8573" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    formatter={(value) => [
                      chartMetric === 'revenue' ? formatCurrency(value) : value,
                      chartMetric === 'revenue' ? 'Revenue' : 'Orders',
                    ]}
                    labelStyle={{ color: '#1f1a16', fontWeight: 700 }}
                  />
                  <Area
                    type="monotone"
                    dataKey={chartMetric === 'revenue' ? 'revenue' : 'ordersCount'}
                    stroke={chartMetric === 'revenue' ? '#e96918' : '#6366f1'}
                    strokeWidth={3}
                    fillOpacity={1}
                    fill={chartMetric === 'revenue' ? 'url(#dashboardRevenueArea)' : 'url(#dashboardOrdersArea)'}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-[#eadfce] bg-white/90 p-3.5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Active Revenue</p>
              <p className="mt-1 text-lg font-bold text-[#241b15]">
                {formatCompactCurrency(scopedRevenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#eadfce] bg-white/90 p-3.5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Active Orders</p>
              <p className="mt-1 text-lg font-bold text-[#241b15]">{scopedOrders.length} orders</p>
            </div>
            <div className="rounded-2xl border border-[#eadfce] bg-white/90 p-3.5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Scope Window</p>
              <p className="mt-1 text-lg font-bold text-[#241b15]">{activeRange.label}</p>
            </div>
          </div>
        </div>

        {/* Top Selling Items (1 Col) */}
        <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#ffffff_0%,#f8f1eb_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)] flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-[#ebdccb] pb-3">
              <h2 className="text-lg font-bold text-[#1f1a16] flex items-center gap-2">
                <Flame className="text-[#e96918]" size={20} /> Popular Cafe Items
              </h2>
              <span className="text-xs font-bold text-[#8d7966]">By Sales</span>
            </div>

            <div className="space-y-3">
              {topSellingItems.length === 0 ? (
                <p className="text-center text-xs text-[#8d7966] py-8 font-medium">
                  No order item data available.
                </p>
              ) : (
                topSellingItems.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-2xl border border-[#eadfce] bg-white/90 p-3.5 shadow-sm transition-all hover:bg-white"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold ${
                          idx === 0
                            ? 'bg-[#2a211b] text-amber-300 shadow-sm'
                            : 'bg-[#f0e3d5] text-[#7c6654]'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#241b15]">{item.name}</p>
                        <p className="text-[11px] font-medium text-[#95806d]">{item.totalQty} sold</p>
                      </div>
                    </div>

                    <span className="text-xs font-extrabold text-[#ca7a22]">
                      {formatCurrency(item.totalRev)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <Link
            to="/admin/menu"
            className="mt-5 flex items-center justify-center gap-1.5 rounded-2xl border border-[#ebdccb] bg-white py-2.5 text-xs font-bold text-[#5a3214] shadow-sm transition-all hover:bg-[#fff9f3]"
          >
            Manage Menu Catalog <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Quick Table Grid & Kitchen Alerts Row */}
      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        {/* Table Mini Grid (2 Cols) */}
        <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#ffffff_0%,#faf6f1_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)] xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#ebdccb] pb-3">
            <div>
              <h2 className="text-lg font-bold text-[#1f1a16] flex items-center gap-2">
                <QrCode className="text-[#ca7a22]" size={20} /> Live Tables Overview
              </h2>
              <p className="text-xs text-[#8d7966] mt-0.5 font-medium">
                Click any table card to filter orders by table
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Available
              </span>
              <span className="flex items-center gap-1.5 text-rose-700">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Occupied
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {tables.length === 0 ? (
              <p className="col-span-full text-center text-xs text-[#8d7966] py-6 font-medium">
                No tables configured.
              </p>
            ) : (
              tables.map((tbl) => {
                const tableNumStr = String(tbl.tableNumber);
                const activeSum = tableOccupancy.activeOrdersMap.get(tableNumStr);
                const isOccupied = activeSum !== undefined;
                const isSelected = tableFilter === tableNumStr;

                return (
                  <button
                    key={tbl._id}
                    type="button"
                    onClick={() => setTableFilter(isSelected ? 'all' : tableNumStr)}
                    className={`relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-200 shadow-sm ${
                      isSelected
                        ? 'border-[#2a211b] bg-[#2a211b] text-white'
                        : isOccupied
                        ? 'border-rose-200 bg-rose-50/70 hover:bg-rose-100/80'
                        : 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-extrabold ${isSelected ? 'text-white' : 'text-[#2a211b]'}`}>
                        T#{tbl.tableNumber}
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isOccupied ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'
                        }`}
                      />
                    </div>
                    <p
                      className={`mt-1 text-[11px] font-semibold truncate ${
                        isSelected ? 'text-amber-200' : isOccupied ? 'text-rose-800' : 'text-emerald-800'
                      }`}
                    >
                      {isOccupied ? formatCurrency(activeSum) : 'Free'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Kitchen Operational Alerts Widget (1 Col) */}
        <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#fffdfa_0%,#f6f0ff_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)]">
          <h2 className="mb-4 text-lg font-bold text-[#1f1a16] flex items-center gap-2 border-b border-[#ebdccb] pb-3">
            <Activity className="text-[#6e59d9]" size={20} /> Kitchen Queue Alerts
          </h2>

          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-2xl border border-[#fce3c4] bg-[#fff2df] p-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#ca7a22]">
                <ClipboardList size={16} /> Awaiting Acceptance
              </span>
              <span className="rounded-full bg-[#ca7a22] px-2.5 py-0.5 text-xs font-extrabold text-white">
                {scopedOrders.filter((o) => o.status === 'confirmed').length}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-rose-700">
                <TimerReset size={16} /> Delayed ({'>'}20m)
              </span>
              <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                {delayedOrdersCount}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700">
                <Truck size={16} /> Ready for Delivery
              </span>
              <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                {readyOrdersCount}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-cyan-200 bg-cyan-50 p-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-cyan-800">
                <Utensils size={16} /> Active Kitchen Queue
              </span>
              <span className="rounded-full bg-cyan-700 px-2.5 py-0.5 text-xs font-extrabold text-white">
                {activeKitchenOrdersCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Live Orders Section */}
      <div className="mt-8 overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#ffffff_0%,#faf6f1_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)]">
        {/* Controls Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#ebdccb] pb-4">
          <div>
            <h2 className="text-xl font-bold text-[#1f1a16] flex items-center gap-2">
              <ClipboardList className="text-[#e96918]" size={22} /> Live Orders Directory
            </h2>
            <p className="text-xs text-[#8d7966] mt-0.5 font-medium">
              Real-time customer orders, quick status updates, and receipt details
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Box */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-3 text-[#9a8573]" />
              <input
                type="text"
                placeholder="Search orders, customers, table..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 rounded-2xl border border-[#eadfce] bg-white pl-10 pr-4 py-2 text-xs font-semibold text-[#2a211b] outline-none placeholder:text-[#9a8573] focus:border-[#ca7a22]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-[#9a8573] hover:text-[#2a211b]"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Quick Status Filter Tabs */}
            <div className="flex flex-wrap gap-1 rounded-2xl border border-[#eadfce] bg-white p-1">
              {[
                { key: 'all', label: 'All' },
                { key: 'confirmed', label: 'New' },
                { key: 'accepted', label: 'Accepted' },
                { key: 'preparing', label: 'Preparing' },
                { key: 'ready', label: 'Ready' },
                { key: 'delivered', label: 'Delivered' },
              ].map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setRecentFilter(filter.key)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                    recentFilter === filter.key
                      ? 'bg-[#2a211b] text-white shadow-sm'
                      : 'text-[#7b6f62] hover:text-[#2a211b]'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            {tableFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setTableFilter('all')}
                className="flex items-center gap-1 rounded-xl bg-[#fff2df] border border-[#fce3c4] px-3 py-1.5 text-xs font-bold text-[#ca7a22]"
              >
                Table #{tableFilter} <X size={12} />
              </button>
            )}

            <Link
              to="/admin/orders"
              className="text-xs font-bold text-[#e96918] hover:text-[#a0632d] hover:underline"
            >
              Full Orders Page →
            </Link>
          </div>
        </div>

        {/* Orders Table / List */}
        <div className="space-y-3">
          {loading ? (
            <div className="py-12 text-center text-[#8d7966] text-xs font-bold">
              Loading orders...
            </div>
          ) : paginatedOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#ebdccb] bg-white/60 p-8 text-center text-xs font-semibold text-[#8d7966]">
              No orders found matching the filter criteria.
            </div>
          ) : (
            paginatedOrders.map((order) => {
              const action = statusNextAction[order.status];
              const ActionIcon = action?.icon;

              const itemsSummary = (order.items || [])
                .map((it) => `${it.quantity || 1}x ${it.name || (it.item && it.item.name) || ''}`)
                .join(', ');

              return (
                <motion.div
                  key={order._id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ebdccb] bg-white p-4 shadow-sm transition-all duration-200 hover:border-[#ca7a22]/40"
                >
                  {/* Left Column: Customer & Table */}
                  <div className="flex items-center gap-3.5 min-w-[220px]">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2a211b] font-black text-amber-300 text-xs shadow-sm">
                      T#{order.tableNumber || '?'}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#2a211b] flex items-center gap-2">
                        {order.customerName || 'Walk-in Customer'}
                        {order.customerPhone && (
                          <span className="text-[11px] font-normal text-[#8d7966] flex items-center gap-1">
                            <Phone size={10} /> {order.customerPhone}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#8d7966] truncate max-w-xs mt-0.5 font-medium">
                        {itemsSummary || 'Order Items'}
                      </p>
                    </div>
                  </div>

                  {/* Middle Column: Status Badge & Time */}
                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.status} />
                    <span className="text-xs font-semibold text-[#8d7966] flex items-center gap-1">
                      <Clock size={12} />
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Right Column: Price & Quick Action Buttons */}
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-[#e96918]">
                      {formatCurrency(order.totalPrice)}
                    </span>

                    {/* Quick Status Action Button */}
                    {action && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(order._id, action.next)}
                        className={`flex items-center gap-1.5 rounded-xl ${action.bg} px-3.5 py-2 text-xs font-bold shadow-sm transition-all hover:scale-105 active:scale-95`}
                      >
                        {ActionIcon && <ActionIcon size={14} />}
                        {action.label}
                      </button>
                    )}

                    {/* View Details Button */}
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="rounded-xl border border-[#eadfce] bg-white p-2 text-[#7b6f62] shadow-sm transition-all hover:bg-[#fdf8f2] hover:text-[#2a211b]"
                      title="View Details"
                    >
                      <Eye size={16} />
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        {filteredRecentOrders.length > PAGE_SIZE && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#ebdccb] pt-4">
            <p className="text-xs text-[#8d7966] font-medium">
              Showing <span className="font-bold text-[#2a211b]">{(currentPage - 1) * PAGE_SIZE + 1}</span> to{' '}
              <span className="font-bold text-[#2a211b]">
                {Math.min(currentPage * PAGE_SIZE, filteredRecentOrders.length)}
              </span>{' '}
              of <span className="font-bold text-[#2a211b]">{filteredRecentOrders.length}</span> orders
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="flex items-center gap-1 rounded-xl border border-[#ddd2c6] bg-white px-3 py-1.5 text-xs font-bold text-[#5d4a3d] shadow-sm hover:bg-[#fdf8f2] disabled:opacity-40"
              >
                <ChevronLeft size={14} /> Prev
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setCurrentPage(pg)}
                    className={`h-7 w-7 rounded-lg text-xs font-bold transition-all ${
                      currentPage === pg
                        ? 'bg-[#2a211b] text-white shadow-sm'
                        : 'border border-[#ddd2c6] bg-white text-[#7c6654] hover:bg-[#fdf8f2]'
                    }`}
                  >
                    {pg}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="flex items-center gap-1 rounded-xl border border-[#ddd2c6] bg-white px-3 py-1.5 text-xs font-bold text-[#5d4a3d] shadow-sm hover:bg-[#fdf8f2] disabled:opacity-40"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg rounded-3xl border border-[#eadfce] bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#ebdccb] pb-4">
                <div>
                  <h3 className="text-lg font-bold text-[#1f1a16]">
                    Order Receipt • Table #{selectedOrder.tableNumber}
                  </h3>
                  <p className="text-xs text-[#8d7966]">ID: {selectedOrder._id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-xl p-1.5 text-[#8d7966] hover:bg-slate-100 hover:text-[#2a211b]"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-xs font-medium">
                <div className="flex justify-between rounded-2xl border border-[#ebdccb] bg-[#fff9f3] p-3.5">
                  <div>
                    <p className="font-bold text-[#2a211b]">{selectedOrder.customerName || 'Walk-in Customer'}</p>
                    <p className="text-[#8d7966]">{selectedOrder.customerPhone || 'No phone provided'}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={selectedOrder.status} />
                    <p className="mt-1 text-[#8d7966] font-semibold">
                      {new Date(selectedOrder.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-[#2a211b] mb-2">Itemized Order Breakdown:</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {(selectedOrder.items || []).map((it, idx) => (
                      <div
                        key={idx}
                        className="flex justify-between rounded-xl border border-[#ebdccb] bg-white p-2.5 text-[#382c24]"
                      >
                        <span>
                          {it.quantity}x {it.name || (it.item && it.item.name)}
                        </span>
                        <span className="font-bold text-[#2a211b]">
                          {formatCurrency((it.price || (it.item && it.item.price) || 0) * (it.quantity || 1))}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between border-t border-[#ebdccb] pt-3 text-sm font-extrabold text-[#e96918]">
                  <span>Total Amount:</span>
                  <span>{formatCurrency(selectedOrder.totalPrice)}</span>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-xl border border-[#ddd2c6] bg-white px-4 py-2 text-xs font-bold text-[#5d4a3d] hover:bg-[#fdf8f2]"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Sidebar>
  );
}

export default DashboardPage;
