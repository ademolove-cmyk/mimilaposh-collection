import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { OrderRecord } from '../types/store';

export function PaymentVerifyPage() {
  const { currentPath, apiFetch, navigate, refreshCart, formatPrice } = useStore();
  const [status, setStatus] = useState<'verifying' | 'success' | 'failed'>('verifying');
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const sp = new URLSearchParams(currentPath.split('?')[1] || '');
    const gateway = sp.get('gateway') || 'paystack';
    const reference = sp.get('reference') || sp.get('tx_ref') || '';
    const transactionId = sp.get('transaction_id') || '';

    if (!reference) {
      setStatus('failed');
      setErrorMsg('No payment reference was found in the verification callback.');
      return;
    }

    const qs = new URLSearchParams({ gateway, reference });
    if (transactionId) qs.set('transaction_id', transactionId);

    apiFetch<{ order: OrderRecord; payment: { status: string } }>(
      `/api/payments/verify?${qs.toString()}`
    )
      .then(async (res) => {
        setOrder(res.order);
        if (res.payment.status === 'success') {
          setStatus('success');
          await refreshCart();
        } else {
          setStatus('failed');
          setErrorMsg(`Payment status: ${res.payment.status}.`);
        }
      })
      .catch((err: unknown) => {
        setStatus('failed');
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to verify payment.'
        );
      });
  }, [apiFetch, currentPath, refreshCart]);

  return (
    <main className="max-w-xl mx-auto px-4 py-20 text-center">
      {status === 'verifying' && (
        <div className="space-y-4">
          <Loader2 className="w-10 h-10 mx-auto animate-spin text-[#C5A059]" />
          <h1 className="font-display text-3xl font-semibold">Verifying Your Payment</h1>
          <p className="text-sm text-[#6E675F]">
            Confirming transaction authenticity directly with our payment gateway...
          </p>
        </div>
      )}

      {status === 'success' && order && (
        <div className="border border-[#E5E0D8] bg-[#FAF9F6] p-8 space-y-5 text-left">
          <div className="flex items-center gap-3 text-[#15803D]">
            <CheckCircle2 className="w-7 h-7" />
            <h1 className="font-display text-3xl font-semibold text-[#111111]">
              Payment Confirmed
            </h1>
          </div>
          <p className="text-sm text-[#524E49]">
            Thank you, {order.customerName}. Your order{' '}
            <span className="font-mono font-semibold text-[#111111]">
              {order.orderReference}
            </span>{' '}
            is now confirmed and being prepared for dispatch.
          </p>
          <div className="p-4 bg-white border border-[#E5E0D8] text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#6E675F]">Status</span>
              <span className="font-semibold">{order.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E675F]">Total Paid</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatPrice(order.totalKobo)}
              </span>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(`/track-order?ref=${encodeURIComponent(order.orderReference)}`)
              }
              className="px-6 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em]"
            >
              Track Order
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
      )}

      {status === 'failed' && (
        <div className="border border-[#FECACA] bg-[#FEF2F2] p-8 space-y-4">
          <AlertCircle className="w-8 h-8 mx-auto text-[#B91C1C]" />
          <h1 className="font-display text-3xl font-semibold text-[#111111]">
            Payment Not Confirmed
          </h1>
          <p className="text-sm text-[#7F1D1D]">{errorMsg}</p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="px-6 py-2.5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider"
            >
              Retry Checkout
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="px-6 py-2.5 border border-[#111111] text-xs font-semibold uppercase tracking-wider"
            >
              Contact Concierge
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
