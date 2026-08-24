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

    const sourceCanvas = qrRef.current.querySelector('canvas');
    if (!sourceCanvas) {
      return;
    }

    // Create a canvas that includes the QR code and the Table Number text below it
    const padding = 24;
    const textHeight = 44;
    const combinedCanvas = document.createElement('canvas');
    combinedCanvas.width = sourceCanvas.width + padding * 2;
    combinedCanvas.height = sourceCanvas.height + padding * 2 + textHeight;

    const ctx = combinedCanvas.getContext('2d');

    // Draw white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, combinedCanvas.width, combinedCanvas.height);

    // Draw QR code
    ctx.drawImage(sourceCanvas, padding, padding);

    // Draw Table Number text centered below QR code
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif, system-ui';
    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Table #${table.tableNumber}`,
      combinedCanvas.width / 2,
      sourceCanvas.height + padding + 30
    );

    const pngUrl = combinedCanvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `${admin?.cafeCode || 'cafe'}-table-${table.tableNumber}-qr.png`;
    link.click();
  };

  return (
    <div className="card-base p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xl font-bold text-white">Table #{table.tableNumber}</h3>
        <span className="rounded-full bg-orange-500/20 px-3 py-1 text-xs font-semibold text-orange-300 border border-orange-500/30">
          Table {table.tableNumber}
        </span>
      </div>

      {/* QR Code Container with Table Number printed below QR code */}
      <div className="mb-4 flex flex-col items-center justify-center rounded-2xl bg-white p-4 shadow-sm" ref={qrRef}>
        {hasQrToken ? (
          <>
            <QRCodeCanvas value={url} size={192} includeMargin={true} />
            <p className="mt-2 text-center text-lg font-black tracking-tight text-slate-800">
              Table #{table.tableNumber}
            </p>
          </>
        ) : (
          <div className="flex h-48 items-center justify-center text-center text-sm text-slate-500">
            Regenerating QR...
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className="btn-primary flex-1 px-3 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          onClick={downloadQR}
          disabled={!hasQrToken}
        >
          <Download className="mr-1.5 inline" size={15} /> Download QR
        </button>
        <button
          type="button"
          onClick={() => onDelete(table._id)}
          className="rounded-xl border border-red-500/40 bg-red-500/20 px-3.5 py-2.5 text-red-300 transition-all hover:bg-red-500/30"
          title="Delete Table"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

export default QRCodeCard;
