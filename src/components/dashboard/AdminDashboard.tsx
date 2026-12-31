import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiRequest } from '@/src/lib/api';
import type { EntitlementView, PaymentRecord, PricingConfig } from '@/src/types';

interface AdminOverview {
  stats: {
    totalUsers: number;
    activeSubscribers: number;
    freeUsers: number;
    totalRevenueInr: number;
    verifiedPaymentCount: number;
    successfulGenerations: number;
    failedGenerations: number;
  };
  users: EntitlementView[];
  payments: PaymentRecord[];
  pricing: PricingConfig;
  integrations: {
    geminiConfigured: boolean;
    razorpayConfigured: boolean;
    razorpayWebhookConfigured: boolean;
    firebaseAuthVerified: boolean;
  };
}

export function AdminDashboard() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const [freeCredits, setFreeCredits] = useState(2);
  const [monthlyPrice, setMonthlyPrice] = useState(99);
  const [monthlyDays, setMonthlyDays] = useState(30);
  const [quarterlyPrice, setQuarterlyPrice] = useState(249);
  const [quarterlyDays, setQuarterlyDays] = useState(90);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview');
      setData(res);
      setFreeCredits(res.pricing.freeCredits);
      setMonthlyPrice(res.pricing.plans.monthly_99.priceInr);
      setMonthlyDays(res.pricing.plans.monthly_99.durationDays);
      setQuarterlyPrice(res.pricing.plans.quarterly_249.priceInr);
      setQuarterlyDays(res.pricing.plans.quarterly_249.durationDays);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin access denied.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSavePricing = async () => {
    setSaving(true);
    setMsg('');
    try {
      await apiRequest('/api/admin/pricing', {
        method: 'POST',
        body: JSON.stringify({
          freeCredits: Number(freeCredits),
          monthlyPriceInr: Number(monthlyPrice),
          monthlyDurationDays: Number(monthlyDays),
          quarterlyPriceInr: Number(quarterlyPrice),
          quarterlyDurationDays: Number(quarterlyDays),
        }),
      });
      setMsg('Pricing configuration updated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save pricing.');
    } finally {
      setSaving(false);
    }
  };

  const adjustCredit = async (uid: string, delta: number) => {
    await apiRequest(`/api/admin/users/${uid}/credits`, {
      method: 'POST',
      body: JSON.stringify({ delta }),
    });
    await load();
  };

  const setPlan = async (uid: string, planId: 'free' | 'monthly_99' | 'quarterly_249') => {
    await apiRequest(`/api/admin/users/${uid}/subscription`, {
      method: 'POST',
      body: JSON.stringify({ planId }),
    });
    await load();
  };

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading Admin Console...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-6 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Admin Access Restricted</p>
            <p className="mt-1 text-xs">{error || 'Only verified admin accounts can access this panel.'}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-blue-500" />
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Admin Console</h1>
            <p className="text-xs text-slate-500">Verified role-based administration and server-side analytics.</p>
          </div>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        {[
          { label: 'Total Users', val: data.stats.totalUsers },
          { label: 'Active Subscribers', val: data.stats.activeSubscribers },
          { label: 'Verified Revenue', val: `₹${data.stats.totalRevenueInr}` },
          { label: 'AI Generations (OK / Fail)', val: `${data.stats.successfulGenerations} / ${data.stats.failedGenerations}` },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
            <p className="text-xs text-slate-500">{k.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-white">{k.val}</p>
          </div>
        ))}
      </div>

      {/* Integration Status + Configurable Pricing */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-3">
          <h2 className="font-display text-base font-semibold">API Integration Status</h2>
          <div className="space-y-2.5 text-sm">
            {[
              { name: 'Gemini API (GEMINI_API_KEY)', ok: data.integrations.geminiConfigured },
              { name: 'Razorpay Checkout (KEY_ID + SECRET)', ok: data.integrations.razorpayConfigured },
              { name: 'Razorpay Webhook Secret', ok: data.integrations.razorpayWebhookConfigured },
              { name: 'Firebase ID Token Verification', ok: data.integrations.firebaseAuthVerified },
            ].map((item) => (
              <div key={item.name} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800/70 last:border-0">
                <span className="text-xs text-slate-700 dark:text-slate-300">{item.name}</span>
                <span className={`inline-flex items-center gap-1 text-xs font-medium ${item.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {item.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                  {item.ok ? 'Configured' : 'Needs Setup'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Configurable Plan Pricing</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <label>Free Credits<input type="number" value={freeCredits} onChange={(e) => setFreeCredits(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5" /></label>
            <label>Monthly (₹)<input type="number" value={monthlyPrice} onChange={(e) => setMonthlyPrice(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5" /></label>
            <label>Monthly Days<input type="number" value={monthlyDays} onChange={(e) => setMonthlyDays(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5" /></label>
            <label>3-Month (₹)<input type="number" value={quarterlyPrice} onChange={(e) => setQuarterlyPrice(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5" /></label>
            <label>3-Month Days<input type="number" value={quarterlyDays} onChange={(e) => setQuarterlyDays(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5" /></label>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" disabled={saving} onClick={() => void handleSavePricing()} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer disabled:opacity-50">
              {saving ? 'Saving...' : 'Save Pricing'}
            </button>
            {msg && <span className="text-xs text-emerald-500">{msg}</span>}
          </div>
        </div>
      </div>

      {/* User Management */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-x-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold">Users & Credit Management</h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">Plan</th>
              <th className="py-3 px-4">Free Used</th>
              <th className="py-3 px-4">Bonus</th>
              <th className="py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
            {data.users.map((u) => (
              <tr key={u.uid}>
                <td className="py-3 px-4 font-medium">{u.email}</td>
                <td className="py-3 px-4">{u.planId} ({u.subscriptionStatus})</td>
                <td className="py-3 px-4">{u.freeCreditsUsed} / {u.freeCreditsTotal}</td>
                <td className="py-3 px-4">{u.bonusCredits}</td>
                <td className="py-3 px-4 whitespace-nowrap space-x-2">
                  <button type="button" onClick={() => void adjustCredit(u.uid, 2)} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:border-blue-500 cursor-pointer">+2 Credits</button>
                  <button type="button" onClick={() => void setPlan(u.uid, 'monthly_99')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:border-blue-500 cursor-pointer">Set ₹99</button>
                  <button type="button" onClick={() => void setPlan(u.uid, 'quarterly_249')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:border-blue-500 cursor-pointer">Set ₹249</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
