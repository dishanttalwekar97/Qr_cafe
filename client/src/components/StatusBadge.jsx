const statusClasses = {
  placed: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
  preparing: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
  ready: 'bg-green-500/20 text-green-300 border-green-500/40',
  delivered: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
};

function StatusBadge({ status = 'placed' }) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${statusClasses[status] || statusClasses.placed}`}
    >
      {status}
    </span>
  );
}

export default StatusBadge;