import { useEffect, useMemo, useState } from 'react';
import { Activity, Check, Clock, Maximize, Minimize, RefreshCw, ShoppingBag, Utensils } from 'lucide-react';
import toast from 'react-hot-toast';
import Sidebar from '../../components/Sidebar';
import { useOrder } from '../../context/OrderContext';
import useSocket from '../../hooks/useSocket';
import useSound from '../../hooks/useSound';
import { useAuth } from '../../context/AuthContext';

const formatTimeAgo = (dateValue) => {
  if (!dateValue) return '';
  const diffMs = Date.now() - new Date(dateValue).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

const formatTimeStr = (dateValue) => {
  if (!dateValue) return '';
  return new Date(dateValue).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const getTableDisplay = (tableNum) => {
  const numStr = String(tableNum || 1);
  return `Table ${numStr.padStart(2, '0')}`;
};

function OrderTrackingPage() {
  const { orders, fetchOrders, setOrders, updateStatus } = useOrder();
  const socket = useSocket();
  const { playAlert } = useSound();
  const { admin } = useAuth();
  const [activeFilter, setActiveFilter] = useState('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const loadData = async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      await fetchOrders();
    } catch {
      // ignore errors quietly
    } finally {
      if (!silent) setIsRefreshing(false);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => { });
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => { });
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      loadData(true);
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!admin || !admin.tenantId) return;
    socket.emit('joinAdmin', { tenantId: admin.tenantId });

    const onNewOrder = (order) => {
      setOrders((prev) => [order, ...prev.filter((o) => o._id !== order._id)]);
      toast.success(`New order for ${getTableDisplay(order.tableNumber)}`);
      playAlert();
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
  }, [socket, setOrders, playAlert, admin]);

  // Only keep active preparing & ready orders (exclude unaccepted 'confirmed' and unstarted 'accepted' orders)
  const liveOrders = useMemo(
    () => orders.filter((o) => ['preparing', 'ready'].includes(o.status)),
    [orders]
  );

  const counts = useMemo(() => {
    let preparing = 0;
    let ready = 0;

    liveOrders.forEach((o) => {
      if (o.status === 'preparing') {
        preparing += 1;
      } else if (o.status === 'ready') {
        ready += 1;
      }
    });

    return {
      all: liveOrders.length,
      preparing,
      ready,
    };
  }, [liveOrders]);

  const filteredOrders = useMemo(() => {
    if (activeFilter === 'preparing') {
      return liveOrders.filter((o) => o.status === 'preparing');
    }
    if (activeFilter === 'ready') {
      return liveOrders.filter((o) => o.status === 'ready');
    }
    return liveOrders;
  }, [liveOrders, activeFilter]);

  const handleCompleteOrder = async (order) => {
    try {
      await updateStatus(order._id, 'delivered');
      toast.success(`${getTableDisplay(order.tableNumber)} order completed & served!`);
    } catch {
      toast.error('Failed to complete order');
    }
  };

  const renderBadge = (status) => {
    if (status === 'preparing') {
      return (
        <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-500/10 to-orange-500/10 px-5 py-2.5 text-amber-800 shadow-xs">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500" />
          </span>
          <span className="text-sm font-black tracking-wider uppercase">PREPARING</span>
        </div>
      );
    }
    if (status === 'ready') {
      return (
        <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-300/80 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 px-5 py-2.5 text-emerald-800 shadow-xs">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </span>
          <span className="text-sm font-black tracking-wider uppercase">READY</span>
        </div>
      );
    }
    return (
      <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-slate-100 px-5 py-2.5 text-slate-800 font-extrabold text-sm uppercase">
        {status.toUpperCase()}
      </div>
    );
  };

  return (
    <Sidebar hideSidebar={isFullscreen}>
      <div className="space-y-6 pb-12">
        {/* Header Section */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] px-6 py-5 shadow-[0_10px_35px_rgba(58,42,29,0.08)]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl bg-[#ff7f1f]/10 p-2 text-[#ff7f1f]">
                <Activity size={22} />
              </span>
              <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">Order Tracking</h1>
            </div>
            <p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">Live customer order status display board</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e2d8cc] bg-[#f9f5f0] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" /> Live System Sync
            </span>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd2c6] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-sm transition-all hover:bg-[#f7f2ec]"
            >
              {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            </button>
            <button
              type="button"
              onClick={() => loadData(false)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd2c6] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-sm transition-all hover:bg-[#f7f2ec] disabled:opacity-60"
            >
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap gap-2.5">
          {[
            { key: 'all', label: 'All Active', count: counts.all },
            { key: 'preparing', label: 'Preparing', count: counts.preparing },
            { key: 'ready', label: 'Ready', count: counts.ready },
          ].map((filter) => {
            const active = activeFilter === filter.key;
            return (
              <button
                key={filter.key}
                type="button"
                onClick={() => setActiveFilter(filter.key)}
                className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition-all ${active
                    ? 'bg-gradient-to-r from-[#ff9330] to-[#ff8122] text-white shadow-[0_8px_20px_rgba(255,138,38,0.3)]'
                    : 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
              >
                <span>{filter.label}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${active ? 'bg-white/20 text-white' : 'bg-[#f0e8df]'
                    }`}
                >
                  {filter.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Orders Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">Live Status Cards</h2>
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Showing {filteredOrders.length} live order{filteredOrders.length === 1 ? '' : 's'}
            </p>
          </div>

          {/* Cards Grid: Professional Display Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredOrders.map((order) => {
              const isReady = order.status === 'ready';

              return (
                <div
                  key={order._id}
                  className="relative flex flex-col items-center justify-between rounded-3xl border border-[#ebe2d8] bg-white p-6 text-center shadow-[0_12px_32px_rgba(58,42,29,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(58,42,29,0.12)] overflow-hidden min-h-[230px]"
                >
                  {/* Top Status Accent Bar */}
                  <div
                    className={`absolute top-0 left-0 right-0 h-1.5 ${
                      isReady ? 'bg-gradient-to-r from-emerald-400 via-teal-500 to-emerald-600' : 'bg-gradient-to-r from-amber-400 via-orange-500 to-amber-600'
                    }`}
                  />

                  {/* Table Header & Time Badge */}
                  <div className="w-full flex items-center justify-between border-b border-[#f2eae0] pb-4 pt-1">
                    <div className="flex items-center gap-2">
                      <div className="rounded-xl bg-[#ff7f1f]/10 p-2 text-[#ff7f1f]">
                        <Utensils size={18} />
                      </div>
                      <h3 className="text-2xl font-black tracking-tight text-slate-800">
                        {getTableDisplay(order.tableNumber)}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-600">
                      <Clock size={12} className="text-[#ff7f1f]" />
                      <span>{formatTimeStr(order.createdAt) || formatTimeAgo(order.createdAt)}</span>
                    </div>
                  </div>

                  {/* Centered Status Badge Display */}
                  <div className="my-6 flex flex-col items-center justify-center">
                    {renderBadge(order.status)}
                  </div>

                  {/* Bottom Action: Serve Button for Ready Orders */}
                  <div className="w-full pt-3 border-t border-[#f2eae0]/80 flex items-center justify-center">
                    {isReady ? (
                      <button
                        type="button"
                        onClick={() => handleCompleteOrder(order)}
                        title="Serve order to customer"
                        className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-2.5 text-xs font-extrabold text-white shadow-md shadow-emerald-600/30 transition-all hover:brightness-105 active:scale-95"
                      >
                        <Check size={16} strokeWidth={3} /> Serve Order
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                        <Clock size={13} className="animate-spin text-amber-500" />
                        <span>Cooking in kitchen...</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {!filteredOrders.length && (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--border)] bg-[var(--bg-card)] px-6 py-16 text-center shadow-sm">
              <div className="mb-3 rounded-2xl bg-[#f7f2ec] p-4 text-[var(--text-muted)]">
                <ShoppingBag size={32} />
              </div>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">No active live orders</h3>
              <p className="mt-1 max-w-sm text-sm text-[var(--text-muted)]">
                There are no live customer orders currently in progress.
              </p>
            </div>
          )}
        </div>
      </div>
    </Sidebar>
  );
}

export default OrderTrackingPage;
