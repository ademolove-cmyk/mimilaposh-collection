import {
  AlertTriangle,
  Archive,
  BarChart3,
  Check,
  Download,
  Edit3,
  FileText,
  Layers,
  Package,
  Plus,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { ProductVisual } from '../components/ProductVisual';
import { useStore } from '../context/StoreContext';
import type { OrderRecord, Product, StoreSettings } from '../types/store';

type AdminTab =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'promotions'
  | 'cms'
  | 'audit';

interface AnalyticsPayload {
  totalRevenueKobo: number;
  totalOrders: number;
  paidOrdersCount: number;
  totalCustomers: number;
  totalProducts: number;
  pendingOrders: number;
  completedOrders: number;
  lowStockProducts: Array<{
    variantId: number;
    sku: string;
    size: string;
    color: string;
    stockQuantity: number;
    lowStockThreshold: number;
    productId: number;
    productName: string;
  }>;
  bestSellingProducts: Array<{
    id: number;
    name: string;
    sku: string;
    priceKobo: number;
    salesCount: number;
    isDemo: boolean;
  }>;
  monthlyTrends: Array<{ month: string; revenueKobo: number; orders: number }>;
}

const ORDER_STATUSES = [
  'Order Received',
  'Payment Confirmed',
  'Processing',
  'Dispatched',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export function AdminDashboardPage() {
  const {
    user,
    authLoading,
    setIsAuthOpen,
    apiFetch,
    formatPrice,
    categories,
    refreshBootstrap,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [productFilter, setProductFilter] = useState<'all' | 'live' | 'demo'>('all');
  const [inventoryData, setInventoryData] = useState<{
    variants: Array<{
      id: number;
      sku: string;
      size: string;
      color: string;
      stockQuantity: number;
      lowStockThreshold: number;
      productName: string;
    }>;
    transactions: Array<{
      id: number;
      productName: string;
      variantSku: string;
      delta: number;
      previousStock: number;
      newStock: number;
      reason: string;
      referenceId: string;
      createdAt: string;
    }>;
  }>({ variants: [], transactions: [] });
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [customers, setCustomers] = useState<
    Array<{
      id: number;
      email: string;
      fullName: string;
      phone: string;
      roleName: string;
      ordersCount: number;
      totalSpentKobo: number;
      createdAt: string;
    }>
  >([]);
  const [coupons, setCoupons] = useState<
    Array<{
      id: number;
      code: string;
      description: string;
      discountType: string;
      discountValue: number;
      minOrderAmountKobo: number;
      usedCount: number;
      maxUses: number | null;
      isActive: boolean;
    }>
  >([]);
  const [cmsSettings, setCmsSettings] = useState<StoreSettings>({});
  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: number;
      actorEmail: string;
      action: string;
      entityType: string;
      entityId: string;
      createdAt: string;
    }>
  >([]);
  const [contactInquiries, setContactInquiries] = useState<
    Array<{
      id: number;
      name: string;
      email: string;
      subject: string;
      message: string;
      createdAt: string;
    }>
  >([]);

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pBrand, setPBrand] = useState('Mimlaposh Collection');
  const [pCategoryId, setPCategoryId] = useState<number>(categories[0]?.id || 1);
  const [pPriceNgn, setPPriceNgn] = useState('');
  const [pCompareNgn, setPCompareNgn] = useState('');
  const [pShortDesc, setPShortDesc] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pFeatured, setPFeatured] = useState(false);
  const [pBestSeller, setPBestSeller] = useState(false);
  const [pNewArrival, setPNewArrival] = useState(true);
  const [pActive, setPActive] = useState(true);
  const [pIsDemo, setPIsDemo] = useState(false);
  const [pVariants, setPVariants] = useState<
    Array<{
      id?: number;
      sku: string;
      size: string;
      color: string;
      colorHex: string;
      stockQuantity: number;
      lowStockThreshold: number;
    }>
  >([
    {
      sku: '',
      size: 'Standard',
      color: 'Obsidian Black',
      colorHex: '#111111',
      stockQuantity: 10,
      lowStockThreshold: 5,
    },
  ]);
  const [uploadingImg, setUploadingImg] = useState(false);

  // New Category Inline
  const [newCatName, setNewCatName] = useState('');

  // Stock edit map
  const [stockDrafts, setStockDrafts] = useState<Record<number, number>>({});

  // Coupon Form
  const [cCode, setCCode] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cType, setCType] = useState<'percentage' | 'fixed'>('percentage');
  const [cVal, setCVal] = useState('10');
  const [cMin, setCMin] = useState('0');
  const [cMaxUses, setCMaxUses] = useState('');

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  const loadAnalytics = useCallback(async () => {
    const params = new URLSearchParams();
    if (dateFrom) params.set('from', dateFrom);
    if (dateTo) params.set('to', dateTo);
    const data = await apiFetch<AnalyticsPayload>(
      `/api/admin/analytics?${params.toString()}`
    );
    setAnalytics(data);
  }, [apiFetch, dateFrom, dateTo]);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (orderStatusFilter !== 'all') params.set('status', orderStatusFilter);
    if (orderSearch.trim()) params.set('q', orderSearch.trim());
    const data = await apiFetch<OrderRecord[]>(
      `/api/admin/orders?${params.toString()}`
    );
    setAdminOrders(data);
  }, [apiFetch, orderSearch, orderStatusFilter]);

  useEffect(() => {
    if (!isAdmin) return;
    if (tab === 'overview') loadAnalytics().catch(() => {});
    if (tab === 'products') {
      apiFetch<Product[]>('/api/admin/products').then(setAdminProducts).catch(() => {});
    }
    if (tab === 'inventory') {
      apiFetch<typeof inventoryData>('/api/admin/inventory')
        .then((d) => {
          setInventoryData(d);
          const drafts: Record<number, number> = {};
          for (const v of d.variants) drafts[v.id] = v.stockQuantity;
          setStockDrafts(drafts);
        })
        .catch(() => {});
    }
    if (tab === 'orders') loadOrders().catch(() => {});
    if (tab === 'customers') {
      apiFetch<typeof customers>('/api/admin/customers').then(setCustomers).catch(() => {});
    }
    if (tab === 'promotions') {
      apiFetch<typeof coupons>('/api/admin/coupons').then(setCoupons).catch(() => {});
    }
    if (tab === 'cms') {
      apiFetch<StoreSettings>('/api/admin/settings').then(setCmsSettings).catch(() => {});
    }
    if (tab === 'audit') {
      apiFetch<typeof auditLogs>('/api/admin/audit-logs').then(setAuditLogs).catch(() => {});
      apiFetch<typeof contactInquiries>('/api/admin/contact-submissions')
        .then(setContactInquiries)
        .catch(() => {});
    }
  }, [apiFetch, isAdmin, loadAnalytics, loadOrders, tab]);

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto p-10">
        <div className="h-40 bg-[#FAF9F6] animate-pulse" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-24 text-center">
        <Shield className="w-10 h-10 mx-auto text-[#9A7835]" />
        <h1 className="mt-3 font-display text-3xl font-semibold">
          Administrator Access Restricted
        </h1>
        <p className="mt-2 text-sm text-[#6E675F]">
          Sign in with an authorized Mimlaposh administrator account to manage inventory, orders, and storefront settings.
        </p>
        {!user && (
          <button
            type="button"
            onClick={() => setIsAuthOpen(true)}
            className="mt-6 px-7 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em]"
          >
            Sign In as Administrator
          </button>
        )}
      </main>
    );
  }

  const openNewProductModal = () => {
    setEditingProductId(null);
    setPName('');
    setPSku(`MLP-${Date.now().toString().slice(-5)}`);
    setPBrand('Mimlaposh Collection');
    setPCategoryId(categories[0]?.id || 1);
    setPPriceNgn('');
    setPCompareNgn('');
    setPShortDesc('');
    setPDesc('');
    setPImageUrl('/src/assets/images/product_champagne_handbag_1795868291397.jpg');
    setPFeatured(false);
    setPBestSeller(false);
    setPNewArrival(true);
    setPActive(true);
    setPIsDemo(false);
    setPVariants([
      {
        sku: `MLP-VAR-${Date.now().toString().slice(-4)}`,
        size: 'Standard',
        color: 'Black',
        colorHex: '#111111',
        stockQuantity: 10,
        lowStockThreshold: 5,
      },
    ]);
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProductId(prod.id);
    setPName(prod.name);
    setPSku(prod.sku);
    setPBrand(prod.brand);
    setPCategoryId(prod.categoryId);
    setPPriceNgn(String(Math.round(prod.priceKobo / 100)));
    setPCompareNgn(prod.compareAtPriceKobo ? String(Math.round(prod.compareAtPriceKobo / 100)) : '');
    setPShortDesc(prod.shortDescription);
    setPDesc(prod.description);
    setPImageUrl(prod.images[0]?.url || '');
    setPFeatured(prod.isFeatured);
    setPBestSeller(prod.isBestSeller);
    setPNewArrival(prod.isNewArrival);
    setPActive(prod.isActive);
    setPIsDemo(prod.isDemo);
    setPVariants(
      prod.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        color: v.color,
        colorHex: v.colorHex,
        stockQuantity: v.stockQuantity,
        lowStockThreshold: v.lowStockThreshold,
      }))
    );
    setProductModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = reader.result as string;
          const res = await apiFetch<{ url: string }>('/api/admin/upload', {
            method: 'POST',
            body: JSON.stringify({ filename: file.name, dataUrl }),
          });
          setPImageUrl(res.url);
          showToast('Image uploaded securely.', 'success');
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
        } finally {
          setUploadingImg(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: pName,
        sku: pSku,
        brand: pBrand,
        categoryId: Number(pCategoryId),
        priceNgn: Number(pPriceNgn),
        compareAtPriceNgn: pCompareNgn ? Number(pCompareNgn) : null,
        shortDescription: pShortDesc,
        description: pDesc,
        isFeatured: pFeatured,
        isBestSeller: pBestSeller,
        isNewArrival: pNewArrival,
        isActive: pActive,
        isDemo: pIsDemo,
        images: [{ url: pImageUrl, altText: pName }],
        variants: pVariants,
      };

      if (editingProductId) {
        await apiFetch(`/api/admin/products/${editingProductId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('Product updated.', 'success');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Product created and published to catalog.', 'success');
      }
      setProductModalOpen(false);
      const updated = await apiFetch<Product[]>('/api/admin/products');
      setAdminProducts(updated);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save product.', 'error');
    }
  };

  const handleDeleteProduct = async (id: number, mode: 'archive' | 'hard') => {
    try {
      await apiFetch(`/api/admin/products/${id}?mode=${mode}`, { method: 'DELETE' });
      const updated = await apiFetch<Product[]>('/api/admin/products');
      setAdminProducts(updated);
      showToast(mode === 'hard' ? 'Product deleted.' : 'Product archived.', 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName.trim() }),
      });
      setNewCatName('');
      await refreshBootstrap();
      showToast('Category added.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to add category.', 'error');
    }
  };

  const handleSaveStock = async (variantId: number) => {
    try {
      await apiFetch(`/api/admin/variants/${variantId}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({
          stockQuantity: stockDrafts[variantId] ?? 0,
          reason: 'admin_stock_adjustment',
        }),
      });
      const inv = await apiFetch<typeof inventoryData>('/api/admin/inventory');
      setInventoryData(inv);
      showToast('Stock level updated & logged.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Stock update failed.', 'error');
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: number,
    status: string,
    paymentStatus?: string
  ) => {
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, paymentStatus }),
      });
      await loadOrders();
      showToast('Order status updated.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to update order.', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const { auth } = await import('../lib/firebase');
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/admin/orders/export', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mimlaposh-orders-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Unable to export CSV report.', 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: cCode,
          description: cDesc,
          discountType: cType,
          discountValue: Number(cVal),
          minOrderAmountNgn: Number(cMin) || 0,
          maxUses: cMaxUses ? Number(cMaxUses) : null,
        }),
      });
      setCCode('');
      setCDesc('');
      const updated = await apiFetch<typeof coupons>('/api/admin/coupons');
      setCoupons(updated);
      showToast('Promotion code created.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to create coupon.', 'error');
    }
  };

  const handleSaveSetting = async (key: string, value: Record<string, unknown>) => {
    try {
      await apiFetch(`/api/admin/settings/${key}`, {
        method: 'PUT',
        body: JSON.stringify(value),
      });
      await refreshBootstrap();
      showToast(`Updated ${key.replace('_', ' ')}.`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save setting.', 'error');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Analytics Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'products', label: 'Products & Catalog', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'inventory', label: 'Inventory & Stock', icon: <Layers className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders & Dispatch', icon: <Package className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'promotions', label: 'Coupons & Promos', icon: <Tag className="w-4 h-4" /> },
    { id: 'cms', label: 'Storefront CMS', icon: <Settings className="w-4 h-4" /> },
    { id: 'audit', label: 'Audit & Inquiries', icon: <FileText className="w-4 h-4" /> },
  ];

  const filteredProducts = adminProducts.filter((p) => {
    if (productFilter === 'live') return !p.isDemo;
    if (productFilter === 'demo') return p.isDemo;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-[#FFFFFF] border-b lg:border-b-0 lg:border-r border-[#E5E0D8] p-4">
        <div className="px-3 py-2 mb-4 border-b border-[#EFECE6]">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7835] font-semibold">
            Operations Console
          </p>
          <p className="text-xs text-[#6E675F] truncate mt-0.5">{user.email}</p>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === item.id
                  ? 'bg-[#111111] text-white'
                  : 'text-[#524E49] hover:bg-[#FAF9F6] hover:text-[#111111]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-8 max-w-[1200px]">
        {/* Top Breadcrumb Bar */}
        <div className="pb-5 mb-6 border-b border-[#E5E0D8] flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#736D65]">
              Admin / {navItems.find((n) => n.id === tab)?.label}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#111111]">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 border border-[#D4CEC4] bg-white text-xs font-medium inline-flex items-center gap-1.5 hover:border-[#111111]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Orders CSV</span>
            </button>
            <button
              type="button"
              onClick={openNewProductModal}
              className="px-4 py-2 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        </div>

        {/* 1. OVERVIEW & ANALYTICS */}
        {tab === 'overview' && analytics && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center gap-3 bg-white border border-[#E5E0D8] p-4 text-xs">
              <span className="font-semibold text-[#524E49]">Date Range Filter:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 border border-[#D4CEC4]"
              />
              <span>to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 border border-[#D4CEC4]"
              />
              <button
                type="button"
                onClick={loadAnalytics}
                className="px-3.5 py-1.5 bg-[#111111] text-white font-medium"
              >
                Apply
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                ['Verified Revenue', formatPrice(analytics.totalRevenueKobo)],
                ['Total Orders', String(analytics.totalOrders)],
                ['Pending / Active Orders', String(analytics.pendingOrders)],
                ['Registered Clients', String(analytics.totalCustomers)],
                ['Active Products', String(analytics.totalProducts)],
                ['Paid Orders', String(analytics.paidOrdersCount)],
                ['Delivered Orders', String(analytics.completedOrders)],
                ['Low-Stock SKUs', String(analytics.lowStockProducts.length)],
              ].map(([label, value]) => (
                <div key={label} className="bg-white border border-[#E5E0D8] p-4">
                  <p className="text-xs text-[#736D65]">{label}</p>
                  <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#111111]">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E5E0D8] p-5">
                <h2 className="text-sm font-semibold text-[#111111] mb-4 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                  <span>Low-Stock Alerts</span>
                </h2>
                {analytics.lowStockProducts.length === 0 ? (
                  <p className="text-xs text-[#6E675F]">All SKUs are well-stocked.</p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] text-xs">
                    {analytics.lowStockProducts.map((item) => (
                      <div key={item.variantId} className="py-2.5 flex justify-between">
                        <div>
                          <p className="font-medium text-[#111111]">{item.productName}</p>
                          <p className="text-[#6E675F] font-mono">
                            {item.sku} · {item.size} ({item.color})
                          </p>
                        </div>
                        <span className="font-mono font-semibold text-[#B91C1C] tabular-nums">
                          {item.stockQuantity} left
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#E5E0D8] p-5">
                <h2 className="text-sm font-semibold text-[#111111] mb-4">
                  Best-Selling Products
                </h2>
                <div className="divide-y divide-[#EFECE6] text-xs">
                  {analytics.bestSellingProducts.map((p) => (
                    <div key={p.id} className="py-2.5 flex justify-between">
                      <div>
                        <p className="font-medium text-[#111111]">
                          {p.name}{' '}
                          {p.isDemo && (
                            <span className="text-[10px] text-[#9A7835]">(Demo)</span>
                          )}
                        </p>
                        <p className="text-[#6E675F] font-mono">{p.sku}</p>
                      </div>
                      <span className="font-mono tabular-nums font-semibold">
                        {p.salesCount} sold
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {analytics.monthlyTrends.length > 0 && (
              <div className="bg-white border border-[#E5E0D8] p-5">
                <h2 className="text-sm font-semibold text-[#111111] mb-4">
                  Monthly Verified Revenue Trend
                </h2>
                <div className="space-y-2.5">
                  {analytics.monthlyTrends.map((m) => {
                    const maxRev = Math.max(
                      ...analytics.monthlyTrends.map((t) => t.revenueKobo),
                      1
                    );
                    const pct = Math.max(6, Math.round((m.revenueKobo / maxRev) * 100));
                    return (
                      <div key={m.month} className="flex items-center gap-4 text-xs">
                        <span className="w-20 font-mono text-[#524E49]">{m.month}</span>
                        <div className="flex-1 bg-[#F2EFEA] h-5">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full bg-[#C5A059]"
                          />
                        </div>
                        <span className="w-32 text-right font-mono tabular-nums font-medium">
                          {formatPrice(m.revenueKobo)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. PRODUCTS */}
        {tab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#E5E0D8] p-4">
              <div className="flex items-center gap-2 text-xs">
                {(['all', 'live', 'demo'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setProductFilter(f)}
                    className={`px-3 py-1.5 border ${
                      productFilter === f
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'border-[#D4CEC4] text-[#524E49]'
                    }`}
                  >
                    {f === 'all'
                      ? `All (${adminProducts.length})`
                      : f === 'live'
                      ? 'Store Inventory'
                      : 'Sample Demo Items'}
                  </button>
                ))}
              </div>

              <form onSubmit={handleCreateCategory} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New category name..."
                  className="px-3 py-1.5 border border-[#D4CEC4] text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 border border-[#111111] text-xs font-medium"
                >
                  Add Category
                </button>
              </form>
            </div>

            <div className="bg-white border border-[#E5E0D8] overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E0D8] uppercase tracking-wider text-[#524E49]">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {filteredProducts.map((p) => {
                    const totalStock = p.variants.reduce(
                      (s, v) => s + v.stockQuantity,
                      0
                    );
                    return (
                      <tr key={p.id} className="hover:bg-[#FAF9F6]">
                        <td className="px-4 py-3 flex items-center gap-3">
                          <div className="w-10 h-10 shrink-0 border border-[#E5E0D8]">
                            <ProductVisual src={p.images[0]?.url} alt={p.name} />
                          </div>
                          <div>
                            <p className="font-semibold text-[#111111]">
                              {p.name}{' '}
                              {p.isDemo && (
                                <span className="text-[10px] text-[#9A7835] font-normal">
                                  [Sample Demo]
                                </span>
                              )}
                            </p>
                            <p className="text-[#6E675F]">{p.categoryName}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono">{p.sku}</td>
                        <td className="px-4 py-3 font-mono tabular-nums font-medium">
                          {formatPrice(p.priceKobo)}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          {totalStock} ({p.variants.length} vars)
                        </td>
                        <td className="px-4 py-3">
                          {p.isActive ? 'Active' : 'Archived'}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditProductModal(p)}
                            className="p-1.5 border border-[#D4CEC4] hover:border-[#111111]"
                            aria-label="Edit product"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id, 'archive')}
                            className="p-1.5 border border-[#D4CEC4] hover:border-[#111111]"
                            aria-label="Archive product"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id, 'hard')}
                            className="p-1.5 border border-[#D4CEC4] text-[#B91C1C] hover:border-[#B91C1C]"
                            aria-label="Delete product"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. INVENTORY */}
        {tab === 'inventory' && (
          <div className="space-y-8">
            <div className="bg-white border border-[#E5E0D8] overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E0D8] uppercase tracking-wider text-[#524E49]">
                  <tr>
                    <th className="px-4 py-3">Product / Variant</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Alert Threshold</th>
                    <th className="px-4 py-3">Stock Qty</th>
                    <th className="px-4 py-3 text-right">Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {inventoryData.variants.map((v) => (
                    <tr key={v.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111111]">{v.productName}</p>
                        <p className="text-[#6E675F]">
                          {v.size} · {v.color}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono">{v.sku}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {v.lowStockThreshold}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          value={stockDrafts[v.id] ?? v.stockQuantity}
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [v.id]: Number(e.target.value),
                            }))
                          }
                          className="w-20 px-2 py-1 border border-[#D4CEC4] font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSaveStock(v.id)}
                          className="px-3 py-1.5 bg-[#111111] text-white font-medium"
                        >
                          Save
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-[#E5E0D8] p-5">
              <h2 className="text-sm font-semibold text-[#111111] mb-3">
                Recent Inventory Ledger
              </h2>
              <div className="divide-y divide-[#EFECE6] text-xs">
                {inventoryData.transactions.map((t) => (
                  <div key={t.id} className="py-2 flex justify-between gap-4">
                    <div>
                      <span className="font-semibold">{t.productName}</span> ({t.variantSku}) ·{' '}
                      <span className="text-[#6E675F]">{t.reason}</span>
                    </div>
                    <div className="font-mono tabular-nums shrink-0">
                      {t.delta > 0 ? `+${t.delta}` : t.delta} ({t.previousStock} → {t.newStock})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-3 bg-white border border-[#E5E0D8] p-4">
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order ref, customer, or email..."
                className="flex-1 min-w-[200px] px-3 py-2 border border-[#D4CEC4] text-xs"
              />
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="px-3 py-2 border border-[#D4CEC4] text-xs bg-white"
              >
                <option value="all">All Statuses</option>
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={loadOrders}
                className="px-4 py-2 bg-[#111111] text-white text-xs font-medium"
              >
                Filter
              </button>
            </div>

            <div className="space-y-3">
              {adminOrders.length === 0 ? (
                <div className="p-10 bg-white border border-[#E5E0D8] text-center text-sm text-[#6E675F]">
                  No orders found for the current filter.
                </div>
              ) : (
                adminOrders.map((o) => (
                  <div key={o.id} className="bg-white border border-[#E5E0D8] p-5 space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#111111]">
                          {o.orderReference}
                        </p>
                        <p className="text-xs text-[#6E675F]">
                          {o.customerName} · {o.guestEmail} · {o.customerPhone}
                        </p>
                        <p className="text-xs text-[#524E49] mt-0.5">
                          {o.shippingAddress}, {o.shippingCity}, {o.shippingState}, {o.shippingCountry}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold tabular-nums mr-2">
                          {formatPrice(o.totalKobo)}
                        </span>
                        <select
                          value={o.status}
                          onChange={(e) => handleUpdateOrderStatus(o.id, e.target.value)}
                          className="px-2.5 py-1.5 border border-[#D4CEC4] text-xs bg-white font-medium"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        {o.paymentStatus !== 'paid' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateOrderStatus(o.id, 'Payment Confirmed', 'paid')
                            }
                            className="px-3 py-1.5 bg-[#15803D] text-white text-xs font-medium inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>Confirm Payment</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-[#524E49] space-y-1">
                      {o.items.map((item) => (
                        <div key={item.id} className="flex justify-between">
                          <span>
                            {item.productNameSnapshot} ({item.sizeSnapshot} / {item.colorSnapshot}) ×{' '}
                            {item.quantity}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatPrice(item.lineTotalKobo)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 5. CUSTOMERS */}
        {tab === 'customers' && (
          <div className="bg-white border border-[#E5E0D8] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E0D8] uppercase tracking-wider text-[#524E49]">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Lifetime Spend</th>
                  <th className="px-4 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#111111]">
                        {c.fullName || 'Client'}
                      </p>
                      <p className="text-[#6E675F]">
                        {c.email} {c.phone ? `· ${c.phone}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 capitalize">{c.roleName}</td>
                    <td className="px-4 py-3 font-mono tabular-nums">{c.ordersCount}</td>
                    <td className="px-4 py-3 font-mono tabular-nums font-medium">
                      {formatPrice(c.totalSpentKobo)}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 6. PROMOTIONS */}
        {tab === 'promotions' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateCoupon}
              className="bg-white border border-[#E5E0D8] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Code (e.g. LAGOS20)"
                value={cCode}
                onChange={(e) => setCCode(e.target.value.toUpperCase())}
                className="px-3 py-2 border border-[#D4CEC4] font-mono uppercase"
              />
              <input
                type="text"
                placeholder="Description"
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                className="px-3 py-2 border border-[#D4CEC4]"
              />
              <select
                value={cType}
                onChange={(e) => setCType(e.target.value as 'percentage' | 'fixed')}
                className="px-3 py-2 border border-[#D4CEC4] bg-white"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (NGN ₦)</option>
              </select>
              <input
                type="number"
                required
                min="1"
                placeholder={cType === 'percentage' ? 'Percent (e.g. 15)' : 'Amount NGN'}
                value={cVal}
                onChange={(e) => setCVal(e.target.value)}
                className="px-3 py-2 border border-[#D4CEC4]"
              />
              <input
                type="number"
                min="0"
                placeholder="Min Order NGN (e.g. 50000)"
                value={cMin}
                onChange={(e) => setCMin(e.target.value)}
                className="px-3 py-2 border border-[#D4CEC4]"
              />
              <input
                type="number"
                min="1"
                placeholder="Max Uses (optional)"
                value={cMaxUses}
                onChange={(e) => setCMaxUses(e.target.value)}
                className="px-3 py-2 border border-[#D4CEC4]"
              />
              <button
                type="submit"
                className="sm:col-span-3 py-2.5 bg-[#111111] text-white font-semibold uppercase tracking-wider"
              >
                Create Discount Code
              </button>
            </form>

            <div className="bg-white border border-[#E5E0D8] overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E0D8] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Benefit</th>
                    <th className="px-4 py-3">Min Purchase</th>
                    <th className="px-4 py-3">Usage</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {coupons.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono font-semibold">{c.code}</td>
                      <td className="px-4 py-3">
                        {c.discountType === 'percentage'
                          ? `${c.discountValue}% off`
                          : formatPrice(c.discountValue)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {formatPrice(c.minOrderAmountKobo)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {c.usedCount} / {c.maxUses ?? '∞'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/coupons/${c.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isActive: !c.isActive }),
                            });
                            setCoupons((prev) =>
                              prev.map((x) =>
                                x.id === c.id ? { ...x, isActive: !x.isActive } : x
                              )
                            );
                          }}
                          className="underline"
                        >
                          {c.isActive ? 'Active (Disable)' : 'Inactive (Enable)'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. STOREFRONT CMS */}
        {tab === 'cms' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="bg-white border border-[#E5E0D8] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#111111]">Announcement Bar</h2>
              <input
                type="text"
                value={cmsSettings.store_announcement?.text || ''}
                onChange={(e) =>
                  setCmsSettings((s) => ({
                    ...s,
                    store_announcement: {
                      enabled: s.store_announcement?.enabled ?? true,
                      text: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4CEC4]"
              />
              <button
                type="button"
                onClick={() =>
                  handleSaveSetting(
                    'store_announcement',
                    (cmsSettings.store_announcement || {}) as Record<string, unknown>
                  )
                }
                className="px-4 py-2 bg-[#111111] text-white font-semibold"
              >
                Save Announcement
              </button>
            </div>

            <div className="bg-white border border-[#E5E0D8] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#111111]">Hero Banner</h2>
              <input
                type="text"
                placeholder="Headline"
                value={cmsSettings.hero_banner?.headline || ''}
                onChange={(e) =>
                  setCmsSettings((s) => ({
                    ...s,
                    hero_banner: {
                      ...(s.hero_banner || {
                        subheadline: '',
                        ctaLabel: 'Shop Collection',
                        imageUrl: '',
                      }),
                      headline: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4CEC4]"
              />
              <textarea
                rows={2}
                placeholder="Subheadline"
                value={cmsSettings.hero_banner?.subheadline || ''}
                onChange={(e) =>
                  setCmsSettings((s) => ({
                    ...s,
                    hero_banner: {
                      ...(s.hero_banner || {
                        headline: '',
                        ctaLabel: 'Shop Collection',
                        imageUrl: '',
                      }),
                      subheadline: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4CEC4]"
              />
              <button
                type="button"
                onClick={() =>
                  handleSaveSetting(
                    'hero_banner',
                    (cmsSettings.hero_banner || {}) as Record<string, unknown>
                  )
                }
                className="px-4 py-2 bg-[#111111] text-white font-semibold"
              >
                Save Hero Banner
              </button>
            </div>

            <div className="bg-white border border-[#E5E0D8] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#111111]">Contact Information</h2>
              <input
                type="email"
                placeholder="Concierge Email"
                value={cmsSettings.contact_info?.email || ''}
                onChange={(e) =>
                  setCmsSettings((s) => ({
                    ...s,
                    contact_info: {
                      ...(s.contact_info || {
                        phone: '',
                        whatsappNumber: '',
                        address: '',
                        instagramUrl: '',
                        twitterUrl: '',
                        tiktokUrl: '',
                      }),
                      email: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4CEC4]"
              />
              <input
                type="text"
                placeholder="WhatsApp Number (e.g. 2348000000000)"
                value={cmsSettings.contact_info?.whatsappNumber || ''}
                onChange={(e) =>
                  setCmsSettings((s) => ({
                    ...s,
                    contact_info: {
                      ...(s.contact_info || {
                        email: '',
                        phone: '',
                        address: '',
                        instagramUrl: '',
                        twitterUrl: '',
                        tiktokUrl: '',
                      }),
                      whatsappNumber: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4CEC4]"
              />
              <input
                type="text"
                placeholder="Business Location"
                value={cmsSettings.contact_info?.address || ''}
                onChange={(e) =>
                  setCmsSettings((s) => ({
                    ...s,
                    contact_info: {
                      ...(s.contact_info || {
                        email: '',
                        phone: '',
                        whatsappNumber: '',
                        instagramUrl: '',
                        twitterUrl: '',
                        tiktokUrl: '',
                      }),
                      address: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4CEC4]"
              />
              <button
                type="button"
                onClick={() =>
                  handleSaveSetting(
                    'contact_info',
                    (cmsSettings.contact_info || {}) as Record<string, unknown>
                  )
                }
                className="px-4 py-2 bg-[#111111] text-white font-semibold"
              >
                Save Contact Info
              </button>
            </div>

            <div className="bg-white border border-[#E5E0D8] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#111111]">About Us Brand Copy</h2>
              <textarea
                rows={4}
                value={cmsSettings.about_content?.intro || ''}
                onChange={(e) =>
                  setCmsSettings((s) => ({
                    ...s,
                    about_content: {
                      ...(s.about_content || {
                        vision: '',
                        mission: '',
                        values: [],
                      }),
                      intro: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4CEC4]"
              />
              <button
                type="button"
                onClick={() =>
                  handleSaveSetting(
                    'about_content',
                    (cmsSettings.about_content || {}) as Record<string, unknown>
                  )
                }
                className="px-4 py-2 bg-[#111111] text-white font-semibold"
              >
                Save About Copy
              </button>
            </div>
          </div>
        )}

        {/* 8. AUDIT & INQUIRIES */}
        {tab === 'audit' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="bg-white border border-[#E5E0D8] p-5">
              <h2 className="text-sm font-semibold text-[#111111] mb-3">
                Administrative Audit Trail
              </h2>
              <div className="divide-y divide-[#EFECE6] max-h-96 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex justify-between gap-3">
                    <div>
                      <p className="font-mono font-semibold text-[#111111]">{log.action}</p>
                      <p className="text-[#6E675F]">
                        {log.actorEmail} · {log.entityType} #{log.entityId}
                      </p>
                    </div>
                    <span className="font-mono text-[#736D65] shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E5E0D8] p-5">
              <h2 className="text-sm font-semibold text-[#111111] mb-3">
                Customer Contact Submissions
              </h2>
              <div className="divide-y divide-[#EFECE6] max-h-96 overflow-y-auto">
                {contactInquiries.map((inq) => (
                  <div key={inq.id} className="py-3 space-y-1">
                    <p className="font-semibold text-[#111111]">
                      {inq.subject} · {inq.name}
                    </p>
                    <p className="text-[#6E675F]">{inq.email}</p>
                    <p className="text-[#524E49]">{inq.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Product Create / Edit Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/60 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-[#E5E0D8] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8]">
              <h2 className="font-display text-2xl font-semibold">
                {editingProductId ? 'Edit Product' : 'Create New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D4CEC4]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Base SKU *</label>
                  <input
                    type="text"
                    required
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-[#D4CEC4] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Category *</label>
                  <select
                    value={pCategoryId}
                    onChange={(e) => setPCategoryId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-[#D4CEC4] bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Brand / Line</label>
                  <input
                    type="text"
                    value={pBrand}
                    onChange={(e) => setPBrand(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D4CEC4]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Price (NGN ₦) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={pPriceNgn}
                    onChange={(e) => setPPriceNgn(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D4CEC4] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Compare-at Price (NGN ₦)</label>
                  <input
                    type="number"
                    min="1"
                    value={pCompareNgn}
                    onChange={(e) => setPCompareNgn(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D4CEC4] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Product Image (Upload or URL) *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={pImageUrl}
                    onChange={(e) => setPImageUrl(e.target.value)}
                    className="flex-1 px-3 py-2 border border-[#D4CEC4]"
                  />
                  <label className="px-3 py-2 border border-[#111111] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload File'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Short Description</label>
                <input
                  type="text"
                  value={pShortDesc}
                  onChange={(e) => setPShortDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4CEC4]"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Full Description</label>
                <textarea
                  rows={3}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4CEC4]"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                {[
                  ['Featured', pFeatured, setPFeatured],
                  ['Best Seller', pBestSeller, setPBestSeller],
                  ['New Arrival', pNewArrival, setPNewArrival],
                  ['Active in Store', pActive, setPActive],
                  ['Sample Demo Item', pIsDemo, setPIsDemo],
                ].map(([lbl, val, setter]) => (
                  <label key={lbl as string} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={val as boolean}
                      onChange={(e) =>
                        (setter as React.Dispatch<React.SetStateAction<boolean>>)(
                          e.target.checked
                        )
                      }
                      className="accent-[#111111]"
                    />
                    <span>{lbl as string}</span>
                  </label>
                ))}
              </div>

              <div className="pt-3 border-t border-[#E5E0D8] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Sizes, Colours &amp; Stock Variants</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPVariants((prev) => [
                        ...prev,
                        {
                          sku: `${pSku || 'MLP'}-${prev.length + 1}`,
                          size: 'M',
                          color: 'Black',
                          colorHex: '#111111',
                          stockQuantity: 5,
                          lowStockThreshold: 3,
                        },
                      ])
                    }
                    className="underline font-medium"
                  >
                    + Add Variant
                  </button>
                </div>

                {pVariants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-5 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Variant SKU"
                      value={v.sku}
                      onChange={(e) =>
                        setPVariants((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, sku: e.target.value.toUpperCase() } : x
                          )
                        )
                      }
                      className="px-2 py-1.5 border border-[#D4CEC4] font-mono"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Size"
                      value={v.size}
                      onChange={(e) =>
                        setPVariants((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, size: e.target.value } : x))
                        )
                      }
                      className="px-2 py-1.5 border border-[#D4CEC4]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Colour"
                      value={v.color}
                      onChange={(e) =>
                        setPVariants((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, color: e.target.value } : x))
                        )
                      }
                      className="px-2 py-1.5 border border-[#D4CEC4]"
                    />
                    <input
                      type="color"
                      value={v.colorHex}
                      onChange={(e) =>
                        setPVariants((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, colorHex: e.target.value } : x))
                        )
                      }
                      className="w-full h-8 border border-[#D4CEC4]"
                    />
                    <input
                      type="number"
                      required
                      min="0"
                      placeholder="Stock"
                      value={v.stockQuantity}
                      onChange={(e) =>
                        setPVariants((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, stockQuantity: Number(e.target.value) } : x
                          )
                        )
                      }
                      className="px-2 py-1.5 border border-[#D4CEC4] font-mono"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E0D8]">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-5 py-2 border border-[#D4CEC4]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-[#111111] text-white font-semibold uppercase tracking-wider"
                >
                  {editingProductId ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
