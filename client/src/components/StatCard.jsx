import { motion } from 'framer-motion';
import { TrendingDown, TrendingUp } from 'lucide-react';

function StatCard({
  icon: Icon,
  label,
  value,
  trend = '+0%',
  tone = 'cyan',
  helperText = '',
  badge = null,
}) {
  const trendPositive = !trend.startsWith('-');

  const toneStyles = {
    cyan: {
      card: 'border-[#d6ebe9] bg-[linear-gradient(145deg,#ffffff_0%,#edf9f8_100%)] shadow-[0_12px_30px_rgba(18,156,140,0.08)]',
      icon: 'bg-[#dff7f4] text-[#129c8c] border border-[#bceee7]',
      value: 'text-[#1f1a16]',
      trendBg: 'bg-[#e2f8f5] text-[#129c8c] border-[#bceee7]',
    },
    violet: {
      card: 'border-[#e4dcf6] bg-[linear-gradient(145deg,#ffffff_0%,#f4f0ff_100%)] shadow-[0_12px_30px_rgba(111,91,211,0.08)]',
      icon: 'bg-[#ede7ff] text-[#6f5bd3] border border-[#dcd2ff]',
      value: 'text-[#1f1a16]',
      trendBg: 'bg-[#f0ebff] text-[#6f5bd3] border-[#dcd2ff]',
    },
    emerald: {
      card: 'border-[#dcead7] bg-[linear-gradient(145deg,#ffffff_0%,#eef8eb_100%)] shadow-[0_12px_30px_rgba(63,154,59,0.08)]',
      icon: 'bg-[#e3f7dd] text-[#3f9a3b] border border-[#c8eebf]',
      value: 'text-[#1f1a16]',
      trendBg: 'bg-[#e6f8e0] text-[#3f9a3b] border-[#c8eebf]',
    },
    amber: {
      card: 'border-[#efdcc7] bg-[linear-gradient(145deg,#fffdf8_0%,#fff2df_100%)] shadow-[0_12px_30px_rgba(202,122,34,0.08)]',
      icon: 'bg-[#fff0da] text-[#ca7a22] border border-[#fce3c4]',
      value: 'text-[#1f1a16]',
      trendBg: 'bg-[#fff2df] text-[#ca7a22] border-[#fce3c4]',
    },
    rose: {
      card: 'border-[#fbdcdb] bg-[linear-gradient(145deg,#ffffff_0%,#ffeef0_100%)] shadow-[0_12px_30px_rgba(225,29,72,0.08)]',
      icon: 'bg-[#ffe4e6] text-[#e11d48] border border-[#fecdd3]',
      value: 'text-[#1f1a16]',
      trendBg: 'bg-[#ffe4e6] text-[#e11d48] border-[#fecdd3]',
    },
  };

  const activeTone = toneStyles[tone] || toneStyles.cyan;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
      className={`rounded-[28px] border p-5 transition-all duration-200 ${activeTone.card}`}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className={`rounded-2xl p-3 shadow-sm ${activeTone.icon}`}>
          <Icon size={22} />
        </div>

        <div className="flex items-center gap-2">
          {badge && (
            <span className="rounded-full bg-rose-100 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
              {badge}
            </span>
          )}

          {trend && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold tracking-tight ${
                trendPositive
                  ? activeTone.trendBg
                  : 'bg-rose-50 text-rose-600 border-rose-200'
              }`}
            >
              {trendPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
              {trend}
            </span>
          )}
        </div>
      </div>

      <p className="text-xs font-bold uppercase tracking-wider text-[#7f6f63]">{label}</p>
      <h3 className={`mt-1.5 text-3xl font-extrabold tracking-tight ${activeTone.value}`}>
        {value}
      </h3>

      {helperText && (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[#9a8678] font-medium">
          <span className="h-1.5 w-1.5 rounded-full bg-[#c6b8a8]" />
          {helperText}
        </p>
      )}
    </motion.div>
  );
}

export default StatCard;
