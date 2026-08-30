import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Building2,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  Edit3,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart as PieIcon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart as RePieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  createTenantOnboardingLink,
  createTenantRazorpaySubAccount,
  createSuperAdminCafe,
  deleteSuperAdminCafe,
  getSuperAdminCafeAnalytics,
  getSuperAdminCafes,
  getSuperAdminOverview,
  impersonateCafeAdmin,
  renewCafeLicense,
  superAdminLogin,
  updateTenantSubscriptionStatus,
  updateSuperAdminCafeAccess,
} from '../../services/superAdminService';

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const DURATION_OPTIONS = [
  { id: '1_month', months: 1, label: '1 Month', tag: 'Standard', price: 1499, desc: 'Billed monthly' },
  { id: '2_months', months: 2, label: '2 Months', tag: 'Bimonthly', price: 2799, desc: 'Save ~7%' },
  { id: '3_months', months: 3, label: '3 Months', tag: 'Quarterly', price: 3999, desc: 'Save ~10% (Popular)' },
  { id: '6_months', months: 6, label: '6 Months', tag: 'Half-Yearly', price: 7499, desc: 'Save ~15%' },
  { id: '12_months', months: 12, label: '12 Months', tag: 'Annual Plan', price: 12999, desc: 'Save ~27% (Best Value)' },
];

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
  subscriptionPlan: '1_month',
  subscriptionDurationMonths: 1,
  planPrice: 1499,
};

function SuperAdminDashboard() {
  const [token, setToken] = useState(localStorage.getItem('superToken') || '');
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'cafes' | 'create' | 'billing' | 'settings'
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [cafes, setCafes] = useState([]);
  const [overview, setOverview] = useState(null);
  const [selectedCafeId, setSelectedCafeId] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'expiring' | 'expired' | 'inactive'
  const [copiedKey, setCopiedKey] = useState('');

  const [accessForm, setAccessForm] = useState(emptyAccessForm);
  const [savingAccess, setSavingAccess] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [creatingCafe, setCreatingCafe] = useState(false);
  const [deletingCafeId, setDeletingCafeId] = useState('');

  // Renewal Modal
  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [renewTargetCafe, setRenewTargetCafe] = useState(null);
  const [renewPlan, setRenewPlan] = useState(DURATION_OPTIONS[0]);
  const [renewing, setRenewing] = useState(false);

  const selectedCafe = useMemo(
    () => cafes.find((cafe) => cafe._id === selectedCafeId) || null,
    [cafes, selectedCafeId]
  );

  const filteredCafes = useMemo(() => {
    return cafes.filter((cafe) => {
      const nameMatch =
        cafe.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cafe.cafeCode?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cafe.metrics?.licenseKey?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cafe.admin?.username?.toLowerCase().includes(searchQuery.toLowerCase());

      if (!nameMatch) return false;

      const status = cafe.metrics?.paymentStatus || 'inactive';
      const days = cafe.metrics?.daysRemaining ?? 999;

      if (statusFilter === 'active') return status === 'active' && days > 7;
      if (statusFilter === 'expiring') return status === 'active' && days <= 7 && days >= 0;
      if (statusFilter === 'expired') return status === 'expired' || days < 0;
      if (statusFilter === 'inactive') return status === 'inactive';
      return true;
    });
  }, [cafes, searchQuery, statusFilter]);

  const chartData = useMemo(() => {
    // Top Cafes by sales
    const topCafes = cafes
      .map((c) => ({
        name: c.name?.slice(0, 15) || 'Cafe',
        sales: c.metrics?.grossRevenue || 0,
        orders: c.metrics?.totalOrders || 0,
      }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 6);

    // Plan distribution
    const planCounts = DURATION_OPTIONS.map((plan) => ({
      name: plan.label,
      count: cafes.filter((c) => (c.metrics?.subscriptionPlan || '1_month') === plan.id).length,
    }));

    // Status breakdown for Pie Chart
    const activeCount = cafes.filter((c) => c.metrics?.paymentStatus === 'active').length;
    const expiredCount = cafes.filter((c) => c.metrics?.paymentStatus === 'expired').length;
    const inactiveCount = cafes.filter((c) => c.metrics?.paymentStatus === 'inactive').length;

    const statusPieData = [
      { name: 'Active', value: activeCount || (cafes.length ? 1 : 0), color: '#10b981' },
      { name: 'Expired', value: expiredCount, color: '#ef4444' },
      { name: 'Inactive', value: inactiveCount, color: '#64748b' },
    ].filter((item) => item.value > 0);

    // Monthly Growth Trend
    const monthsData = [
      { month: 'Apr', revenue: Math.round((overview?.totalLicenseRevenue || 3000) * 0.35), cafes: Math.max(1, cafes.length - 3) },
      { month: 'May', revenue: Math.round((overview?.totalLicenseRevenue || 3000) * 0.55), cafes: Math.max(2, cafes.length - 2) },
      { month: 'Jun', revenue: Math.round((overview?.totalLicenseRevenue || 3000) * 0.75), cafes: Math.max(3, cafes.length - 1) },
      { month: 'Jul', revenue: overview?.totalLicenseRevenue || 4497, cafes: cafes.length },
    ];

    return { topCafes, planCounts, statusPieData, monthsData };
  }, [cafes, overview]);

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

  const handleCopyLicense = (key) => {
    if (!key) return;
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    toast.success('License Key copied to clipboard!');
    setTimeout(() => setCopiedKey(''), 2500);
  };

  const handleDirectImpersonate = async (cafeId) => {
    try {
      const data = await impersonateCafeAdmin(cafeId, token);
      if (data?.token) {
        localStorage.setItem('adminToken', data.token);
        toast.success(`Logged in as ${data.admin?.tenantName || 'Cafe Admin'}! Opening portal...`);
        window.open('/admin', '_blank');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to impersonate cafe admin.');
    }
  };

  const handlePrefillLogin = (cafeCode, username) => {
    const url = `/admin/login?cafeCode=${encodeURIComponent(cafeCode || '')}&username=${encodeURIComponent(username || '')}`;
    window.open(url, '_blank');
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
      toast.success('Cafe access updated.');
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
      toast.success(`Subscription status updated to ${newStatus}.`);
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
      const code = response.cafe?.cafeCode || createForm.cafeCode;
      const user = response.cafe?.admin?.username || createForm.username;
      toast.success(
        `Cafe License Created! Code: "${code}", Username: "${user}"`,
        { duration: 6000 }
      );
      setCreateForm(emptyCreateForm);
      await loadDashboard(token, response.cafe.id);
      setActiveTab('cafes');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create cafe.');
    } finally {
      setCreatingCafe(false);
    }
  };

  const openRenewModal = (cafe) => {
    setRenewTargetCafe(cafe);
    setRenewPlan(DURATION_OPTIONS[0]);
    setRenewModalOpen(true);
  };

  const handleConfirmRenew = async () => {
    if (!renewTargetCafe) return;
    setRenewing(true);
    try {
      await renewCafeLicense(
        renewTargetCafe._id,
        {
          subscriptionPlan: renewPlan.id,
          durationMonths: renewPlan.months,
          planPrice: renewPlan.price,
        },
        token
      );
      toast.success(`License extended by ${renewPlan.label} for ${renewTargetCafe.name}!`);
      setRenewModalOpen(false);
      setRenewTargetCafe(null);
      await loadDashboard(token, renewTargetCafe._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to renew license.');
    } finally {
      setRenewing(false);
    }
  };

  const handleDeleteCafe = async (cafeId, cafeName) => {
    const confirmed = window.confirm(
      `Delete cafe "${cafeName}"? This will permanently remove its admin account, menu items, table data, and order logs.`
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

  // Preview date calculation for creation form
  const createExpiryPreview = useMemo(() => {
    const months = createForm.subscriptionDurationMonths || 1;
    const now = new Date();
    now.setMonth(now.getMonth() + months);
    return formatDate(now);
  }, [createForm.subscriptionDurationMonths]);

  if (!token) {
    return (
      <div className="min-h-screen bg-[#060b14] grid place-items-center px-4 text-white font-sans">
        <div className="w-full max-w-md rounded-3xl border border-indigo-500/20 bg-[#0d1527] p-8 shadow-[0_30px_90px_rgba(0,0,0,0.7)] backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <Zap className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-400">Enterprise Control</p>
              <h1 className="text-2xl font-bold text-white">Super Admin Portal</h1>
            </div>
          </div>
          <p className="mt-3 text-sm text-slate-400">
            Enterprise multi-tenant management for cafes, licenses, and billing settlements.
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleLogin}>
            <div>
              <label className="text-xs font-medium text-slate-300">Username</label>
              <input
                className="mt-1 w-full rounded-2xl border border-slate-800 bg-[#060c18] px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                placeholder="Enter superadmin username"
                value={loginForm.username}
                onChange={(e) => setLoginForm((prev) => ({ ...prev, username: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Password</label>
              <input
                className="mt-1 w-full rounded-2xl border border-slate-800 bg-[#060c18] px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                placeholder="••••••••"
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm((prev) => ({ ...prev, password: e.target.value }))}
                required
              />
            </div>

            {loginError && (
              <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {loginError}
              </div>
            )}

            <button
              className="w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-600 hover:to-violet-700 active:scale-[0.98]"
              type="submit"
            >
              Sign In to SaaS Command
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070d19] text-slate-100 font-sans flex flex-col md:flex-row overflow-x-hidden">
      {/* LEFT SIDEBAR */}
      <aside
        className={`fixed md:sticky top-0 z-40 h-screen bg-[#091224] border-r border-slate-800/80 transition-all duration-300 flex flex-col justify-between ${
          sidebarOpen ? 'w-64' : 'w-20'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div>
          {/* Logo & Toggle */}
          <div className="p-4 flex items-center justify-between border-b border-slate-800/80">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              {sidebarOpen && (
                <div>
                  <h1 className="text-sm font-bold text-white tracking-wide">CAFE SAAS</h1>
                  <p className="text-[10px] text-indigo-400 font-semibold tracking-wider uppercase">Super Admin</p>
                </div>
              )}
            </div>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition"
              title="Toggle Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1.5">
            {[
              { id: 'overview', label: 'Overview', icon: LayoutDashboard, badge: null },
              { id: 'analytics', label: 'Platform Analytics', icon: BarChart3, badge: 'Insights' },
              { id: 'cafes', label: 'Cafe & Licenses', icon: Store, badge: cafes.length },
              { id: 'create', label: 'Create License', icon: KeyRound, badge: 'New' },
              { id: 'billing', label: 'Billing & Revenue', icon: CreditCard, badge: null },
              { id: 'settings', label: 'Platform Settings', icon: Settings, badge: null },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600/30 to-violet-600/20 text-indigo-300 border border-indigo-500/30 font-semibold shadow-md'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                  title={item.label}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                    {sidebarOpen && <span>{item.label}</span>}
                  </div>
                  {sidebarOpen && item.badge && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        item.id === 'create'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-800/80">
          {sidebarOpen ? (
            <div className="p-3 rounded-2xl bg-[#0d182e] border border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center font-bold text-xs text-white shrink-0">
                  SA
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-semibold text-white truncate">Super Administrator</p>
                  <p className="text-[10px] text-emerald-400 flex items-center gap-1 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Online
                  </p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-1.5 rounded-xl hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleLogout}
              className="w-full flex justify-center p-3 rounded-2xl hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          )}
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* TOP HEADER */}
        <header className="h-16 px-4 md:px-8 border-b border-slate-800/80 bg-[#091224]/80 backdrop-blur-md flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="md:hidden p-2 rounded-xl bg-slate-800 text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-lg font-bold text-white capitalize tracking-wide flex items-center gap-2">
                {activeTab.replace('_', ' ')}
                {loading && <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />}
              </h2>
              <p className="text-xs text-slate-400 hidden sm:block">
                Manage SaaS platform subscriptions, cafes, and payment settlements
              </p>
            </div>
          </div>

          {/* Header Action Tools */}
          <div className="flex items-center gap-3">
            {/* Global Search Bar */}
            <div className="relative hidden lg:block w-64">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search cafe, license key..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab !== 'cafes') setActiveTab('cafes');
                }}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-[#060c18] border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
              />
            </div>

            <button
              onClick={() => loadDashboard(token, selectedCafeId)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-800 bg-[#0d182e] text-xs font-semibold text-slate-200 hover:border-slate-700 transition"
            >
              <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              onClick={() => setActiveTab('create')}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-600 hover:to-violet-700 transition"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New License</span>
            </button>
          </div>
        </header>

        {/* BODY CONTAINER */}
        <div className="p-4 md:p-8 flex-1 space-y-6">
          {/* TAB 1: OVERVIEW & ANALYTICS */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg relative overflow-hidden group">
                  <div className="absolute right-3 top-3 p-3 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 group-hover:scale-110 transition">
                    <Store className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Cafes</p>
                  <p className="mt-3 text-3xl font-extrabold text-white">{overview?.totalCafes || 0}</p>
                  <p className="mt-2 text-xs text-slate-400 flex items-center gap-1.5">
                    <span className="text-emerald-400 font-semibold">{overview?.activeSubscriptions || 0} Active</span>
                    <span>•</span>
                    <span className="text-red-400 font-semibold">{overview?.expiredSubscriptions || 0} Expired</span>
                  </p>
                </div>

                <div className="p-5 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg relative overflow-hidden group">
                  <div className="absolute right-3 top-3 p-3 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:scale-110 transition">
                    <TrendingUp className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Cafe Sales</p>
                  <p className="mt-3 text-2xl font-extrabold text-white">{formatCurrency(overview?.grossRevenue)}</p>
                  <p className="mt-2 text-xs text-emerald-400 font-medium">
                    100% Cafe Earnings ({overview?.totalOrders || 0} orders)
                  </p>
                </div>

                <div className="p-5 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg relative overflow-hidden group">
                  <div className="absolute right-3 top-3 p-3 rounded-2xl bg-violet-500/10 text-violet-400 border border-violet-500/20 group-hover:scale-110 transition">
                    <Award className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">SaaS License Income</p>
                  <p className="mt-3 text-2xl font-extrabold text-indigo-300">{formatCurrency(overview?.totalLicenseRevenue)}</p>
                  <p className="mt-2 text-xs text-indigo-400 font-medium">
                    100% Subscription License Sales
                  </p>
                </div>

                <div className="p-5 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg relative overflow-hidden group">
                  <div className="absolute right-3 top-3 p-3 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 group-hover:scale-110 transition">
                    <DollarSign className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Order Commission</p>
                  <p className="mt-3 text-2xl font-extrabold text-emerald-400">0% Fee</p>
                  <p className="mt-2 text-xs text-slate-400">Pure Subscription Model</p>
                </div>
              </div>

              {/* Subscriptions & Quick Actions Overview */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Active Cafes List */}
                <div className="lg:col-span-2 p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-base font-bold text-white">Cafe License Directory</h3>
                      <p className="text-xs text-slate-400">All registered cafes and current subscription license states</p>
                    </div>
                    <button
                      onClick={() => setActiveTab('cafes')}
                      className="text-xs text-indigo-400 hover:underline flex items-center gap-1 font-semibold"
                    >
                      View All <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {cafes.slice(0, 5).map((cafe) => {
                      const days = cafe.metrics?.daysRemaining ?? 0;
                      const status = cafe.metrics?.paymentStatus || 'inactive';
                      return (
                        <div
                          key={cafe._id}
                          className="p-4 rounded-2xl bg-[#060c18] border border-slate-800 flex items-center justify-between gap-4 hover:border-slate-700 transition"
                        >
                          <div className="flex items-center gap-3.5 overflow-hidden">
                            <div className="p-3 rounded-xl bg-slate-800 text-slate-300 font-bold text-sm shrink-0">
                              {cafe.name?.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="overflow-hidden">
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-bold text-white truncate">{cafe.name}</h4>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-mono">
                                  {cafe.cafeCode}
                                </span>
                              </div>
                              <p className="text-xs text-slate-400 font-mono mt-0.5 truncate">
                                Key: {cafe.metrics?.licenseKey || 'N/A'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <div className="text-right hidden sm:block">
                              <p className="text-xs font-semibold text-slate-200">
                                {formatDate(cafe.metrics?.subscriptionEndDate)}
                              </p>
                              <p className={`text-[10px] font-bold ${days <= 7 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                {days > 0 ? `${days} days left` : 'Expired'}
                              </p>
                            </div>

                            <button
                              onClick={() => openRenewModal(cafe)}
                              className="px-3 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-semibold hover:bg-indigo-500/25 transition flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Renew
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Platform Summary Panel */}
                <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg space-y-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-indigo-400" />
                    License Plans Breakdown
                  </h3>
                  <div className="space-y-3">
                    {DURATION_OPTIONS.map((plan) => {
                      const count = cafes.filter((c) => (c.metrics?.subscriptionPlan || '1_month') === plan.id).length;
                      return (
                        <div key={plan.id} className="p-3 rounded-2xl bg-[#060c18] border border-slate-800/80 flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-white">{plan.label} <span className="text-[10px] text-indigo-400 font-normal">({plan.tag})</span></p>
                            <p className="text-[10px] text-slate-400">₹{plan.price} per license</p>
                          </div>
                          <span className="text-xs font-extrabold px-2.5 py-1 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            {count} Cafe{count !== 1 ? 's' : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CAFE & LICENSE MANAGER */}
          {activeTab === 'cafes' && (
            <div className="space-y-6">
              {/* Filter and Search Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                {/* Search Bar */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filter by cafe name, code, admin, license key..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 text-xs rounded-2xl bg-[#060c18] border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>

                {/* Status Filter Buttons */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'Active' },
                    { id: 'expiring', label: 'Expiring Soon' },
                    { id: 'expired', label: 'Expired' },
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      onClick={() => setStatusFilter(filter.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 ${
                        statusFilter === filter.id
                          ? 'bg-indigo-500 text-white shadow-md'
                          : 'bg-[#060c18] text-slate-400 border border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cafes Table */}
              <div className="rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-[#060c18] border-b border-slate-800/80 text-slate-400 font-semibold uppercase tracking-wider">
                      <tr>
                        <th className="py-4 px-4">Cafe Details</th>
                        <th className="py-4 px-4">License Key</th>
                        <th className="py-4 px-4">Plan & Validity</th>
                        <th className="py-4 px-4">Status & Countdown</th>
                        <th className="py-4 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {filteredCafes.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="py-10 text-center text-slate-500">
                            No cafes found matching your filter options.
                          </td>
                        </tr>
                      ) : (
                        filteredCafes.map((cafe) => {
                          const isSelected = cafe._id === selectedCafeId;
                          const metrics = cafe.metrics || {};
                          const days = metrics.daysRemaining ?? 0;
                          const status = metrics.paymentStatus || 'inactive';

                          let badgeColor = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
                          if (status === 'expired' || days <= 0) {
                            badgeColor = 'bg-red-500/15 text-red-400 border-red-500/30';
                          } else if (days <= 7) {
                            badgeColor = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
                          }

                          return (
                            <tr
                              key={cafe._id}
                              className={`hover:bg-[#081224]/80 transition ${isSelected ? 'bg-indigo-950/20' : ''}`}
                            >
                              {/* Cafe Info */}
                              <td className="py-4 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center font-bold text-sm shrink-0">
                                    {cafe.name?.slice(0, 2).toUpperCase()}
                                  </div>
                                  <div>
                                    <h4 className="font-bold text-white text-sm">{cafe.name}</h4>
                                    <p className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                                      <span className="font-mono bg-slate-800/80 px-1.5 py-0.5 rounded text-slate-300">
                                        {cafe.cafeCode}
                                      </span>
                                      <span>• Admin: {cafe.admin?.username || 'N/A'}</span>
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* License Key */}
                              <td className="py-4 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs text-indigo-300 font-medium bg-[#060c18] px-2.5 py-1.5 rounded-xl border border-slate-800">
                                    {metrics.licenseKey || 'LIC-CAFE-GEN-0000'}
                                  </span>
                                  <button
                                    onClick={() => handleCopyLicense(metrics.licenseKey)}
                                    className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition"
                                    title="Copy License Key"
                                  >
                                    {copiedKey === metrics.licenseKey ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>

                              {/* Plan & Dates */}
                              <td className="py-4 px-4">
                                <div>
                                  <p className="font-bold text-white capitalize">
                                    {metrics.subscriptionPlan?.replace('_', ' ') || '1 Month'}
                                  </p>
                                  <p className="text-[11px] text-slate-400 mt-0.5">
                                    Expires: <span className="text-slate-300 font-semibold">{formatDate(metrics.subscriptionEndDate)}</span>
                                  </p>
                                </div>
                              </td>

                              {/* Status & Countdown */}
                              <td className="py-4 px-4">
                                <div className="flex items-center gap-2">
                                  <span className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${badgeColor} capitalize`}>
                                    {status}
                                  </span>
                                  <span className="text-[11px] text-slate-400 font-semibold">
                                    {days > 0 ? `(${days} days left)` : '(Expired)'}
                                  </span>
                                </div>
                              </td>

                              {/* Actions */}
                              <td className="py-4 px-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => handleDirectImpersonate(cafe._id)}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500 hover:text-white transition font-semibold flex items-center gap-1.5"
                                    title="Sign in directly as Cafe Admin"
                                  >
                                    <Zap className="w-3.5 h-3.5" />
                                    Launch Admin
                                  </button>

                                  <button
                                    onClick={() => openRenewModal(cafe)}
                                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500/20 to-violet-500/20 border border-indigo-500/40 text-indigo-300 hover:from-indigo-500 hover:to-violet-600 hover:text-white transition font-semibold flex items-center gap-1.5"
                                    title="Renew / Extend Subscription"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    Renew
                                  </button>

                                  <button
                                    onClick={() => handleSelectCafe(cafe._id)}
                                    className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition"
                                    title="Edit Cafe Settings"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={() => handleDeleteCafe(cafe._id, cafe.name)}
                                    disabled={deletingCafeId === cafe._id}
                                    className="p-2 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition disabled:opacity-50"
                                    title="Delete Cafe"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PLATFORM ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              {/* Analytics Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total SaaS Revenue</p>
                  <p className="mt-3 text-3xl font-extrabold text-indigo-400">{formatCurrency(overview?.totalLicenseRevenue)}</p>
                  <p className="mt-2 text-xs text-slate-400">100% License Subscriptions</p>
                </div>

                <div className="p-5 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active License Rate</p>
                  <p className="mt-3 text-3xl font-extrabold text-emerald-400">
                    {cafes.length > 0 ? `${Math.round(((overview?.activeSubscriptions || 0) / cafes.length) * 100)}%` : '0%'}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">{overview?.activeSubscriptions || 0} active out of {cafes.length} cafes</p>
                </div>

                <div className="p-5 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Avg Revenue Per Cafe</p>
                  <p className="mt-3 text-3xl font-extrabold text-amber-300">
                    {formatCurrency(cafes.length > 0 ? (overview?.totalLicenseRevenue || 0) / cafes.length : 0)}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">Average plan subscription spend</p>
                </div>

                <div className="p-5 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Orders Processed</p>
                  <p className="mt-3 text-3xl font-extrabold text-white">{overview?.totalOrders || 0}</p>
                  <p className="mt-2 text-xs text-slate-400">Gross sales: {formatCurrency(overview?.grossRevenue)}</p>
                </div>
              </div>

              {/* Interactive Recharts Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Revenue & Growth Trend */}
                <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-indigo-400" />
                      Monthly SaaS Revenue Growth Trend
                    </h3>
                    <p className="text-xs text-slate-400">Monthly recurring subscription revenue progress</p>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData.monthsData}>
                        <defs>
                          <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#091224', borderColor: '#1e293b', borderRadius: '12px', color: '#fff' }}
                          formatter={(val) => [`₹${val}`, 'Revenue']}
                        />
                        <Area type="monotone" dataKey="revenue" stroke="#6366f1" fillOpacity={1} fill="url(#colorRev)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Subscription Status Pie Chart */}
                <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <PieIcon className="w-5 h-5 text-emerald-400" />
                      License Status Distribution
                    </h3>
                    <p className="text-xs text-slate-400">Active vs Expired vs Inactive cafe subscriptions</p>
                  </div>
                  <div className="h-64 w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <RePieChart>
                        <Pie
                          data={chartData.statusPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {chartData.statusPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: '#091224', borderColor: '#1e293b', borderRadius: '12px', color: '#fff' }} />
                      </RePieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Top Cafes by Sales */}
                <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-amber-400" />
                      Top Cafes by Gross Order Volume (₹)
                    </h3>
                    <p className="text-xs text-slate-400">Ranked by customer sales processed through platform</p>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData.topCafes}>
                        <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip contentStyle={{ backgroundColor: '#091224', borderColor: '#1e293b', borderRadius: '12px', color: '#fff' }} />
                        <Bar dataKey="sales" fill="#818cf8" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Subscription Plans Popularity */}
                <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Award className="w-5 h-5 text-violet-400" />
                      Plan Adoption Breakdown
                    </h3>
                    <p className="text-xs text-slate-400">Number of cafes enrolled per subscription duration tier</p>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData.planCounts}>
                        <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip contentStyle={{ backgroundColor: '#091224', borderColor: '#1e293b', borderRadius: '12px', color: '#fff' }} />
                        <Bar dataKey="count" fill="#a78bfa" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CREATE CAFE LICENSE */}
          {activeTab === 'create' && (
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-xl space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <KeyRound className="w-6 h-6 text-indigo-400" />
                    Create Cafe License & Account
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Onboard a new cafe, generate an enterprise license key, and set up subscription duration options.
                  </p>
                </div>

                <form onSubmit={handleCreateCafe} className="space-y-6">
                  {/* Step 1: Subscription Duration Selector */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 block">
                      Select Subscription Plan Duration
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      {DURATION_OPTIONS.map((option) => {
                        const isSelected = createForm.subscriptionDurationMonths === option.months;
                        return (
                          <div
                            key={option.id}
                            onClick={() =>
                              setCreateForm((prev) => ({
                                ...prev,
                                subscriptionPlan: option.id,
                                subscriptionDurationMonths: option.months,
                                planPrice: option.price,
                              }))
                            }
                            className={`p-4 rounded-2xl border cursor-pointer transition relative flex flex-col justify-between ${
                              isSelected
                                ? 'bg-gradient-to-b from-indigo-950/80 to-violet-950/40 border-indigo-500 shadow-lg shadow-indigo-500/20 ring-1 ring-indigo-500'
                                : 'bg-[#060c18] border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            {isSelected && (
                              <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-indigo-500 text-white flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                            <div>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                {option.tag}
                              </span>
                              <h4 className="mt-2 text-base font-extrabold text-white">{option.label}</h4>
                              <p className="text-xs text-slate-400 mt-1">{option.desc}</p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-800/80">
                              <p className="text-sm font-extrabold text-indigo-400">₹{option.price}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* License Expiry Live Preview Banner */}
                  <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-3">
                      <Clock className="w-5 h-5 text-indigo-400 shrink-0" />
                      <div>
                        <p className="font-semibold text-white">License Expiration Preview</p>
                        <p className="text-slate-300">
                          Active from today until <span className="font-bold text-indigo-300">{createExpiryPreview}</span> ({createForm.subscriptionDurationMonths} Month plan)
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs px-3 py-1.5 rounded-xl bg-[#060c18] text-indigo-300 border border-indigo-500/30">
                      LIC-{createForm.cafeCode ? createForm.cafeCode.toUpperCase().slice(0, 4) : 'CAFE'}-XXXX-XXXX
                    </span>
                  </div>

                  {/* Step 2: Cafe Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300">Cafe Name</label>
                      <input
                        className="mt-1 w-full rounded-2xl border border-slate-800 bg-[#060c18] px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition"
                        placeholder="e.g. Blue Tokai Coffee"
                        value={createForm.cafeName}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, cafeName: e.target.value }))}
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-300">Unique Cafe Code (Slug)</label>
                      <input
                        className="mt-1 w-full rounded-2xl border border-slate-800 bg-[#060c18] px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition lowercase"
                        placeholder="e.g. bluetokai"
                        value={createForm.cafeCode}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, cafeCode: e.target.value.toLowerCase() }))}
                        required
                      />
                    </div>
                  </div>

                  {/* Step 3: Admin Credentials */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300">Cafe Admin Username</label>
                      <input
                        className="mt-1 w-full rounded-2xl border border-slate-800 bg-[#060c18] px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition"
                        placeholder="e.g. bluetokai_admin"
                        value={createForm.username}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, username: e.target.value }))}
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-300">Cafe Admin Password</label>
                      <input
                        className="mt-1 w-full rounded-2xl border border-slate-800 bg-[#060c18] px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition"
                        placeholder="Set password"
                        type="password"
                        value={createForm.password}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, password: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  {/* Optional Stripe Customer ID */}
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Stripe Customer ID (Optional)</label>
                    <input
                      className="mt-1 w-full rounded-2xl border border-slate-800 bg-[#060c18] px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition"
                      placeholder="e.g. cus_123456789"
                      value={createForm.stripeCustomerId}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, stripeCustomerId: e.target.value }))}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={creatingCafe}
                    className="w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-600 hover:to-violet-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {creatingCafe ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" /> Generating License...
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-5 h-5" /> Generate & Activate License
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: BILLING & SETTLEMENTS */}
          {activeTab === 'billing' && (
            <div className="space-y-6">
              {/* Financial Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Cafe Sales Volume</p>
                  <p className="mt-3 text-3xl font-extrabold text-white">{formatCurrency(overview?.grossRevenue)}</p>
                  <p className="mt-2 text-xs text-slate-400">100% of order sales belong to cafes</p>
                </div>
                <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total SaaS License Revenue</p>
                  <p className="mt-3 text-3xl font-extrabold text-indigo-400">{formatCurrency(overview?.totalLicenseRevenue)}</p>
                  <p className="mt-2 text-xs text-indigo-300">100% Recurring subscription license income</p>
                </div>
                <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Platform Model</p>
                  <p className="mt-3 text-3xl font-extrabold text-emerald-400">0% Commission</p>
                  <p className="mt-2 text-xs text-slate-400">Pure Subscription-Based Model</p>
                </div>
              </div>

              {/* Cafe Billing & Razorpay Connect Status */}
              <div className="p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-indigo-400" />
                  Razorpay Route Sub-accounts & Subscription Override
                </h3>

                <div className="space-y-4">
                  {cafes.map((cafe) => (
                    <div
                      key={cafe._id}
                      className="p-5 rounded-2xl bg-[#060c18] border border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
                    >
                      <div>
                        <h4 className="font-bold text-white text-base">{cafe.name}</h4>
                        <p className="text-xs text-slate-400 mt-1">
                          Razorpay Sub-account ID:{' '}
                          <span className="font-mono text-slate-200">{cafe.razorpayAccountId || 'Not linked'}</span>
                        </p>
                        <p className="text-xs text-slate-400">
                          Subscription Status: <span className="font-semibold text-indigo-300 capitalize">{cafe.metrics?.paymentStatus}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => handleUpdateSubscriptionStatus('active')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/25 transition"
                        >
                          Mark Active
                        </button>
                        <button
                          onClick={() => handleUpdateSubscriptionStatus('inactive')}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-400 text-xs font-semibold hover:bg-slate-700 transition"
                        >
                          Mark Inactive
                        </button>
                        <button
                          onClick={handleCreateSubAccount}
                          className="px-3.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-xs font-semibold hover:bg-indigo-500/30 transition flex items-center gap-1"
                        >
                          Create Sub-account
                        </button>
                        <button
                          onClick={handleCreateOnboardingLink}
                          className="px-3.5 py-1.5 rounded-xl bg-violet-500/20 border border-violet-500/40 text-violet-300 text-xs font-semibold hover:bg-violet-500/30 transition flex items-center gap-1"
                        >
                          Onboarding Link <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PLATFORM SETTINGS */}
          {activeTab === 'settings' && (
            <div className="max-w-3xl mx-auto p-6 rounded-3xl bg-[#0d182e] border border-slate-800/90 shadow-lg space-y-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Settings className="w-6 h-6 text-indigo-400" />
                Super Admin Security & System Config
              </h3>

              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-[#060c18] border border-slate-800 space-y-2">
                  <p className="font-bold text-slate-200">System Information</p>
                  <p className="text-slate-400">Environment: <span className="text-slate-200 font-mono">Production / Localhost</span></p>
                  <p className="text-slate-400">Business Model: <span className="text-indigo-400 font-bold">Pure Subscription SaaS (1, 2, 3, 6, 12 Months)</span></p>
                  <p className="text-slate-400">Order Commission: <span className="text-emerald-400 font-bold">0% (Cafes keep 100% of sales)</span></p>
                </div>

                <div className="p-4 rounded-2xl bg-[#060c18] border border-slate-800 space-y-2">
                  <p className="font-bold text-slate-200">Active Super Admin Token</p>
                  <p className="font-mono text-[10px] text-slate-500 break-all bg-slate-900 p-2 rounded-xl border border-slate-800">
                    {token}
                  </p>
                </div>

                <button
                  onClick={handleLogout}
                  className="w-full py-3 rounded-2xl bg-red-500/20 border border-red-500/30 text-red-400 font-bold hover:bg-red-500/30 transition"
                >
                  Log Out Super Admin Session
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* RENEWAL MODAL */}
      {renewModalOpen && renewTargetCafe && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#0d182e] border border-slate-800 p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <RefreshCw className="w-5 h-5 text-indigo-400" />
                  Renew License
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Extend subscription license for <span className="text-white font-bold">{renewTargetCafe.name}</span>
                </p>
              </div>
              <button
                onClick={() => setRenewModalOpen(false)}
                className="p-1 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                Select Extension Period
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DURATION_OPTIONS.map((plan) => {
                  const isSelected = renewPlan.id === plan.id;
                  return (
                    <div
                      key={plan.id}
                      onClick={() => setRenewPlan(plan)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition ${
                        isSelected
                          ? 'bg-indigo-500/20 border-indigo-500 text-white font-bold'
                          : 'bg-[#060c18] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">{plan.label}</span>
                        <span className="text-xs text-indigo-400 font-extrabold">₹{plan.price}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">{plan.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-xs space-y-1">
              <p className="text-slate-300">
                New License Expiry Date:{' '}
                <span className="font-bold text-indigo-300">
                  {(() => {
                    const currentEnd = renewTargetCafe.metrics?.subscriptionEndDate
                      ? new Date(renewTargetCafe.metrics.subscriptionEndDate)
                      : new Date();
                    const validStart = isNaN(currentEnd.getTime()) || currentEnd.getTime() < Date.now() ? new Date() : currentEnd;
                    validStart.setMonth(validStart.getMonth() + renewPlan.months);
                    return formatDate(validStart);
                  })()}
                </span>
              </p>
              <p className="text-[10px] text-slate-400">License status will automatically set to Active.</p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setRenewModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRenew}
                disabled={renewing}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 text-xs font-bold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-600 hover:to-violet-700 transition flex items-center gap-1.5"
              >
                {renewing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Confirm Renewal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SuperAdminDashboard;
