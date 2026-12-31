export type Language = 'en' | 'mr' | 'hi';
export type OutputLanguage = 'auto' | 'en' | 'mr' | 'hi';
export type PlanId = 'free' | 'monthly_99' | 'quarterly_249';
export type SubscriptionStatus = 'none' | 'active' | 'expired';

export type ProjectCategory =
  | 'website'
  | 'webapp'
  | 'image'
  | 'poster'
  | 'logo'
  | 'social'
  | 'video'
  | 'presentation'
  | 'document'
  | 'content';

export type DashboardSection =
  | 'overview'
  | 'website-builder'
  | 'image-generator'
  | 'poster-maker'
  | 'logo-maker'
  | 'social-creator'
  | 'video-creator'
  | 'document-creator'
  | 'presentation-creator'
  | 'content-writer'
  | 'projects'
  | 'templates'
  | 'subscription'
  | 'settings'
  | 'admin';

export interface WebsiteFile {
  path: string;
  content: string;
  language: string;
}

export interface ProjectItem {
  id: string;
  userId: string;
  title: string;
  category: ProjectCategory;
  language: Language;
  prompt: string;
  favorite: boolean;
  thumbnailUrl?: string;
  summary?: string;
  // Compact serialized payload (kept well under Firestore 1MB limit; no huge raw video blobs)
  payloadJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface EntitlementView {
  uid: string;
  email: string;
  displayName: string;
  language: Language;
  role: 'user' | 'admin';
  freeCreditsTotal: number;
  freeCreditsUsed: number;
  freeCreditsRemaining: number;
  bonusCredits: number;
  totalAvailableCredits: number;
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus;
  hasActiveSubscription: boolean;
  activatedAt: string | null;
  expiresAt: string | null;
  daysRemaining: number;
  canGenerate: boolean;
}

export interface PricingConfig {
  freeCredits: number;
  plans: {
    monthly_99: {
      id: 'monthly_99';
      name: string;
      priceInr: number;
      durationDays: number;
      active: boolean;
    };
    quarterly_249: {
      id: 'quarterly_249';
      name: string;
      priceInr: number;
      durationDays: number;
      active: boolean;
    };
  };
  updatedAt: string;
}

export interface PublicIntegrations {
  geminiConfigured: boolean;
  razorpayConfigured: boolean;
  razorpayWebhookConfigured: boolean;
  razorpayKeyId: string | null;
  firebaseConfigured: boolean;
  imageModel: string;
  videoModel: string;
  textModel: string;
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
