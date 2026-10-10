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
  BarChart3,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Filter,
  Flame,
  Layers,
  LineChart as LineChartIcon,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Table as TableIcon,
  Target,
  TrendingUp,
} from 'lucide-react';
import Sidebar from '../../components/Sidebar';
import StatusBadge from '../../components/StatusBadge';
import { getOrders } from '../../services/orderService';

const PRESET_RANGES = [
  { key: '7d', label: '7 Days', days: 7 },
  { key: '30d', label: '30 Days', days: 30 },
  { key: '90d', label: '90 Days', days: 90 },
  { key: 'custom', label: 'Custom Range', days: null },
];

const STATUS_OPTIONS = [
  { key: 'all', label: 'All Statuses' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'delivered', label: 'Delivered' },
];

const CHART_TYPES = [
  { key: 'line', label: 'Smooth Area Trend' },
  { key: 'bar', label: 'Bar Column Chart' },
];

const GRANULARITY_OPTIONS = [
  { key: 'day', label: 'Daily View' },
  { key: 'week', label: 'Weekly View' },
  { key: 'month', label: 'Monthly View' },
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

// Light aesthetic chart tooltip styling matching page theme
const chartTooltipStyle = {
  background: '#ffffff',
  border: '1px solid #eadfce',
  borderRadius: '16px',
  boxShadow: '0 10px 30px rgba(90, 50, 20, 0.12)',
  color: '#1f1a16',
  padding: '12px 16px',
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

  useEffect(() => {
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
      (order.items || []).forEach((item) => {
        const itemName = item.name || (item.item && item.item.name) || 'Unknown Item';
        const existing = map.get(itemName) || { qty: 0, orderShare: 0 };
        map.set(itemName, {
          qty: existing.qty + Number(item.quantity || 1),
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
    <Sidebar hideSidebar={false}>
      {/* Page Banner Header */}
      <div className="mb-6 overflow-hidden rounded-[32px] border border-[#eadfce] bg-[linear-gradient(135deg,#fff9f1_0%,#fff6ee_40%,#fdf1e4_100%)] p-6 shadow-[0_18px_45px_rgba(90,50,20,0.08)] md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#f2d9bb] bg-white/80 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#a0632d] shadow-sm">
              <Sparkles size={14} />
              Analytics Studio
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#1f1a16] md:text-4xl">
              Cafe Performance & Sales Intelligence
            </h1>
            <p className="mt-2 text-sm font-medium leading-relaxed text-[#7b6f62]">
              Track revenue momentum, analyze sales flow, discover top-selling menu items, and inspect order performance.
            </p>
          </div>

          {/* Range & Peak Indicators */}
          <div className="grid min-w-[280px] gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#efdcc6] bg-white/90 p-4 shadow-[0_8px_20px_rgba(90,50,20,0.05)]">
              <div className="mb-2 flex items-center gap-2 text-[#b06d31]">
                <CalendarRange size={16} />
                <span className="text-xs font-bold uppercase tracking-[0.14em]">Active Window</span>
              </div>
              <p className="text-sm font-bold text-[#2a211b]">
                {activeStartDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} -{' '}
                {activeEndDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
              </p>
            </div>

            <div className="rounded-2xl border border-[#d7b48e] bg-[radial-gradient(circle_at_top_left,#ffddb8,transparent_45%),linear-gradient(135deg,#6f3f17_0%,#2a211b_100%)] p-4 text-white shadow-[0_12px_25px_rgba(42,33,27,0.18)]">
              <div className="mb-2 flex items-center gap-2 text-[#ffd6a8]">
                <TrendingUp size={16} />
                <span className="text-xs font-bold uppercase tracking-[0.14em]">Peak Revenue</span>
              </div>
              <p className="text-lg font-bold text-[#fff7ef]">
                {peakRevenueBucket ? formatCompactCurrency(peakRevenueBucket.revenue) : formatCurrency(0)}
              </p>
              <p className="text-xs text-[#f7dcc0] font-medium">
                {peakRevenueBucket ? peakRevenueBucket.date : 'No data'}
              </p>
            </div>
          </div>
        </div>

        {/* Filter Controls Panel */}
        <div className="mt-6 rounded-2xl border border-[#ebdccb] bg-white/70 p-5 backdrop-blur-md">
          {/* Preset Buttons */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#ebdccb] pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-2 text-xs font-bold uppercase tracking-wider text-[#8e7968] flex items-center gap-1.5">
                <Filter size={14} /> Presets:
              </span>
              {PRESET_RANGES.map((range) => (
                <button
                  key={range.key}
                  type="button"
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                    draftFilters.range === range.key
                      ? 'bg-[#2a211b] text-white shadow-md'
                      : 'bg-white text-[#7b6f62] border border-[#eadfce] hover:bg-[#f7efe7]'
                  }`}
                  onClick={() => setDraftFilters((prev) => ({ ...prev, range: range.key }))}
                >
                  {range.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-primary px-5 py-2 text-xs font-bold flex items-center gap-1.5 shadow-md"
                onClick={applyFilters}
              >
                Apply Customization
              </button>
              <button
                type="button"
                className="btn-ghost px-4 py-2 text-xs font-bold flex items-center gap-1.5"
                onClick={resetFilters}
              >
                <RefreshCw size={12} /> Reset
              </button>
            </div>
          </div>

          {/* Custom Date Pickers if selected */}
          {draftFilters.range === 'custom' && (
            <div className="mb-4 grid gap-3 md:grid-cols-2 rounded-xl border border-[#f0e3d5] bg-white/90 p-3">
              <label className="space-y-1 text-xs font-bold text-[#7b6f62]">
                <span>Start Date</span>
                <input
                  type="date"
                  className="input-base py-2 text-xs"
                  value={draftFilters.customStart}
                  max={draftFilters.customEnd || toDateInputValue(new Date())}
                  onChange={(event) =>
                    setDraftFilters((prev) => ({ ...prev, customStart: event.target.value }))
                  }
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-[#7b6f62]">
                <span>End Date</span>
                <input
                  type="date"
                  className="input-base py-2 text-xs"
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

          {/* Filters Select Inputs */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-bold text-[#7b6f62]">
              <span>Order Status</span>
              <select
                className="input-base py-2 text-xs font-semibold"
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

            <label className="space-y-1 text-xs font-bold text-[#7b6f62]">
              <span>Chart Visualization</span>
              <select
                className="input-base py-2 text-xs font-semibold"
                value={draftFilters.chartType}
                onChange={(event) =>
                  setDraftFilters((prev) => ({ ...prev, chartType: event.target.value }))
                }
              >
                {CHART_TYPES.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-bold text-[#7b6f62]">
              <span>Granularity</span>
              <select
                className="input-base py-2 text-xs font-semibold"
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

            <label className="space-y-1 text-xs font-bold text-[#7b6f62]">
              <span>Top Sellers Count</span>
              <select
                className="input-base py-2 text-xs font-semibold"
                value={draftFilters.topLimit}
                onChange={(event) =>
                  setDraftFilters((prev) => ({ ...prev, topLimit: Number(event.target.value) }))
                }
              >
                {[3, 5, 8, 10].map((count) => (
                  <option key={count} value={count}>
                    Top {count} Items
                  </option>
                ))}
              </select>
            </label>
          </div>

          {loading && (
            <p className="mt-3 text-xs font-semibold text-[#a0632d] flex items-center gap-1.5">
              <RefreshCw size={12} className="animate-spin" /> Fetching updated analytics...
            </p>
          )}

          {error && (
            <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700">
              {error}
            </p>
          )}
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Total Revenue */}
        <div className="overflow-hidden rounded-[28px] border border-[#eadfce] bg-[linear-gradient(140deg,#fffdf9_0%,#fff2df_100%)] p-5 shadow-[0_10px_25px_rgba(90,50,20,0.06)] transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#8d7966]">Total Revenue</p>
            <span className="rounded-2xl bg-[#fff2df] p-2.5 text-[#ca7a22] shadow-sm">
              <TrendingUp size={18} />
            </span>
          </div>
          <h3 className="mt-3 text-3xl font-extrabold text-[#241b15] tracking-tight">
            {formatCurrency(summary.revenue)}
          </h3>
          <p className="mt-2 text-xs font-medium text-[#9a826f]">Non-cancelled sales in filter scope</p>
        </div>

        {/* Total Orders */}
        <div className="overflow-hidden rounded-[28px] border border-[#eadfce] bg-[linear-gradient(140deg,#ffffff_0%,#f7f3ff_100%)] p-5 shadow-[0_10px_25px_rgba(90,50,20,0.06)] transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#8d7966]">Total Orders</p>
            <span className="rounded-2xl bg-[#f0ebff] p-2.5 text-[#6f5bd3] shadow-sm">
              <ShoppingBag size={18} />
            </span>
          </div>
          <h3 className="mt-3 text-3xl font-extrabold text-[#241b15] tracking-tight">
            {summary.orderCount}
          </h3>
          <p className="mt-2 text-xs font-medium text-[#9a826f]">All orders matching selected status</p>
        </div>

        {/* Avg Order Value */}
        <div className="overflow-hidden rounded-[28px] border border-[#eadfce] bg-[linear-gradient(140deg,#ffffff_0%,#eaf9f6_100%)] p-5 shadow-[0_10px_25px_rgba(90,50,20,0.06)] transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#8d7966]">Avg Order Value</p>
            <span className="rounded-2xl bg-[#def7f1] p-2.5 text-[#0f9f87] shadow-sm">
              <Target size={18} />
            </span>
          </div>
          <h3 className="mt-3 text-3xl font-extrabold text-[#241b15] tracking-tight">
            {formatCurrency(summary.avgOrderValue)}
          </h3>
          <p className="mt-2 text-xs font-medium text-[#9a826f]">Average revenue generated per order</p>
        </div>

        {/* Completion Rate */}
        <div className="overflow-hidden rounded-[28px] border border-[#eadfce] bg-[linear-gradient(140deg,#fffef9_0%,#ffeceb_100%)] p-5 shadow-[0_10px_25px_rgba(90,50,20,0.06)] transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#8d7966]">Completion Rate</p>
            <span className="rounded-2xl bg-[#ffe4e1] p-2.5 text-[#d15a47] shadow-sm">
              <Flame size={18} />
            </span>
          </div>
          <h3 className="mt-3 text-3xl font-extrabold text-[#241b15] tracking-tight">
            {summary.completionRate.toFixed(1)}%
          </h3>
          <p className="mt-2 text-xs font-medium text-[#9a826f]">
            {summary.uniqueTables} active tables served
          </p>
        </div>
      </div>

      {/* Main Content Area: Chart + Side Cards */}
      <div className="grid gap-6 xl:grid-cols-[1.45fr_0.95fr]">
        {/* Revenue Chart Section */}
        <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#fffdfa_0%,#f9f3ec_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)] flex flex-col justify-between">
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#ebdccb] pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Revenue Movement</p>
                <h2 className="mt-1 text-xl font-bold text-[#1f1a16] flex items-center gap-2">
                  <BarChart3 size={20} className="text-[#e96918]" /> Sales Trend & Order Flow
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7c6654]">
                  <span className="inline-block h-3 w-3 rounded-full bg-[#e96918]" /> Revenue
                  <span className="inline-block h-3 w-3 rounded-full bg-[#6366f1]" /> Orders
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#eadfce] bg-white/90 px-3 py-1 text-xs font-bold text-[#7c6654] shadow-sm">
                  {appliedFilters.granularity === 'day'
                    ? 'Daily View'
                    : appliedFilters.granularity === 'week'
                    ? 'Weekly View'
                    : 'Monthly View'}
                </div>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {appliedFilters.chartType === 'bar' ? (
                  <BarChart data={revenueData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="analyticsRevenueBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ff9d4d" />
                        <stop offset="100%" stopColor="#e96918" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#e7dbcf" />
                    <XAxis dataKey="date" stroke="#9a8573" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#9a8573"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => formatCompactCurrency(value)}
                    />
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(value, name) => [
                        name === 'revenue' ? formatCurrency(value) : value,
                        name === 'revenue' ? 'Revenue' : 'Orders',
                      ]}
                      labelStyle={{ color: '#1f1a16', fontWeight: 700 }}
                    />
                    <Bar dataKey="revenue" fill="url(#analyticsRevenueBar)" radius={[10, 10, 4, 4]} />
                  </BarChart>
                ) : (
                  <AreaChart data={revenueData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="analyticsRevenueArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ff9d4d" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="#ff9d4d" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="analyticsOrdersLine" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#8b5cf6" />
                        <stop offset="100%" stopColor="#4f46e5" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#e7dbcf" />
                    <XAxis dataKey="date" stroke="#9a8573" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#9a8573"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => formatCompactCurrency(value)}
                    />
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(value, name) => [
                        name === 'revenue' ? formatCurrency(value) : value,
                        name === 'revenue' ? 'Revenue' : 'Orders',
                      ]}
                      labelStyle={{ color: '#1f1a16', fontWeight: 700 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#e96918"
                      strokeWidth={3}
                      fill="url(#analyticsRevenueArea)"
                    />
                    <Line
                      type="monotone"
                      dataKey="orders"
                      stroke="url(#analyticsOrdersLine)"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-[#eadfce] bg-white/90 p-3.5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Total Revenue</p>
              <p className="mt-1 text-lg font-bold text-[#241b15]">
                {formatCompactCurrency(summary.revenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#eadfce] bg-white/90 p-3.5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Peak Window</p>
              <p className="mt-1 text-lg font-bold text-[#241b15]">
                {peakRevenueBucket?.date || '--'}
              </p>
            </div>
            <div className="rounded-2xl border border-[#eadfce] bg-white/90 p-3.5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Peak Revenue</p>
              <p className="mt-1 text-lg font-bold text-[#241b15]">
                {peakRevenueBucket ? formatCurrency(peakRevenueBucket.revenue) : formatCurrency(0)}
              </p>
            </div>
          </div>
        </div>

        {/* Right Side Columns */}
        <div className="space-y-6">
          {/* Top Selling Items */}
          <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#ffffff_0%,#f8f1eb_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)]">
            <div className="mb-4 flex items-center justify-between border-b border-[#ebdccb] pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Best Sellers</p>
                <h2 className="mt-1 text-lg font-bold text-[#1f1a16] flex items-center gap-1.5">
                  <Crown className="text-[#ca7a22]" size={18} /> Top Performing Dishes
                </h2>
              </div>
              <span className="rounded-full bg-[#fff0dd] px-3 py-1 text-xs font-bold text-[#ca7a22]">
                Top {topItems.length}
              </span>
            </div>

            <div className="space-y-3">
              {topItems.length ? (
                topItems.map((item, index) => {
                  const maxQty = topItems[0]?.qty || 1;
                  const width = Math.max(12, Math.round((item.qty / maxQty) * 100));

                  return (
                    <div
                      key={item.name}
                      className="rounded-2xl border border-[#eadfce] bg-white/90 p-3.5 shadow-sm transition-all hover:bg-white"
                    >
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold ${
                              index === 0
                                ? 'bg-[#2a211b] text-amber-300 shadow-sm'
                                : 'bg-[#f0e3d5] text-[#7c6654]'
                            }`}
                          >
                            #{index + 1}
                          </span>
                          <div>
                            <p className="text-xs font-bold text-[#241b15]">{item.name}</p>
                            <p className="text-[11px] font-medium text-[#95806d]">
                              Ordered {item.qty} times
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full bg-[#fff2df] px-2.5 py-0.5 text-[11px] font-bold text-[#b56d2d]">
                          {item.orderShare}% of orders
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#f3e6d9]">
                        <div
                          className="h-full rounded-full bg-[linear-gradient(90deg,#ffb468_0%,#ff8a2b_55%,#ea6a1a_100%)] transition-all duration-500"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="rounded-2xl border border-dashed border-[#e0d3c6] bg-white/80 px-4 py-8 text-center text-xs font-medium text-[#8e7968]">
                  No top item data for current filters.
                </div>
              )}
            </div>
          </div>

          {/* Status Breakdown */}
          <div className="overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#fffdfa_0%,#f6f0ff_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)]">
            <div className="mb-4 flex items-center justify-between border-b border-[#ebdccb] pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Status Mix</p>
                <h2 className="mt-1 text-lg font-bold text-[#1f1a16] flex items-center gap-1.5">
                  <Layers className="text-[#6e59d9]" size={18} /> Order Status Distribution
                </h2>
              </div>
            </div>

            <div className="space-y-3.5">
              {statusBreakdown.map((status) => (
                <div key={status.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#3d3128] capitalize">{status.label}</span>
                    <span className="text-[#8b7463]">
                      {status.count} orders ({status.share}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#ece4f7]">
                    <div
                      className="h-full rounded-full bg-[linear-gradient(90deg,#8b5cf6_0%,#6366f1_100%)] transition-all duration-500"
                      style={{ width: `${Math.max(status.share, status.count ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Orders Directory Table */}
      <div className="mt-8 overflow-hidden rounded-[32px] border border-[#e5d9cb] bg-[linear-gradient(180deg,#ffffff_0%,#faf6f1_100%)] p-6 shadow-[0_16px_38px_rgba(90,50,20,0.06)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#ebdccb] pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#9a7c64]">Filtered Dataset</p>
            <h2 className="mt-1 text-lg font-bold text-[#1f1a16] flex items-center gap-2">
              <TableIcon size={18} className="text-[#a0632d]" /> Orders Log ({summary.orderCount})
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#eadfce] bg-white/90 px-3.5 py-1.5 text-xs font-bold text-[#7c6654] shadow-sm">
            <Sparkles size={14} />
            Showing Page {page} of {totalPages}
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#ebdccb] bg-white shadow-sm">
          <table className="w-full text-left text-xs font-medium">
            <thead>
              <tr className="border-b border-[#ebdccb] bg-[#fdf8f2] text-[#8e7968] font-bold uppercase tracking-wider text-[11px]">
                <th className="px-4 py-3">Table #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Total Price</th>
                <th className="px-4 py-3">Date & Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f3e8dc]">
              {paginatedOrders.map((order) => (
                <tr key={order._id} className="transition-colors hover:bg-[#fff9f3]">
                  <td className="px-4 py-3.5 font-bold text-[#2a211b]">Table #{order.tableNumber}</td>
                  <td className="px-4 py-3.5 font-semibold text-[#382c24]">{order.customerName || 'Walk-in'}</td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-4 py-3.5 font-extrabold text-[#e96918]">
                    {formatCurrency(order.totalPrice)}
                  </td>
                  <td className="px-4 py-3.5 text-[#8b7463] font-medium flex items-center gap-1.5">
                    <Clock size={12} />
                    {new Date(order.createdAt).toLocaleString([], {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                </tr>
              ))}
              {!paginatedOrders.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs font-semibold text-[#8b7463]">
                    {loading ? 'Loading orders...' : 'No orders found for selected filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {orders.length > perPage && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#ebdccb] pt-4">
            <p className="text-xs text-[#8b7463] font-medium">
              Showing <span className="font-bold text-[#2a211b]">{(page - 1) * perPage + 1}</span> to{' '}
              <span className="font-bold text-[#2a211b]">
                {Math.min(page * perPage, orders.length)}
              </span>{' '}
              of <span className="font-bold text-[#2a211b]">{orders.length}</span> entries
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="flex items-center gap-1 rounded-xl border border-[#ddd2c6] bg-white px-3 py-1.5 text-xs font-bold text-[#5d4a3d] shadow-sm transition-all hover:bg-[#fdf8f2] disabled:opacity-40"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft size={14} /> Prev
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setPage(pg)}
                    className={`h-7 w-7 rounded-lg text-xs font-bold transition-all ${
                      page === pg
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
                className="flex items-center gap-1 rounded-xl border border-[#ddd2c6] bg-white px-3 py-1.5 text-xs font-bold text-[#5d4a3d] shadow-sm transition-all hover:bg-[#fdf8f2] disabled:opacity-40"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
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

export default AnalyticsPage;
