import { useEffect, useMemo, useState } from 'react';
import { Edit2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Sidebar from '../../components/Sidebar';
import {
  createMenuItem,
  deleteMenuItem,
  getAllMenu,
  toggleAvailability,
  updateMenuItem,
} from '../../services/menuService';

const initialForm = {
  name: '',
  category: 'Coffee',
  description: '',
  price: '',
  available: true,
  image: null,
};

const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;

function MenuManagerPage() {
  const [items, setItems] = useState([]);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [preview, setPreview] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const loadItems = async () => {
    const data = await getAllMenu();
    setItems(data);
  };

  useEffect(() => {
    loadItems();
  }, []);

  const resetForm = () => {
    setForm(initialForm);
    setEditingItem(null);
    setPreview('');
  };

  const submitForm = async (e) => {
    e.preventDefault();

    if (form.image && form.image.size > MAX_IMAGE_SIZE_BYTES) {
      toast.error('Image too large. Please upload an image under 2MB.');
      return;
    }

    setIsLoading(true);

    try {
      const payload = new FormData();
      payload.append('name', form.name);
      payload.append('category', form.category);
      payload.append('description', form.description);
      payload.append('price', String(form.price));
      payload.append('available', String(form.available));

      if (form.image) {
        payload.append('image', form.image);
      }

      if (editingItem) {
        await updateMenuItem(editingItem._id, payload);
        toast.success('Menu item updated');
      } else {
        await createMenuItem(payload);
        toast.success('Menu item created');
      }

      resetForm();
      await loadItems();
    } catch (error) {
      toast.error(error.message || 'Failed to save item');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      category: item.category,
      description: item.description,
      price: item.price,
      available: item.available,
      image: null,
    });
    setPreview(item.image || '');
  };

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => a.name.localeCompare(b.name)),
    [items]
  );

  return (
    <Sidebar>
      <h1 className="mb-5 text-2xl font-semibold">Menu Manager</h1>

      <div className="grid gap-5 xl:grid-cols-[1.2fr,1fr]">
        <section className="card-base p-5">
          <h2 className="mb-4 text-lg font-semibold">All Menu Items</h2>
          <div className="space-y-3">
            {sortedItems.map((item) => (
              <div key={item._id} className="rounded-xl border border-[#334155] bg-[#0f172a] p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={item.image || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500'}
                      alt={item.name}
                      className="h-14 w-14 rounded-lg object-cover"
                    />
                    <div>
                      <h3 className="font-semibold text-white">{item.name}</h3>
                      <p className="text-xs text-[#94a3b8]">
                        {item.category} • ₹{item.price}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleAvailability(item._id, !item.available).then(loadItems)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        item.available
                          ? 'bg-green-500/20 text-green-300'
                          : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {item.available ? 'Available' : 'Unavailable'}
                    </button>
                    <button
                      type="button"
                      className="rounded-lg p-2 text-[#94a3b8] hover:bg-[#273548]"
                      onClick={() => handleEdit(item)}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="rounded-lg p-2 text-red-400 hover:bg-[#273548]"
                      onClick={() =>
                        deleteMenuItem(item._id).then(() => {
                          toast.success('Deleted successfully');
                          loadItems();
                        })
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card-base p-5">
          <h2 className="mb-4 text-lg font-semibold">{editingItem ? 'Edit Item' : 'Add Item'}</h2>

          <form className="space-y-4" onSubmit={submitForm}>
            <input
              className="input-base"
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              required
            />

            <select
              className="input-base"
              value={form.category}
              onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
            >
              {['Coffee', 'Pizza', 'Snacks', 'Desserts'].map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <textarea
              className="input-base"
              rows={3}
              placeholder="Description"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            />

            <input
              type="number"
              className="input-base"
              placeholder="Price"
              min={1}
              value={form.price}
              onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
              required
            />

            <label className="block text-sm text-[#94a3b8]">
              Image Upload
              <input
                type="file"
                accept="image/*"
                className="mt-2 block w-full text-sm text-[#94a3b8]"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;

                  if (file && file.size > MAX_IMAGE_SIZE_BYTES) {
                    toast.error('Image too large. Please upload an image under 2MB.');
                    e.target.value = '';
                    setForm((prev) => ({ ...prev, image: null }));
                    setPreview(editingItem?.image || '');
                    return;
                  }

                  setForm((prev) => ({ ...prev, image: file }));
                  setPreview(file ? URL.createObjectURL(file) : editingItem?.image || '');
                }}
              />
            </label>

            {preview && (
              <img src={preview} alt="Preview" className="h-32 w-full rounded-xl object-cover" />
            )}

            <button type="submit" className="btn-primary w-full" disabled={isLoading}>
              {isLoading ? 'Saving...' : editingItem ? 'Update Item' : 'Create Item'}
            </button>

            {editingItem && (
              <button
                type="button"
                className="w-full rounded-xl border border-[#334155] px-4 py-3 font-semibold text-[#94a3b8] hover:bg-[#273548]"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </form>
        </section>
      </div>
    </Sidebar>
  );
}

export default MenuManagerPage;