import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, X } from 'lucide-react';

function FoodDetailModal({ item, isOpen, onClose, onConfirm }) {
  const [quantity, setQuantity] = useState(1);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isOpen) setQuantity(1);
  }, [isOpen, item?._id]);

  const total = useMemo(() => (item ? item.price * quantity : 0), [item, quantity]);

  if (!item) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-4 md:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1 }}
            exit={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            className="w-full max-w-xl rounded-2xl border border-[var(--border)] bg-[#fffdf9] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">{item.name}</h3>
              <button type="button" onClick={onClose} className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]">
                <X size={18} />
              </button>
            </div>

            <img
              src={item.image || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500'}
              alt={item.name}
              className="mb-4 h-56 w-full rounded-xl object-cover"
            />

            <p className="mb-5 text-sm text-[var(--text-muted)]">{item.description}</p>

            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="rounded-lg p-1 hover:bg-[var(--bg-elevated)]"
                >
                  <Minus size={16} />
                </button>
                <span className="min-w-8 text-center font-bold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="rounded-lg p-1 hover:bg-[var(--bg-elevated)]"
                >
                  <Plus size={16} />
                </button>
              </div>

              <p className="text-2xl font-bold text-[var(--accent)]">₹{total}</p>
            </div>

            <button
              type="button"
              className="btn-primary w-full"
              onClick={() => {
                onConfirm(item, quantity);
                onClose();
              }}
            >
              Add to Cart
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default FoodDetailModal;