import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { navigate, settings, apiFetch, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const contact = settings.contact_info;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      showToast(res.message, 'success');
      setEmail('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Subscription failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#111111] text-[#EFECE6] border-t border-[#262420]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div>
          <span className="font-display text-2xl font-semibold tracking-[0.14em] text-white">
            MIMLAPOSH
          </span>
          <p className="mt-3 text-sm text-[#B5AEA4] leading-relaxed">
            Style That Speaks. Elegance That Lasts. Curated affordable luxury footwear, leather goods, and contemporary fashion crafted for Nigeria, West Africa, and global clients.
          </p>
          <p className="mt-4 text-xs text-[#8E877E]">
            {contact?.address || 'Victoria Island Atelier, Lagos, Nigeria'}
          </p>
        </div>

        <div>
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#C5A059] mb-4">
            Collections
          </h3>
          <ul className="space-y-2.5 text-sm text-[#D6D0C7]">
            <li>
              <a href="/shop?category=womens-shoes" onClick={(e) => { e.preventDefault(); navigate('/shop?category=womens-shoes'); }} className="hover:text-white transition-colors">
                Women&apos;s Shoes
              </a>
            </li>
            <li>
              <a href="/shop?category=mens-shoes" onClick={(e) => { e.preventDefault(); navigate('/shop?category=mens-shoes'); }} className="hover:text-white transition-colors">
                Men&apos;s Shoes
              </a>
            </li>
            <li>
              <a href="/shop?category=handbags" onClick={(e) => { e.preventDefault(); navigate('/shop?category=handbags'); }} className="hover:text-white transition-colors">
                Handbags &amp; Backpacks
              </a>
            </li>
            <li>
              <a href="/shop?category=dresses" onClick={(e) => { e.preventDefault(); navigate('/shop?category=dresses'); }} className="hover:text-white transition-colors">
                Dresses &amp; Tailoring
              </a>
            </li>
            <li>
              <a href="/shop?category=belts" onClick={(e) => { e.preventDefault(); navigate('/shop?category=belts'); }} className="hover:text-white transition-colors">
                Belts, Wallets &amp; Accessories
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#C5A059] mb-4">
            Client Care &amp; Policies
          </h3>
          <ul className="space-y-2.5 text-sm text-[#D6D0C7]">
            <li>
              <a href="/track-order" onClick={(e) => { e.preventDefault(); navigate('/track-order'); }} className="hover:text-white transition-colors">
                Track Your Order
              </a>
            </li>
            <li>
              <a href="/size-guide" onClick={(e) => { e.preventDefault(); navigate('/size-guide'); }} className="hover:text-white transition-colors">
                International Size Guide
              </a>
            </li>
            <li>
              <a href="/shipping-policy" onClick={(e) => { e.preventDefault(); navigate('/shipping-policy'); }} className="hover:text-white transition-colors">
                Shipping &amp; Delivery Policy
              </a>
            </li>
            <li>
              <a href="/returns-policy" onClick={(e) => { e.preventDefault(); navigate('/returns-policy'); }} className="hover:text-white transition-colors">
                Returns &amp; Refunds
              </a>
            </li>
            <li>
              <a href="/faq" onClick={(e) => { e.preventDefault(); navigate('/faq'); }} className="hover:text-white transition-colors">
                Frequently Asked Questions
              </a>
            </li>
            <li>
              <a href="/privacy-policy" onClick={(e) => { e.preventDefault(); navigate('/privacy-policy'); }} className="hover:text-white transition-colors">
                Privacy Policy (NDPA)
              </a>
            </li>
            <li>
              <a href="/terms" onClick={(e) => { e.preventDefault(); navigate('/terms'); }} className="hover:text-white transition-colors">
                Terms &amp; Conditions
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#C5A059] mb-4">
            Private Atelier Dispatch
          </h3>
          <p className="text-sm text-[#B5AEA4] mb-4">
            Receive early invitations to seasonal drops and private client privileges.
          </p>
          <form onSubmit={handleSubscribe} className="flex flex-col gap-2.5">
            <label htmlFor="footer-newsletter" className="sr-only">
              Email address
            </label>
            <input
              id="footer-newsletter"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full px-3.5 py-2.5 bg-[#1C1B19] border border-[#33302B] text-sm text-white placeholder-[#7D776E] focus:border-[#C5A059] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#C5A059] text-[#111111] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#D4B16D] transition-colors disabled:opacity-50"
            >
              {submitting ? 'Joining...' : 'Subscribe'}
            </button>
          </form>
          <div className="mt-5 flex items-center gap-4 text-xs text-[#9E978D]">
            <a href={contact?.instagramUrl || '#'} target="_blank" rel="noreferrer" className="hover:text-white">
              Instagram
            </a>
            <span aria-hidden="true">·</span>
            <a href={contact?.twitterUrl || '#'} target="_blank" rel="noreferrer" className="hover:text-white">
              X / Twitter
            </a>
            <span aria-hidden="true">·</span>
            <a href={contact?.tiktokUrl || '#'} target="_blank" rel="noreferrer" className="hover:text-white">
              TikTok
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-[#262420] py-5 px-4 sm:px-6 lg:px-8 max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8E877E]">
        <p>© {new Date().getFullYear()} Mimlaposh Collection. All rights reserved.</p>
        <p>Verified Payments via Paystack &amp; Flutterwave · NGN / USD / GBP</p>
      </div>
    </footer>
  );
}
