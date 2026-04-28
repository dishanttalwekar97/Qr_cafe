const statusClasses = {
  confirmed: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
  pending_payment: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
  failed: 'bg-red-500/20 text-red-300 border-red-500/40',
  cancelled: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
  preparing: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
  ready: 'bg-green-500/20 text-green-300 border-green-500/40',
  delivered: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
};

function StatusBadge({ status = 'confirmed' }) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${statusClasses[status] || statusClasses.confirmed}`}
    >
      {status}
    </span>
  );
}

export default StatusBadge;
