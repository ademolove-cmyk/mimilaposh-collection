import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductVisual } from './ProductVisual';

export function CartDrawer() {
  const {
    cart,
    isBagOpen,
    setIsBagOpen,
    updateCartItem,
    removeCartItem,
    formatPrice,
    navigate,
  } = useStore();

  if (!isBagOpen) return null;

  const netSubtotal = Math.max(0, cart.subtotalKobo - cart.discountKobo);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#111111]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <div
        className="fixed inset-0"
        onClick={() => setIsBagOpen(false)}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-md bg-[#FFFFFF] h-full flex flex-col border-l border-[#E5E0D8] shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#111111]" />
            <h2 className="font-display text-xl font-semibold text-[#111111]">
              Shopping Bag ({cart.totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsBagOpen(false)}
            aria-label="Close shopping bag"
            className="w-9 h-9 flex items-center justify-center text-[#524E49] hover:text-[#111111]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-[#EFECE6]">
          {cart.items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-2xl text-[#111111]">Your bag is empty</p>
              <p className="mt-2 text-sm text-[#6E675F]">
                Explore curated footwear, handbags, and tailored apparel.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsBagOpen(false);
                  navigate('/shop');
                }}
                className="mt-6 px-6 py-2.5 bg-[#111111] text-white text-xs font-medium uppercase tracking-[0.12em] hover:bg-[#2B2B2B]"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            cart.items.map((item) => (
              <div key={item.id} className="py-4 flex gap-4">
                <div className="w-20 h-20 shrink-0 bg-[#F7F4EE] border border-[#EAE6DF] overflow-hidden">
                  <ProductVisual src={item.imageUrl} alt={item.productName} />
                </div>
                <div className="flex-1 min-w-0">
                  <a
                    href={`/product/${item.productSlug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setIsBagOpen(false);
                      navigate(`/product/${item.productSlug}`);
                    }}
                    className="text-sm font-semibold text-[#111111] hover:text-[#9A7835] truncate block"
                  >
                    {item.productName}
                  </a>
                  <p className="mt-0.5 text-xs text-[#6E675F]">
                    {item.size} · {item.color}
                  </p>
                  <p className="mt-1 text-sm font-medium tabular-nums text-[#111111]">
                    {formatPrice(item.lineTotalKobo)}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#E5E0D8]">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={item.quantity <= 1}
                        onClick={() =>
                          updateCartItem(item.id, { quantity: item.quantity - 1 })
                        }
                        className="w-8 h-8 flex items-center justify-center text-[#111111] disabled:opacity-30"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={item.quantity >= item.stockQuantity}
                        onClick={() =>
                          updateCartItem(item.id, { quantity: item.quantity + 1 })
                        }
                        className="w-8 h-8 flex items-center justify-center text-[#111111] disabled:opacity-30"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      aria-label={`Remove ${item.productName}`}
                      className="text-xs text-[#736D65] hover:text-[#B91C1C] flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="border-t border-[#E5E0D8] p-6 bg-[#FAF9F6] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#524E49]">Subtotal</span>
              <span className="font-semibold tabular-nums text-[#111111]">
                {formatPrice(cart.subtotalKobo)}
              </span>
            </div>
            {cart.discountKobo > 0 && (
              <div className="flex items-center justify-between text-sm text-[#15803D]">
                <span>Discount ({cart.couponCode})</span>
                <span className="tabular-nums">-{formatPrice(cart.discountKobo)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-base font-semibold pt-2 border-t border-[#E5E0D8]">
              <span>Estimated Total</span>
              <span className="tabular-nums">{formatPrice(netSubtotal)}</span>
            </div>
            <p className="text-xs text-[#736D65]">
              Delivery charges calculated at checkout.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsBagOpen(false);
                  navigate('/cart');
                }}
                className="py-3 px-4 border border-[#111111] text-[#111111] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2EFEA]"
              >
                View Bag
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsBagOpen(false);
                  navigate('/checkout');
                }}
                className="py-3 px-4 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#2B2B2B]"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
