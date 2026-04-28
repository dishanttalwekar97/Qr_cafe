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
      card: 'border-[#d6ebe9] bg-[linear-gradient(145deg,#ffffff_0%,#edf9f8_100%)]',
      icon: 'bg-[#dff7f4] text-[#129c8c]',
      value: 'text-[#1f1a16]',
      trend: 'text-[#129c8c]',
    },
    violet: {
      card: 'border-[#e4dcf6] bg-[linear-gradient(145deg,#ffffff_0%,#f4f0ff_100%)]',
      icon: 'bg-[#ede7ff] text-[#6f5bd3]',
      value: 'text-[#1f1a16]',
      trend: 'text-[#6f5bd3]',
    },
    emerald: {
      card: 'border-[#dcead7] bg-[linear-gradient(145deg,#ffffff_0%,#eef8eb_100%)]',
      icon: 'bg-[#e3f7dd] text-[#3f9a3b]',
      value: 'text-[#1f1a16]',
      trend: 'text-[#3f9a3b]',
    },
    amber: {
      card: 'border-[#efdcc7] bg-[linear-gradient(145deg,#fffdf8_0%,#fff2df_100%)]',
      icon: 'bg-[#fff0da] text-[#ca7a22]',
      value: 'text-[#1f1a16]',
      trend: 'text-[#ca7a22]',
    },
  };

  const activeTone = toneStyles[tone] || toneStyles.cyan;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-[28px] border p-5 shadow-[0_14px_34px_rgba(90,50,20,0.08)] ${activeTone.card}`}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className={`rounded-2xl p-3 ${activeTone.icon}`}>
          <Icon size={20} />
        </div>
        <span className={`text-xs font-semibold ${trendPositive ? activeTone.trend : 'text-rose-500'}`}>
          {trend}
        </span>
      </div>

      <p className="text-sm font-medium text-[#7f6f63]">{label}</p>
      <h3 className={`mt-2 text-3xl font-bold ${activeTone.value}`}>{value}</h3>
      {helperText ? <p className="mt-2 text-xs text-[#998678]">{helperText}</p> : null}
    </motion.div>
  );
}

export default StatCard;
