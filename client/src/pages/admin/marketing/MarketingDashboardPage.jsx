import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Mail,
  Megaphone,
  Plus,
  Send,
  Users,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import Sidebar from '../../../components/Sidebar';
import {
  deleteCampaign,
  getCampaigns,
  getMarketingAnalytics,
  sendCampaign,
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

function MarketingDashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [campaigns, setCampaigns] = useState([]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [analyticsData, campaignsData] = await Promise.all([
        getMarketingAnalytics(),
        getCampaigns(),
      ]);
      setStats(analyticsData);
      setCampaigns(campaignsData);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load marketing dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSendNow = async (id, name, recipientsCount) => {
    if (!window.confirm(`Are you sure you want to send "${name}" to ${recipientsCount || 'eligible'} customers?`)) {
      return;
    }

    try {
      await sendCampaign(id);
      toast.success('Campaign queued for background sending!');
      fetchData();
      navigate(`/admin/marketing/campaigns/${id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send campaign');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this campaign?')) return;
    try {
      await deleteCampaign(id);
      toast.success('Campaign deleted');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete campaign');
    }
  };

  return (
    <Sidebar>
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
              <Megaphone className="text-[#ff9330]" size={30} /> Marketing & Offers
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              Create promotional offers and send personalized email campaigns to your cafe customers.
            </p>
          </div>

          <Link
            to="/admin/marketing/new"
            className="btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold shadow-lg"
          >
            <Plus size={18} /> Create New Campaign
          </Link>
        </div>

        {/* Analytics Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Total Customers</span>
              <Users size={18} className="text-blue-600" />
            </div>
            <div className="mt-3 text-3xl font-black text-slate-950">
              {loading ? '...' : stats?.totalCustomers || 0}
            </div>
            <p className="mt-1 text-xs font-bold text-slate-600">All ordering guests</p>
          </div>

          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Valid Emails</span>
              <Mail size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 text-3xl font-black text-slate-950">
              {loading ? '...' : stats?.optInCustomers || 0}
            </div>
            <p className="mt-1 text-xs font-extrabold text-emerald-700">Marketing opt-in</p>
          </div>

          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Total Campaigns</span>
              <Megaphone size={18} className="text-amber-600" />
            </div>
            <div className="mt-3 text-3xl font-black text-slate-950">
              {loading ? '...' : stats?.totalCampaigns || 0}
            </div>
            <p className="mt-1 text-xs font-bold text-slate-600">Created campaigns</p>
          </div>

          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Emails Sent</span>
              <CheckCircle2 size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 text-3xl font-black text-emerald-600">
              {loading ? '...' : stats?.sentCount || 0}
            </div>
            <p className="mt-1 text-xs font-bold text-slate-600">Delivered / Successful</p>
          </div>

          <div className="card-base p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Failed Emails</span>
              <XCircle size={18} className="text-red-600" />
            </div>
            <div className="mt-3 text-3xl font-black text-red-600">
              {loading ? '...' : stats?.failedCount || 0}
            </div>
            <p className="mt-1 text-xs font-bold text-slate-600">Delivery failures</p>
          </div>
        </div>

        {/* Campaigns Table */}
        <div className="card-base p-6 border border-slate-200 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-slate-950">Campaign History & Drafts</h2>
            <button
              onClick={fetchData}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 shadow-sm"
            >
              Refresh Table
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm font-bold text-slate-700">Loading campaigns...</div>
          ) : campaigns.length === 0 ? (
            <div className="py-12 text-center text-slate-700">
              <Megaphone size={40} className="mx-auto mb-3 text-slate-400" />
              <p className="text-base font-extrabold text-slate-900">No Email Campaigns Yet</p>
              <p className="mt-1 text-sm font-semibold text-slate-600">Create your first offer campaign to send personalized discounts to your customers.</p>
              <Link
                to="/admin/marketing/new"
                className="btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold"
              >
                <Plus size={16} /> Create Campaign
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-300 shadow-sm">
              <table className="w-full text-left text-xs text-slate-900">
                <thead className="bg-[#0f172a] text-white uppercase font-extrabold tracking-wider">
                  <tr>
                    <th className="p-3.5">Campaign & Offer</th>
                    <th className="p-3.5">Target Segment</th>
                    <th className="p-3.5">Recipients</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Created Date</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white font-semibold">
                  {campaigns.map((c) => (
                    <tr key={c._id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3.5">
                        <Link
                          to={`/admin/marketing/campaigns/${c._id}`}
                          className="font-extrabold text-slate-950 hover:text-orange-600"
                        >
                          {c.name}
                        </Link>
                        <p className="text-xs font-bold text-slate-700">
                          Offer: <strong className="text-orange-600 font-extrabold">{c.offerTitle}</strong> ({c.discountType === 'percentage' ? `${c.discountValue}%` : `₹${c.discountValue}`})
                        </p>
                      </td>

                      <td className="p-3.5 text-xs">
                        <span className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-900">
                          {c.targetSegment === 'all'
                            ? 'All Customers'
                            : c.targetSegment === 'last_30'
                            ? 'Ordered in last 30 days'
                            : c.targetSegment === 'inactive_30'
                            ? 'Inactive 30+ days'
                            : c.targetSegment}
                        </span>
                        {c.minOrderCount > 1 && (
                          <p className="mt-1 text-[11px] font-bold text-slate-600">Min {c.minOrderCount} orders</p>
                        )}
                      </td>

                      <td className="p-3.5 text-xs font-bold">
                        <div className="text-slate-900">Total: {c.totalRecipients || 0}</div>
                        <div className="mt-0.5 text-emerald-700">Sent: {c.sentCount || 0}</div>
                        {c.failedCount > 0 && <div className="text-red-700">Failed: {c.failedCount}</div>}
                      </td>

                      <td className="p-3.5">
                        <span
                          className={`inline-block rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                            statusBadgeStyles[c.status] || statusBadgeStyles.DRAFT
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>

                      <td className="p-3.5 text-xs font-bold text-slate-700">
                        {new Date(c.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="p-3.5 text-right space-x-2">
                        <Link
                          to={`/admin/marketing/campaigns/${c._id}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 shadow-sm"
                        >
                          View Details
                        </Link>

                        {['DRAFT', 'SCHEDULED'].includes(c.status) && (
                          <button
                            onClick={() => handleSendNow(c._id, c.name, c.totalRecipients)}
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-400 bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-200 shadow-sm"
                          >
                            <Send size={12} /> Send Now
                          </button>
                        )}

                        {!['SENDING', 'QUEUED'].includes(c.status) && (
                          <button
                            onClick={() => handleDelete(c._id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 shadow-sm"
                          >
                            Delete
                          </button>
                        )}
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

export default MarketingDashboardPage;
