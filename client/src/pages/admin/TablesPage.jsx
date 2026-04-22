import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import QRCodeCard from '../../components/QRCodeCard';
import Sidebar from '../../components/Sidebar';
import { createTable, deleteTable, getTables } from '../../services/tableService';

function TablesPage() {
  const [tables, setTables] = useState([]);
  const [tableNumber, setTableNumber] = useState('');

  const loadTables = async () => {
    try {
      const data = await getTables();
      setTables(data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load tables');
    }
  };

  useEffect(() => {
    loadTables();
  }, []);

  const handleAdd = async () => {
    if (!tableNumber) return;
    try {
      await createTable(Number(tableNumber));
      setTableNumber('');
      toast.success('Table created');
      loadTables();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not create table');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTable(id);
      toast.success('Table deleted');
      loadTables();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not delete table');
    }
  };

  return (
    <Sidebar>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">Tables & QR Codes</h1>

        <div className="flex gap-2">
          <input
            type="number"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            placeholder="Table number"
            className="input-base w-40"
          />
          <button type="button" className="btn-primary" onClick={handleAdd}>
            Add Table
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tables.map((table) => (
          <QRCodeCard key={table._id} table={table} onDelete={handleDelete} />
        ))}
      </div>
    </Sidebar>
  );
}

export default TablesPage;
