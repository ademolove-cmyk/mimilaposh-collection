import { Filter, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';

export function ShopPage() {
  const { currentPath, categories, apiFetch, navigate } = useStore();

  const searchParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [size, setSize] = useState('all');
  const [color, setColor] = useState('all');
  const [brand, setBrand] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStock, setInStock] = useState(false);
  const [newArrivals, setNewArrivals] = useState(searchParams.get('newArrivals') === 'true');
  const [bestSellers, setBestSellers] = useState(searchParams.get('bestSellers') === 'true');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [facets, setFacets] = useState<{
    sizes: string[];
    colors: string[];
    brands: string[];
  }>({ sizes: [], colors: [], brands: [] });
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync URL query params when path changes externally
  useEffect(() => {
    const sp = new URLSearchParams(currentPath.split('?')[1] || '');
    setCategory(sp.get('category') || 'all');
    setQ(sp.get('q') || '');
    setNewArrivals(sp.get('newArrivals') === 'true');
    setBestSellers(sp.get('bestSellers') === 'true');
    setPage(1);
  }, [currentPath]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'all') params.set('category', category);
    if (q.trim()) params.set('q', q.trim());
    if (size !== 'all') params.set('size', size);
    if (color !== 'all') params.set('color', color);
    if (brand !== 'all') params.set('brand', brand);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (inStock) params.set('inStock', 'true');
    if (newArrivals) params.set('newArrivals', 'true');
    if (bestSellers) params.set('bestSellers', 'true');
    params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '9');

    apiFetch<{
      items: Product[];
      total: number;
      totalPages: number;
      facets: { sizes: string[]; colors: string[]; brands: string[] };
    }>(`/api/products?${params.toString()}`)
      .then((res) => {
        if (!cancelled) {
          setProducts(res.items || []);
          setTotal(res.total || 0);
          setTotalPages(res.totalPages || 1);
          setFacets(res.facets || { sizes: [], colors: [], brands: [] });
        }
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    apiFetch,
    bestSellers,
    brand,
    category,
    color,
    inStock,
    maxPrice,
    minPrice,
    newArrivals,
    page,
    q,
    size,
    sort,
  ]);

  const resetFilters = () => {
    setCategory('all');
    setQ('');
    setSize('all');
    setColor('all');
    setBrand('all');
    setMinPrice('');
    setMaxPrice('');
    setInStock(false);
    setNewArrivals(false);
    setBestSellers(false);
    setSort('newest');
    setPage(1);
    navigate('/shop');
  };

  const FilterPanel = (
    <div className="space-y-6 text-sm">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111] mb-3">
          Categories
        </h3>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setPage(1);
            }}
            className={`block w-full text-left py-1.5 text-xs ${
              category === 'all' ? 'font-semibold text-[#111111] underline decoration-[#C5A059]' : 'text-[#524E49] hover:text-[#111111]'
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.slug);
                setPage(1);
              }}
              className={`block w-full text-left py-1.5 text-xs ${
                category === c.slug
                  ? 'font-semibold text-[#111111] underline decoration-[#C5A059]'
                  : 'text-[#524E49] hover:text-[#111111]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-4 border-t border-[#E5E0D8]">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111] mb-3">
          Collections &amp; Stock
        </h3>
        <div className="space-y-2 text-xs text-[#524E49]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => {
                setInStock(e.target.checked);
                setPage(1);
              }}
              className="accent-[#111111]"
            />
            <span>In Stock Only</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={newArrivals}
              onChange={(e) => {
                setNewArrivals(e.target.checked);
                setPage(1);
              }}
              className="accent-[#111111]"
            />
            <span>New Arrivals</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={bestSellers}
              onChange={(e) => {
                setBestSellers(e.target.checked);
                setPage(1);
              }}
              className="accent-[#111111]"
            />
            <span>Best Sellers</span>
          </label>
        </div>
      </div>

      <div className="pt-4 border-t border-[#E5E0D8]">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111] mb-3">
          Price Range (NGN)
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min ₦"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 border border-[#D4CEC4] text-xs tabular-nums"
          />
          <input
            type="number"
            min="0"
            placeholder="Max ₦"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 border border-[#D4CEC4] text-xs tabular-nums"
          />
        </div>
      </div>

      {facets.sizes.length > 0 && (
        <div className="pt-4 border-t border-[#E5E0D8]">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111] mb-3">
            Size
          </h3>
          <select
            value={size}
            onChange={(e) => {
              setSize(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 border border-[#D4CEC4] text-xs bg-white"
          >
            <option value="all">All Sizes</option>
            {facets.sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      {facets.colors.length > 0 && (
        <div className="pt-4 border-t border-[#E5E0D8]">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111] mb-3">
            Colour
          </h3>
          <select
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 border border-[#D4CEC4] text-xs bg-white"
          >
            <option value="all">All Colours</option>
            {facets.colors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {facets.brands.length > 0 && (
        <div className="pt-4 border-t border-[#E5E0D8]">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111] mb-3">
            House / Line
          </h3>
          <select
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 border border-[#D4CEC4] text-xs bg-white"
          >
            <option value="all">All Lines</option>
            {facets.brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="button"
        onClick={resetFilters}
        className="w-full py-2 px-3 border border-[#D4CEC4] text-xs font-medium text-[#524E49] hover:border-[#111111] hover:text-[#111111]"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="pb-8 border-b border-[#E5E0D8] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
            Mimlaposh Catalogue
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#111111]">
            Shop All Collections
          </h1>
          <p className="mt-1.5 text-xs text-[#6E675F] tabular-nums">
            {total} curated piece{total === 1 ? '' : 's'} · Sample demonstration inventory is clearly labeled
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#736D65] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search catalog..."
              className="w-full pl-9 pr-3 py-2 border border-[#D4CEC4] text-xs bg-white focus:border-[#C5A059] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden px-3.5 py-2 border border-[#D4CEC4] text-xs font-medium flex items-center gap-1.5"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filters</span>
          </button>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-[#D4CEC4] text-xs bg-white font-medium"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="best_selling">Best Selling</option>
            <option value="popular">Most Popular</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden lg:block lg:col-span-3">{FilterPanel}</aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-[360px] bg-[#FAF9F6] border border-[#EAE6DF] animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="py-20 text-center border border-[#E5E0D8] bg-[#FAF9F6] px-6">
              <h2 className="font-display text-2xl font-semibold text-[#111111]">
                No pieces match your current filters
              </h2>
              <p className="mt-2 text-sm text-[#6E675F]">
                Try broadening your price range, size, or category selection.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 px-6 py-2.5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.12em]"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 border border-[#D4CEC4] text-xs font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="px-3 text-xs font-mono tabular-nums text-[#524E49]">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-4 py-2 border border-[#D4CEC4] text-xs font-medium disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-start bg-[#111111]/50">
          <div className="w-80 max-w-full bg-white h-full p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E5E0D8]">
              <h2 className="font-display text-xl font-semibold">Refine Selection</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}
    </main>
  );
}
