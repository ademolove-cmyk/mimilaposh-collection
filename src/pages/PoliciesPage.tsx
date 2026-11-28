import { useState } from 'react';

type PolicyType = 'privacy' | 'terms' | 'shipping' | 'returns' | 'faq';

const FAQS = [
  {
    q: 'How long does delivery take within Nigeria and internationally?',
    a: 'Lagos and Abuja express deliveries arrive within 1–2 business days. Interstate Nigerian deliveries take 2–4 business days. West African and global DHL Express shipments arrive within 4–7 business days.',
  },
  {
    q: 'Which payment methods are accepted?',
    a: 'We process secure NGN and international card, bank transfer, and USSD transactions through Paystack and Flutterwave. All payment confirmations are verified directly on our server.',
  },
  {
    q: 'Can I exchange shoes or clothing if the fit is not right?',
    a: 'Yes. Unworn items with original Mimlaposh tags, dust bags, and boxes may be exchanged or returned within 7 days of delivery.',
  },
  {
    q: 'How do I track my order after checkout?',
    a: 'Use the Track Order page in the navigation bar with your order reference (e.g. MLP-2026-XXXXXX) to follow real-time dispatch milestones.',
  },
];

export function PoliciesPage({ type }: { type: PolicyType }) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  if (type === 'faq') {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
            Client Assistance
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[#111111]">
            Frequently Asked Questions
          </h1>
        </div>

        <div className="divide-y divide-[#E5E0D8] border-t border-b border-[#E5E0D8]">
          {FAQS.map((item, idx) => (
            <div key={item.q} className="py-4">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full text-left flex items-center justify-between gap-4 font-medium text-[#111111]"
              >
                <span>{item.q}</span>
                <span className="font-mono text-lg text-[#9A7835]">
                  {openFaq === idx ? '−' : '+'}
                </span>
              </button>
              {openFaq === idx && (
                <p className="mt-2.5 text-sm text-[#524E49] leading-relaxed">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </main>
    );
  }

  const content: Record<Exclude<PolicyType, 'faq'>, { title: string; sections: Array<{ h: string; p: string }> }> = {
    privacy: {
      title: 'Privacy Policy (Nigeria Data Protection Act Compliant)',
      sections: [
        {
          h: '1. Data Collection & Purpose',
          p: 'Mimlaposh Collection collects only the personal data strictly necessary to process your orders, verify payments, arrange courier dispatch, and support your client account (name, email, telephone number, and delivery address).',
        },
        {
          h: '2. Payment Security',
          p: 'Card details and banking credentials are never stored on Mimlaposh servers. All payment transactions are handled over encrypted channels directly by Paystack and Flutterwave.',
        },
        {
          h: '3. Data Protection & Retention (NDPA)',
          p: 'In accordance with the Nigeria Data Protection Act (NDPA) and international privacy standards, you may request access to, correction of, or deletion of your personal profile data by contacting our concierge team.',
        },
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      sections: [
        {
          h: '1. Pricing & Currency',
          p: 'Canonical pricing is denominated in Nigerian Naira (NGN). Displayed USD and GBP conversions are provided for international convenience based on configured exchange rates.',
        },
        {
          h: '2. Order Acceptance & Inventory',
          p: 'All orders are subject to real-time stock verification. Orders are confirmed for dispatch only upon verified payment confirmation from Paystack or Flutterwave.',
        },
        {
          h: '3. Intellectual Property',
          p: 'All Mimlaposh Collection brand marks, photography, editorial copy, and designs remain the exclusive intellectual property of Mimlaposh Collection.',
        },
      ],
    },
    shipping: {
      title: 'Shipping & Delivery Policy',
      sections: [
        {
          h: '1. Lagos & Abuja Express',
          p: 'Orders confirmed before 1:00 PM WAT ship same-day or next business day. Complimentary delivery applies automatically on Nigerian orders above ₦150,000.',
        },
        {
          h: '2. Nationwide Nigeria & West Africa',
          p: 'Interstate deliveries arrive within 2–4 business days. West Africa regional courier shipments arrive within 4–6 business days.',
        },
        {
          h: '3. Global DHL Express',
          p: 'International orders to the UK, US, Europe, and Canada ship with full tracking within 4–7 business days. Local customs duties, where applicable, are borne by the recipient.',
        },
      ],
    },
    returns: {
      title: 'Returns & Refund Policy',
      sections: [
        {
          h: '1. 7-Day Return & Exchange Window',
          p: 'Items may be returned or exchanged for another size within 7 calendar days of delivery, provided they remain unworn, unwashed, and complete with all original tags and dust bags.',
        },
        {
          h: '2. Inspection & Refund Timeline',
          p: 'Once received at our Victoria Island quality desk, inspected refunds are processed within 3–5 business days back to the original payment method.',
        },
      ],
    },
  };

  const active = content[type];

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
          Mimlaposh Governance
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#111111]">
          {active.title}
        </h1>
      </div>

      <div className="space-y-6 pt-4 border-t border-[#E5E0D8]">
        {active.sections.map((s) => (
          <section key={s.h} className="space-y-2">
            <h2 className="text-base font-semibold text-[#111111]">{s.h}</h2>
            <p className="text-sm text-[#524E49] leading-relaxed">{s.p}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
