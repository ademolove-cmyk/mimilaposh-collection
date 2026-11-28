import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductVisual } from './ProductVisual';

export function QuickViewModal() {
  const {
    quickViewProduct,
    setQuickViewProduct,
    formatPrice,
    addToCart,
    navigate,
  } = useStore();
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (quickViewProduct) {
      const firstAvail =
        quickViewProduct.variants.find((v) => v.stockQuantity > 0) ||
        quickViewProduct.variants[0];
      setSelectedVariantId(firstAvail?.id ?? null);
      setQuantity(1);
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const selectedVariant =
    quickViewProduct.variants.find((v) => v.id === selectedVariantId) ||
    quickViewProduct.variants[0];
  const unitPrice =
    quickViewProduct.priceKobo + (selectedVariant?.priceAdjustmentKobo || 0);
  const outOfStock = !selectedVariant || selectedVariant.stockQuantity <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${quickViewProduct.name}`}
    >
      <div className="relative w-full max-w-3xl bg-[#FFFFFF] border border-[#E5E0D8] grid grid-cols-1 md:grid-cols-2 overflow-hidden shadow-2xl">
        <button
          type="button"
          onClick={() => setQuickViewProduct(null)}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-10 w-9 h-9 bg-white/90 border border-[#E5E0D8] flex items-center justify-center text-[#111111]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="aspect-[4/3] md:aspect-auto md:h-full bg-[#F7F4EE]">
          <ProductVisual
            src={quickViewProduct.images[0]?.url}
            alt={quickViewProduct.name}
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#736D65]">
              {quickViewProduct.categoryName || quickViewProduct.brand} · {quickViewProduct.sku}
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-semibold text-[#111111]">
              {quickViewProduct.name}
            </h2>
            <p className="mt-2 text-lg font-semibold tabular-nums text-[#111111]">
              {formatPrice(unitPrice)}
            </p>
            <p className="mt-3 text-sm text-[#524E49] leading-relaxed">
              {quickViewProduct.shortDescription}
            </p>

            <div className="mt-5">
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#524E49] mb-2">
                Select Size &amp; Colour
              </span>
              <div className="flex flex-wrap gap-2">
                {quickViewProduct.variants.map((v) => {
                  const active = v.id === selectedVariant?.id;
                  const disabled = v.stockQuantity <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQuantity(1);
                      }}
                      className={`px-3 py-1.5 text-xs border transition-colors ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-[#111111] border-[#D4CEC4] hover:border-[#111111]'
                      } disabled:opacity-40 disabled:line-through`}
                    >
                      {v.size} ({v.color})
                    </button>
                  );
                })}
              </div>
              {selectedVariant && (
                <p className="mt-2 text-xs text-[#6E675F]">
                  {selectedVariant.stockQuantity > 0
                    ? `${selectedVariant.stockQuantity} available in stock`
                    : 'Currently out of stock'}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              disabled={outOfStock}
              onClick={async () => {
                if (!selectedVariant) return;
                const ok = await addToCart(
                  quickViewProduct.id,
                  selectedVariant.id,
                  quantity
                );
                if (ok) setQuickViewProduct(null);
              }}
              className="w-full py-3 px-5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#2B2B2B] disabled:bg-[#D6D1C9] disabled:text-[#736D65]"
            >
              {outOfStock ? 'Out of Stock' : 'Add to Shopping Bag'}
            </button>
            <button
              type="button"
              onClick={() => {
                const slug = quickViewProduct.slug;
                setQuickViewProduct(null);
                navigate(`/product/${slug}`);
              }}
              className="w-full py-2.5 px-5 border border-[#D4CEC4] text-[#111111] text-xs font-medium uppercase tracking-[0.12em] hover:border-[#111111]"
            >
              View Full Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
