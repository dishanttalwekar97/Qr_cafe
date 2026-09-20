import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Eye,
  Gift,
  HelpCircle,
  Megaphone,
  RefreshCw,
  Send,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../../../components/Sidebar';
import {
  createCampaign,
  generateAiEmail,
  previewCampaign,
  sendCampaign,
} from '../../../services/marketingService';

function CreateCampaignPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [step, setStep] = useState(1);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Form State
  const [form, setForm] = useState({
    name: '',
    offerTitle: '',
    discountType: 'percentage',
    discountValue: 20,
    couponCode: '',
    startDate: '',
    endDate: '',
    targetSegment: 'all',
    minOrderCount: 1,
    subject: '',
    emailBody: '',
    scheduledAt: '',
    sendImmediately: true,
  });

  const [tone, setTone] = useState('friendly');
  const [previewData, setPreviewData] = useState({ estimatedRecipients: 0, sampleCustomers: [] });
  const [selectedPreviewCustomer, setSelectedPreviewCustomer] = useState(null);

  const generateCoupon = () => {
    const code = 'OFFER' + Math.random().toString(36).substring(2, 7).toUpperCase();
    setForm((prev) => ({ ...prev, couponCode: code }));
  };

  const handleFetchPreview = async () => {
    try {
      const data = await previewCampaign({
        targetSegment: form.targetSegment,
        minOrderCount: form.minOrderCount,
      });
      setPreviewData(data);
      if (data.sampleCustomers.length > 0) {
        setSelectedPreviewCustomer(data.sampleCustomers[0]);
      }
    } catch {
      // ignore error
    }
  };

  useEffect(() => {
    handleFetchPreview();
  }, [form.targetSegment, form.minOrderCount]);

  const handleAiGenerate = async () => {
    if (!form.offerTitle) {
      toast.error('Please enter an Offer Title first (e.g. 20% OFF Coffee)');
      return;
    }

    setAiGenerating(true);
    try {
      const content = await generateAiEmail({
        offerTitle: form.offerTitle,
        discountType: form.discountType,
        discountValue: form.discountValue,
        couponCode: form.couponCode,
        targetAudience: form.targetSegment,
        tone,
      });

      setForm((prev) => ({
        ...prev,
        subject: content.subject,
        emailBody: content.body,
      }));
      toast.success('AI Email Content Generated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate AI email');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const insertVariable = (varName) => {
    setForm((prev) => ({
      ...prev,
      emailBody: prev.emailBody + ` {{${varName}}} `,
    }));
  };

  const handleSaveDraft = async () => {
    if (!form.name || !form.offerTitle || !form.subject || !form.emailBody) {
      toast.error('Please fill in Campaign Name, Offer Title, Subject, and Email Body');
      return;
    }

    setLoading(true);
    try {
      const campaign = await createCampaign({
        ...form,
        scheduledAt: form.sendImmediately ? null : form.scheduledAt,
      });
      toast.success('Campaign saved!');
      navigate('/admin/marketing');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save campaign');
    } finally {
      setLoading(false);
    }
  };

  const handleSendNowConfirm = async () => {
    setShowConfirmModal(false);
    setLoading(true);
    try {
      const campaign = await createCampaign({
        ...form,
        scheduledAt: null,
      });
      await sendCampaign(campaign._id);
      toast.success('Campaign launched and queued for sending!');
      navigate(`/admin/marketing/campaigns/${campaign._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to launch campaign');
    } finally {
      setLoading(false);
    }
  };

  // Render HTML preview with variables replaced for preview customer
  const renderLiveHtmlPreview = () => {
    const customerName = selectedPreviewCustomer?.name || 'Valued Guest';
    const discountStr =
      form.discountType === 'percentage' ? `${form.discountValue}%` : `₹${form.discountValue}`;
    const couponStr = form.couponCode || 'PROMO';
    const validUntil = form.endDate ? new Date(form.endDate).toLocaleDateString('en-IN') : 'Limited Time';

    let body = form.emailBody || '<p style="color: #94a3b8;">Email content will appear here...</p>';
    body = body
      .replace(/{{\s*customer_name\s*}}/gi, customerName)
      .replace(/{{\s*cafe_name\s*}}/gi, 'Smart QR Cafe')
      .replace(/{{\s*offer_title\s*}}/gi, form.offerTitle || 'Special Offer')
      .replace(/{{\s*discount\s*}}/gi, discountStr)
      .replace(/{{\s*coupon_code\s*}}/gi, couponStr)
      .replace(/{{\s*valid_until\s*}}/gi, validUntil);

    return body;
  };

  return (
    <Sidebar>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/admin/marketing')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 shadow-sm"
          >
            <ArrowLeft size={16} /> Back to Marketing
          </button>
          <h1 className="text-2xl font-extrabold text-slate-950">Create Promotional Campaign</h1>
        </div>

        {/* Step Indicator Bar */}
        <div className="card-base p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold">
            <button
              onClick={() => setStep(1)}
              className={`flex items-center gap-2 ${step === 1 ? 'text-amber-700 font-extrabold' : 'text-slate-700'}`}
            >
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step === 1 ? 'bg-amber-600 text-white' : 'bg-slate-200 text-slate-800'}`}>1</span>
              Offer & Code
            </button>

            <button
              onClick={() => setStep(2)}
              className={`flex items-center gap-2 ${step === 2 ? 'text-amber-700 font-extrabold' : 'text-slate-700'}`}
            >
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step === 2 ? 'bg-amber-600 text-white' : 'bg-slate-200 text-slate-800'}`}>2</span>
              Target Audience
            </button>

            <button
              onClick={() => setStep(3)}
              className={`flex items-center gap-2 ${step === 3 ? 'text-amber-700 font-extrabold' : 'text-slate-700'}`}
            >
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step === 3 ? 'bg-amber-600 text-white' : 'bg-slate-200 text-slate-800'}`}>3</span>
              Email & AI Copy
            </button>

            <button
              onClick={() => setStep(4)}
              className={`flex items-center gap-2 ${step === 4 ? 'text-amber-700 font-extrabold' : 'text-slate-700'}`}
            >
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step === 4 ? 'bg-amber-600 text-white' : 'bg-slate-200 text-slate-800'}`}>4</span>
              Review & Send
            </button>
          </div>
        </div>

        {/* STEP 1: OFFER & COUPON DETAILS */}
        {step === 1 && (
          <div className="card-base p-6 space-y-5 border border-slate-200 shadow-sm">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
                <Tag className="text-[#ff9330]" size={20} /> Step 1: Offer & Discount Details
              </h2>
              <p className="text-xs font-semibold text-slate-700">Specify the promotional offer title, discount value, and coupon code.</p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Campaign Internal Name *</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Weekend Coffee Blast - Sept 2026"
                  className="input-base font-semibold"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Offer Title (Customer Facing) *</label>
                <input
                  name="offerTitle"
                  value={form.offerTitle}
                  onChange={handleChange}
                  placeholder="e.g. 20% OFF Your Next Order"
                  className="input-base font-semibold"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Discount Type</label>
                <select
                  name="discountType"
                  value={form.discountType}
                  onChange={handleChange}
                  className="input-base font-semibold"
                >
                  <option value="percentage">Percentage Discount (%)</option>
                  <option value="fixed">Fixed Amount Discount (₹)</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Discount Value *</label>
                <input
                  type="number"
                  name="discountValue"
                  value={form.discountValue}
                  onChange={handleChange}
                  min="0"
                  className="input-base font-semibold"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Coupon Code (Optional)</label>
                <div className="flex gap-2">
                  <input
                    name="couponCode"
                    value={form.couponCode}
                    onChange={handleChange}
                    placeholder="e.g. WEEKEND20"
                    className="input-base font-mono uppercase font-bold"
                  />
                  <button
                    type="button"
                    onClick={generateCoupon}
                    className="rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 shadow-sm"
                  >
                    Auto Generate
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Offer Validity End Date</label>
                <input
                  type="date"
                  name="endDate"
                  value={form.endDate}
                  onChange={handleChange}
                  className="input-base font-semibold"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="btn-primary rounded-xl px-6 py-2.5 text-sm font-bold"
              >
                Next: Target Audience →
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: TARGET AUDIENCE */}
        {step === 2 && (
          <div className="card-base p-6 space-y-5 border border-slate-200 shadow-sm">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
                <Users className="text-[#ff9330]" size={20} /> Step 2: Customer Segmentation
              </h2>
              <p className="text-xs font-semibold text-slate-700">Select which past cafe customers should receive this campaign.</p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Target Segment</label>
                <select
                  name="targetSegment"
                  value={form.targetSegment}
                  onChange={handleChange}
                  className="input-base font-semibold"
                >
                  <option value="all">All Previous Customers</option>
                  <option value="last_7">Ordered in Last 7 Days</option>
                  <option value="last_30">Ordered in Last 30 Days</option>
                  <option value="last_90">Ordered in Last 90 Days</option>
                  <option value="inactive_30">Inactive for 30+ Days</option>
                  <option value="inactive_60">Inactive for 60+ Days</option>
                  <option value="inactive_90">Inactive for 90+ Days</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Minimum Past Order Count</label>
                <select
                  name="minOrderCount"
                  value={form.minOrderCount}
                  onChange={handleChange}
                  className="input-base font-semibold"
                >
                  <option value="1">At least 1 order (All customers)</option>
                  <option value="2">At least 2 orders</option>
                  <option value="3">At least 3 orders (Loyal customers)</option>
                  <option value="5">At least 5 orders (VIP customers)</option>
                </select>
              </div>
            </div>

            {/* Recipient Count Box */}
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50/80 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">Estimated Audience</p>
                  <p className="text-2xl font-black text-emerald-950">{previewData.estimatedRecipients} Customers</p>
                </div>
                <button
                  type="button"
                  onClick={handleFetchPreview}
                  className="rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50 shadow-sm"
                >
                  <RefreshCw size={12} className="inline mr-1" /> Refresh Count
                </button>
              </div>
            </div>

            {/* Recipient Sample Preview Table */}
            {previewData.sampleCustomers.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">Recipient Preview Sample</h3>
                <div className="overflow-x-auto rounded-xl border border-slate-300 shadow-sm">
                  <table className="w-full text-left text-xs text-slate-900">
                    <thead className="bg-[#0f172a] text-white uppercase font-extrabold tracking-wider">
                      <tr>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Email</th>
                        <th className="p-3">Orders</th>
                        <th className="p-3">Last Order</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white font-semibold">
                      {previewData.sampleCustomers.slice(0, 5).map((cust) => (
                        <tr key={cust._id} className="hover:bg-slate-50">
                          <td className="p-3 font-extrabold text-slate-950">{cust.name}</td>
                          <td className="p-3 font-mono font-bold text-emerald-800">{cust.email}</td>
                          <td className="p-3 font-bold">{cust.totalOrders}</td>
                          <td className="p-3 font-bold text-slate-700">
                            {new Date(cust.lastOrderAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-between pt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 shadow-sm"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="btn-primary rounded-xl px-6 py-2.5 text-sm font-bold"
              >
                Next: Email Content →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: EMAIL CONTENT & AI GENERATOR */}
        {step === 3 && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Form Editor */}
            <div className="card-base p-6 space-y-5 border border-slate-200 shadow-sm">
              <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
                    <Sparkles className="text-[#ff9330]" size={20} /> Step 3: Email Content & AI
                  </h2>
                  <p className="text-xs font-semibold text-slate-700">Draft your subject and email body or generate copy with AI.</p>
                </div>
              </div>

              {/* AI Content Generator Box */}
              <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-amber-900 uppercase tracking-wider flex items-center gap-1">
                    <Sparkles size={14} /> Generate Email with AI
                  </span>
                  <div className="flex gap-1">
                    {['friendly', 'professional', 'exciting', 'short'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTone(t)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize ${
                          tone === t ? 'bg-amber-600 text-white' : 'bg-white border border-amber-300 text-amber-950 hover:bg-amber-100'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAiGenerate}
                  disabled={aiGenerating}
                  className="w-full btn-primary py-2 text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Sparkles size={14} /> {aiGenerating ? 'Generating Copy...' : `Generate ${tone.toUpperCase()} Copy`}
                </button>
              </div>

              {/* Subject Input */}
              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Email Subject Line *</label>
                <input
                  name="subject"
                  value={form.subject}
                  onChange={handleChange}
                  placeholder="e.g. Hey {{customer_name}}, here is 20% OFF your next order!"
                  className="input-base font-semibold"
                />
              </div>

              {/* Insert Variables Pills */}
              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-slate-700">Insert Dynamic Variables:</label>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {['customer_name', 'cafe_name', 'offer_title', 'discount', 'coupon_code', 'valid_until'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => insertVariable(v)}
                      className="rounded-md border border-slate-300 bg-slate-100 px-2 py-1 font-bold text-slate-900 hover:border-amber-500 hover:bg-amber-50"
                    >
                      + {`{{${v}}}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Email Body TextArea */}
              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-950">Email Body (HTML / Text) *</label>
                <textarea
                  rows={8}
                  name="emailBody"
                  value={form.emailBody}
                  onChange={handleChange}
                  placeholder="Enter HTML or plain email copy..."
                  className="input-base font-mono text-xs font-medium"
                />
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 shadow-sm"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="btn-primary rounded-xl px-6 py-2.5 text-sm font-bold"
                >
                  Next: Review & Schedule →
                </button>
              </div>
            </div>

            {/* Live Preview Panel */}
            <div className="card-base p-6 space-y-4 border border-slate-200 shadow-sm">
              <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-950 flex items-center gap-2">
                  <Eye size={16} className="text-emerald-600" /> Live Email Preview
                </h3>
                {previewData.sampleCustomers.length > 0 && (
                  <select
                    value={selectedPreviewCustomer?._id || ''}
                    onChange={(e) =>
                      setSelectedPreviewCustomer(
                        previewData.sampleCustomers.find((c) => c._id === e.target.value)
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-800"
                  >
                    {previewData.sampleCustomers.map((c) => (
                      <option key={c._id} value={c._id}>
                        Preview as {c.name} ({c.email})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="rounded-2xl border border-slate-300 bg-white p-4 text-slate-900 text-sm max-h-[500px] overflow-y-auto shadow-inner">
                <div className="border-b pb-2 mb-3 text-xs text-slate-600 font-bold">
                  <p><strong>To:</strong> {selectedPreviewCustomer?.email || 'customer@example.com'}</p>
                  <p><strong>Subject:</strong> {form.subject || '(Subject line will appear here)'}</p>
                </div>
                <div dangerouslySetInnerHTML={{ __html: renderLiveHtmlPreview() }} />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: REVIEW & SEND */}
        {step === 4 && (
          <div className="card-base p-6 space-y-6 border border-slate-200 shadow-sm">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
                <Send className="text-[#ff9330]" size={20} /> Step 4: Review & Send Campaign
              </h2>
              <p className="text-xs font-semibold text-slate-700">Review all details before launching your email campaign.</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-extrabold text-slate-700 uppercase">Campaign Name</p>
                <p className="font-extrabold text-slate-950 mt-1">{form.name || 'N/A'}</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-extrabold text-slate-700 uppercase">Offer & Coupon</p>
                <p className="font-extrabold text-orange-600 mt-1">{form.offerTitle} ({form.couponCode || 'No code'})</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-extrabold text-slate-700 uppercase">Target Audience</p>
                <p className="font-extrabold text-emerald-700 mt-1">{previewData.estimatedRecipients} Customers</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-extrabold text-slate-700 uppercase">Segment</p>
                <p className="font-extrabold text-slate-950 mt-1 uppercase text-xs">{form.targetSegment}</p>
              </div>
            </div>

            {/* Schedule options */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
              <h3 className="text-sm font-extrabold text-slate-950">Sending Schedule Options</h3>

              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="sendImmediately"
                    checked={form.sendImmediately}
                    onChange={() => setForm((prev) => ({ ...prev, sendImmediately: true }))}
                  />
                  <span className="text-sm font-bold text-slate-900">Send Immediately (Queued for background dispatch)</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="sendImmediately"
                    checked={!form.sendImmediately}
                    onChange={() => setForm((prev) => ({ ...prev, sendImmediately: false }))}
                  />
                  <span className="text-sm font-bold text-slate-900">Schedule for Later Date & Time</span>
                </label>
              </div>

              {!form.sendImmediately && (
                <div className="pt-2">
                  <label className="mb-1 block text-xs font-extrabold text-slate-950">Schedule Date & Time</label>
                  <input
                    type="datetime-local"
                    name="scheduledAt"
                    value={form.scheduledAt}
                    onChange={handleChange}
                    className="input-base max-w-xs font-semibold"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 shadow-sm"
              >
                ← Back
              </button>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={loading}
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 shadow-sm"
                >
                  Save as Draft
                </button>

                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  disabled={loading}
                  className="btn-primary rounded-xl px-6 py-2.5 text-sm font-bold flex items-center gap-2"
                >
                  <Send size={16} /> Launch Campaign
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Safety Confirmation Modal */}
        {showConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="card-base w-full max-w-md p-6 space-y-4 text-center border border-slate-200 shadow-2xl bg-white">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Megaphone size={28} />
              </div>

              <h2 className="text-xl font-extrabold text-slate-950">Confirm Campaign Launch</h2>
              <p className="text-sm font-semibold text-slate-700">
                You are about to launch <strong className="text-slate-950 font-black">"{form.name}"</strong> to{' '}
                <strong className="text-emerald-700 font-black">{previewData.estimatedRecipients} customers</strong>.
              </p>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs font-semibold text-slate-800 space-y-1">
                <p><strong>Offer:</strong> {form.offerTitle}</p>
                <p><strong>Discount:</strong> {form.discountType === 'percentage' ? `${form.discountValue}%` : `₹${form.discountValue}`}</p>
                <p><strong>Coupon:</strong> {form.couponCode || 'N/A'}</p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  className="w-1/2 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 shadow-sm"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSendNowConfirm}
                  disabled={loading}
                  className="w-1/2 btn-primary py-2.5 text-xs font-bold"
                >
                  {loading ? 'Launching...' : 'Yes, Send Campaign'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Sidebar>
  );
}

export default CreateCampaignPage;
