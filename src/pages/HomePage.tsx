import { ArrowRight, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import { ProductVisual } from '../components/ProductVisual';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';

export function HomePage() {
  const { navigate, settings, categories, apiFetch } = useStore();
  const [activeTab, setActiveTab] = useState<'new' | 'best' | 'featured'>('featured');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const hero = settings.hero_banner;
  const promo = settings.promo_banner;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const param =
      activeTab === 'new'
        ? 'newArrivals=true'
        : activeTab === 'best'
        ? 'bestSellers=true'
        : 'featured=true';
    apiFetch<{ items: Product[] }>(`/api/products?${param}&limit=6`)
      .then((res) => {
        if (!cancelled) setProducts(res.items || []);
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
  }, [activeTab, apiFetch]);

  const testimonials = [
    {
      quote:
        'Before discovering Mimlaposh, finding structured calfskin handbags in Lagos without boutique markups took weeks. My Aurelia bag arrived in 24 hours with impeccable stitching.',
      author: 'Chidinma Nwosu',
      role: 'Creative Director, Victoria Island · Lagos',
    },
    {
      quote:
        'The Sovereign loafers hold their polish through twelve-hour client days in Abuja. Sizing was spot-on using their EU guide and checkout via Paystack was effortless.',
      author: 'Oluwaseun Balogun',
      role: 'Managing Partner, Maitama · Abuja',
    },
    {
      quote:
        'Ordered the Solenne silk midi dress from London for a destination wedding—DHL tracking updated at every milestone and the bias drape looked couture.',
      author: 'Zainab Bello',
      role: 'Architect · London, UK',
    },
  ];

  return (
    <main>
      {/* Section 1: Editorial Storefront Hero */}
      <section className="bg-[#FAF8F4] border-b border-[#E5E0D8]">
        <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 px-4 sm:px-8 lg:px-12 py-12 lg:py-20 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#9A7835] font-semibold">
              Lagos · West Africa · International
            </p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold leading-[1.06] text-[#111111] text-balance">
              {hero?.headline || 'Style That Speaks. Elegance That Lasts.'}
            </h1>
            <p className="mt-5 text-[15px] sm:text-base text-[#524E49] leading-relaxed max-w-lg">
              {hero?.subheadline ||
                'Curated footwear, architectural leather handbags, and refined tailoring crafted for modern elegance across Nigeria and beyond.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-7 py-3.5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#2A2A2A] transition-colors inline-flex items-center gap-2.5 whitespace-nowrap"
              >
                <span>{hero?.ctaLabel || 'Shop Now'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/shop?newArrivals=true')}
                className="px-6 py-3.5 border border-[#111111] text-[#111111] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#EFECE6] transition-colors whitespace-nowrap"
              >
                New Arrivals
              </button>
            </div>

            <div className="mt-10 pt-6 border-t border-[#E5E0D8] grid grid-cols-3 gap-4 text-xs text-[#524E49]">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#9A7835] shrink-0 mt-0.5" />
                <span>Verified Paystack &amp; Flutterwave</span>
              </div>
              <div className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-[#9A7835] shrink-0 mt-0.5" />
                <span>Same-Day Lagos Dispatch</span>
              </div>
              <div className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-[#9A7835] shrink-0 mt-0.5" />
                <span>7-Day Easy Returns</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[340px] lg:min-h-[580px] bg-[#EAE4D9]">
            <ProductVisual
              src={hero?.imageUrl || '/src/assets/images/hero_mimlaposh_campaign_1795868292065.jpg'}
              alt="Mimlaposh Collection campaign editorial"
              className="lg:h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Featured Categories & Curated Collections Grid */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E5E0D8]">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
              Curated Wardrobe
            </p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold text-[#111111]">
              Signature Pieces
            </h2>
          </div>

          {/* Interactive Collection Filter Tabs */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#F4F1EA] border border-[#E5E0D8] self-start">
            <button
              type="button"
              onClick={() => setActiveTab('featured')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'featured'
                  ? 'bg-[#FFFFFF] text-[#111111] shadow-xs'
                  : 'text-[#6E675F] hover:text-[#111111]'
              }`}
            >
              Featured
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('new')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'new'
                  ? 'bg-[#FFFFFF] text-[#111111] shadow-xs'
                  : 'text-[#6E675F] hover:text-[#111111]'
              }`}
            >
              New Arrivals
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('best')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'best'
                  ? 'bg-[#FFFFFF] text-[#111111] shadow-xs'
                  : 'text-[#6E675F] hover:text-[#111111]'
              }`}
            >
              Best Sellers
            </button>
          </div>
        </div>

        {/* Category Quick Bar */}
        {categories.length > 0 && (
          <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2">
            {categories.slice(0, 8).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/shop?category=${cat.slug}`)}
                className="px-3.5 py-2 text-xs font-medium text-[#524E49] bg-[#FAF9F6] border border-[#E5E0D8] hover:border-[#111111] hover:text-[#111111] transition-colors whitespace-nowrap shrink-0"
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* 3-Column Product Grid */}
        {loading ? (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[1, 2, 3].map((n) => (
              <div key={n} className="border border-[#EAE6DF] bg-[#FAF9F6] h-[380px] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-8 py-3 border border-[#111111] text-[#111111] text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#111111] hover:text-white transition-colors"
          >
            View All Collection Pieces
          </button>
        </div>
      </section>

      {/* Section 3: Promotional Atelier Privilege & Social Proof */}
      <section className="bg-[#FAF8F4] border-t border-[#E5E0D8] py-16 sm:py-20">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {promo?.active !== false && (
            <div className="bg-[#111111] text-white p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-[#2A2824]">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#C5A059] font-semibold">
                  {promo?.title || 'Seasonal Atelier Privilege'}
                </p>
                <h3 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-white">
                  {promo?.subtitle ||
                    'Enjoy 10% off your first curation with code MIMLA10 at checkout.'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-7 py-3.5 bg-[#C5A059] text-[#111111] text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#D4B16D] transition-colors whitespace-nowrap shrink-0"
              >
                Use Code {promo?.couponCode || 'MIMLA10'}
              </button>
            </div>
          )}

          <div>
            <div className="max-w-xl">
              <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
                Client Voices
              </p>
              <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold text-[#111111]">
                Trusted Across Lagos, Abuja &amp; London
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
              {testimonials.map((t) => (
                <blockquote
                  key={t.author}
                  className="bg-[#FFFFFF] border border-[#E5E0D8] p-6 flex flex-col justify-between"
                >
                  <p className="text-sm text-[#3F3B36] leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <footer className="mt-6 pt-4 border-t border-[#EFECE6]">
                    <p className="text-sm font-semibold text-[#111111]">{t.author}</p>
                    <p className="text-xs text-[#736D65]">{t.role}</p>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
