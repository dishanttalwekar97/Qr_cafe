import { Download, Trash2 } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { useRef } from 'react';

function QRCodeCard({ table, onDelete }) {
  const { admin } = useAuth();
  const qrRef = useRef();
  const hasQrToken = Boolean(table?.qrToken);
  const url = hasQrToken ? `${window.location.origin}/scan/${table.qrToken}` : '';

  const downloadQR = () => {
    if (!hasQrToken || !qrRef.current) {
      return;
    }

    const canvas = qrRef.current.querySelector('canvas');
    if (!canvas) {
      return;
    }

    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `${admin?.cafeCode || 'cafe'}-table-${table.tableNumber}-qr.png`;
    link.click();
  };

  return (
    <div className="card-base p-5">
      <h3 className="mb-3 text-lg font-semibold text-white">Table #{table.tableNumber}</h3>
      <div className="mb-4 rounded-xl bg-white p-3" ref={qrRef}>
        {hasQrToken ? (
          <QRCodeCanvas value={url} size={192} includeMargin={true} />
        ) : (
          <div className="flex h-48 items-center justify-center text-center text-sm text-slate-500">
            Regenerating QR...
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className="btn-primary flex-1 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          onClick={downloadQR}
          disabled={!hasQrToken}
        >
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
