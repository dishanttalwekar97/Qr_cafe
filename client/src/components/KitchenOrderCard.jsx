import { motion } from 'framer-motion';

function KitchenOrderCard({ order, onStatusChange }) {
  const minutesElapsed = Math.max(
    0,
    Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000)
  );

  const late = minutesElapsed >= 10;

  return (
    <motion.div
      layoutId={order._id}
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="card-base p-5"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-3xl font-bold text-[#f97316]">Table #{order.tableNumber}</h3>
        <span className={`text-sm font-semibold ${late ? 'text-red-400' : 'text-[#94a3b8]'}`}>
          {minutesElapsed} min ago
        </span>
      </div>

      <ul className="mb-5 space-y-2 text-lg text-white">
        {order.items.map((item, idx) => (
          <li key={`${item.name}-${idx}`}>
            {item.quantity} × {item.name}
          </li>
        ))}
      </ul>

      {order.status === 'placed' ? (
        <button type="button" className="btn-primary w-full" onClick={() => onStatusChange(order._id, 'preparing')}>
          Start Preparing
        </button>
      ) : (
        <button type="button" className="btn-primary w-full" onClick={() => onStatusChange(order._id, 'ready')}>
          Mark Ready
        </button>
      )}
    </motion.div>
  );
}

export default KitchenOrderCard;