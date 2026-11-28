import { onAuthStateChanged, signOut, type User as FirebaseUser } from 'firebase/auth';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { DEFAULT_RATES, formatMoneyFromKobo } from '../lib/currency';
import { auth } from '../lib/firebase';
import type {
  CartPayload,
  Category,
  CurrencyCode,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/store';

interface StoreContextValue {
  currentPath: string;
  navigate: (path: string) => void;
  firebaseUser: FirebaseUser | null;
  user: UserProfile | null;
  authLoading: boolean;
  logout: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  apiFetch: <T>(url: string, options?: RequestInit) => Promise<T>;
  categories: Category[];
  settings: StoreSettings;
  gateways: { paystackConfigured: boolean; flutterwaveConfigured: boolean };
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  formatPrice: (kobo: number) => string;
  cart: CartPayload;
  refreshCart: () => Promise<void>;
  addToCart: (productId: number, variantId: number, quantity?: number) => Promise<boolean>;
  updateCartItem: (itemId: number, patch: { quantity?: number; variantId?: number }) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;
  isBagOpen: boolean;
  setIsBagOpen: (v: boolean) => void;
  isAuthOpen: boolean;
  setIsAuthOpen: (v: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (p: Product | null) => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_SESSION_KEY = 'mimlaposh_cart_session';

function getOrCreateCartSession(): string {
  try {
    let existing = window.localStorage.getItem(CART_SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    existing = `mlp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(CART_SESSION_KEY, existing);
    return existing;
  } catch {
    return `mlp_${Date.now()}`;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname + window.location.search
  );
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<StoreSettings>({});
  const [gateways, setGateways] = useState({
    paystackConfigured: false,
    flutterwaveConfigured: false,
  });
  const [currency, setCurrency] = useState<CurrencyCode>('NGN');
  const [cart, setCart] = useState<CartPayload>({
    sessionId: '',
    items: [],
    couponCode: null,
    discountKobo: 0,
    subtotalKobo: 0,
    totalCount: 0,
  });
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const cartSessionRef = useRef<string>(getOrCreateCartSession());

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      setToast({ message, type });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
    },
    []
  );

  const navigate = useCallback((path: string) => {
    const target = path.startsWith('/') ? path : `/${path}`;
    if (window.location.pathname + window.location.search !== target) {
      window.history.pushState({}, '', target);
    }
    setCurrentPath(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      if (!headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }
      headers.set('x-cart-session', cartSessionRef.current);

      const currentFbUser = auth.currentUser;
      if (currentFbUser) {
        try {
          const idToken = await currentFbUser.getIdToken();
          headers.set('Authorization', `Bearer ${idToken}`);
        } catch {
          // Ignore token retrieval error on public calls
        }
      }

      const response = await fetch(url, { ...options, headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }
      return data as T;
    },
    []
  );

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch<{
        categories: Category[];
        settings: StoreSettings;
        gateways: { paystackConfigured: boolean; flutterwaveConfigured: boolean };
        user: UserProfile | null;
      }>('/api/bootstrap');
      setCategories(data.categories || []);
      setSettings(data.settings || {});
      setGateways(data.gateways || { paystackConfigured: false, flutterwaveConfigured: false });
      setUser(data.user || null);
    } catch (err) {
      console.error('Bootstrap error:', err);
    }
  }, [apiFetch]);

  const refreshCart = useCallback(async () => {
    try {
      const payload = await apiFetch<CartPayload>('/api/cart');
      if (payload.sessionId) {
        cartSessionRef.current = payload.sessionId;
        try {
          window.localStorage.setItem(CART_SESSION_KEY, payload.sessionId);
        } catch {
          // ignore
        }
      }
      setCart(payload);
    } catch (err) {
      console.error('Cart load error:', err);
    }
  }, [apiFetch]);

  const refreshWishlist = useCallback(
    async (loggedIn: boolean) => {
      if (!loggedIn) {
        setWishlistIds([]);
        return;
      }
      try {
        const items = await apiFetch<Product[]>('/api/account/wishlist');
        setWishlistIds(items.map((p) => p.id));
      } catch {
        setWishlistIds([]);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      await refreshBootstrap();
      await refreshCart();
      await refreshWishlist(Boolean(fbUser));
      setAuthLoading(false);
    });
    return () => unsub();
  }, [refreshBootstrap, refreshCart, refreshWishlist]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setWishlistIds([]);
    showToast('Signed out of Mimlaposh Collection.', 'info');
    if (currentPath.startsWith('/admin') || currentPath.startsWith('/account')) {
      navigate('/');
    }
  }, [currentPath, navigate, showToast]);

  const addToCart = useCallback(
    async (productId: number, variantId: number, quantity = 1) => {
      try {
        const payload = await apiFetch<CartPayload>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({ productId, variantId, quantity }),
        });
        setCart(payload);
        setIsBagOpen(true);
        showToast('Added to your shopping bag.', 'success');
        return true;
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Unable to add item.', 'error');
        return false;
      }
    },
    [apiFetch, showToast]
  );

  const updateCartItem = useCallback(
    async (itemId: number, patch: { quantity?: number; variantId?: number }) => {
      try {
        const payload = await apiFetch<CartPayload>(`/api/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        setCart(payload);
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Unable to update item.', 'error');
      }
    },
    [apiFetch, showToast]
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      try {
        const payload = await apiFetch<CartPayload>(`/api/cart/items/${itemId}`, {
          method: 'DELETE',
        });
        setCart(payload);
        showToast('Item removed from bag.', 'info');
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Unable to remove item.', 'error');
      }
    },
    [apiFetch, showToast]
  );

  const applyCoupon = useCallback(
    async (code: string) => {
      try {
        const payload = await apiFetch<CartPayload>('/api/cart/coupon', {
          method: 'POST',
          body: JSON.stringify({ code }),
        });
        setCart(payload);
        if (code.trim()) {
          showToast(`Privilege code ${code.trim().toUpperCase()} applied.`, 'success');
        } else {
          showToast('Discount code removed.', 'info');
        }
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Invalid discount code.', 'error');
      }
    },
    [apiFetch, showToast]
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!firebaseUser) {
        setIsAuthOpen(true);
        showToast('Please sign in to save pieces to your wishlist.', 'info');
        return;
      }
      const isSaved = wishlistIds.includes(productId);
      try {
        if (isSaved) {
          await apiFetch(`/api/account/wishlist/${productId}`, { method: 'DELETE' });
          setWishlistIds((prev) => prev.filter((id) => id !== productId));
          showToast('Removed from wishlist.', 'info');
        } else {
          await apiFetch(`/api/account/wishlist/${productId}`, { method: 'POST' });
          setWishlistIds((prev) => [...prev, productId]);
          showToast('Saved to wishlist.', 'success');
        }
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Unable to update wishlist.', 'error');
      }
    },
    [apiFetch, firebaseUser, showToast, wishlistIds]
  );

  const formatPrice = useCallback(
    (kobo: number) => {
      const rates = (settings.currency_rates as Record<CurrencyCode, number>) || DEFAULT_RATES;
      return formatMoneyFromKobo(kobo, currency, rates);
    },
    [currency, settings.currency_rates]
  );

  return (
    <StoreContext.Provider
      value={{
        currentPath,
        navigate,
        firebaseUser,
        user,
        authLoading,
        logout,
        refreshBootstrap,
        apiFetch,
        categories,
        settings,
        gateways,
        currency,
        setCurrency,
        formatPrice,
        cart,
        refreshCart,
        addToCart,
        updateCartItem,
        removeCartItem,
        applyCoupon,
        wishlistIds,
        toggleWishlist,
        isBagOpen,
        setIsBagOpen,
        isAuthOpen,
        setIsAuthOpen,
        quickViewProduct,
        setQuickViewProduct,
        toast,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
