import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';

function UnsubscribePage() {
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);

  const tenantId = searchParams.get('tenantId');
  const email = searchParams.get('email');

  useEffect(() => {
    const handleUnsubscribe = async () => {
      if (!tenantId || !email) {
        setLoading(false);
        setSuccess(false);
        return;
      }

      try {
        await api.get(`/api/marketing/unsubscribe?tenantId=${tenantId}&email=${encodeURIComponent(email)}`, {
          skipAuth: true,
        });
        setSuccess(true);
      } catch {
        setSuccess(false);
      } finally {
        setLoading(false);
      }
    };

    handleUnsubscribe();
  }, [tenantId, email]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#070d19] px-4 py-8 text-white">
      <div className="w-full max-w-md rounded-3xl border border-[#223350] bg-[#111c2f] p-8 text-center shadow-[0_20px_55px_rgba(0,0,0,0.35)]">
        {loading ? (
          <div className="py-8 text-sm text-[#8fa2bd]">Processing your request...</div>
        ) : success ? (
          <div className="space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <CheckCircle2 size={36} />
            </div>
            <h1 className="text-2xl font-bold text-white">Unsubscribed Successfully</h1>
            <p className="text-sm text-[#8fa2bd]">
              You have been unsubscribed from promotional marketing emails from this cafe for <strong className="text-white">{email}</strong>.
            </p>
            <div className="rounded-xl border border-[#263a58] bg-[#0f1a2d] p-3 text-xs text-[#90a3bf]">
              ℹ️ Note: You will still receive essential transactional emails such as food bills and order status notifications.
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-500/20 text-red-400">
              <ShieldAlert size={36} />
            </div>
            <h1 className="text-xl font-bold text-white">Invalid Request</h1>
            <p className="text-sm text-[#8fa2bd]">
              The unsubscribe link appears to be invalid or incomplete.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default UnsubscribePage;
