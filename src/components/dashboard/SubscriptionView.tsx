import { useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import { startRazorpayCheckout } from '@/src/lib/razorpayClient';

export function SubscriptionView() {
  const { user, entitlement, payments, pricing, integrations, refreshEntitlements } = useAuth();
  const { t } = useI18n();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleCheckout = async (planId: 'monthly_99' | 'quarterly_249') => {
    if (!user) return;
    setLoadingPlan(planId);
    setNotice(null);
    try {
      const result = await startRazorpayCheckout({
        planId,
        userEmail: user.email || '',
        userName: user.displayName || 'Creator',
      });
      if (result.status === 'verified') {
        await refreshEntitlements();
        setNotice({ type: 'success', text: t.subscription.paymentVerified });
      } else if (result.status === 'failed') {
        setNotice({ type: 'error', text: result.message });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : t.subscription.paymentFailed,
      });
    } finally {
      setLoadingPlan(null);
    }
  };

  const planName = entitlement?.hasActiveSubscription
    ? entitlement.planId === 'quarterly_249'
      ? t.landing.quarterlyPlanTitle
      : t.landing.monthlyPlanTitle
    : entitlement?.subscriptionStatus === 'expired'
      ? t.subscription.expiredStatus
      : t.subscription.freeStatus;

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{t.subscription.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.subscription.subtitle}</p>
      </div>

      {/* Status Overview */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
          <p className="text-xs text-slate-500">{t.subscription.currentPlanLabel}</p>
          <p className="mt-1.5 font-display text-xl font-bold text-slate-900 dark:text-white">{planName}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
          <p className="text-xs text-slate-500">{t.subscription.freeCreditsRemaining}</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {entitlement?.freeCreditsRemaining ?? 0} / {entitlement?.freeCreditsTotal ?? pricing.freeCredits}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
          <p className="text-xs text-slate-500">{t.subscription.expiryDate}</p>
          <p className="mt-1.5 font-display text-base font-semibold tabular-nums text-slate-900 dark:text-white">
            {entitlement?.expiresAt ? new Date(entitlement.expiresAt).toLocaleDateString() : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
          <p className="text-xs text-slate-500">{t.subscription.daysRemaining}</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {entitlement?.hasActiveSubscription ? entitlement.daysRemaining : '—'}
          </p>
        </div>
      </div>

      {!integrations?.razorpayConfigured && (
        <div className="rounded-xl border border-amber-300/60 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
          <p className="font-semibold mb-1">{t.subscription.razorpaySetupTitle}</p>
          <p>{t.subscription.razorpaySetupDesc}</p>
          <p className="mt-1.5 font-mono text-[11px]">Webhook endpoint: /api/payments/razorpay/webhook</p>
        </div>
      )}

      {notice && (
        <div className={`flex items-center gap-2 rounded-xl border p-4 text-xs ${notice.type === 'success' ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'}`}>
          {notice.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Plans */}
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
          {t.subscription.choosePlan}
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 flex flex-col">
            <h3 className="font-display text-xl font-semibold">{t.landing.monthlyPlanTitle}</h3>
            <div className="mt-2 flex items-baseline gap-2 tabular-nums">
              <span className="font-display text-4xl font-bold">₹{pricing.plans.monthly_99.priceInr}</span>
              <span className="text-xs text-slate-500">/ {pricing.plans.monthly_99.durationDays} days</span>
            </div>
            <ul className="mt-5 space-y-2 text-sm text-slate-600 dark:text-slate-300 flex-1">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500" /> All AI Creation Studios</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500" /> Website Builder & AI Chat Editing</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500" /> Save & Export ZIP / PNG / PDF / PPTX</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500" /> Valid 30 days from verified activation</li>
            </ul>
            <button
              type="button"
              disabled={loadingPlan !== null}
              onClick={() => void handleCheckout('monthly_99')}
              className="mt-6 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              {loadingPlan === 'monthly_99' && <Loader2 className="w-4 h-4 animate-spin" />}
              {t.subscription.payWithRazorpay} — ₹{pricing.plans.monthly_99.priceInr}
            </button>
          </div>

          <div className="rounded-xl border border-blue-500/80 bg-blue-600/[0.04] dark:bg-[#101C36] p-6 flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">{t.landing.quarterlyPlanTitle}</h3>
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">{t.landing.popularLabel}</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2 tabular-nums">
              <span className="font-display text-4xl font-bold">₹{pricing.plans.quarterly_249.priceInr}</span>
              <span className="text-xs text-slate-500">/ {pricing.plans.quarterly_249.durationDays} days</span>
            </div>
            <ul className="mt-5 space-y-2 text-sm text-slate-600 dark:text-slate-300 flex-1">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500" /> Everything in Monthly Plan</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500" /> Best value for creators & businesses</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500" /> Full English, मराठी & हिंदी support</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500" /> Valid 90 days from verified activation</li>
            </ul>
            <button
              type="button"
              disabled={loadingPlan !== null}
              onClick={() => void handleCheckout('quarterly_249')}
              className="mt-6 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              {loadingPlan === 'quarterly_249' && <Loader2 className="w-4 h-4 animate-spin" />}
              {t.subscription.payWithRazorpay} — ₹{pricing.plans.quarterly_249.priceInr}
            </button>
          </div>
        </div>
      </div>

      {/* Payment History */}
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
          {t.subscription.paymentHistory}
        </h2>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-x-auto">
          {payments.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">{t.subscription.noPayments}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Order ID</th>
                  <th className="py-3 px-4 font-medium">Payment ID</th>
                  <th className="py-3 px-4 font-medium">Plan</th>
                  <th className="py-3 px-4 font-medium">Amount</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Expires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                {payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-3 px-4 font-mono">{pay.orderId}</td>
                    <td className="py-3 px-4 font-mono">{pay.paymentId || '—'}</td>
                    <td className="py-3 px-4">{pay.planId === 'quarterly_249' ? '3-Month' : 'Monthly'}</td>
                    <td className="py-3 px-4 font-medium">₹{pay.amountInr}</td>
                    <td className="py-3 px-4 capitalize">{pay.status}</td>
                    <td className="py-3 px-4">{pay.expiresAt ? new Date(pay.expiresAt).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
