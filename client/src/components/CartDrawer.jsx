import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';

function CartDrawer({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { items, subtotal, updateQuantity, removeItem } = useCart();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/35"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.aside
            className="fixed right-0 top-0 z-50 h-full w-full max-w-md border-l border-[var(--border)] bg-[#f9f5f0]/95 p-5 backdrop-blur-xl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 240, damping: 28 }}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">My Cart</h2>
              <button type="button" onClick={onClose} className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]">
                <X size={18} />
              </button>
            </div>

            <div className="hide-scrollbar h-[calc(100%-160px)] space-y-3 overflow-y-auto">
              {items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-sm text-[var(--text-muted)]">
                  Cart is empty.
                </p>
              ) : (
                items.map((item) => (
                  <div key={item._id} className="card-base p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-[var(--text-primary)]">{item.name}</h4>
                        <p className="text-sm text-[var(--text-muted)]">₹{item.price}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item._id)}
                        className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item._id, item.quantity - 1)}
                        className="rounded-lg border border-[var(--border)] p-1 hover:bg-[var(--bg-elevated)]"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-8 text-center font-semibold text-[var(--text-primary)]">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item._id, item.quantity + 1)}
                        className="rounded-lg border border-[var(--border)] p-1 hover:bg-[var(--bg-elevated)]"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 border-t border-[var(--border)] pt-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Subtotal</span>
                <span className="font-bold text-[var(--accent)]">₹{subtotal.toFixed(2)}</span>
              </div>
              <button
                type="button"
                disabled={!items.length}
                className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  onClose();
                  navigate('/cart');
                }}
              >
                View Cart
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

export default CartDrawer;