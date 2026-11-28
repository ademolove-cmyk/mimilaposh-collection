import { Check, Heart, Minus, Plus, ShieldCheck, Star, Truck } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import { ProductVisual } from '../components/ProductVisual';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent } from '../lib/currency';
import type { Product } from '../types/store';

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    apiFetch,
    formatPrice,
    addToCart,
    navigate,
    wishlistIds,
    toggleWishlist,
    user,
    showToast,
  } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [activeInfoTab, setActiveInfoTab] = useState<'specs' | 'delivery' | 'returns'>('specs');

  // Review form
  const [authorName, setAuthorName] = useState(user?.fullName || '');
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<Product>(`/api/products/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (!cancelled) {
          setProduct(data);
          setActiveImgIdx(0);
          const firstAvail =
            data.variants.find((v) => v.stockQuantity > 0) || data.variants[0];
          setSelectedVariantId(firstAvail?.id ?? null);
          setQuantity(1);
          document.title = `${data.name} | Mimlaposh Collection`;
        }
      })
      .catch(() => {
        if (!cancelled) setProduct(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiFetch, slug]);

  // Inject Product Schema.org JSON-LD dynamically
  useEffect(() => {
    if (!product) return;
    const scriptId = 'mimlaposh-product-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.sku,
      description: product.shortDescription || product.description,
      brand: { '@type': 'Brand', name: product.brand },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'NGN',
        price: (product.priceKobo / 100).toFixed(2),
        availability:
          product.totalStock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    });
    return () => {
      scriptEl?.remove();
    };
  }, [product]);

  if (loading) {
    return (
      <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 aspect-[4/3] bg-[#FAF9F6] animate-pulse" />
          <div className="lg:col-span-5 h-96 bg-[#FAF9F6] animate-pulse" />
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="max-w-xl mx-auto px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-semibold">Piece Not Found</h1>
        <p className="mt-2 text-sm text-[#6E675F]">
          This item may have been archived or moved to a seasonal collection.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-6 px-6 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em]"
        >
          Return to Shop
        </button>
      </main>
    );
  }

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const unitPrice = product.priceKobo + (selectedVariant?.priceAdjustmentKobo || 0);
  const discountPct = calculateDiscountPercent(unitPrice, product.compareAtPriceKobo);
  const outOfStock = !selectedVariant || selectedVariant.stockQuantity <= 0;
  const isWishlisted = wishlistIds.includes(product.id);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const created = await apiFetch<NonNullable<Product['reviews']>[number]>(
        `/api/products/${encodeURIComponent(product.slug)}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            authorName: authorName.trim(),
            rating,
            title: reviewTitle.trim(),
            comment: reviewComment.trim(),
          }),
        }
      );
      setProduct((prev) =>
        prev
          ? {
              ...prev,
              reviews: [created, ...(prev.reviews || [])],
              reviewCount: (prev.reviewCount || 0) + 1,
            }
          : prev
      );
      setReviewTitle('');
      setReviewComment('');
      showToast('Thank you. Your review has been published.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to publish review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#736D65] mb-6 flex items-center gap-2">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="hover:text-[#111111]"
        >
          Home
        </a>
        <span>/</span>
        <a
          href={`/shop?category=${product.categorySlug || ''}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/shop?category=${product.categorySlug || ''}`);
          }}
          className="hover:text-[#111111]"
        >
          {product.categoryName || 'Collection'}
        </a>
        <span>/</span>
        <span className="text-[#111111] truncate">{product.name}</span>
      </nav>

      {/* Main Split: Sticky Gallery Left + Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-3">
          <div className="aspect-[4/3] w-full bg-[#F7F4EE] border border-[#E5E0D8] overflow-hidden">
            <ProductVisual
              src={product.images[activeImgIdx]?.url}
              alt={product.images[activeImgIdx]?.altText || product.name}
            />
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  className={`aspect-[4/3] border overflow-hidden ${
                    idx === activeImgIdx ? 'border-[#111111]' : 'border-[#E5E0D8] opacity-70 hover:opacity-100'
                  }`}
                >
                  <ProductVisual src={img.url} alt={img.altText || product.name} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#736D65]">
              <span>{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{selectedVariant?.sku || product.sku}</span>
              {product.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9A7835] font-semibold">Sample Demo Item</span>
                </>
              )}
            </div>

            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#111111] leading-tight">
              {product.name}
            </h1>

            <div className="mt-3 flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-semibold text-[#111111]">
                {formatPrice(unitPrice)}
              </span>
              {product.compareAtPriceKobo && product.compareAtPriceKobo > unitPrice && (
                <>
                  <span className="text-base text-[#8A8278] line-through">
                    {formatPrice(product.compareAtPriceKobo)}
                  </span>
                  {discountPct && (
                    <span className="text-xs font-semibold text-[#9A7835]">
                      Save {discountPct}%
                    </span>
                  )}
                </>
              )}
            </div>

            {product.reviewCount ? (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-[#524E49]">
                <Star className="w-3.5 h-3.5 text-[#C5A059] fill-[#C5A059]" />
                <span className="font-semibold tabular-nums">{product.averageRating}</span>
                <span>({product.reviewCount} reviews)</span>
              </div>
            ) : null}
          </div>

          <p className="text-sm text-[#524E49] leading-relaxed">{product.description}</p>

          {/* Variant Selector */}
          <div className="pt-4 border-t border-[#E5E0D8] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[#111111]">
                Select Size / Option
              </span>
              <button
                type="button"
                onClick={() => navigate('/size-guide')}
                className="text-[#736D65] underline hover:text-[#111111]"
              >
                Size Guide
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => {
                const active = v.id === selectedVariant?.id;
                const unavailable = v.stockQuantity <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={unavailable}
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setQuantity(1);
                    }}
                    className={`px-3.5 py-2 text-xs font-medium border flex items-center gap-2 transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#111111] border-[#D4CEC4] hover:border-[#111111]'
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <span
                      style={{ backgroundColor: v.colorHex }}
                      className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                    />
                    <span className={unavailable ? 'line-through' : ''}>
                      {v.size} · {v.color}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedVariant && (
              <p className="text-xs text-[#524E49] flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#15803D]" />
                <span>
                  {selectedVariant.stockQuantity > 0
                    ? `${selectedVariant.stockQuantity} unit(s) available for immediate dispatch`
                    : 'This variation is currently sold out'}
                </span>
              </p>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-[#D4CEC4] h-12">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-full flex items-center justify-center disabled:opacity-30"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={!selectedVariant || quantity >= selectedVariant.stockQuantity}
                  onClick={() =>
                    setQuantity((q) =>
                      selectedVariant ? Math.min(selectedVariant.stockQuantity, q + 1) : q
                    )
                  }
                  className="w-11 h-full flex items-center justify-center disabled:opacity-30"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() =>
                  selectedVariant && addToCart(product.id, selectedVariant.id, quantity)
                }
                className="flex-1 h-12 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#2B2B2B] transition-colors disabled:bg-[#D6D1C9] disabled:text-[#736D65]"
              >
                {outOfStock ? 'Out of Stock' : 'Add to Shopping Bag'}
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`w-12 h-12 border flex items-center justify-center transition-colors ${
                  isWishlisted
                    ? 'border-[#C5A059] text-[#C5A059]'
                    : 'border-[#D4CEC4] text-[#111111] hover:border-[#111111]'
                }`}
              >
                <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={async () => {
                if (!selectedVariant) return;
                const ok = await addToCart(product.id, selectedVariant.id, quantity);
                if (ok) navigate('/checkout');
              }}
              className="w-full h-11 border border-[#111111] text-[#111111] text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#FAF9F6] transition-colors disabled:opacity-40"
            >
              Buy Now — Express Checkout
            </button>
          </div>

          {/* Specifications, Delivery & Returns Accordion/Tabs */}
          <div className="pt-6 border-t border-[#E5E0D8]">
            <div className="flex gap-6 border-b border-[#E5E0D8] text-xs font-semibold uppercase tracking-wider">
              {(['specs', 'delivery', 'returns'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveInfoTab(tab)}
                  className={`pb-2.5 border-b-2 transition-colors ${
                    activeInfoTab === tab
                      ? 'border-[#111111] text-[#111111]'
                      : 'border-transparent text-[#736D65] hover:text-[#111111]'
                  }`}
                >
                  {tab === 'specs'
                    ? 'Specifications'
                    : tab === 'delivery'
                    ? 'Delivery'
                    : 'Return Policy'}
                </button>
              ))}
            </div>

            <div className="pt-4 text-xs text-[#524E49] leading-relaxed">
              {activeInfoTab === 'specs' && (
                <dl className="space-y-2">
                  {Object.entries(product.specifications || {}).map(([k, v]) => (
                    <div key={k} className="flex justify-between py-1 border-b border-[#F2EFEA]">
                      <dt className="text-[#736D65]">{k}</dt>
                      <dd className="font-medium text-[#111111] text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {activeInfoTab === 'delivery' && (
                <div className="space-y-2">
                  <p className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#9A7835]" />
                    <span>Lagos &amp; Abuja: 1–2 business days (Complimentary over ₦150,000).</span>
                  </p>
                  <p>Other Nigerian States: 2–4 business days via insured courier.</p>
                  <p>West Africa &amp; International: 4–7 business days via DHL Express.</p>
                </div>
              )}
              {activeInfoTab === 'returns' && (
                <div className="space-y-2">
                  <p className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#9A7835]" />
                    <span>7-Day Hassle-Free Return &amp; Size Exchange Guarantee.</span>
                  </p>
                  <p>
                    Pieces must remain unworn with original Mimlaposh tags, dust bag, and presentation box intact.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="mt-20 pt-12 border-t border-[#E5E0D8] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5">
          <h2 className="font-display text-3xl font-semibold text-[#111111]">
            Client Reviews
          </h2>
          <p className="mt-1.5 text-sm text-[#6E675F]">
            Share your fit and craftsmanship feedback on {product.name}.
          </p>

          <form onSubmit={handleReviewSubmit} className="mt-6 space-y-3.5 bg-[#FAF9F6] border border-[#E5E0D8] p-6">
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Your Name
              </label>
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Rating
              </label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
              >
                <option value={5}>5 Stars — Exceptional</option>
                <option value={4}>4 Stars — Very Good</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Fair</option>
                <option value={1}>1 Star — Needs Improvement</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Headline
              </label>
              <input
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Summary of your experience"
                className="w-full px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Review
              </label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Tell us about sizing, material quality, and delivery..."
                className="w-full px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submittingReview}
              className="px-5 py-2.5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.12em] disabled:opacity-50"
            >
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {!product.reviews || product.reviews.length === 0 ? (
            <p className="text-sm text-[#6E675F] py-6">
              Be the first client to review this piece.
            </p>
          ) : (
            product.reviews.map((rev) => (
              <div key={rev.id} className="border border-[#E5E0D8] p-5 bg-white">
                <div className="flex items-center justify-between text-xs text-[#736D65]">
                  <span className="font-semibold text-[#111111]">
                    {rev.authorName}
                    {rev.isVerifiedPurchase ? ' · Verified Buyer' : ''}
                  </span>
                  <span className="font-mono tabular-nums">
                    {'★'.repeat(rev.rating)}
                    {'☆'.repeat(5 - rev.rating)}
                  </span>
                </div>
                {rev.title && (
                  <h4 className="mt-2 text-sm font-semibold text-[#111111]">{rev.title}</h4>
                )}
                <p className="mt-1.5 text-sm text-[#524E49] leading-relaxed">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related Products */}
      {product.related && product.related.length > 0 && (
        <section className="mt-20 pt-12 border-t border-[#E5E0D8]">
          <h2 className="font-display text-3xl font-semibold text-[#111111] mb-8">
            Complete the Look
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {product.related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
