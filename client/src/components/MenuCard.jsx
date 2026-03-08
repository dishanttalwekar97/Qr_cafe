import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';

const categoryClassMap = {
  Coffee: 'bg-amber-100 text-amber-800 border-amber-200',
  Pizza: 'bg-rose-100 text-rose-700 border-rose-200',
  Snacks: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  Desserts: 'bg-pink-100 text-pink-700 border-pink-200',
};

function MenuCard({ item, onAdd }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0 },
      }}
      className="card-base group h-full overflow-hidden"
    >
      <div className="relative overflow-hidden rounded-xl">
        <img
          src={item.image || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500'}
          alt={item.name}
          className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105 sm:aspect-square"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent" />
      </div>

      <div className="space-y-2 p-3 sm:space-y-3 sm:p-4">
        <span
          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold sm:px-2.5 sm:py-1 sm:text-xs ${categoryClassMap[item.category] || 'bg-stone-100 text-stone-700 border-stone-200'}`}
        >
          {item.category}
        </span>

        <h3 className="line-clamp-1 text-base font-semibold text-[var(--text-primary)] sm:text-lg">{item.name}</h3>
        <p className="line-clamp-2 text-xs text-[var(--text-muted)] sm:text-sm">{item.description}</p>

        <div className="flex items-center justify-between pt-1">
          <p className="text-lg font-bold text-[var(--accent)] sm:text-xl">₹{item.price}</p>
          <button
            type="button"
            onClick={() => onAdd(item)}
            className="btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Plus size={12} /> Add
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export default MenuCard;