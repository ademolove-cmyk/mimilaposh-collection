import { Minus, Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { ProductVisual } from '../components/ProductVisual';
import { useStore } from '../context/StoreContext';

export function CartPage() {
  const {
    cart,
    updateCartItem,
    removeCartItem,
    applyCoupon,
    formatPrice,
    navigate,
    settings,
  } = useStore();

  const [couponInput, setCouponInput] = useState(cart.couponCode || '');
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const netSubtotal = Math.max(0, cart.subtotalKobo - cart.discountKobo);
  const freeThreshold = settings.shipping_config?.freeShippingThresholdKobo ?? 15000000;
  const lagosFee = settings.shipping_config?.lagosFeeKobo ?? 350000;
  const estShipping = netSubtotal >= freeThreshold || netSubtotal === 0 ? 0 : lagosFee;

  const handleCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyingCoupon(true);
    await applyCoupon(couponInput);
    setApplyingCoupon(false);
  };

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="font-display text-4xl font-semibold text-[#111111]">Shopping Bag</h1>
      <p className="mt-1 text-sm text-[#6E675F] tabular-nums">
        {cart.totalCount} item{cart.totalCount === 1 ? '' : 's'} reserved in your bag
      </p>

      {cart.items.length === 0 ? (
        <div className="mt-10 py-20 border border-[#E5E0D8] bg-[#FAF9F6] text-center">
          <p className="font-display text-2xl font-semibold">Your shopping bag is currently empty</p>
          <p className="mt-2 text-sm text-[#6E675F]">
            Explore our shoes, handbags, dresses, and tailored menswear.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-6 px-7 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em]"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 divide-y divide-[#E5E0D8] border-t border-b border-[#E5E0D8]">
            {cart.items.map((item) => (
              <div key={item.id} className="py-6 flex flex-col sm:flex-row gap-5">
                <div className="w-28 h-28 shrink-0 bg-[#F7F4EE] border border-[#E5E0D8]">
                  <ProductVisual src={item.imageUrl} alt={item.productName} />
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <a
                        href={`/product/${item.productSlug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product/${item.productSlug}`);
                        }}
                        className="text-base font-semibold text-[#111111] hover:text-[#9A7835]"
                      >
                        {item.productName}
                      </a>
                      <p className="mt-1 text-xs text-[#6E675F]">
                        SKU: <span className="font-mono">{item.sku}</span> · {item.size} · {item.color}
                      </p>
                      <p className="mt-1 text-xs text-[#736D65] tabular-nums">
                        Unit Price: {formatPrice(item.unitPriceKobo)}
                      </p>
                    </div>
                    <p className="text-base font-semibold tabular-nums text-[#111111]">
                      {formatPrice(item.lineTotalKobo)}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D4CEC4]">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={item.quantity <= 1}
                        onClick={() =>
                          updateCartItem(item.id, { quantity: item.quantity - 1 })
                        }
                        className="w-9 h-9 flex items-center justify-center disabled:opacity-30"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-10 text-center text-xs font-mono tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={item.quantity >= item.stockQuantity}
                        onClick={() =>
                          updateCartItem(item.id, { quantity: item.quantity + 1 })
                        }
                        className="w-9 h-9 flex items-center justify-center disabled:opacity-30"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-xs text-[#736D65] hover:text-[#B91C1C] inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <aside className="lg:col-span-4 bg-[#FAF9F6] border border-[#E5E0D8] p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#111111]">
              Order Summary
            </h2>

            <form onSubmit={handleCouponSubmit} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Discount code (e.g. MIMLA10)"
                className="flex-1 px-3 py-2 border border-[#D4CEC4] bg-white text-xs font-mono uppercase"
              />
              <button
                type="submit"
                disabled={applyingCoupon}
                className="px-4 py-2 border border-[#111111] text-xs font-semibold uppercase tracking-wider hover:bg-[#111111] hover:text-white transition-colors"
              >
                Apply
              </button>
            </form>

            {cart.couponCode && (
              <div className="flex items-center justify-between text-xs text-[#15803D]">
                <span>Code {cart.couponCode} active</span>
                <button
                  type="button"
                  onClick={() => {
                    setCouponInput('');
                    applyCoupon('');
                  }}
                  className="underline text-[#736D65]"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="space-y-2.5 pt-2 border-t border-[#E5E0D8] text-sm">
              <div className="flex justify-between">
                <span className="text-[#524E49]">Subtotal</span>
                <span className="tabular-nums font-medium">{formatPrice(cart.subtotalKobo)}</span>
              </div>
              {cart.discountKobo > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatPrice(cart.discountKobo)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#524E49]">Estimated Delivery (Lagos)</span>
                <span className="tabular-nums font-medium">
                  {estShipping === 0 ? 'Complimentary' : formatPrice(estShipping)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E5E0D8] text-base font-semibold">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatPrice(netSubtotal + estShipping)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#2B2B2B]"
            >
              Proceed to Checkout
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
