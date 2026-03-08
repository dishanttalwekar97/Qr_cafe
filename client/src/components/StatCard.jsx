import { motion } from 'framer-motion';

function StatCard({
  icon: Icon,
  label,
  value,
  trend = '+0%',
  tone = 'cyan',
  helperText = '',
}) {
  const trendPositive = trend.startsWith('+');

  const toneStyles = {
    cyan: {
      icon: 'from-cyan-500/25 to-sky-500/10 text-cyan-300 border-cyan-300/30',
      value: 'text-cyan-100',
    },
    violet: {
      icon: 'from-violet-500/25 to-indigo-500/10 text-violet-300 border-violet-300/30',
      value: 'text-violet-100',
    },
    emerald: {
      icon: 'from-emerald-500/25 to-teal-500/10 text-emerald-300 border-emerald-300/30',
      value: 'text-emerald-100',
    },
    amber: {
      icon: 'from-amber-500/25 to-orange-500/10 text-amber-300 border-amber-300/30',
      value: 'text-amber-100',
    },
  };

  const activeTone = toneStyles[tone] || toneStyles.cyan;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-[#2a3552] bg-[#0f1628]/95 p-5 shadow-[0_12px_30px_rgba(0,0,0,0.32)]"
    >
      <div className="mb-4 flex items-center justify-between">
        <div className={`rounded-xl border bg-gradient-to-br p-3 ${activeTone.icon}`}>
          <Icon size={20} />
        </div>
        <span className={`text-xs font-semibold ${trendPositive ? 'text-emerald-300' : 'text-rose-300'}`}>
          {trend}
        </span>
      </div>

      <p className="text-sm text-[#9eb0cc]">{label}</p>
      <h3 className={`mt-2 text-3xl font-bold ${activeTone.value}`}>{value}</h3>
      {helperText ? <p className="mt-2 text-xs text-[#8296b4]">{helperText}</p> : null}
    </motion.div>
  );
}

export default StatCard;