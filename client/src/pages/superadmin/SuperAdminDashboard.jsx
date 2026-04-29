import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Trash2 } from 'lucide-react';
import {
  createTenantOnboardingLink,
  createTenantRazorpaySubAccount,
  createSuperAdminCafe,
  deleteSuperAdminCafe,
  getSuperAdminCafeAnalytics,
  getSuperAdminCafes,
  getSuperAdminOverview,
  superAdminLogin,
  updateTenantSubscriptionStatus,
  updateSuperAdminCafeAccess,
} from '../../services/superAdminService';

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const emptyAccessForm = {
  cafeName: '',
  cafeCode: '',
  username: '',
  password: '',
  stripeCustomerId: '',
};

const emptyCreateForm = {
  cafeName: '',
  cafeCode: '',
  username: '',
  password: '',
  stripeCustomerId: '',
};

function SuperAdminDashboard() {
  const [token, setToken] = useState(localStorage.getItem('superToken') || '');
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cafes, setCafes] = useState([]);
  const [overview, setOverview] = useState(null);
  const [selectedCafeId, setSelectedCafeId] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [accessForm, setAccessForm] = useState(emptyAccessForm);
  const [savingAccess, setSavingAccess] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [creatingCafe, setCreatingCafe] = useState(false);
  const [deletingCafeId, setDeletingCafeId] = useState('');

  const selectedCafe = useMemo(
    () => cafes.find((cafe) => cafe._id === selectedCafeId) || null,
    [cafes, selectedCafeId]
  );

  const loadDashboard = async (activeToken, preferredCafeId) => {
    setLoading(true);
    try {
      const [overviewData, cafesData] = await Promise.all([
        getSuperAdminOverview(activeToken),
        getSuperAdminCafes(activeToken),
      ]);

      setOverview(overviewData);
      setCafes(cafesData);

      if (!cafesData.length) {
        setSelectedCafeId('');
        setAnalytics(null);
        setAccessForm(emptyAccessForm);
        return;
      }

      const cafeId = preferredCafeId || selectedCafeId || cafesData[0]._id;
      setSelectedCafeId(cafeId);
      await loadCafeAnalytics(cafeId, activeToken, cafesData);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  const loadCafeAnalytics = async (cafeId, activeToken = token, cafeList = cafes) => {
    try {
      const data = await getSuperAdminCafeAnalytics(cafeId, activeToken);
      setAnalytics(data);

      const cafeFromList = cafeList.find((cafe) => cafe._id === cafeId);
      setAccessForm({
        cafeName: data.cafe?.name || cafeFromList?.name || '',
        cafeCode: data.cafe?.cafeCode || cafeFromList?.cafeCode || '',
        username:
          data.cafe?.adminUsername || cafeFromList?.admin?.username || '',
        password: '',
        stripeCustomerId: cafeFromList?.stripeCustomerId || '',
      });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load cafe details.');
    }
  };

  useEffect(() => {
    if (token) {
      loadDashboard(token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError('');

    try {
      const data = await superAdminLogin(loginForm);
      setToken(data.token);
      localStorage.setItem('superToken', data.token);
      toast.success('Super admin login successful.');
    } catch (error) {
      setLoginError(error.response?.data?.message || 'Invalid credentials');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('superToken');
    setToken('');
    setOverview(null);
    setCafes([]);
    setAnalytics(null);
    setSelectedCafeId('');
    setAccessForm(emptyAccessForm);
    setCreateForm(emptyCreateForm);
  };

  const handleSelectCafe = async (cafeId) => {
    setSelectedCafeId(cafeId);
    await loadCafeAnalytics(cafeId);
  };

  const handleSaveAccess = async (event) => {
    event.preventDefault();
    if (!selectedCafeId) return;

    setSavingAccess(true);
    try {
      await updateSuperAdminCafeAccess(selectedCafeId, accessForm, token);
      toast.success('Cafe settings updated.');
      await loadDashboard(token, selectedCafeId);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update cafe.');
    } finally {
      setSavingAccess(false);
    }
  };

  const handleCreateSubAccount = async () => {
    if (!selectedCafeId) return;
    try {
      setSavingAccess(true);
      const payload = { name: accessForm.cafeName, email: '', contact: '' };
      await createTenantRazorpaySubAccount(selectedCafeId, payload, token);
      toast.success('Razorpay sub-account created.');
      await loadDashboard(token, selectedCafeId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create sub-account.');
    } finally {
      setSavingAccess(false);
    }
  };

  const handleCreateOnboardingLink = async () => {
    if (!selectedCafeId) return;
    try {
      const { link } = await createTenantOnboardingLink(selectedCafeId, { redirectUrl: window.location.origin }, token);
      const url = link?.short_url || link?.url || link?.redirect_url || link?.onboarding_url || '';
      if (url) {
        window.open(url, '_blank');
      } else {
        toast.success('Onboarding link generated.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate onboarding link.');
    }
  };

  const handleUpdateSubscriptionStatus = async (newStatus) => {
    if (!selectedCafeId) return;
    try {
      await updateTenantSubscriptionStatus(selectedCafeId, { subscriptionStatus: newStatus }, token);
      toast.success('Subscription status updated.');
      await loadDashboard(token, selectedCafeId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update subscription status.');
    }
  };

  const handleCreateCafe = async (event) => {
    event.preventDefault();
    setCreatingCafe(true);
    try {
      const response = await createSuperAdminCafe(createForm, token);
      toast.success('Cafe created successfully.');
      setCreateForm(emptyCreateForm);
      await loadDashboard(token, response.cafe.id);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create cafe.');
    } finally {
      setCreatingCafe(false);
    }
  };

  const handleDeleteCafe = async (cafeId, cafeName) => {
    const confirmed = window.confirm(
      `Delete cafe "${cafeName}"? This will remove its admin, menu, tables, and orders.`
    );

    if (!confirmed) return;

    setDeletingCafeId(cafeId);
    try {
      await deleteSuperAdminCafe(cafeId, token);
      toast.success('Cafe deleted successfully.');

      const nextCafe = cafes.find((cafe) => cafe._id !== cafeId);
      await loadDashboard(token, nextCafe?._id || '');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete cafe.');
    } finally {
      setDeletingCafeId('');
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-[#07111f] px-4 py-10 text-white">
        <div className="mx-auto max-w-md rounded-3xl border border-[#21314a] bg-[#0d1828] p-8 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7dd3fc]">
            Platform Control
          </p>
          <h1 className="mt-3 text-3xl font-semibold">Super Admin Login</h1>
          <p className="mt-2 text-sm text-[#9ab0cb]">
            Sign in to manage cafes, payment status, and platform profitability.
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleLogin}>
            <input
              className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
              placeholder="Username"
              value={loginForm.username}
              onChange={(event) =>
                setLoginForm((prev) => ({
                  ...prev,
                  username: event.target.value,
                }))
              }
              required
            />
            <input
              className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
              placeholder="Password"
              type="password"
              value={loginForm.password}
              onChange={(event) =>
                setLoginForm((prev) => ({
                  ...prev,
                  password: event.target.value,
                }))
              }
              required
            />
            {loginError ? (
              <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {loginError}
              </div>
            ) : null}
            <button
              className="w-full rounded-2xl bg-[#7dd3fc] px-4 py-3 font-semibold text-[#08111f] transition hover:bg-[#38bdf8]"
              type="submit"
            >
              Login
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#13233d_0%,_#08111f_45%,_#050914_100%)] px-4 py-6 text-white md:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7dd3fc]">
              SaaS Command Center
            </p>
            <h1 className="mt-2 text-3xl font-semibold">Super Admin Dashboard</h1>
            <p className="mt-2 text-sm text-[#97acc8]">
              Track cafe performance, payment status, platform P&amp;L, and access credentials.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => loadDashboard(token, selectedCafeId)}
              className="rounded-2xl border border-[#2a3c57] bg-[#0f1a2b] px-4 py-2.5 text-sm font-semibold text-[#dce9f8] hover:border-[#4a678e]"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-2xl bg-[#fca5a5] px-4 py-2.5 text-sm font-semibold text-[#261010] hover:bg-[#f87171]"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8ea5c2]">Total Cafes</p>
            <p className="mt-3 text-3xl font-semibold">{overview?.totalCafes || 0}</p>
          </div>
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8ea5c2]">Gross Revenue</p>
            <p className="mt-3 text-2xl font-semibold">
              {formatCurrency(overview?.grossRevenue)}
            </p>
          </div>
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8ea5c2]">Platform Revenue</p>
            <p className="mt-3 text-2xl font-semibold text-[#7dd3fc]">
              {formatCurrency(overview?.platformRevenue)}
            </p>
          </div>
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8ea5c2]">Platform Profit</p>
            <p className="mt-3 text-2xl font-semibold text-[#86efac]">
              {formatCurrency(overview?.platformProfit)}
            </p>
          </div>
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8ea5c2]">Processing Cost</p>
            <p className="mt-3 text-2xl font-semibold text-[#fca5a5]">
              {formatCurrency(overview?.processingCost)}
            </p>
          </div>
        </div>

        <div className="mt-3 grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8ea5c2]">Active Payments</p>
            <p className="mt-3 text-2xl font-semibold text-[#86efac]">
              {overview?.activeSubscriptions || 0}
            </p>
          </div>
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8ea5c2]">Inactive Payments</p>
            <p className="mt-3 text-2xl font-semibold text-[#fca5a5]">
              {overview?.inactiveSubscriptions || 0}
            </p>
          </div>
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8ea5c2]">All Orders</p>
            <p className="mt-3 text-2xl font-semibold">{overview?.totalOrders || 0}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Cafe Listing</h2>
                <p className="text-sm text-[#97acc8]">
                  All cafes, their payment state, and platform contribution.
                </p>
              </div>
              {loading ? (
                <span className="text-sm text-[#7dd3fc]">Loading...</span>
              ) : null}
            </div>

            <div className="space-y-3">
              {cafes.map((cafe) => {
                const isSelected = cafe._id === selectedCafeId;
                const statusTone =
                  cafe.metrics?.paymentStatus === 'active'
                    ? 'text-emerald-300 bg-emerald-500/15'
                    : 'text-red-300 bg-red-500/15';

                return (
                  <div
                    key={cafe._id}
                    className={`w-full rounded-3xl border p-4 transition ${
                      isSelected
                        ? 'border-[#7dd3fc] bg-[#13233b]'
                        : 'border-[#22314a] bg-[#0a1423] hover:border-[#3d587b]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => handleSelectCafe(cafe._id)}
                        className="flex-1 text-left"
                      >
                        <div className="text-lg font-semibold">{cafe.name}</div>
                        <div className="mt-1 text-sm text-[#97acc8]">
                          Cafe Code: <span className="font-semibold text-white">{cafe.cafeCode}</span>
                        </div>
                        <div className="mt-1 text-sm text-[#97acc8]">
                          Admin: <span className="font-semibold text-white">{cafe.admin?.username || 'Not set'}</span>
                        </div>
                      </button>

                      <div className="flex items-start gap-2">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone}`}>
                          {cafe.metrics?.paymentStatus || 'unknown'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteCafe(cafe._id, cafe.name)}
                          disabled={deletingCafeId === cafe._id}
                          className="rounded-xl border border-red-400/30 bg-red-500/10 p-2 text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                          title="Delete cafe"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-4">
                      <div>
                        <div className="text-xs uppercase tracking-[0.12em] text-[#7f95b4]">Orders</div>
                        <div className="mt-1 font-semibold">{cafe.metrics?.totalOrders || 0}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase tracking-[0.12em] text-[#7f95b4]">Revenue</div>
                        <div className="mt-1 font-semibold">
                          {formatCurrency(cafe.metrics?.grossRevenue)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs uppercase tracking-[0.12em] text-[#7f95b4]">Your Profit</div>
                        <div className="mt-1 font-semibold text-[#86efac]">
                          {formatCurrency(cafe.metrics?.platformProfit)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs uppercase tracking-[0.12em] text-[#7f95b4]">Cafe Net</div>
                        <div className="mt-1 font-semibold text-[#7dd3fc]">
                          {formatCurrency(cafe.metrics?.cafeNetRevenue)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {!cafes.length ? (
                <div className="rounded-3xl border border-dashed border-[#31435d] bg-[#0a1423] p-6 text-center text-sm text-[#97acc8]">
                  No cafes found yet.
                </div>
              ) : null}
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
              <h2 className="text-xl font-semibold">Create New Cafe</h2>
              <p className="mt-1 text-sm text-[#97acc8]">
                Add a new cafe with its cafe code, username, password, and payment linkage.
              </p>

              <form className="mt-5 space-y-4" onSubmit={handleCreateCafe}>
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Cafe Name"
                  value={createForm.cafeName}
                  onChange={(event) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      cafeName: event.target.value,
                    }))
                  }
                  required
                />
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Cafe Code"
                  value={createForm.cafeCode}
                  onChange={(event) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      cafeCode: event.target.value.toLowerCase(),
                    }))
                  }
                  required
                />
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Admin Username"
                  value={createForm.username}
                  onChange={(event) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      username: event.target.value,
                    }))
                  }
                  required
                />
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Admin Password"
                  type="password"
                  value={createForm.password}
                  onChange={(event) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      password: event.target.value,
                    }))
                  }
                  required
                />
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Stripe Customer ID (optional)"
                  value={createForm.stripeCustomerId}
                  onChange={(event) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      stripeCustomerId: event.target.value,
                    }))
                  }
                />

                <button
                  type="submit"
                  disabled={creatingCafe}
                  className="w-full rounded-2xl bg-[#86efac] px-4 py-3 font-semibold text-[#07210f] transition hover:bg-[#4ade80] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creatingCafe ? 'Creating...' : 'Create Cafe'}
                </button>
              </form>
            </div>

            <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
              <h2 className="text-xl font-semibold">Selected Cafe Analytics</h2>
              <p className="mt-1 text-sm text-[#97acc8]">
                Revenue, P&amp;L, and payment view for the selected cafe.
              </p>

              {selectedCafe && analytics ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-3xl bg-[#0a1423] p-4">
                    <div className="text-lg font-semibold">{analytics.cafe?.name}</div>
                    <div className="mt-1 text-sm text-[#97acc8]">
                      Code: {analytics.cafe?.cafeCode}
                    </div>
                    <div className="mt-1 text-sm text-[#97acc8]">
                      Admin Username: {analytics.cafe?.adminUsername || 'Not set'}
                    </div>
                    <div className="mt-1 text-sm text-[#97acc8]">
                      Payment Status: {analytics.cafe?.paymentStatus}
                    </div>
                    <div className="mt-2 text-sm text-[#97acc8]">
                      Razorpay Account: {selectedCafe?.razorpayAccountId || 'Not configured'}
                    </div>
                    <div className="mt-2 text-sm text-[#97acc8]">
                      KYC Status: {selectedCafe?.kycStatus || 'pending'}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-[#0a1423] p-4">
                      <div className="text-xs uppercase tracking-[0.12em] text-[#7f95b4]">
                        Total Orders
                      </div>
                      <div className="mt-2 text-2xl font-semibold">
                        {analytics.metrics?.totalOrders || 0}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#0a1423] p-4">
                      <div className="text-xs uppercase tracking-[0.12em] text-[#7f95b4]">
                        Cafe Revenue
                      </div>
                      <div className="mt-2 text-2xl font-semibold">
                        {formatCurrency(analytics.metrics?.grossRevenue)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#0a1423] p-4">
                      <div className="text-xs uppercase tracking-[0.12em] text-[#7f95b4]">
                        Your Profit
                      </div>
                      <div className="mt-2 text-2xl font-semibold text-[#86efac]">
                        {formatCurrency(analytics.metrics?.platformProfit)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#0a1423] p-4">
                      <div className="text-xs uppercase tracking-[0.12em] text-[#7f95b4]">
                        Payment Cost
                      </div>
                      <div className="mt-2 text-2xl font-semibold text-[#fca5a5]">
                        {formatCurrency(analytics.metrics?.processingCost)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-3xl bg-[#0a1423] p-4">
                    <h3 className="text-sm font-semibold text-[#dbe8f8]">Latest Orders</h3>
                    <div className="mt-3 space-y-2">
                      {analytics.latestOrders?.length ? (
                        analytics.latestOrders.map((order) => (
                          <div
                            key={order._id}
                            className="flex items-center justify-between rounded-2xl border border-[#21314a] bg-[#0d1828] px-4 py-3"
                          >
                            <div>
                              <div className="font-medium">
                                Table {order.tableNumber} - {order.customerName}
                              </div>
                              <div className="text-xs text-[#97acc8]">
                                {new Date(order.createdAt).toLocaleString()} | {order.status}
                              </div>
                            </div>
                            <div className="font-semibold">
                              {formatCurrency(order.totalPrice)}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-sm text-[#97acc8]">No orders yet for this cafe.</div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-3xl bg-[#0a1423] p-4">
                    <h3 className="text-sm font-semibold text-[#dbe8f8]">Payments & Onboarding</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleCreateSubAccount}
                        disabled={!selectedCafe || savingAccess}
                        className="rounded-xl bg-[#7dd3fc] px-3 py-2 text-sm font-semibold text-[#06111b]"
                      >
                        Create Razorpay Sub-account
                      </button>

                      <button
                        type="button"
                        onClick={handleCreateOnboardingLink}
                        disabled={!selectedCafe}
                        className="rounded-xl bg-[#86efac] px-3 py-2 text-sm font-semibold text-[#07210f]"
                      >
                        Open Onboarding Link
                      </button>

                      <div className="ml-2 flex items-center gap-2">
                        <select
                          defaultValue={selectedCafe?.subscriptionStatus || 'inactive'}
                          onChange={(e) => handleUpdateSubscriptionStatus(e.target.value)}
                          className="rounded-xl bg-[#081623] px-3 py-2 text-sm"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="past_due">Past Due</option>
                        </select>
                        <span className="text-sm text-[#97acc8]">Set subscription status</span>
                      </div>
                    </div>
                    <div className="mt-4 border-t border-[#21314a] pt-4">
                      <button
                        type="button"
                        onClick={() => handleDeleteCafe(selectedCafe._id, selectedCafe.name)}
                        disabled={deletingCafeId === selectedCafe._id}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-50"
                      >
                        <Trash2 size={16} />
                        {deletingCafeId === selectedCafe._id ? 'Deleting...' : 'Delete This Cafe'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-3xl bg-[#0a1423] p-6 text-sm text-[#97acc8]">
                  Select a cafe from the left to view full analytics.
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-[#22314a] bg-[#0d1828]/95 p-5">
              <h2 className="text-xl font-semibold">Cafe Access Control</h2>
              <p className="mt-1 text-sm text-[#97acc8]">
                Set cafe name, cafe code, admin username, password, and payment linkage.
              </p>

              <form className="mt-5 space-y-4" onSubmit={handleSaveAccess}>
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Cafe Name"
                  value={accessForm.cafeName}
                  onChange={(event) =>
                    setAccessForm((prev) => ({
                      ...prev,
                      cafeName: event.target.value,
                    }))
                  }
                  disabled={!selectedCafe}
                  required
                />
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Cafe Code"
                  value={accessForm.cafeCode}
                  onChange={(event) =>
                    setAccessForm((prev) => ({
                      ...prev,
                      cafeCode: event.target.value.toLowerCase(),
                    }))
                  }
                  disabled={!selectedCafe}
                  required
                />
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Admin Username"
                  value={accessForm.username}
                  onChange={(event) =>
                    setAccessForm((prev) => ({
                      ...prev,
                      username: event.target.value,
                    }))
                  }
                  disabled={!selectedCafe}
                  required
                />
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="New Password"
                  type="password"
                  value={accessForm.password}
                  onChange={(event) =>
                    setAccessForm((prev) => ({
                      ...prev,
                      password: event.target.value,
                    }))
                  }
                  disabled={!selectedCafe}
                />
                <input
                  className="w-full rounded-2xl border border-[#2a3b57] bg-[#101b2d] px-4 py-3 text-white outline-none focus:border-[#7dd3fc]"
                  placeholder="Stripe Customer ID"
                  value={accessForm.stripeCustomerId}
                  onChange={(event) =>
                    setAccessForm((prev) => ({
                      ...prev,
                      stripeCustomerId: event.target.value,
                    }))
                  }
                  disabled={!selectedCafe}
                />

                <button
                  type="submit"
                  disabled={!selectedCafe || savingAccess}
                  className="w-full rounded-2xl bg-[#7dd3fc] px-4 py-3 font-semibold text-[#08111f] transition hover:bg-[#38bdf8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingAccess ? 'Saving...' : 'Save Cafe Access'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SuperAdminDashboard;
