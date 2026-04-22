import { useEffect, useMemo, useState } from 'react';
import { Bell, Search, ShoppingCart } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import CategoryFilter from '../../components/CategoryFilter';
import MenuCard from '../../components/MenuCard';
import FoodDetailModal from '../../components/FoodDetailModal';
import CartDrawer from '../../components/CartDrawer';
import Navbar from '../../components/Navbar';
import { useCart } from '../../context/CartContext';
import useSocket from '../../hooks/useSocket';
import { getMenu } from '../../services/menuService';

const categories = ['All', 'Coffee', 'Pizza', 'Snacks', 'Desserts'];

function MenuPage() {
  const { qrToken = '' } = useParams();
  const navigate = useNavigate();
  const socket = useSocket();
  const { items, addItem, qrToken: cartQrToken, tableNumber, setQrToken, setTable } = useCart();

  const [menu, setMenu] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQrToken(qrToken);
  }, [qrToken, setQrToken]);

  useEffect(() => {
    if (!qrToken || qrToken === 'undefined') {
      setLoading(false);
      setMenu([]);
      toast.error('Invalid QR code. Please rescan a newly generated table QR.');
      return;
    }

    const fetchMenu = async () => {
      try {
        setLoading(true);
        const data = await getMenu({ qrToken });
        setMenu(data.items);
        if (data.tableNumber) {
          setTable(data.tableNumber);
        }
      } catch {
        toast.error('Failed to load menu');
      } finally {
        setLoading(false);
      }
    };

    fetchMenu();
  }, [qrToken, setTable]);

  useEffect(() => {
    if (!qrToken || qrToken === 'undefined') {
      return;
    }

    socket.emit('joinTable', { qrToken: cartQrToken || qrToken });
  }, [socket, cartQrToken, qrToken]);

  const filteredMenu = useMemo(() => {
    const byCategory =
      activeCategory === 'All'
        ? menu
        : menu.filter((item) => item.category === activeCategory);

    return byCategory.filter(
      (item) =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.description.toLowerCase().includes(search.toLowerCase())
    );
  }, [menu, activeCategory, search]);

  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="page-shell">
      <Navbar
        title={`Table #${Number(tableNumber) || ''}`}
        rightContent={
          <button
            type="button"
            onClick={() => {
              socket.emit('callWaiter', { qrToken });
              toast.success('Waiter has been notified!');
            }}
            className="btn-ghost inline-flex items-center gap-2 text-sm"
          >
            <Bell size={16} /> Call Waiter
          </button>
        }
      />

      <div className="mx-auto max-w-7xl px-4 py-5 md:px-6">
        <section className="card-base mb-5 p-4 md:p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Order from table</p>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">Fresh picks for Table #{tableNumber || '...'}</h2>
            </div>
            <p className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1 text-xs text-[var(--text-muted)]">
              {filteredMenu.length} items found
            </p>
          </div>

          <div className="mb-4 rounded-2xl border border-[#e5d6c6] bg-gradient-to-r from-[#5a3214] to-[#7b4b28] px-4 py-3 text-[#fff6ee]">
            <p className="text-sm font-semibold">Crazy offer just for you</p>
            <p className="text-xs opacity-90">Get 20% off on all desserts this weekend.</p>
          </div>

          <CategoryFilter
            categories={categories}
            activeCategory={activeCategory}
            onChange={setActiveCategory}
          />

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-3">
            <Search size={16} className="text-[var(--text-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search coffee, pizza, desserts..."
              className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
            />
          </div>
        </section>

        {!loading && filteredMenu.length === 0 && (
          <div className="card-base mb-5 p-6 text-center text-[var(--text-muted)]">
            No items match your search. Try another keyword or category.
          </div>
        )}

        {loading ? (
          <p className="mt-6 text-sm text-[var(--text-muted)]">Loading menu...</p>
        ) : (
          <motion.div
            className="mt-2 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3"
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: 0.05 } },
            }}
            initial="hidden"
            animate="show"
          >
            {filteredMenu.map((item) => (
              <MenuCard
                key={item._id}
                item={item}
                onAdd={(menuItem) => {
                  setSelectedItem(menuItem);
                  setIsModalOpen(true);
                }}
              />
            ))}
          </motion.div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setIsCartDrawerOpen(true)}
        className="fixed bottom-6 right-6 z-20 flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 font-bold text-[#fffaf5] shadow-2xl shadow-[#5a3214]/25 transition-all hover:bg-[var(--accent-soft)] active:scale-95"
      >
        <ShoppingCart size={18} /> Cart
        {cartCount > 0 && (
          <span className="rounded-full bg-[#fff6ee] px-2 py-0.5 text-xs text-[var(--accent)]">{cartCount}</span>
        )}
      </button>

      <FoodDetailModal
        item={selectedItem}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={(item, quantity) => {
          addItem(item, quantity);
          toast.success(`${item.name} added to cart`);
        }}
      />

      <CartDrawer isOpen={isCartDrawerOpen} onClose={() => setIsCartDrawerOpen(false)} />

      <button
        type="button"
        onClick={() => navigate('/cart')}
        className="fixed bottom-6 left-6 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 text-sm font-semibold text-[var(--text-muted)] shadow md:hidden"
      >
        View Cart
      </button>
    </div>
  );
}

export default MenuPage;
