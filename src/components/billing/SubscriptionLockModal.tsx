import { useState } from 'react';
import { X, Check, Lock, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import { startRazorpayCheckout } from '@/src/lib/razorpayClient';

export function SubscriptionLockModal() {
  const {
    subscriptionLockOpen,
    closeSubscriptionLock,
    pricing,
    integrations,
    user,
    refreshEntitlements,
  } = useAuth();
  const { t } = useI18n();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  if (!subscriptionLockOpen) return null;

  const handlePay = async (planId: 'monthly_99' | 'quarterly_249') => {
    if (!user) return;
    setLoadingPlan(planId);
    setStatusMsg(null);
    try {
      const result = await startRazorpayCheckout({
        planId,
        userEmail: user.email || '',
        userName: user.displayName || 'Creator',
      });
      if (result.status === 'verified') {
        await refreshEntitlements();
        setStatusMsg({ type: 'success', text: t.subscription.paymentVerified });
        setTimeout(() => closeSubscriptionLock(), 1400);
      } else if (result.status === 'failed') {
        setStatusMsg({ type: 'error', text: result.message });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : t.subscription.paymentFailed,
      });
    } finally {
      setLoadingPlan(null);
    }
  };

  const monthly = pricing.plans.monthly_99;
  const quarterly = pricing.plans.quarterly_249;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={closeSubscriptionLock}
          aria-label={t.common.close}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              {t.subscription.lockTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t.subscription.lockDesc}
            </p>
          </div>
        </div>

        {!integrations?.razorpayConfigured && (
          <div className="mb-5 rounded-lg border border-amber-300/60 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-200">
            <p className="font-semibold mb-1">{t.subscription.razorpaySetupTitle}</p>
            <p>{t.subscription.razorpaySetupDesc}</p>
          </div>
        )}

        {statusMsg && (
          <div
            className={`mb-5 flex items-center gap-2 rounded-lg p-3 text-xs border ${
              statusMsg.type === 'success'
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {t.landing.monthlyPlanTitle}
            </h3>
            <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
              <span className="font-display text-3xl font-bold text-slate-900 dark:text-white">
                ₹{monthly.priceInr}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                / {monthly.durationDays} days
              </span>
            </div>
            <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 flex-1">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500 shrink-0" /> All AI Creation Studios</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500 shrink-0" /> Website Builder & AI Chat Editing</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500 shrink-0" /> Poster, Logo, Social & Documents</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500 shrink-0" /> Save & Export ZIP / PNG / PDF / PPTX</li>
            </ul>
            <button
              type="button"
              disabled={loadingPlan !== null}
              onClick={() => void handlePay('monthly_99')}
              className="mt-5 w-full flex items-center justify-center gap-2 rounded-lg border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white py-2.5 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              {loadingPlan === 'monthly_99' && <Loader2 className="w-4 h-4 animate-spin" />}
              {t.subscription.payWithRazorpay}
            </button>
          </div>

          <div className="rounded-xl border border-blue-500/70 bg-blue-600/[0.04] dark:bg-blue-600/[0.08] p-5 flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t.landing.quarterlyPlanTitle}
              </h3>
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                {t.landing.popularLabel}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
              <span className="font-display text-3xl font-bold text-slate-900 dark:text-white">
                ₹{quarterly.priceInr}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                / {quarterly.durationDays} days
              </span>
            </div>
            <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 flex-1">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500 shrink-0" /> Everything in Monthly Plan</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500 shrink-0" /> Save ₹48 vs monthly renewal</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500 shrink-0" /> Full English, मराठी & हिंदी AI</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500 shrink-0" /> 90 days verified access</li>
            </ul>
            <button
              type="button"
              disabled={loadingPlan !== null}
              onClick={() => void handlePay('quarterly_249')}
              className="mt-5 w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white py-2.5 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              {loadingPlan === 'quarterly_249' && <Loader2 className="w-4 h-4 animate-spin" />}
              {t.subscription.payWithRazorpay}
            </button>
          </div>
        </div>

        <p className="mt-5 text-xs text-center text-slate-500 dark:text-slate-400">
          {t.subscription.existingProjectsSafe}
        </p>
      </div>
    </div>
  );
}
