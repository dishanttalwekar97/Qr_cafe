import { Clock3, Mail, Phone, User } from 'lucide-react';
import StatusBadge from './StatusBadge';

const actionMap = {
  confirmed: { next: 'preparing', label: 'Start Preparing' },
  preparing: { next: 'ready', label: 'Mark Ready' },
  ready: { next: 'delivered', label: 'Mark Delivered' },
};

function OrderCard({ order, onStatusChange }) {
  const action = actionMap[order.status];
  const paymentLabel = {
    razorpay: 'Razorpay',
    upi: 'UPI',
  }[order.paymentMethod] || 'Razorpay';

  const timeAgo = (() => {
    const ms = Date.now() - new Date(order.createdAt).getTime();
    const minutes = Math.floor(ms / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  })();

  return (
    <div className="card-base p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-semibold text-white">Table #{order.tableNumber}</h3>
        <StatusBadge status={order.status} />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-4 text-sm text-[#94a3b8]">
        <div className="flex items-center gap-1.5">
          <User size={14} /> {order.customerName}
        </div>
        <div className="flex items-center gap-1.5">
          <Phone size={14} /> {order.phone}
        </div>
        {order.customerEmail && (
          <div className="flex items-center gap-1.5">
            <Mail size={14} /> {order.customerEmail}
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <Clock3 size={14} /> {timeAgo}
        </div>
        <div className="flex items-center gap-1.5">
          Payment: {paymentLabel}
        </div>
      </div>

      <ul className="mb-4 space-y-2 text-sm text-[#cbd5e1]">
        {order.items.map((item, idx) => (
          <li key={`${item.name}-${idx}`} className="flex justify-between">
            <span>
              {item.quantity} × {item.name}
            </span>
            <span>₹{item.price * item.quantity}</span>
          </li>
        ))}
      </ul>

      <div className="mb-4 border-t border-[#334155] pt-4 text-right">
        <p className="text-lg font-bold text-[#f97316]">₹{order.totalPrice}</p>
      </div>

      {action ? (
        <button type="button" className="btn-primary w-full" onClick={() => onStatusChange(order._id, action.next)}>
          {action.label}
        </button>
      ) : (
        <p className="rounded-xl border border-green-500/30 bg-green-500/10 p-3 text-center text-sm text-green-300">
          Order completed successfully.
        </p>
      )}
    </div>
  );
}

export default OrderCard;
