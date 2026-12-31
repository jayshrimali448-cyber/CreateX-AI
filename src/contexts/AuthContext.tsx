import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  getUserProfile,
  logOutUser,
  upsertUserProfile,
} from '@/src/lib/firebase';
import { apiRequest } from '@/src/lib/api';
import { useI18n } from '@/src/i18n';
import type {
  EntitlementView,
  Language,
  PaymentRecord,
  PricingConfig,
  PublicIntegrations,
  UsageRecord,
} from '@/src/types';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  entitlement: EntitlementView | null;
  payments: PaymentRecord[];
  usage: UsageRecord[];
  pricing: PricingConfig;
  integrations: PublicIntegrations | null;
  refreshEntitlements: () => Promise<void>;
  setEntitlementFromServer: (ent: EntitlementView) => void;
  updateLanguagePreference: (lang: Language) => Promise<void>;
  logout: () => Promise<void>;
  subscriptionLockOpen: boolean;
  openSubscriptionLock: () => void;
  closeSubscriptionLock: () => void;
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
  updatedAt: '',
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authReady: false,
  entitlement: null,
  payments: [],
  usage: [],
  pricing: DEFAULT_PRICING,
  integrations: null,
  refreshEntitlements: async () => {},
  setEntitlementFromServer: () => {},
  updateLanguagePreference: async () => {},
  logout: async () => {},
  subscriptionLockOpen: false,
  openSubscriptionLock: () => {},
  closeSubscriptionLock: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [entitlement, setEntitlement] = useState<EntitlementView | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [usage, setUsage] = useState<UsageRecord[]>([]);
  const [pricing, setPricing] = useState<PricingConfig>(DEFAULT_PRICING);
  const [integrations, setIntegrations] = useState<PublicIntegrations | null>(null);
  const [subscriptionLockOpen, setSubscriptionLockOpen] = useState(false);
  const { setLanguage } = useI18n();

  // Load public pricing & non-secret integration flags
  useEffect(() => {
    apiRequest<{ pricing: PricingConfig; integrations: PublicIntegrations }>(
      '/api/config/public',
      {},
      false
    )
      .then((res) => {
        if (res.pricing) setPricing(res.pricing);
        if (res.integrations) setIntegrations(res.integrations);
      })
      .catch(() => {
        // Keep defaults if offline momentarily
      });
  }, []);

  const refreshEntitlements = useCallback(async () => {
    if (!auth.currentUser) {
      setEntitlement(null);
      setPayments([]);
      setUsage([]);
      return;
    }
    try {
      const data = await apiRequest<{
        entitlement: EntitlementView;
        payments: PaymentRecord[];
        usage: UsageRecord[];
        pricing: PricingConfig;
      }>('/api/me/entitlements');
      setEntitlement(data.entitlement);
      setPayments(data.payments || []);
      setUsage(data.usage || []);
      if (data.pricing) setPricing(data.pricing);
    } catch (err) {
      console.warn('Failed to fetch server entitlements:', err);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        await upsertUserProfile({
          uid: nextUser.uid,
          email: nextUser.email || '',
          displayName: nextUser.displayName || nextUser.email?.split('@')[0] || 'Creator',
          photoURL: nextUser.photoURL || '',
        });
        const profile = await getUserProfile(nextUser.uid);
        if (profile?.language && (profile.language === 'en' || profile.language === 'mr' || profile.language === 'hi')) {
          setLanguage(profile.language);
        }
        await refreshEntitlements();
      } else {
        setEntitlement(null);
        setPayments([]);
        setUsage([]);
      }
    });
    return unsubscribe;
  }, [refreshEntitlements, setLanguage]);

  const updateLanguagePreference = useCallback(
    async (lang: Language) => {
      setLanguage(lang);
      if (auth.currentUser) {
        try {
          await apiRequest('/api/me/language', {
            method: 'POST',
            body: JSON.stringify({ language: lang }),
          });
          await upsertUserProfile({
            uid: auth.currentUser.uid,
            email: auth.currentUser.email || '',
            displayName: auth.currentUser.displayName || 'Creator',
            language: lang,
          });
        } catch (err) {
          console.warn('Could not persist language remotely:', err);
        }
      }
    },
    [setLanguage]
  );

  const logout = useCallback(async () => {
    await logOutUser();
    setEntitlement(null);
    setPayments([]);
    setUsage([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        entitlement,
        payments,
        usage,
        pricing,
        integrations,
        refreshEntitlements,
        setEntitlementFromServer: (ent) => setEntitlement(ent),
        updateLanguagePreference,
        logout,
        subscriptionLockOpen,
        openSubscriptionLock: () => setSubscriptionLockOpen(true),
        closeSubscriptionLock: () => setSubscriptionLockOpen(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
