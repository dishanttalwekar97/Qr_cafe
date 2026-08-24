import { motion } from 'framer-motion';

function KitchenOrderCard({ order, onStatusChange }) {
  const minutesElapsed = Math.max(
    0,
    Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000)
  );

  const late = minutesElapsed >= 10;
  const itemCount = order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  const isAccepted = order.status === 'accepted';
  const nextAction = isAccepted ? 'preparing' : 'ready';
  const nextLabel = isAccepted ? 'Start Preparing' : 'Mark Ready';

  const paymentLabel = {
    razorpay: 'Razorpay',
    upi: 'UPI',
  }[order.paymentMethod] || 'Razorpay';

  return (
    <motion.div
      layoutId={order._id}
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="rounded-2xl border border-[#2c4262] bg-[#0d1c33] p-5 shadow-[0_15px_35px_rgba(0,0,0,0.35)] flex flex-col justify-between"
    >
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#8ea4c8]">Table</p>
            <h3 className="text-3xl font-bold text-[#67e8f9]">#{order.tableNumber}</h3>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${late ? 'border-red-400/40 bg-red-500/10 text-red-300' : 'border-[#355987] bg-[#10203b] text-[#9fd8f3]'}`}>
            {minutesElapsed} min ago
          </span>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-[#9bb2d4]">
          <p>{order.customerName}</p>
          <p>{itemCount} item{itemCount > 1 ? 's' : ''} • {paymentLabel}</p>
        </div>

        <ul className="mb-4 space-y-2">
          {order.items.map((item, idx) => (
            <li key={`${item.name}-${idx}`} className="flex items-center justify-between rounded-lg border border-[#2b4468] bg-[#0c172b] px-3 py-2 text-sm text-[#e1ebff]">
              <span>
                <span className="font-semibold">{item.quantity} ×</span> {item.name}
              </span>
              <span className="font-semibold text-[#c4b5fd]">₹{item.price * item.quantity}</span>
            </li>
          ))}
        </ul>

        {order.instructions ? (
          <div className="mb-4 rounded-lg border border-[#3e4f79] bg-[#1f2342] px-3 py-2 text-xs text-[#c9d1f2]">
            Note: {order.instructions}
          </div>
        ) : null}
      </div>

      <div>
        <p className="mb-4 text-right text-lg font-bold text-[#a5b4fc]">₹{order.totalPrice}</p>

        <button
          type="button"
          className={`w-full rounded-xl px-4 py-3 text-sm font-bold text-white shadow-lg transition-all hover:brightness-105 active:scale-[0.99] ${
            isAccepted
              ? 'bg-gradient-to-r from-[#06b6d4] to-[#6366f1] shadow-[0_12px_24px_rgba(99,102,241,0.35)]'
              : 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/30'
          }`}
          onClick={() => onStatusChange(order._id, nextAction)}
        >
          {nextLabel}
        </button>
      </div>
    </motion.div>
  );
}

export default KitchenOrderCard;
