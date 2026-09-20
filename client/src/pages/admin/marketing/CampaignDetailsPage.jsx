import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Megaphone,
  RefreshCw,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Sidebar from '../../../components/Sidebar';
import {
  cancelCampaign,
  getCampaignById,
  retryFailedRecipients,
} from '../../../services/marketingService';

const statusBadgeStyles = {
  DRAFT: 'border-slate-300 bg-slate-100 text-slate-800 font-bold',
  SCHEDULED: 'border-blue-300 bg-blue-100 text-blue-900 font-bold',
  QUEUED: 'border-amber-300 bg-amber-100 text-amber-900 font-bold',
  SENDING: 'border-amber-400 bg-amber-200 text-amber-950 font-bold animate-pulse',
  COMPLETED: 'border-emerald-400 bg-emerald-100 text-emerald-900 font-bold',
  PARTIALLY_COMPLETED: 'border-orange-400 bg-orange-100 text-orange-900 font-bold',
  FAILED: 'border-red-400 bg-red-100 text-red-900 font-bold',
  CANCELLED: 'border-slate-300 bg-slate-200 text-slate-800 font-bold',
};

const recipientStatusStyles = {
  PENDING: 'text-amber-900 bg-amber-100 border-amber-400 font-bold',
  SENT: 'text-emerald-900 bg-emerald-100 border-emerald-400 font-bold',
  FAILED: 'text-red-900 bg-red-100 border-red-400 font-bold',
  SKIPPED: 'text-slate-800 bg-slate-200 border-slate-400 font-bold',
};

function CampaignDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchDetails = async () => {
    try {
      setLoading(true);
      const resp = await getCampaignById(id);
      setData(resp);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch campaign details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
    const interval = setInterval(fetchDetails, 5000);
    return () => clearInterval(interval);
  }, [id]);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel sending this campaign?')) return;
    setActionLoading(true);
    try {
      await cancelCampaign(id);
      toast.success('Campaign cancelled');
      fetchDetails();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel campaign');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRetryFailed = async () => {
    setActionLoading(true);
    try {
      const resp = await retryFailedRecipients(id);
      toast.success(resp.message || 'Retrying failed emails...');
      fetchDetails();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to retry recipients');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <Sidebar>
        <div className="py-12 text-center text-sm text-slate-600">Loading campaign details...</div>
      </Sidebar>
    );
  }

  const campaign = data?.campaign;
  const recipients = data?.recipients || [];

  const total = campaign?.totalRecipients || 1;
  const processed = (campaign?.sentCount || 0) + (campaign?.failedCount || 0) + (campaign?.skippedCount || 0);
  const progressPercent = Math.min(100, Math.round((processed / total) * 100));

  return (
    <Sidebar>
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              to="/admin/marketing"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft size={14} /> Back to Marketing Dashboard
            </Link>
            <h1 className="mt-2 text-3xl font-bold text-slate-900 flex items-center gap-3">
              {campaign?.name}
              <span
                className={`rounded-full border px-3.5 py-1 text-xs font-bold uppercase ${
                  statusBadgeStyles[campaign?.status] || statusBadgeStyles.DRAFT
                }`}
              >
                {campaign?.status}
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={fetchDetails}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <RefreshCw size={14} className="inline mr-1" /> Refresh
            </button>

            {['SENDING', 'QUEUED'].includes(campaign?.status) && (
              <button
                onClick={handleCancel}
                disabled={actionLoading}
                className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 shadow-sm"
              >
                Cancel Sending
              </button>
            )}

            {campaign?.failedCount > 0 && (
              <button
                onClick={handleRetryFailed}
                disabled={actionLoading}
                className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 shadow-sm flex items-center gap-1.5"
              >
                <RotateCcw size={14} /> Retry {campaign.failedCount} Failed Emails
              </button>
            )}
          </div>
        </div>

        {/* Real-time Progress Bar */}
        {['SENDING', 'QUEUED'].includes(campaign?.status) && (
          <div className="card-base p-5 space-y-3 border-amber-300 bg-amber-50/60">
            <div className="flex items-center justify-between text-xs font-bold text-amber-900">
              <span className="flex items-center gap-2">
                <Send size={16} className="animate-spin" /> Campaign Sending In Progress...
              </span>
              <span>
                {processed} / {total} Emails Processed ({progressPercent}%)
              </span>
            </div>

            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Analytics Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Total Target Audience</p>
            <p className="mt-1.5 text-3xl font-black text-slate-950">{campaign?.totalRecipients || 0}</p>
          </div>

          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Successfully Sent</p>
            <p className="mt-1.5 text-3xl font-black text-emerald-700">{campaign?.sentCount || 0}</p>
          </div>

          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Failed Deliveries</p>
            <p className="mt-1.5 text-3xl font-black text-red-700">{campaign?.failedCount || 0}</p>
          </div>

          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Opted-Out / Skipped</p>
            <p className="mt-1.5 text-3xl font-black text-slate-900">{campaign?.skippedCount || 0}</p>
          </div>
        </div>

        {/* Campaign Info Details Card */}
        <div className="card-base p-6 grid gap-6 md:grid-cols-2 border border-slate-200 shadow-sm">
          <div>
            <h3 className="text-sm font-extrabold text-slate-950 mb-3 border-b border-slate-200 pb-2">Offer Information</h3>
            <div className="space-y-3 text-xs text-slate-800 font-semibold">
              <p><strong className="text-slate-950 font-extrabold">Offer Title:</strong> <span className="font-black text-orange-600">{campaign?.offerTitle}</span></p>
              <p>
                <strong className="text-slate-950 font-extrabold">Discount:</strong>{' '}
                <span className="font-extrabold text-slate-950">{campaign?.discountType === 'percentage' ? `${campaign?.discountValue}% OFF` : `₹${campaign?.discountValue} OFF`}</span>
              </p>
              <p><strong className="text-slate-950 font-extrabold">Coupon Code:</strong> <span className="font-mono font-extrabold text-amber-950 bg-amber-100 px-2.5 py-0.5 rounded border border-amber-300">{campaign?.couponCode || 'N/A'}</span></p>
              <p><strong className="text-slate-950 font-extrabold">Target Segment:</strong> <span className="uppercase font-extrabold text-slate-950">{campaign?.targetSegment}</span></p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-extrabold text-slate-950 mb-3 border-b border-slate-200 pb-2">Email Copy Info</h3>
            <div className="space-y-3 text-xs text-slate-800 font-semibold">
              <p><strong className="text-slate-950 font-extrabold">Subject Line:</strong> <span className="font-extrabold text-slate-950">{campaign?.subject}</span></p>
              <p>
                <strong className="text-slate-950 font-extrabold">Created Date:</strong>{' '}
                <span className="font-bold text-slate-800">{new Date(campaign?.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Recipients Log Table */}
        <div className="card-base p-6 space-y-4 border border-slate-200 shadow-sm">
          <h2 className="text-lg font-extrabold text-slate-950">Recipient Activity Log ({recipients.length})</h2>

          {recipients.length === 0 ? (
            <p className="py-8 text-center text-xs font-bold text-slate-600">No recipient logs available yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-300 shadow-sm">
              <table className="w-full text-left text-xs text-slate-900">
                <thead className="bg-[#0f172a] text-white uppercase font-extrabold tracking-wider">
                  <tr>
                    <th className="p-3.5">CUSTOMER NAME</th>
                    <th className="p-3.5">EMAIL ADDRESS</th>
                    <th className="p-3.5">DELIVERY STATUS</th>
                    <th className="p-3.5">DATE / ERROR DETAILS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white font-semibold">
                  {recipients.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3.5 font-extrabold text-slate-950">{r.customerName || 'Valued Customer'}</td>
                      <td className="p-3.5 font-mono font-bold text-emerald-800">{r.email}</td>
                      <td className="p-3.5">
                        <span
                          className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
                            recipientStatusStyles[r.status] || recipientStatusStyles.PENDING
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="p-3.5 font-bold text-slate-800">
                        {r.status === 'SENT' && r.sentAt
                          ? new Date(r.sentAt).toLocaleString('en-IN')
                          : r.status === 'FAILED'
                          ? <span className="font-bold text-red-700">{r.errorMessage || 'SMTP delivery failed'}</span>
                          : r.errorMessage || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Sidebar>
  );
}

export default CampaignDetailsPage;
