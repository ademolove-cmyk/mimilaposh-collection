import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent } from '../lib/currency';
import type { Product } from '../types/store';
import { ProductVisual } from './ProductVisual';

export function ProductCard({ product }: { product: Product }) {
  const {
    navigate,
    formatPrice,
    addToCart,
    wishlistIds,
    toggleWishlist,
    setQuickViewProduct,
  } = useStore();

  const primaryImage = product.images[0]?.url || '';
  const discountPct = calculateDiscountPercent(
    product.priceKobo,
    product.compareAtPriceKobo
  );
  const firstInStockVariant =
    product.variants.find((v) => v.stockQuantity > 0) || product.variants[0];
  const isOutOfStock = product.totalStock <= 0;
  const isWishlisted = wishlistIds.includes(product.id);

  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.color, v.colorHex])).entries()
  );

  return (
    <article className="group flex flex-col bg-[#FFFFFF] border border-[#EAE6DF] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(17,17,17,0.06)]">
      {/* Media Container (4:3 uniform aspect) */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F4EE]">
        <a
          href={`/product/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/product/${product.slug}`);
          }}
          className="block w-full h-full"
        >
          <ProductVisual
            src={primaryImage}
            alt={product.name}
            className="transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </a>

        {/* Single subtle text indicator (max 1 per card, zero pill spam) */}
        {(isOutOfStock || discountPct || product.isDemo) && (
          <div className="absolute top-3 left-3 bg-[#FFFFFF]/95 px-2.5 py-1 text-[11px] font-medium tracking-wider uppercase text-[#111111] border border-[#E5E0D8]">
            {isOutOfStock
              ? 'Out of Stock'
              : discountPct
              ? `Save ${discountPct}%`
              : 'Sample Catalog'}
          </div>
        )}

        {/* Quick Actions */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`w-9 h-9 flex items-center justify-center bg-[#FFFFFF]/95 border border-[#E5E0D8] transition-colors ${
              isWishlisted ? 'text-[#C5A059]' : 'text-[#111111] hover:text-[#C5A059]'
            }`}
          >
            <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-9 h-9 flex items-center justify-center bg-[#FFFFFF]/95 border border-[#E5E0D8] text-[#111111] hover:text-[#C5A059] transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Product Metadata & Actions */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-[#736D65]">
            <span className="truncate">{product.categoryName || product.brand}</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">
              {isOutOfStock ? 'Sold Out' : 'In Stock'}
            </span>
          </div>

          <h3 className="mt-1.5 font-sans text-[15px] font-semibold text-[#111111] leading-snug line-clamp-2">
            <a
              href={`/product/${product.slug}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/product/${product.slug}`);
              }}
              className="hover:text-[#9A7835] transition-colors"
            >
              {product.name}
            </a>
          </h3>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-[15px] font-semibold text-[#111111]">
                {formatPrice(product.priceKobo)}
              </span>
              {product.compareAtPriceKobo &&
                product.compareAtPriceKobo > product.priceKobo && (
                  <span className="text-xs text-[#8A8278] line-through">
                    {formatPrice(product.compareAtPriceKobo)}
                  </span>
                )}
            </div>

            {uniqueColors.length > 0 && (
              <div className="flex items-center gap-1" title="Available colours">
                {uniqueColors.slice(0, 4).map(([colorName, hex]) => (
                  <span
                    key={colorName}
                    aria-label={colorName}
                    style={{ backgroundColor: hex }}
                    className="w-3 h-3 rounded-full border border-[#D4CEC4]"
                  />
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock || !firstInStockVariant}
            onClick={() =>
              firstInStockVariant && addToCart(product.id, firstInStockVariant.id, 1)
            }
            className="mt-3.5 w-full py-2.5 px-4 flex items-center justify-center gap-2 bg-[#111111] text-white text-xs font-medium tracking-[0.1em] uppercase hover:bg-[#2B2B2B] transition-colors disabled:bg-[#D6D1C9] disabled:text-[#736D65] disabled:cursor-not-allowed whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{isOutOfStock ? 'Unavailable' : 'Add to Bag'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
