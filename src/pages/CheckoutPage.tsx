import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { OrderRecord, ShippingAddress } from '../types/store';

const NIGERIA_STATES = [
  'Lagos', 'Abuja (FCT)', 'Ogun', 'Oyo', 'Rivers', 'Abia', 'Adamawa', 'Akwa Ibom',
  'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi',
  'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina',
  'Kebbi', 'Kogi', 'Kwara', 'Nasarawa', 'Niger', 'Ondo', 'Osun', 'Plateau',
  'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];

export function CheckoutPage() {
  const {
    cart,
    user,
    apiFetch,
    formatPrice,
    navigate,
    gateways,
    setIsAuthOpen,
    refreshCart,
    showToast,
  } = useStore();

  const [step, setStep] = useState<'details' | 'review' | 'pending_gateway'>('details');
  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingState, setShippingState] = useState('Lagos');
  const [shippingCountry, setShippingCountry] = useState('Nigeria');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [paymentGateway, setPaymentGateway] = useState<'paystack' | 'flutterwave'>('paystack');

  const [savedAddresses, setSavedAddresses] = useState<ShippingAddress[]>([]);
  const [totals, setTotals] = useState({
    subtotalKobo: cart.subtotalKobo,
    discountKobo: cart.discountKobo,
    shippingFeeKobo: 350000,
    totalKobo: cart.subtotalKobo,
  });
  const [submitting, setSubmitting] = useState(false);
  const [pendingResult, setPendingResult] = useState<{
    order: OrderRecord;
    message: string;
    reference: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(user.fullName || '');
      if (!email) setEmail(user.email || '');
      if (!phone) setPhone(user.phone || '');
      apiFetch<ShippingAddress[]>('/api/account/addresses')
        .then((rows) => {
          setSavedAddresses(rows);
          const def = rows.find((r) => r.isDefault) || rows[0];
          if (def && !shippingAddress) {
            setCustomerName(def.fullName);
            setPhone(def.phone);
            setShippingAddress(def.streetAddress);
            setShippingCity(def.city);
            setShippingState(def.state);
            setShippingCountry(def.country);
          }
        })
        .catch(() => {});
    }
  }, [apiFetch, user]);

  useEffect(() => {
    if (cart.items.length === 0) return;
    apiFetch<typeof totals>('/api/checkout/calculate', {
      method: 'POST',
      body: JSON.stringify({
        country: shippingCountry,
        state: shippingState,
        couponCode: cart.couponCode,
        items: cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      }),
    })
      .then((res) => setTotals(res))
      .catch(() => {});
  }, [apiFetch, cart.couponCode, cart.items, shippingCountry, shippingState]);

  if (cart.items.length === 0 && step !== 'pending_gateway') {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold">Your bag is empty</h1>
        <p className="mt-2 text-sm text-[#6E675F]">
          Add items to your shopping bag before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-6 px-7 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em]"
        >
          Return to Shop
        </button>
      </main>
    );
  }

  const handleReviewContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlaceOrder = async () => {
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        order: OrderRecord;
        paymentInit: {
          configured: boolean;
          gateway: 'paystack' | 'flutterwave';
          authorizationUrl?: string;
          reference: string;
          message?: string;
        };
      }>('/api/checkout/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          email,
          phone,
          shippingAddress,
          shippingCity,
          shippingState,
          shippingCountry,
          deliveryInstructions,
          couponCode: cart.couponCode,
          paymentGateway,
          cartSessionId: cart.sessionId,
          items: cart.items.map((i) => ({
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });

      if (res.paymentInit.configured && res.paymentInit.authorizationUrl) {
        window.location.href = res.paymentInit.authorizationUrl;
        return;
      }

      // Gateway secret key is not configured yet — honestly show Pending Payment status
      setPendingResult({
        order: res.order,
        reference: res.paymentInit.reference,
        message:
          res.paymentInit.message ||
          'Payment gateway API credentials are not configured yet on the server.',
      });
      setStep('pending_gateway');
      await refreshCart();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Checkout failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Progress Indicator */}
      <div className="mb-10 pb-6 border-b border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#111111]">
            Secure Checkout
          </h1>
          <p className="mt-1 text-xs text-[#6E675F] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#9A7835]" />
            <span>Server-verified pricing · Paystack &amp; Flutterwave encrypted payments</span>
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium">
          <span className={step === 'details' ? 'text-[#111111] font-semibold underline decoration-[#C5A059]' : 'text-[#736D65]'}>
            1. Delivery Details
          </span>
          <span className="text-[#C7C1B7]">/</span>
          <span className={step === 'review' ? 'text-[#111111] font-semibold underline decoration-[#C5A059]' : 'text-[#736D65]'}>
            2. Review &amp; Pay
          </span>
        </div>
      </div>

      {step === 'pending_gateway' && pendingResult ? (
        <div className="max-w-2xl mx-auto border border-[#E5E0D8] bg-[#FAF9F6] p-8 space-y-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-6 h-6 text-[#9A7835] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#111111]">
                Order Recorded — Payment Gateway Configuration Required
              </h2>
              <p className="mt-1 text-sm text-[#524E49]">
                Order <span className="font-mono font-semibold">{pendingResult.order.orderReference}</span> has been securely saved with status{' '}
                <strong>Order Received (Pending Payment)</strong>.
              </p>
            </div>
          </div>

          <div className="p-4 bg-white border border-[#E5E0D8] text-xs text-[#524E49] space-y-2">
            <p className="font-semibold text-[#111111]">Gateway Status:</p>
            <p>{pendingResult.message}</p>
            <p>
              To preserve payment integrity, Mimlaposh never marks orders as paid without live server-side verification from Paystack or Flutterwave.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(`/track-order?ref=${encodeURIComponent(pendingResult.order.orderReference)}`)
              }
              className="px-6 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em]"
            >
              Track Order {pendingResult.order.orderReference}
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-6 py-3 border border-[#D4CEC4] text-xs font-semibold uppercase tracking-[0.14em]"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7">
            {!user && (
              <div className="mb-6 p-4 bg-[#FAF9F6] border border-[#E5E0D8] flex items-center justify-between gap-4 text-xs">
                <span className="text-[#524E49]">
                  Checking out as guest. Have a Mimlaposh account?
                </span>
                <button
                  type="button"
                  onClick={() => setIsAuthOpen(true)}
                  className="font-semibold text-[#111111] underline whitespace-nowrap"
                >
                  Sign In
                </button>
              </div>
            )}

            {savedAddresses.length > 0 && step === 'details' && (
              <div className="mb-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#524E49] mb-2">
                  Saved Addresses
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setCustomerName(addr.fullName);
                        setPhone(addr.phone);
                        setShippingAddress(addr.streetAddress);
                        setShippingCity(addr.city);
                        setShippingState(addr.state);
                        setShippingCountry(addr.country);
                      }}
                      className="text-left p-3 border border-[#D4CEC4] hover:border-[#111111] text-xs bg-white"
                    >
                      <p className="font-semibold text-[#111111]">{addr.label} · {addr.fullName}</p>
                      <p className="text-[#6E675F] mt-0.5 truncate">
                        {addr.streetAddress}, {addr.city}, {addr.state}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 'details' ? (
              <form onSubmit={handleReviewContinue} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#524E49] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#524E49] mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#524E49] mb-1">
                      Phone Number (WhatsApp / Call) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#524E49] mb-1">
                      Country *
                    </label>
                    <select
                      value={shippingCountry}
                      onChange={(e) => setShippingCountry(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm bg-white"
                    >
                      <option value="Nigeria">Nigeria</option>
                      <option value="Ghana">Ghana (West Africa)</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="United States">United States</option>
                      <option value="Canada">Canada</option>
                      <option value="International">Other International Destination</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#524E49] mb-1">
                    Street Delivery Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="House number, street name, estate or landmark"
                    className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#524E49] mb-1">
                      City / Town *
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      placeholder="e.g. Lekki, Ikeja, Wuse II"
                      className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#524E49] mb-1">
                      State / Region *
                    </label>
                    {shippingCountry === 'Nigeria' ? (
                      <select
                        value={shippingState}
                        onChange={(e) => setShippingState(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm bg-white"
                      >
                        {NIGERIA_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={shippingState}
                        onChange={(e) => setShippingState(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#524E49] mb-1">
                    Delivery Instructions (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="Gate code, preferred delivery window, or recipient note"
                    className="w-full px-3.5 py-2 border border-[#D4CEC4] text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#2B2B2B]"
                >
                  Continue to Order Review
                </button>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="border border-[#E5E0D8] p-5 bg-[#FAF9F6] text-sm">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="font-semibold text-[#111111]">Delivery Destination</h2>
                    <button
                      type="button"
                      onClick={() => setStep('details')}
                      className="text-xs underline text-[#736D65] hover:text-[#111111]"
                    >
                      Edit
                    </button>
                  </div>
                  <p className="text-[#111111]">{customerName}</p>
                  <p className="text-[#524E49]">{email} · {phone}</p>
                  <p className="text-[#524E49] mt-1">
                    {shippingAddress}, {shippingCity}, {shippingState}, {shippingCountry}
                  </p>
                </div>

                <div className="space-y-3">
                  <h2 className="font-display text-2xl font-semibold text-[#111111]">
                    Select Payment Method
                  </h2>

                  <label
                    className={`flex items-start justify-between p-4 border cursor-pointer transition-colors ${
                      paymentGateway === 'paystack'
                        ? 'border-[#111111] bg-[#FAF9F6]'
                        : 'border-[#E5E0D8] bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="gateway"
                        checked={paymentGateway === 'paystack'}
                        onChange={() => setPaymentGateway('paystack')}
                        className="mt-1 accent-[#111111]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#111111]">
                          Paystack (Cards, Bank Transfer, USSD, Apple Pay)
                        </p>
                        <p className="text-xs text-[#6E675F] mt-0.5">
                          Instant Nigerian &amp; international Mastercard/Visa processing.
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[#736D65]">
                      {gateways.paystackConfigured ? 'Ready' : 'Key Required'}
                    </span>
                  </label>

                  <label
                    className={`flex items-start justify-between p-4 border cursor-pointer transition-colors ${
                      paymentGateway === 'flutterwave'
                        ? 'border-[#111111] bg-[#FAF9F6]'
                        : 'border-[#E5E0D8] bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="gateway"
                        checked={paymentGateway === 'flutterwave'}
                        onChange={() => setPaymentGateway('flutterwave')}
                        className="mt-1 accent-[#111111]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#111111]">
                          Flutterwave (Global Cards, Mobile Money, Bank)
                        </p>
                        <p className="text-xs text-[#6E675F] mt-0.5">
                          Seamless West African &amp; international multi-currency gateway.
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[#736D65]">
                      {gateways.flutterwaveConfigured ? 'Ready' : 'Key Required'}
                    </span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handlePlaceOrder}
                  className="w-full py-4 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#2B2B2B] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-[#C5A059]" />
                  <span>
                    {submitting
                      ? 'Preparing Secure Payment...'
                      : `Pay ${formatPrice(totals.totalKobo)} via ${
                          paymentGateway === 'paystack' ? 'Paystack' : 'Flutterwave'
                        }`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <aside className="lg:col-span-5 bg-[#FAF9F6] border border-[#E5E0D8] p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#111111]">
              Order Summary
            </h2>

            <div className="divide-y divide-[#E5E0D8] max-h-72 overflow-y-auto">
              {cart.items.map((item) => (
                <div key={item.id} className="py-3 flex justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#111111]">{item.productName}</p>
                    <p className="text-[#6E675F]">
                      {item.size} · {item.color} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-medium text-[#111111] shrink-0">
                    {formatPrice(item.lineTotalKobo)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#E5E0D8] space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#524E49]">Subtotal</span>
                <span className="tabular-nums">{formatPrice(totals.subtotalKobo)}</span>
              </div>
              {totals.discountKobo > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Discount ({cart.couponCode})</span>
                  <span className="tabular-nums">-{formatPrice(totals.discountKobo)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#524E49]">
                  Shipping ({shippingState}, {shippingCountry})
                </span>
                <span className="tabular-nums">
                  {totals.shippingFeeKobo === 0
                    ? 'Complimentary'
                    : formatPrice(totals.shippingFeeKobo)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E5E0D8] text-base font-semibold">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatPrice(totals.totalKobo)}</span>
              </div>
            </div>

            <div className="pt-2 text-xs text-[#6E675F] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
              <span>Prices are locked in NGN at checkout and verified on our server.</span>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
