import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  { key: 'placed', label: 'Placed' },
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
        const params = {};
        const { start, end } = getRangeDates(appliedFilters);

        params.startDate = start.toISOString();
        params.endDate = end.toISOString();

        if (appliedFilters.status !== 'all') {
          params.status = appliedFilters.status;
        }

        const data = await getOrders(params);
        setOrders(data);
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
        map.set(item.name, (map.get(item.name) || 0) + item.quantity);
      });
    });

    return [...map.entries()]
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, appliedFilters.topLimit);
  }, [orders, appliedFilters.topLimit]);

  const summary = useMemo(() => {
    const orderCount = orders.length;
    const revenue = orders.reduce((sum, order) => sum + Number(order.totalPrice || 0), 0);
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
      <div className="mb-5 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-[0_10px_30px_rgba(58,42,29,0.08)] md:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Analytics Studio</h1>
            <p className="text-sm text-[var(--text-muted)]">Customizable insights for admin decision-making</p>
          </div>
          <p className="rounded-full border border-[#ddd2c6] bg-[#f9f5f0] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
            Range: {activeStartDate.toLocaleDateString()} - {activeEndDate.toLocaleDateString()}
          </p>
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
                  {option.label}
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
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[#f4f0ea] text-[var(--text-muted)] hover:bg-[#ece5dd]'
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
        <div className="card-base p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">Total Revenue</p>
          <p className="mt-2 text-2xl font-semibold">{formatCurrency(summary.revenue)}</p>
        </div>
        <div className="card-base p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">Orders</p>
          <p className="mt-2 text-2xl font-semibold">{summary.orderCount}</p>
        </div>
        <div className="card-base p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">Avg Order Value</p>
          <p className="mt-2 text-2xl font-semibold">{formatCurrency(summary.avgOrderValue)}</p>
        </div>
        <div className="card-base p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">Completion Rate</p>
          <p className="mt-2 text-2xl font-semibold">{summary.completionRate.toFixed(1)}%</p>
          <p className="text-xs text-[var(--text-muted)]">{summary.uniqueTables} active tables</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="card-base p-5">
          <h2 className="mb-4 text-lg font-semibold">Revenue Trend</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              {appliedFilters.chartType === 'bar' ? (
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d7cec3" />
                  <XAxis dataKey="date" stroke="#8b8176" />
                  <YAxis stroke="#8b8176" />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Bar dataKey="revenue" fill="#f08a2b" radius={[8, 8, 0, 0]} />
                </BarChart>
              ) : (
                <LineChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d7cec3" />
                  <XAxis dataKey="date" stroke="#8b8176" />
                  <YAxis stroke="#8b8176" />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Line type="monotone" dataKey="revenue" stroke="#f08a2b" strokeWidth={3} />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-base p-5">
          <h2 className="mb-4 text-lg font-semibold">Top Selling Items</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topItems} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d7cec3" />
                <XAxis type="number" stroke="#8b8176" />
                <YAxis dataKey="name" type="category" stroke="#8b8176" width={140} />
                <Tooltip />
                <Bar dataKey="qty" fill="#fb923c" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card-base mt-5 p-5">
        <h2 className="mb-4 text-lg font-semibold">Recent Orders ({summary.orderCount})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#ddd2c6] text-[var(--text-muted)]">
                <th className="px-3 py-2">Table</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {paginatedOrders.map((order) => (
                <tr key={order._id} className="border-b border-[#eee6dd]">
                  <td className="px-3 py-2">#{order.tableNumber}</td>
                  <td className="px-3 py-2">{order.customerName}</td>
                  <td className="px-3 py-2 capitalize">{order.status}</td>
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
            className="rounded-lg border border-[#ddd2c6] px-3 py-1 text-sm disabled:opacity-50"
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
            className="rounded-lg border border-[#ddd2c6] px-3 py-1 text-sm disabled:opacity-50"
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