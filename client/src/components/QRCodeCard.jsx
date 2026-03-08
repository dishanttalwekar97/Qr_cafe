import { Download, Trash2 } from 'lucide-react';

function QRCodeCard({ table, onDelete }) {
  const downloadQR = () => {
    const link = document.createElement('a');
    link.href = table.qrCode;
    link.download = `table-${table.tableNumber}-qr.png`;
    link.click();
  };

  return (
    <div className="card-base p-5">
      <h3 className="mb-3 text-lg font-semibold text-white">Table #{table.tableNumber}</h3>
      <div className="mb-4 rounded-xl bg-white p-3">
        <img src={table.qrCode} alt={`QR Code for table ${table.tableNumber}`} className="mx-auto h-48 w-48 object-contain" />
      </div>

      <div className="flex gap-2">
        <button type="button" className="btn-primary flex-1 px-3 py-2 text-sm" onClick={downloadQR}>
          <Download className="mr-1 inline" size={14} /> Download QR
        </button>
        <button
          type="button"
          onClick={() => onDelete(table._id)}
          className="rounded-xl border border-red-500/40 bg-red-500/20 px-3 py-2 text-red-300 transition-all hover:bg-red-500/30"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

export default QRCodeCard;