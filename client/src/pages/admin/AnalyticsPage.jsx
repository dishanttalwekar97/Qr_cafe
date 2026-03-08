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

function AnalyticsPage() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const perPage = 6;

  useEffect(() => {
    getOrders().then(setOrders);
  }, []);

  const revenueData = useMemo(() => {
    const days = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d;
    });

    return days.map((day) => {
      const key = day.toISOString().slice(0, 10);
      const revenue = orders
        .filter((order) => order.createdAt.slice(0, 10) === key)
        .reduce((sum, order) => sum + order.totalPrice, 0);
      return {
        date: day.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        revenue,
      };
    });
  }, [orders]);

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
      .slice(0, 5);
  }, [orders]);

  const totalPages = Math.max(1, Math.ceil(orders.length / perPage));
  const paginatedOrders = orders.slice((page - 1) * perPage, page * perPage);

  return (
    <Sidebar>
      <h1 className="mb-5 text-2xl font-semibold">Analytics</h1>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="card-base p-5">
          <h2 className="mb-4 text-lg font-semibold">Last 7 Days Revenue</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="date" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip />
                <Line type="monotone" dataKey="revenue" stroke="#f97316" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-base p-5">
          <h2 className="mb-4 text-lg font-semibold">Top 5 Selling Items</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topItems} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis type="number" stroke="#94a3b8" />
                <YAxis dataKey="name" type="category" stroke="#94a3b8" width={120} />
                <Tooltip />
                <Bar dataKey="qty" fill="#fb923c" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card-base mt-5 p-5">
        <h2 className="mb-4 text-lg font-semibold">Recent Orders</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-[#94a3b8]">
                <th className="px-3 py-2">Table</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {paginatedOrders.map((order) => (
                <tr key={order._id} className="border-b border-[#334155]/50">
                  <td className="px-3 py-2">#{order.tableNumber}</td>
                  <td className="px-3 py-2">{order.customerName}</td>
                  <td className="px-3 py-2 capitalize">{order.status}</td>
                  <td className="px-3 py-2 font-bold text-[#f97316]">₹{order.totalPrice}</td>
                  <td className="px-3 py-2 text-[#94a3b8]">
                    {new Date(order.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            className="rounded-lg border border-[#334155] px-3 py-1 text-sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            Prev
          </button>
          <span className="text-sm text-[#94a3b8]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            className="rounded-lg border border-[#334155] px-3 py-1 text-sm"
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