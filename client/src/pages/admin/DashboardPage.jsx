import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, IndianRupee, MenuSquare, QrCode } from 'lucide-react';
import Sidebar from '../../components/Sidebar';
import StatCard from '../../components/StatCard';
import { getAllMenu } from '../../services/menuService';
import { getOrders } from '../../services/orderService';
import { getTables } from '../../services/tableService';

function DashboardPage() {
  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [menu, setMenu] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      const [ordersData, tablesData, menuData] = await Promise.all([
        getOrders(),
        getTables(),
        getAllMenu(),
      ]);
      setOrders(ordersData);
      setTables(tablesData);
      setMenu(menuData);
    };

    fetchData();
  }, []);

  const today = new Date();
  const isToday = (date) => {
    const d = new Date(date);
    return (
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear()
    );
  };

  const todayOrders = useMemo(() => orders.filter((order) => isToday(order.createdAt)), [orders]);
  const todayRevenue = useMemo(
    () => todayOrders.reduce((sum, order) => sum + order.totalPrice, 0),
    [todayOrders]
  );

  return (
    <Sidebar>
      <div className="mb-6 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#94a3b8]">Overview</p>
          <h1 className="section-title">Dashboard</h1>
        </div>
        <p className="rounded-full border border-[#334155] bg-[#1e293b]/80 px-3 py-1 text-xs text-[#94a3b8]">
          Live from today
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ClipboardList} label="Today's Orders" value={todayOrders.length} trend="+8%" />
        <StatCard icon={IndianRupee} label="Today's Revenue (₹)" value={todayRevenue.toFixed(2)} trend="+12%" />
        <StatCard icon={QrCode} label="Active Tables" value={tables.length} trend="+2%" />
        <StatCard icon={MenuSquare} label="Total Menu Items" value={menu.length} trend="+5%" />
      </div>

      <div className="mt-6 card-base p-5">
        <h2 className="mb-4 text-lg font-semibold">Recent Orders</h2>
        <div className="space-y-2">
          {orders.slice(0, 5).map((order) => (
            <div
              key={order._id}
              className="flex items-center justify-between rounded-xl border border-[#334155] bg-[#0f172a]/80 p-3"
            >
              <span className="text-sm text-[#94a3b8]">
                Table #{order.tableNumber} • {order.customerName}
              </span>
              <span className="font-bold text-[#f97316]">₹{order.totalPrice}</span>
            </div>
          ))}
        </div>
      </div>
    </Sidebar>
  );
}

export default DashboardPage;