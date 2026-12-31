import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export type PlanId = 'free' | 'monthly_99' | 'quarterly_249';
export type SubscriptionStatus = 'none' | 'active' | 'expired';
export type Language = 'en' | 'mr' | 'hi';

export interface PricingPlanConfig {
  id: Exclude<PlanId, 'free'>;
  name: string;
  priceInr: number;
  durationDays: number;
  active: boolean;
}

export interface PricingConfig {
  freeCredits: number;
  plans: {
    monthly_99: PricingPlanConfig;
    quarterly_249: PricingPlanConfig;
  };
  updatedAt: string;
}

export interface UserEntitlement {
  uid: string;
  email: string;
  displayName: string;
  language: Language;
  role: 'user' | 'admin';
  freeCreditsTotal: number;
  freeCreditsUsed: number;
  bonusCredits: number;
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus;
  activatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  uid: string;
  email: string;
  planId: Exclude<PlanId, 'free'>;
  orderId: string;
  paymentId: string | null;
  amountInr: number;
  amountPaise: number;
  currency: 'INR';
  status: 'created' | 'verified' | 'failed';
  signatureVerified: boolean;
  source: 'checkout' | 'webhook' | 'admin';
  activatedAt: string | null;
  expiresAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UsageRecord {
  id: string;
  uid: string;
  email: string;
  tool: string;
  language: Language;
  promptPreview: string;
  status: 'success' | 'failed';
  creditConsumed: number;
  planAtTime: PlanId;
  errorMessage: string | null;
  createdAt: string;
}

interface StoreShape {
  pricing: PricingConfig;
  users: Record<string, UserEntitlement>;
  payments: PaymentRecord[];
  processedPaymentIds: string[];
  usageRecords: UsageRecord[];
}

const DEFAULT_PRICING: PricingConfig = {
  freeCredits: 2,
  plans: {
    monthly_99: {
      id: 'monthly_99',
      name: 'Monthly Plan',
      priceInr: 99,
      durationDays: 30,
      active: true,
    },
    quarterly_249: {
      id: 'quarterly_249',
      name: '3-Month Plan',
      priceInr: 249,
      durationDays: 90,
      active: true,
    },
  },
  updatedAt: new Date().toISOString(),
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'createx_store.json');

function ensureStoreFile(): StoreShape {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreShape = {
      pricing: DEFAULT_PRICING,
      users: {},
      payments: [],
      processedPaymentIds: [],
      usageRecords: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreShape>;
    return {
      pricing: parsed.pricing ?? DEFAULT_PRICING,
      users: parsed.users ?? {},
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      processedPaymentIds: Array.isArray(parsed.processedPaymentIds) ? parsed.processedPaymentIds : [],
      usageRecords: Array.isArray(parsed.usageRecords) ? parsed.usageRecords : [],
    };
  } catch {
    const fallback: StoreShape = {
      pricing: DEFAULT_PRICING,
      users: {},
      payments: [],
      processedPaymentIds: [],
      usageRecords: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

let state: StoreShape = ensureStoreFile();

function persist(): void {
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

export function getAdminEmails(): string[] {
  const envRaw = process.env.ADMIN_EMAILS || 'jayshrimali448@gmail.com';
  return envRaw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAdmin(email: string | undefined, emailVerified: boolean | undefined): boolean {
  if (!email || !emailVerified) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}

export function getPricing(): PricingConfig {
  return state.pricing;
}

export function updatePricing(patch: {
  freeCredits?: number;
  monthlyPriceInr?: number;
  monthlyDurationDays?: number;
  quarterlyPriceInr?: number;
  quarterlyDurationDays?: number;
}): PricingConfig {
  if (typeof patch.freeCredits === 'number' && Number.isFinite(patch.freeCredits) && patch.freeCredits >= 0 && patch.freeCredits <= 100) {
    state.pricing.freeCredits = Math.floor(patch.freeCredits);
  }
  if (typeof patch.monthlyPriceInr === 'number' && Number.isFinite(patch.monthlyPriceInr) && patch.monthlyPriceInr >= 1 && patch.monthlyPriceInr <= 100000) {
    state.pricing.plans.monthly_99.priceInr = Math.round(patch.monthlyPriceInr);
  }
  if (typeof patch.monthlyDurationDays === 'number' && Number.isFinite(patch.monthlyDurationDays) && patch.monthlyDurationDays >= 1 && patch.monthlyDurationDays <= 3650) {
    state.pricing.plans.monthly_99.durationDays = Math.round(patch.monthlyDurationDays);
  }
  if (typeof patch.quarterlyPriceInr === 'number' && Number.isFinite(patch.quarterlyPriceInr) && patch.quarterlyPriceInr >= 1 && patch.quarterlyPriceInr <= 100000) {
    state.pricing.plans.quarterly_249.priceInr = Math.round(patch.quarterlyPriceInr);
  }
  if (typeof patch.quarterlyDurationDays === 'number' && Number.isFinite(patch.quarterlyDurationDays) && patch.quarterlyDurationDays >= 1 && patch.quarterlyDurationDays <= 3650) {
    state.pricing.plans.quarterly_249.durationDays = Math.round(patch.quarterlyDurationDays);
  }
  state.pricing.updatedAt = new Date().toISOString();
  persist();
  return state.pricing;
}

export function refreshSubscriptionState(user: UserEntitlement): UserEntitlement {
  if (user.planId !== 'free' && user.expiresAt) {
    const expiryMs = new Date(user.expiresAt).getTime();
    if (Number.isFinite(expiryMs) && expiryMs <= Date.now()) {
      user.subscriptionStatus = 'expired';
      user.updatedAt = new Date().toISOString();
    } else if (Number.isFinite(expiryMs) && expiryMs > Date.now()) {
      user.subscriptionStatus = 'active';
    }
  }
  return user;
}

export function getOrCreateEntitlement(params: {
  uid: string;
  email: string;
  displayName?: string;
  emailVerified?: boolean;
}): UserEntitlement {
  const now = new Date().toISOString();
  const isAdmin = isEmailAdmin(params.email, params.emailVerified);
  let user = state.users[params.uid];
  if (!user) {
    user = {
      uid: params.uid,
      email: params.email,
      displayName: params.displayName || params.email.split('@')[0] || 'Creator',
      language: 'en',
      role: isAdmin ? 'admin' : 'user',
      freeCreditsTotal: state.pricing.freeCredits,
      freeCreditsUsed: 0,
      bonusCredits: 0,
      planId: 'free',
      subscriptionStatus: 'none',
      activatedAt: null,
      expiresAt: null,
      createdAt: now,
      updatedAt: now,
    };
    state.users[params.uid] = user;
    persist();
    return user;
  }

  let changed = false;
  if (isAdmin && user.role !== 'admin') {
    user.role = 'admin';
    changed = true;
  }
  if (params.email && user.email !== params.email) {
    user.email = params.email;
    changed = true;
  }
  if (params.displayName && user.displayName !== params.displayName) {
    user.displayName = params.displayName;
    changed = true;
  }
  const prevStatus = user.subscriptionStatus;
  refreshSubscriptionState(user);
  if (user.subscriptionStatus !== prevStatus) {
    changed = true;
  }
  if (changed) {
    user.updatedAt = now;
    persist();
  }
  return user;
}

export function serializeEntitlement(user: UserEntitlement) {
  refreshSubscriptionState(user);
  const freeRemaining = Math.max(0, user.freeCreditsTotal - user.freeCreditsUsed);
  const totalAvailableCredits = freeRemaining + Math.max(0, user.bonusCredits);
  const hasActiveSubscription =
    user.planId !== 'free' &&
    user.subscriptionStatus === 'active' &&
    user.expiresAt !== null &&
    new Date(user.expiresAt).getTime() > Date.now();
  const daysRemaining = hasActiveSubscription && user.expiresAt
    ? Math.max(0, Math.ceil((new Date(user.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;
  const canGenerate = hasActiveSubscription || totalAvailableCredits > 0;

  return {
    ...user,
    freeCreditsRemaining: freeRemaining,
    totalAvailableCredits,
    hasActiveSubscription,
    daysRemaining,
    canGenerate,
  };
}

export function updateUserLanguage(uid: string, language: Language): UserEntitlement | null {
  const user = state.users[uid];
  if (!user) return null;
  user.language = language;
  user.updatedAt = new Date().toISOString();
  persist();
  return user;
}

export function checkCanGenerate(uid: string): {
  allowed: boolean;
  reason?: string;
  user: UserEntitlement | null;
} {
  const user = state.users[uid];
  if (!user) return { allowed: false, reason: 'USER_NOT_FOUND', user: null };
  const view = serializeEntitlement(user);
  if (view.hasActiveSubscription) return { allowed: true, user };
  if (view.totalAvailableCredits > 0) return { allowed: true, user };
  if (user.subscriptionStatus === 'expired') {
    return { allowed: false, reason: 'SUBSCRIPTION_EXPIRED', user };
  }
  return { allowed: false, reason: 'FREE_CREDITS_EXHAUSTED', user };
}

export function recordGenerationOutcome(params: {
  uid: string;
  email: string;
  tool: string;
  language: Language;
  prompt: string;
  success: boolean;
  errorMessage?: string;
}): UsageRecord {
  const user = state.users[params.uid];
  let creditConsumed = 0;

  if (params.success && user) {
    refreshSubscriptionState(user);
    const hasActiveSub =
      user.planId !== 'free' &&
      user.subscriptionStatus === 'active' &&
      user.expiresAt !== null &&
      new Date(user.expiresAt).getTime() > Date.now();

    if (!hasActiveSub) {
      const freeRemaining = Math.max(0, user.freeCreditsTotal - user.freeCreditsUsed);
      if (freeRemaining > 0) {
        user.freeCreditsUsed += 1;
        creditConsumed = 1;
      } else if (user.bonusCredits > 0) {
        user.bonusCredits -= 1;
        creditConsumed = 1;
      }
      user.updatedAt = new Date().toISOString();
    }
  }

  const record: UsageRecord = {
    id: crypto.randomUUID(),
    uid: params.uid,
    email: params.email,
    tool: params.tool,
    language: params.language,
    promptPreview: params.prompt.slice(0, 180),
    status: params.success ? 'success' : 'failed',
    creditConsumed,
    planAtTime: user?.planId ?? 'free',
    errorMessage: params.errorMessage ?? null,
    createdAt: new Date().toISOString(),
  };

  state.usageRecords.unshift(record);
  if (state.usageRecords.length > 1000) {
    state.usageRecords = state.usageRecords.slice(0, 1000);
  }
  persist();
  return record;
}

export function createPaymentOrderRecord(params: {
  uid: string;
  email: string;
  planId: Exclude<PlanId, 'free'>;
  orderId: string;
  amountInr: number;
  amountPaise: number;
}): PaymentRecord {
  const now = new Date().toISOString();
  const record: PaymentRecord = {
    id: crypto.randomUUID(),
    uid: params.uid,
    email: params.email,
    planId: params.planId,
    orderId: params.orderId,
    paymentId: null,
    amountInr: params.amountInr,
    amountPaise: params.amountPaise,
    currency: 'INR',
    status: 'created',
    signatureVerified: false,
    source: 'checkout',
    activatedAt: null,
    expiresAt: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  };
  state.payments.unshift(record);
  persist();
  return record;
}

export function getPaymentByOrderId(orderId: string): PaymentRecord | undefined {
  return state.payments.find((p) => p.orderId === orderId);
}

export function isPaymentProcessed(paymentId: string): boolean {
  return state.processedPaymentIds.includes(paymentId);
}

export function activateVerifiedPayment(params: {
  orderId: string;
  paymentId: string;
  source: 'checkout' | 'webhook';
}): { alreadyProcessed: boolean; payment: PaymentRecord; user: UserEntitlement } | null {
  const payment = state.payments.find((p) => p.orderId === params.orderId);
  if (!payment) return null;

  if (state.processedPaymentIds.includes(params.paymentId) || payment.status === 'verified') {
    const existingUser = state.users[payment.uid];
    if (!existingUser) return null;
    return { alreadyProcessed: true, payment, user: existingUser };
  }

  const user = state.users[payment.uid];
  if (!user) return null;

  const plan = state.pricing.plans[payment.planId];
  const nowDate = new Date();
  const baseMs =
    user.planId !== 'free' &&
    user.expiresAt &&
    new Date(user.expiresAt).getTime() > nowDate.getTime()
      ? new Date(user.expiresAt).getTime()
      : nowDate.getTime();
  const expiresDate = new Date(baseMs + plan.durationDays * 24 * 60 * 60 * 1000);

  user.planId = payment.planId;
  user.subscriptionStatus = 'active';
  user.activatedAt = nowDate.toISOString();
  user.expiresAt = expiresDate.toISOString();
  user.updatedAt = nowDate.toISOString();

  payment.paymentId = params.paymentId;
  payment.status = 'verified';
  payment.signatureVerified = true;
  payment.source = params.source;
  payment.activatedAt = user.activatedAt;
  payment.expiresAt = user.expiresAt;
  payment.errorMessage = null;
  payment.updatedAt = nowDate.toISOString();

  state.processedPaymentIds.push(params.paymentId);
  persist();
  return { alreadyProcessed: false, payment, user };
}

export function markPaymentFailed(orderId: string, errorMessage: string): PaymentRecord | null {
  const payment = state.payments.find((p) => p.orderId === orderId);
  if (!payment || payment.status === 'verified') return null;
  payment.status = 'failed';
  payment.errorMessage = errorMessage.slice(0, 300);
  payment.updatedAt = new Date().toISOString();
  persist();
  return payment;
}

export function listUserPayments(uid: string): PaymentRecord[] {
  return state.payments.filter((p) => p.uid === uid).slice(0, 100);
}

export function listUserUsage(uid: string): UsageRecord[] {
  return state.usageRecords.filter((u) => u.uid === uid).slice(0, 100);
}

export function getAllUsers(): UserEntitlement[] {
  return Object.values(state.users).map((u) => refreshSubscriptionState(u));
}

export function getAllPayments(): PaymentRecord[] {
  return state.payments.slice(0, 200);
}

export function getAllUsage(): UsageRecord[] {
  return state.usageRecords.slice(0, 200);
}

export function adminAdjustUserCredits(uid: string, bonusDelta: number): UserEntitlement | null {
  const user = state.users[uid];
  if (!user) return null;
  user.bonusCredits = Math.max(0, user.bonusCredits + Math.round(bonusDelta));
  user.updatedAt = new Date().toISOString();
  persist();
  return user;
}

export function adminSetUserSubscription(uid: string, planId: PlanId, durationDays?: number): UserEntitlement | null {
  const user = state.users[uid];
  if (!user) return null;
  const now = new Date();
  if (planId === 'free') {
    user.planId = 'free';
    user.subscriptionStatus = 'none';
    user.activatedAt = null;
    user.expiresAt = null;
  } else {
    const days = durationDays ?? state.pricing.plans[planId].durationDays;
    user.planId = planId;
    user.subscriptionStatus = 'active';
    user.activatedAt = now.toISOString();
    user.expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
  }
  user.updatedAt = now.toISOString();
  persist();
  return user;
}
