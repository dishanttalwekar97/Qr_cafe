import { motion } from 'framer-motion';

function StatCard({ icon: Icon, label, value, trend = '+0%' }) {
  const trendPositive = trend.startsWith('+');

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-base p-5"
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="rounded-xl bg-[#0f172a]/90 p-3 text-[#f97316]">
          <Icon size={20} />
        </div>
        <span className={`text-xs font-semibold ${trendPositive ? 'text-green-400' : 'text-red-400'}`}>
          {trend}
        </span>
      </div>

      <p className="text-sm text-[#94a3b8]">{label}</p>
      <h3 className="mt-2 text-3xl font-bold text-white">{value}</h3>
    </motion.div>
  );
}

export default StatCard;