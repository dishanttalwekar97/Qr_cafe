import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarRange,
  Crown,
  Filter,
  Flame,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import Sidebar from '../../components/Sidebar';
import { getOrders } from '../../services/orderService';

const PRESET_RANGES = [
  { key: '7d', label: '7 Days', days: 7 },
  { key: '30d', label: '30 Days', days: 30 },
  { key: '90d', label: '90 Days', days: 90 },
  { key: 'custom', label: 'Custom', days: null },
];

const STATUS_OPTIONS = [
  { key: 'all', label: 'All statuses' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'delivered', label: 'Delivered' },
];

const CHART_TYPES = [
  { key: 'line', label: 'Line chart' },
  { key: 'bar', label: 'Bar chart' },
];

const GRANULARITY_OPTIONS = [
  { key: 'day', label: 'Daily' },
  { key: 'week', label: 'Weekly' },
  { key: 'month', label: 'Monthly' },
];

const INITIAL_FILTERS = {
  status: 'all',
  range: '30d',
  customStart: '',
  customEnd: '',
  chartType: 'line',
  granularity: 'day',
  topLimit: 5,
};

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0);

const formatCompactCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value || 0);

const toDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getRangeDates = (filters) => {
  const now = new Date();

  if (filters.range === 'custom' && filters.customStart && filters.customEnd) {
    const start = new Date(`${filters.customStart}T00:00:00`);
    const end = new Date(`${filters.customEnd}T23:59:59.999`);
    return { start, end };
  }

  const preset = PRESET_RANGES.find((range) => range.key === filters.range) || PRESET_RANGES[1];
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((preset.days || 30) - 1));

  return { start, end };
};

const getWeekStart = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day + 6) % 7;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const getMonthStart = (date) => {
  const d = new Date(date);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
};

const buildRevenueBuckets = (orders, start, end, granularity) => {
  const data = [];
  const bucketMap = new Map();

  const cursor = new Date(start);

  const pushBucket = (date) => {
    let key = '';
    let label = '';

    if (granularity === 'month') {
      const monthStart = getMonthStart(date);
      key = `${monthStart.getFullYear()}-${`${monthStart.getMonth() + 1}`.padStart(2, '0')}`;
      label = monthStart.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    } else if (granularity === 'week') {
      const weekStart = getWeekStart(date);
      key = weekStart.toISOString().slice(0, 10);
      label = `Wk ${weekStart.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
    } else {
      key = date.toISOString().slice(0, 10);
      label = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }

    if (!bucketMap.has(key)) {
      const bucket = { key, date: label, revenue: 0, orders: 0 };
      bucketMap.set(key, bucket);
      data.push(bucket);
    }
  };

  while (cursor <= end) {
    pushBucket(cursor);

    if (granularity === 'month') {
      cursor.setMonth(cursor.getMonth() + 1, 1);
    } else if (granularity === 'week') {
      cursor.setDate(cursor.getDate() + 7);
    } else {
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  orders.forEach((order) => {
    if (['cancelled', 'failed'].includes(order.status)) return;
    const createdAt = new Date(order.createdAt);
    let bucketKey = '';

    if (granularity === 'month') {
      bucketKey = `${createdAt.getFullYear()}-${`${createdAt.getMonth() + 1}`.padStart(2, '0')}`;
    } else if (granularity === 'week') {
      bucketKey = getWeekStart(createdAt).toISOString().slice(0, 10);
    } else {
      bucketKey = createdAt.toISOString().slice(0, 10);
    }

    const bucket = bucketMap.get(bucketKey);
    if (bucket) {
      bucket.revenue += Number(order.totalPrice || 0);
      bucket.orders += 1;
    }
  });

  return data;
};

const chartTooltipStyle = {
  background: 'rgba(18, 26, 43, 0.96)',
  border: '1px solid rgba(110, 168, 255, 0.18)',
  borderRadius: '18px',
  boxShadow: '0 18px 50px rgba(9, 14, 25, 0.35)',
  color: '#e8f0ff',
};

const getItemOrderShare = (orders, itemName) => {
  if (!orders.length) return 0;

  const matchingOrders = orders.filter((order) =>
    order.items?.some((item) => item.name === itemName)
  ).length;

  return Math.round((matchingOrders / orders.length) * 100);
};

function AnalyticsPage() {
  const [draftFilters, setDraftFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const perPage = 6;

  useEffect(() => {
    const loadOrders = async () => {
      setLoading(true);
      setError('');

      try {
        const { start, end } = getRangeDates(appliedFilters);
        const data = await getOrders();
        const filtered = data.filter((order) => {
          const createdAt = new Date(order.createdAt);
          const isInRange = createdAt >= start && createdAt <= end;
          const matchesStatus =
            appliedFilters.status === 'all' || order.status === appliedFilters.status;

          return isInRange && matchesStatus;
        });

        setOrders(filtered);
        setPage(1);
      } catch {
        setError('Unable to load analytics data. Please try again.');
        setOrders([]);
      } finally {
        setLoading(false);
      }
    };

    loadOrders();
  }, [appliedFilters]);

  const { start: activeStartDate, end: activeEndDate } = useMemo(
    () => getRangeDates(appliedFilters),
    [appliedFilters]
  );

  const revenueData = useMemo(() => {
    return buildRevenueBuckets(
      orders,
      activeStartDate,
      activeEndDate,
      appliedFilters.granularity
    );
  }, [orders, activeStartDate, activeEndDate, appliedFilters.granularity]);

  const topItems = useMemo(() => {
    const map = new Map();
    orders.forEach((order) => {
      order.items.forEach((item) => {
        const existing = map.get(item.name) || { qty: 0, orderShare: 0 };
        map.set(item.name, {
          qty: existing.qty + item.quantity,
          orderShare: 0,
        });
      });
    });

    return [...map.entries()]
      .map(([name, value]) => ({
        name,
        qty: value.qty,
        orderShare: getItemOrderShare(orders, name),
      }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, appliedFilters.topLimit);
  }, [orders, appliedFilters.topLimit]);

  const summary = useMemo(() => {
    const orderCount = orders.length;
    const validOrders = orders.filter((order) => !['cancelled', 'failed'].includes(order.status));
    const revenue = validOrders.reduce((sum, order) => sum + Number(order.totalPrice || 0), 0);
    const avgOrderValue = orderCount ? revenue / orderCount : 0;
    const deliveredCount = orders.filter((order) => order.status === 'delivered').length;
    const completionRate = orderCount ? (deliveredCount / orderCount) * 100 : 0;
    const uniqueTables = new Set(orders.map((order) => order.tableNumber)).size;

    return {
      orderCount,
      revenue,
      avgOrderValue,
      completionRate,
      uniqueTables,
    };
  }, [orders]);

  const peakRevenueBucket = useMemo(() => {
    if (!revenueData.length) return null;
    return revenueData.reduce((peak, bucket) => (bucket.revenue > peak.revenue ? bucket : peak), revenueData[0]);
  }, [revenueData]);

  const statusBreakdown = useMemo(() => {
    const counts = STATUS_OPTIONS.filter((option) => option.key !== 'all').map((option) => ({
      key: option.key,
      label: option.label,
      count: orders.filter((order) => order.status === option.key).length,
    }));

    return counts.map((item) => ({
      ...item,
      share: summary.orderCount ? Math.round((item.count / summary.orderCount) * 100) : 0,
    }));
  }, [orders, summary.orderCount]);

  const totalPages = Math.max(1, Math.ceil(orders.length / perPage));
  const paginatedOrders = orders.slice((page - 1) * perPage, page * perPage);

  const applyFilters = () => {
    if (draftFilters.range === 'custom' && (!draftFilters.customStart || !draftFilters.customEnd)) {
      setError('Please select both custom start and end dates.');
      return;
    }

    if (
      draftFilters.range === 'custom' &&
      new Date(draftFilters.customStart) > new Date(draftFilters.customEnd)
    ) {
      setError('Custom start date cannot be after end date.');
      return;
    }

    setAppliedFilters(draftFilters);
  };

  const resetFilters = () => {
    setDraftFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setError('');
  };

  return (
    <Sidebar>
      <div className="mb-5 overflow-hidden rounded-[32px] border border-[#eadfce] bg-[linear-gradient(135deg,#fff9f1_0%,#fff6ee_40%,#fdf1e4_100%)] p-5 shadow-[0_18px_45px_rgba(90,50,20,0.10)] md:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#f2d9bb] bg-white/75 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#a0632d]">
              <Sparkles size={14} />
              Analytics Studio
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-[#1f1a16]">A cleaner, sharper view of cafe performance</h1>
            <p className="mt-2 text-sm text-[#7b6f62]">
              Follow revenue movement, order momentum, and your best-selling items in a layout that is easier to scan.
            </p>
          </div>

          <div className="grid min-w-[260px] gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#efdcc6] bg-white/80 p-4 shadow-[0_10px_25px_rgba(90,50,20,0.06)]">
              <div className="mb-2 flex items-center gap-2 text-[#b06d31]">
                <CalendarRange size={16} />
                <span className="text-xs font-semibold uppercase tracking-[0.14em]">Active Range</span>
              </div>
              <p className="text-sm font-semibold text-[#2a211b]">
                {activeStartDate.toLocaleDateString()} - {activeEndDate.toLocaleDateString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[#d7b48e] bg-[radial-gradient(circle_at_top_left,#ffddb8,transparent_45%),linear-gradient(135deg,#6f3f17_0%,#2a211b_100%)] p-4 text-white shadow-[0_16px_30px_rgba(42,33,27,0.18)]">
              <div className="mb-2 flex items-center gap-2 text-[#ffd6a8]">
                <TrendingUp size={16} />
                <span className="text-xs font-semibold uppercase tracking-[0.14em]">Peak Revenue</span>
              </div>
              <p className="text-lg font-semibold text-[#fff7ef]">{peakRevenueBucket ? formatCompactCurrency(peakRevenueBucket.revenue) : formatCurrency(0)}</p>
              <p className="text-xs text-[#f7dcc0]">
                {peakRevenueBucket ? peakRevenueBucket.date : 'No chart data yet'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-[var(--text-muted)]">Status</span>
            <select
              className="input-base py-2.5"
              value={draftFilters.status}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, status: event.target.value }))
              }
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-semibold text-[var(--text-muted)]">Chart type</span>
            <select
              className="input-base py-2.5"
              value={draftFilters.chartType}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, chartType: event.target.value }))
              }
            >
              {CHART_TYPES.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.key === 'line' ? 'Smooth trend' : option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-semibold text-[var(--text-muted)]">Granularity</span>
            <select
              className="input-base py-2.5"
              value={draftFilters.granularity}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, granularity: event.target.value }))
              }
            >
              {GRANULARITY_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-semibold text-[var(--text-muted)]">Top items limit</span>
            <select
              className="input-base py-2.5"
              value={draftFilters.topLimit}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, topLimit: Number(event.target.value) }))
              }
            >
              {[3, 5, 8, 10].map((count) => (
                <option key={count} value={count}>
                  Top {count}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {PRESET_RANGES.map((range) => (
            <button
              key={range.key}
              type="button"
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                draftFilters.range === range.key
                  ? 'bg-[#2a211b] text-white shadow-[0_10px_20px_rgba(42,33,27,0.18)]'
                  : 'bg-white/80 text-[var(--text-muted)] hover:bg-[#f7efe7]'
              }`}
              onClick={() => setDraftFilters((prev) => ({ ...prev, range: range.key }))}
            >
              {range.label}
            </button>
          ))}
        </div>

        {draftFilters.range === 'custom' && (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="font-semibold text-[var(--text-muted)]">Custom start date</span>
              <input
                type="date"
                className="input-base py-2.5"
                value={draftFilters.customStart}
                max={draftFilters.customEnd || toDateInputValue(new Date())}
                onChange={(event) =>
                  setDraftFilters((prev) => ({ ...prev, customStart: event.target.value }))
                }
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold text-[var(--text-muted)]">Custom end date</span>
              <input
                type="date"
                className="input-base py-2.5"
                value={draftFilters.customEnd}
                min={draftFilters.customStart || undefined}
                max={toDateInputValue(new Date())}
                onChange={(event) =>
                  setDraftFilters((prev) => ({ ...prev, customEnd: event.target.value }))
                }
              />
            </label>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary px-5 py-2.5" onClick={applyFilters}>
            Apply customization
          </button>
          <button type="button" className="btn-ghost px-5 py-2.5" onClick={resetFilters}>
            Reset
          </button>
          {loading && <span className="text-sm text-[var(--text-muted)]">Loading analytics...</span>}
        </div>

        {error && <p className="mt-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>

      <div className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="overflow-hidden rounded-[28px] border border-[#eadfce] bg-[linear-gradient(140deg,#fffdf9_0%,#fff2df_100%)] p-4 shadow-[0_12px_30px_rgba(90,50,20,0.08)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8d7966]">Total Revenue</p>
            <span className="rounded-full bg-[#fff2df] p-2 text-[#ca7a22]"><TrendingUp size={16} /></span>
          </div>
          <p className="mt-3 text-2xl font-semibold text-[#241b15]">{formatCurrency(summary.revenue)}</p>
          <p className="mt-1 text-xs text-[#9a826f]">Revenue collected in the selected window</p>
        </div>
        <div className="overflow-hidden rounded-[28px] border border-[#eadfce] bg-[linear-gradient(140deg,#ffffff_0%,#f7f3ff_100%)] p-4 shadow-[0_12px_30px_rgba(90,50,20,0.08)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8d7966]">Orders</p>
            <span className="rounded-full bg-[#f0ebff] p-2 text-[#6f5bd3]"><ShoppingBag size={16} /></span>
          </div>
          <p className="mt-3 text-2xl font-semibold text-[#241b15]">{summary.orderCount}</p>
          <p className="mt-1 text-xs text-[#9a826f]">All orders matching your current filters</p>
        </div>
        <div className="overflow-hidden rounded-[28px] border border-[#eadfce] bg-[linear-gradient(140deg,#ffffff_0%,#eaf9f6_100%)] p-4 shadow-[0_12px_30px_rgba(90,50,20,0.08)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8d7966]">Avg Order Value</p>
            <span className="rounded-full bg-[#def7f1] p-2 text-[#0f9f87]"><Target size={16} /></span>
          </div>
          <p className="mt-3 text-2xl font-semibold text-[#241b15]">{formatCurrency(summary.avgOrderValue)}</p>
          <p className="mt-1 text-xs text-[#9a826f]">How much each order contributes on average</p>
        </div>
        <div className="overflow-hidden rounded-[28px] border border-[#eadfce] bg-[linear-gradient(140deg,#fffef9_0%,#ffeceb_100%)] p-4 shadow-[0_12px_30px_rgba(90,50,20,0.08)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8d7966]">Completion Rate</p>
            <span className="rounded-full bg-[#ffe4e1] p-2 text-[#d15a47]"><Flame size={16} /></span>
          </div>
          <p className="mt-3 text-2xl font-semibold text-[#241b15]">{summary.completionRate.toFixed(1)}%</p>
          <p className="mt-1 text-xs text-[#9a826f]">{summary.uniqueTables} active tables in this range</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.45fr_0.95fr]">
        <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#fffdfa_0%,#f9f3ec_100%)] p-5 shadow-[0_16px_38px_rgba(90,50,20,0.08)]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a7c64]">Revenue Story</p>
              <h2 className="mt-1 text-xl font-semibold text-[#1f1a16]">Revenue trend with order flow overlay</h2>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#eadfce] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#7c6654]">
              <Filter size={14} />
              {appliedFilters.granularity === 'day' ? 'Daily view' : appliedFilters.granularity === 'week' ? 'Weekly view' : 'Monthly view'}
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              {appliedFilters.chartType === 'bar' ? (
                <BarChart data={revenueData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="analyticsRevenueBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ff9d4d" />
                      <stop offset="100%" stopColor="#e96918" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#e7dbcf" />
                  <XAxis dataKey="date" stroke="#9a8573" tickLine={false} axisLine={false} />
                  <YAxis stroke="#9a8573" tickLine={false} axisLine={false} tickFormatter={(value) => formatCompactCurrency(value)} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    formatter={(value, name) => [name === 'revenue' ? formatCurrency(value) : value, name === 'revenue' ? 'Revenue' : 'Orders']}
                    labelStyle={{ color: '#f8ddbf', fontWeight: 700 }}
                  />
                  <Bar dataKey="revenue" fill="url(#analyticsRevenueBar)" radius={[12, 12, 4, 4]} />
                </BarChart>
              ) : (
                <AreaChart data={revenueData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="analyticsRevenueArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ff9d4d" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#ff9d4d" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="analyticsOrdersLine" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="#4f46e5" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#e7dbcf" />
                  <XAxis dataKey="date" stroke="#9a8573" tickLine={false} axisLine={false} />
                  <YAxis stroke="#9a8573" tickLine={false} axisLine={false} tickFormatter={(value) => formatCompactCurrency(value)} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    formatter={(value, name) => [name === 'revenue' ? formatCurrency(value) : value, name === 'revenue' ? 'Revenue' : 'Orders']}
                    labelStyle={{ color: '#f8ddbf', fontWeight: 700 }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#e96918" strokeWidth={3} fill="url(#analyticsRevenueArea)" />
                  <Line type="monotone" dataKey="orders" stroke="url(#analyticsOrdersLine)" strokeWidth={2.5} dot={false} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-[#eadfce] bg-white/85 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a7c64]">Trend Total</p>
              <p className="mt-1 text-lg font-semibold text-[#241b15]">{formatCompactCurrency(summary.revenue)}</p>
            </div>
            <div className="rounded-2xl border border-[#eadfce] bg-white/85 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a7c64]">Peak Window</p>
              <p className="mt-1 text-lg font-semibold text-[#241b15]">{peakRevenueBucket?.date || '--'}</p>
            </div>
            <div className="rounded-2xl border border-[#eadfce] bg-white/85 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a7c64]">Peak Revenue</p>
              <p className="mt-1 text-lg font-semibold text-[#241b15]">{peakRevenueBucket ? formatCurrency(peakRevenueBucket.revenue) : formatCurrency(0)}</p>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#ffffff_0%,#f8f1eb_100%)] p-5 shadow-[0_16px_38px_rgba(90,50,20,0.08)]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a7c64]">Best Sellers</p>
                <h2 className="mt-1 text-xl font-semibold text-[#1f1a16]">Top selling items</h2>
              </div>
              <span className="rounded-full bg-[#fff0dd] p-2 text-[#ca7a22]"><Crown size={16} /></span>
            </div>
            <div className="space-y-3">
              {topItems.length ? (
                topItems.map((item, index) => {
                  const maxQty = topItems[0]?.qty || 1;
                  const width = Math.max(12, Math.round((item.qty / maxQty) * 100));

                  return (
                    <div key={item.name} className="rounded-2xl border border-[#eadfce] bg-white/90 p-3 shadow-[0_8px_20px_rgba(90,50,20,0.05)]">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2a211b] text-sm font-bold text-white">
                            {index + 1}
                          </span>
                          <div>
                            <p className="font-semibold text-[#241b15]">{item.name}</p>
                            <p className="text-xs text-[#95806d]">Ordered {item.qty} times</p>
                          </div>
                        </div>
                        <span className="rounded-full bg-[#fff2df] px-3 py-1 text-xs font-semibold text-[#b56d2d]">
                          {item.orderShare}% of orders
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#f3e6d9]">
                        <div
                          className="h-full rounded-full bg-[linear-gradient(90deg,#ffb468_0%,#ff8a2b_55%,#ea6a1a_100%)]"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="rounded-2xl border border-dashed border-[#e0d3c6] bg-white/80 px-4 py-10 text-center text-sm text-[#8e7968]">
                  No item data available for this filter set.
                </div>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#fffdfa_0%,#f6f0ff_100%)] p-5 shadow-[0_16px_38px_rgba(90,50,20,0.08)]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a7c64]">Status Mix</p>
                <h2 className="mt-1 text-xl font-semibold text-[#1f1a16]">Order flow breakdown</h2>
              </div>
              <span className="rounded-full bg-[#efe9ff] p-2 text-[#6e59d9]"><Filter size={16} /></span>
            </div>
            <div className="space-y-3">
              {statusBreakdown.map((status) => (
                <div key={status.key}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-[#3d3128]">{status.label}</span>
                    <span className="text-[#8b7463]">{status.count} orders</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#ece4f7]">
                    <div
                      className="h-full rounded-full bg-[linear-gradient(90deg,#8b5cf6_0%,#6366f1_100%)]"
                      style={{ width: `${Math.max(status.share, status.count ? 8 : 0)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-[#8b7463]">{status.share}% of filtered orders</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#ffffff_0%,#faf6f1_100%)] p-5 shadow-[0_16px_38px_rgba(90,50,20,0.08)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a7c64]">Live Table</p>
            <h2 className="mt-1 text-lg font-semibold text-[#1f1a16]">Recent Orders ({summary.orderCount})</h2>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#eadfce] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#7c6654]">
            <Sparkles size={14} />
            Updated by selected filters
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#e6dbd0] text-[var(--text-muted)]">
                <th className="px-3 py-2">Table</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {paginatedOrders.map((order) => (
                <tr key={order._id} className="border-b border-[#f0e7de] transition-colors hover:bg-[#fff8f1]">
                  <td className="px-3 py-3 font-semibold text-[#382c24]">#{order.tableNumber}</td>
                  <td className="px-3 py-3 text-[#382c24]">{order.customerName}</td>
                  <td className="px-3 py-3 capitalize">
                    <span className="rounded-full bg-[#f4ede5] px-2.5 py-1 text-xs font-semibold text-[#7c6654]">
                      {order.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-bold text-[#f97316]">{formatCurrency(order.totalPrice)}</td>
                  <td className="px-3 py-2 text-[var(--text-muted)]">
                    {new Date(order.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
              {!paginatedOrders.length && (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[var(--text-muted)]">
                    {loading ? 'Loading orders...' : 'No orders found for selected filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            className="rounded-xl border border-[#ddd2c6] bg-white px-3 py-1.5 text-sm text-[#5d4a3d] shadow-sm disabled:opacity-50"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            Prev
          </button>
          <span className="text-sm text-[var(--text-muted)]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            className="rounded-xl border border-[#ddd2c6] bg-white px-3 py-1.5 text-sm text-[#5d4a3d] shadow-sm disabled:opacity-50"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            Next
          </button>
        </div>
      </div>
    </Sidebar>
  );
}

export default AnalyticsPage;
