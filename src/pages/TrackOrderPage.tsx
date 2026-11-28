import { Check, Package, Search, XCircle } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { OrderItem } from '../types/store';

const PIPELINE_STAGES = [
  'Order Received',
  'Payment Confirmed',
  'Processing',
  'Dispatched',
  'Out for Delivery',
  'Delivered',
];

interface TrackedOrder {
  orderReference: string;
  status: string;
  paymentStatus: string;
  paymentGateway: string;
  subtotalKobo: number;
  discountKobo: number;
  shippingFeeKobo: number;
  totalKobo: number;
  shippingCity: string;
  shippingState: string;
  shippingCountry: string;
  customerName: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export function TrackOrderPage() {
  const { currentPath, apiFetch, formatPrice } = useStore();
  const initialRef = new URLSearchParams(currentPath.split('?')[1] || '').get('ref') || '';

  const [refInput, setRefInput] = useState(initialRef);
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchTracking = async (ref: string) => {
    const clean = ref.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await apiFetch<TrackedOrder>(
        `/api/orders/track/${encodeURIComponent(clean)}`
      );
      setTracked(data);
    } catch (err: unknown) {
      setTracked(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to locate that order reference.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialRef) {
      fetchTracking(initialRef);
    }
  }, [initialRef]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTracking(refInput);
  };

  const activeStageIndex = tracked
    ? PIPELINE_STAGES.indexOf(tracked.status)
    : -1;

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="text-center max-w-xl mx-auto">
        <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
          Real-Time Dispatch Status
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#111111]">
          Track Your Order
        </h1>
        <p className="mt-2 text-sm text-[#6E675F]">
          Enter your Mimlaposh order reference (for example, MLP-2026-A1B2C3) to inspect live fulfilment milestones.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex gap-2">
          <input
            type="text"
            required
            value={refInput}
            onChange={(e) => setRefInput(e.target.value.toUpperCase())}
            placeholder="MLP-2026-XXXXXX"
            className="flex-1 px-4 py-3 border border-[#D4CEC4] font-mono text-sm uppercase focus:border-[#C5A059] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em] flex items-center gap-2 hover:bg-[#2B2B2B]"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Checking...' : 'Track'}</span>
          </button>
        </form>
      </div>

      {errorMsg && (
        <div className="mt-8 p-4 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] text-center">
          {errorMsg}
        </div>
      )}

      {tracked && (
        <section className="mt-10 border border-[#E5E0D8] bg-[#FFFFFF] p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E5E0D8]">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#736D65]">Order Reference</p>
              <h2 className="font-mono text-xl font-semibold text-[#111111]">
                {tracked.orderReference}
              </h2>
              <p className="text-xs text-[#6E675F] mt-1">
                Destination: {tracked.shippingCity}, {tracked.shippingState}, {tracked.shippingCountry}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-[#736D65]">Current Status</p>
              <p className="text-base font-semibold text-[#111111]">{tracked.status}</p>
              <p className="text-xs text-[#6E675F] capitalize">
                Payment: {tracked.paymentStatus} ({tracked.paymentGateway})
              </p>
            </div>
          </div>

          {tracked.status === 'Cancelled' ? (
            <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-3 text-sm text-[#991B1B]">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>This order has been cancelled. Contact concierge if you require assistance.</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {PIPELINE_STAGES.map((stage, idx) => {
                const completed = idx <= activeStageIndex;
                return (
                  <div
                    key={stage}
                    className={`p-3 border text-center ${
                      completed
                        ? 'border-[#111111] bg-[#FAF8F4]'
                        : 'border-[#EAE6DF] bg-white opacity-55'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 mx-auto rounded-full flex items-center justify-center mb-2 ${
                        completed ? 'bg-[#111111] text-white' : 'bg-[#EFECE6] text-[#736D65]'
                      }`}
                    >
                      {completed ? <Check className="w-3.5 h-3.5" /> : <Package className="w-3 h-3" />}
                    </div>
                    <p className="text-[11px] font-medium text-[#111111] leading-tight">
                      {stage}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-4 border-t border-[#E5E0D8]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#524E49] mb-3">
              Itemized Receipt
            </h3>
            <div className="divide-y divide-[#EFECE6]">
              {tracked.items.map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between text-sm">
                  <div>
                    <p className="font-medium text-[#111111]">{item.productNameSnapshot}</p>
                    <p className="text-xs text-[#6E675F]">
                      {item.sizeSnapshot} · {item.colorSnapshot} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums">
                    {formatPrice(item.lineTotalKobo)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t border-[#E5E0D8] flex justify-between text-sm font-semibold">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatPrice(tracked.totalKobo)}</span>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
