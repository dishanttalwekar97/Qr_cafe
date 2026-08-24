import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  IndianRupee,
  MenuSquare,
  QrCode,
  TimerReset,
  Truck,
} from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Link } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import StatCard from '../../components/StatCard';

import { useAuth } from '../../context/AuthContext';
import useSocket from '../../hooks/useSocket';
import { getAllMenu } from '../../services/menuService';
import { getOrders } from '../../services/orderService';
import { getTables } from '../../services/tableService';

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 5;

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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

const createDailyRevenueSeries = (sourceOrders, start, end) => {
  const rows = [];
  const bucketMap = new Map();

  const cursor = startOfDay(start);
  const stop = startOfDay(end);

  while (cursor <= stop) {
    const key = getLocalDateKey(cursor);
    const row = {
      key,
      label: cursor.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      revenue: 0,
    };
    rows.push(row);
    bucketMap.set(key, row);

    cursor.setDate(cursor.getDate() + 1);
  }

  sourceOrders.forEach((order) => {
    if (['cancelled', 'failed'].includes(order.status)) return;
    const key = getLocalDateKey(order.createdAt);
    const row = bucketMap.get(key);
    if (row) {
      row.revenue += Number(order.totalPrice || 0);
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

function DashboardPage() {
  const { admin } = useAuth();
  const socket = useSocket();
  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recentFilter, setRecentFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [rangePreset, setRangePreset] = useState('7d');
  const [customStart, setCustomStart] = useState(toDateInputValue(new Date(Date.now() - 6 * DAY_MS)));
  const [customEnd, setCustomEnd] = useState(toDateInputValue(new Date()));
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchData = useCallback(async (silent = false) => {
    try {
      if (!silent) {
        setLoading(true);
      }

      const [ordersData, tablesData, menuData] = await Promise.all([
        getOrders(),
        getTables(),
        getAllMenu(),
      ]);
      setOrders(ordersData);
      setTables(tablesData);
      setMenu(menuData);
      setLastUpdated(new Date());
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  useEffect(() => {
    if (!admin || !admin.tenantId) return;
    socket.emit('joinAdmin', { tenantId: admin.tenantId });

    const onNewOrder = (order) => {
      setOrders((prev) => {
        if (prev.some((o) => o._id === order._id)) return prev;
        return [order, ...prev];
      });
      setLastUpdated(new Date());
    };

    const onOrderUpdated = ({ orderId, status }) => {
      setOrders((prev) =>
        prev.map((order) => (order._id === orderId ? { ...order, status } : order))
      );
      setLastUpdated(new Date());
    };

    socket.on('newOrder', onNewOrder);
    socket.on('orderUpdated', onOrderUpdated);

    return () => {
      socket.off('newOrder', onNewOrder);
      socket.off('orderUpdated', onOrderUpdated);
    };
  }, [socket, admin]);

  useEffect(() => {
    if (!autoRefresh) {
      return undefined;
    }

    const interval = setInterval(() => {
      fetchData(true);
    }, 30000);

    return () => clearInterval(interval);
  }, [autoRefresh, fetchData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [recentFilter, rangePreset, customStart, customEnd]);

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
    () =>
      orders.filter((order) =>
        isWithinRange(order.createdAt, previousRange.start, previousRange.end)
      ),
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

  const activeKitchenOrders = useMemo(
    () => scopedOrders.filter((order) => ['confirmed', 'accepted', 'preparing'].includes(order.status)).length,
    [scopedOrders]
  );

  const readyOrders = useMemo(
    () => scopedOrders.filter((order) => order.status === 'ready').length,
    [scopedOrders]
  );

  const delayedOrders = useMemo(
    () =>
      scopedOrders.filter((order) => {
        if (!['confirmed', 'accepted', 'preparing'].includes(order.status)) {
          return false;
        }

        const minutes = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000);
        return minutes >= 20;
      }).length,
    [scopedOrders]
  );

  const revenueSparklineData = useMemo(() => {
    return createDailyRevenueSeries(scopedOrders, activeRange.start, activeRange.end);
  }, [scopedOrders, activeRange]);

  const revenuePulseTrend = useMemo(
    () => toTrendText(scopedRevenue, previousScopedRevenue),
    [scopedRevenue, previousScopedRevenue]
  );

  const filteredRecentOrders = useMemo(() => {
    return recentFilter === 'all'
      ? scopedOrders
      : scopedOrders.filter((order) => order.status === recentFilter);
  }, [scopedOrders, recentFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRecentOrders.length / PAGE_SIZE));

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRecentOrders.slice(start, start + PAGE_SIZE);
  }, [filteredRecentOrders, currentPage]);

  const todayStats = useMemo(() => {
    const { start, end } = getTrailingWindow(1);
    return getRangeSummary(orders, start, end);
  }, [orders]);

  const weekStats = useMemo(() => {
    const { start, end } = getTrailingWindow(7);
    return getRangeSummary(orders, start, end);
  }, [orders]);

  const monthStats = useMemo(() => {
    const { start, end } = getTrailingWindow(30);
    return getRangeSummary(orders, start, end);
  }, [orders]);

  const quickLinks = [
    { label: 'Manage Orders', to: '/admin/orders' },
    { label: 'Edit Menu', to: '/admin/menu' },
    { label: 'Table Setup', to: '/admin/tables' },
    { label: 'View Analytics', to: '/admin/analytics' },
  ];

  const orderFilters = [
    { key: 'all', label: 'All' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'preparing', label: 'Preparing' },
    { key: 'ready', label: 'Ready' },
    { key: 'delivered', label: 'Delivered' },
  ];

  return (
    <Sidebar>
      <div className="mb-6 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="rounded-3xl border border-[#2a3552] bg-[#0f1628]/95 p-6 shadow-[0_12px_35px_rgba(0,0,0,0.35)]">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8ea2c1]">Overview</p>
          <h1 className="mt-1 text-3xl font-semibold text-[#e6eefc]">Welcome back, {admin?.username || 'Admin'} 👋</h1>
          <p className="mt-2 text-sm text-[#95a9c7]">
            Here’s a quick snapshot of orders, revenue, and operations for today.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {quickLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="inline-flex items-center gap-1 rounded-xl border border-[#2e4468] bg-[#13213a] px-3 py-2 text-sm font-semibold text-[#b8cae8] transition-all hover:border-[#43608c] hover:text-white"
              >
                {link.label}
                <ArrowUpRight size={14} />
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#2a3552] bg-[#0f1628]/95 p-6 shadow-[0_12px_35px_rgba(0,0,0,0.35)]">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8ea2c1]">Dashboard controls</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { key: 'today', label: 'Today' },
              { key: '7d', label: '7 Days' },
              { key: '30d', label: '30 Days' },
              { key: 'custom', label: 'Custom' },
            ].map((range) => (
              <button
                key={range.key}
                type="button"
                onClick={() => setRangePreset(range.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  rangePreset === range.key
                    ? 'bg-gradient-to-r from-[#06b6d4] to-[#6366f1] text-white'
                    : 'border border-[#2f4668] bg-[#13213a] text-[#9fb2ce] hover:text-white'
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>

          {rangePreset === 'custom' && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <input
                type="date"
                className="rounded-xl border border-[#2f4668] bg-[#101b31] px-3 py-2 text-sm text-[#d7e4fb] outline-none focus:border-[#4a6ea2]"
                value={customStart}
                onChange={(event) => setCustomStart(event.target.value)}
              />
              <input
                type="date"
                className="rounded-xl border border-[#2f4668] bg-[#101b31] px-3 py-2 text-sm text-[#d7e4fb] outline-none focus:border-[#4a6ea2]"
                value={customEnd}
                onChange={(event) => setCustomEnd(event.target.value)}
              />
            </div>
          )}

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-[#263a5d] bg-[#101b31] px-4 py-3">
              <span className="text-sm text-[#9fb2ce]">Scope</span>
              <span className="text-sm font-semibold text-[#67e8f9]">{activeRange.label}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#263a5d] bg-[#101b31] px-4 py-3">
              <span className="text-sm text-[#9fb2ce]">Auto refresh</span>
              <button
                type="button"
                onClick={() => setAutoRefresh((prev) => !prev)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${autoRefresh ? 'bg-emerald-500/20 text-emerald-300' : 'bg-[#273a58] text-[#9fb2ce]'}`}
              >
                {autoRefresh ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#263a5d] bg-[#101b31] px-4 py-3">
              <span className="text-sm text-[#9fb2ce]">Last updated</span>
              <span className="text-sm font-semibold text-[#86efac]">
                {lastUpdated ? lastUpdated.toLocaleTimeString() : '--'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={ClipboardList}
          label={`${activeRange.label} Orders`}
          value={scopedOrders.length}
          trend={ordersTrend}
          helperText="Compared with previous period"
          tone="violet"
        />
        <StatCard
          icon={IndianRupee}
          label={`${activeRange.label} Revenue`}
          value={formatCurrency(scopedRevenue)}
          trend={revenueTrend}
          helperText="Compared with previous period"
          tone="emerald"
        />
        <StatCard
          icon={QrCode}
          label="Active Tables"
          value={tables.length}
          trend="+2%"
          helperText="Currently configured"
          tone="cyan"
        />
        <StatCard
          icon={MenuSquare}
          label="Menu Items"
          value={menu.length}
          trend="+5%"
          helperText="Visible in catalog"
          tone="amber"
        />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#2a3552] bg-[#0f1628]/95 p-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[#8ea2c1]">Today</p>
          <p className="mt-1 text-xl font-semibold text-[#e6eefc]">{todayStats.count} orders</p>
          <p className="text-sm text-[#86efac]">{formatCurrency(todayStats.revenue)}</p>
        </div>
        <div className="rounded-2xl border border-[#2a3552] bg-[#0f1628]/95 p-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[#8ea2c1]">Last 7 days</p>
          <p className="mt-1 text-xl font-semibold text-[#e6eefc]">{weekStats.count} orders</p>
          <p className="text-sm text-[#67e8f9]">{formatCurrency(weekStats.revenue)}</p>
        </div>
        <div className="rounded-2xl border border-[#2a3552] bg-[#0f1628]/95 p-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[#8ea2c1]">Last 30 days</p>
          <p className="mt-1 text-xl font-semibold text-[#e6eefc]">{monthStats.count} orders</p>
          <p className="text-sm text-[#c4b5fd]">{formatCurrency(monthStats.revenue)}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <div className="rounded-3xl border border-[#2a3552] bg-[#0f1628]/95 p-5 shadow-[0_12px_35px_rgba(0,0,0,0.35)]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#e6eefc]">Revenue Pulse</h2>
            <span className="rounded-full border border-[#2f4668] bg-[#13213a] px-3 py-1 text-xs font-semibold text-[#67e8f9]">
              {revenuePulseTrend}
            </span>
          </div>
          <p className="mb-3 text-sm text-[#95a9c7]">
            {activeRange.label}: <span className="font-semibold text-[#c4b5fd]">{formatCurrency(scopedRevenue)}</span>
          </p>

          <div className="h-32 rounded-2xl border border-[#2c4262] bg-[#101b31] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueSparklineData}>
                <Tooltip
                  formatter={(value) => formatCurrency(value)}
                  labelStyle={{ color: '#0f172a' }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#67e8f9"
                  strokeWidth={3}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl border border-[#2a3552] bg-[#0f1628]/95 p-5 shadow-[0_12px_35px_rgba(0,0,0,0.35)]">
          <h2 className="mb-3 text-lg font-semibold text-[#e6eefc]">Pending Alerts</h2>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3">
              <span className="inline-flex items-center gap-2 text-sm text-[#9fb2ce]"><ClipboardList size={15} /> Awaiting acceptance</span>
              <span className="text-sm font-semibold text-[#c4b5fd]">{scopedOrders.filter((order) => order.status === 'confirmed').length}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3">
              <span className="inline-flex items-center gap-2 text-sm text-[#9fb2ce]"><TimerReset size={15} /> Delayed 20m+</span>
              <span className="text-sm font-semibold text-[#fca5a5]">{delayedOrders}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3">
              <span className="inline-flex items-center gap-2 text-sm text-[#9fb2ce]"><Truck size={15} /> Ready for delivery</span>
              <span className="text-sm font-semibold text-[#86efac]">{readyOrders}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#2f4668] bg-[#101b31] px-4 py-3">
              <span className="inline-flex items-center gap-2 text-sm text-[#9fb2ce]"><AlertTriangle size={15} /> Kitchen active queue</span>
              <span className="text-sm font-semibold text-[#67e8f9]">{activeKitchenOrders}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Orders Section with Pagination */}
      <div className="mt-6 rounded-3xl border border-[#2a3552] bg-[#0f1628]/95 p-5 shadow-[0_12px_35px_rgba(0,0,0,0.35)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#e6eefc]">Recent Orders</h2>
            <p className="text-xs text-[#8fa4c2]">Quick status filters</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {orderFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setRecentFilter(filter.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  recentFilter === filter.key
                    ? 'bg-gradient-to-r from-[#06b6d4] to-[#6366f1] text-white'
                    : 'border border-[#2f4668] bg-[#13213a] text-[#9fb2ce] hover:text-white'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <Link to="/admin/orders" className="text-sm font-semibold text-[#7dd3fc] hover:text-[#a5f3fc]">
            View all
          </Link>
        </div>

        <div className="space-y-2">
          {!loading && paginatedOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#304767] bg-[#0f1a2d] p-6 text-center text-sm text-[#8fa4c2]">
              No orders found for the selected filter.
            </div>
          ) : (
            paginatedOrders.map((order) => (
              <div
                key={order._id}
                className="flex items-center justify-between rounded-xl border border-[#2c4262] bg-[#101b31] p-3 transition-all hover:bg-[#13223f]"
              >
                <div>
                  <p className="text-sm font-semibold text-[#d7e4fb]">
                    Table #{order.tableNumber} • {order.customerName}
                  </p>
                  <p className="text-xs capitalize text-[#8fa4c2]">Status: {order.status}</p>
                </div>
                <span className="font-bold text-[#c4b5fd]">{formatCurrency(order.totalPrice)}</span>
              </div>
            ))
          )}
        </div>

        {/* Pagination Controls */}
        {filteredRecentOrders.length > PAGE_SIZE && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#253956] pt-3">
            <p className="text-xs text-[#8fa4c2]">
              Showing <span className="font-semibold text-[#e6eefc]">{(currentPage - 1) * PAGE_SIZE + 1}</span> to{' '}
              <span className="font-semibold text-[#e6eefc]">
                {Math.min(currentPage * PAGE_SIZE, filteredRecentOrders.length)}
              </span>{' '}
              of <span className="font-semibold text-[#e6eefc]">{filteredRecentOrders.length}</span> orders
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="inline-flex items-center gap-1 rounded-xl border border-[#2e4468] bg-[#13213a] px-3 py-1.5 text-xs font-semibold text-[#b8cae8] transition-all hover:bg-[#1f3354] disabled:opacity-40 disabled:hover:bg-[#13213a]"
              >
                <ChevronLeft size={14} /> Prev
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setCurrentPage(pg)}
                    className={`h-7 min-w-[28px] px-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentPage === pg
                        ? 'bg-gradient-to-r from-[#06b6d4] to-[#6366f1] text-white shadow-sm'
                        : 'border border-[#2e4468] bg-[#13213a] text-[#8fa4c2] hover:text-white'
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
                className="inline-flex items-center gap-1 rounded-xl border border-[#2e4468] bg-[#13213a] px-3 py-1.5 text-xs font-semibold text-[#b8cae8] transition-all hover:bg-[#1f3354] disabled:opacity-40 disabled:hover:bg-[#13213a]"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </Sidebar>
  );
}

export default DashboardPage;
