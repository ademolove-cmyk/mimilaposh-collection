import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';

export function ContactPage() {
  const { settings, apiFetch, showToast, navigate } = useStore();
  const contact = settings.contact_info;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [submitting, setSubmitting] = useState(false);

  const whatsappDigits = (contact?.whatsappNumber || '2348000000000').replace(/\D/g, '');
  const whatsappUrl = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'Hello Mimlaposh Collection Concierge, I would like assistance with...'
  )}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message, website }),
      });
      showToast(res.message, 'success');
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="max-w-2xl">
        <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
          Client Concierge
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#111111]">
          Contact Us
        </h1>
        <p className="mt-3 text-sm text-[#524E49]">
          Questions about sizing, international shipping, bespoke styling, or order updates? Our client concierge responds within one business day.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div className="border border-[#E5E0D8] bg-[#FAF9F6] p-6 space-y-5 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#9A7835] mt-1 shrink-0" />
              <div>
                <p className="font-semibold text-[#111111]">Email Concierge</p>
                <p className="text-[#524E49]">
                  {contact?.email || 'concierge@mimlaposhcollection.com'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#9A7835] mt-1 shrink-0" />
              <div>
                <p className="font-semibold text-[#111111]">Telephone</p>
                <p className="text-[#524E49]">{contact?.phone || '+234 (0) 800 000 0000'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#9A7835] mt-1 shrink-0" />
              <div>
                <p className="font-semibold text-[#111111]">Atelier &amp; Dispatch Hub</p>
                <p className="text-[#524E49]">
                  {contact?.address || 'Victoria Island Atelier, Lagos, Nigeria'}
                </p>
              </div>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 px-4 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-2 hover:bg-[#2B2B2B]"
            >
              <MessageCircle className="w-4 h-4 text-[#C5A059]" />
              <span>Chat via WhatsApp Concierge</span>
            </a>
          </div>

          <div className="border border-[#E5E0D8] p-6 bg-white">
            <h2 className="font-display text-xl font-semibold text-[#111111]">
              Quick Answers
            </h2>
            <p className="mt-1 text-xs text-[#6E675F]">
              Looking for delivery timelines or return eligibility?
            </p>
            <button
              type="button"
              onClick={() => navigate('/faq')}
              className="mt-3 text-xs font-semibold underline text-[#111111]"
            >
              Read Frequently Asked Questions
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 border border-[#E5E0D8] bg-white p-6 sm:p-8 space-y-4"
        >
          <h2 className="font-display text-2xl font-semibold text-[#111111]">
            Send a Direct Message
          </h2>

          {/* Honeypot anti-spam trap */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="contact-website">Website</label>
            <input
              id="contact-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                Phone / WhatsApp
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Subject *
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Order inquiry, sizing, styling..."
                className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#524E49] mb-1">
              Message *
            </label>
            <textarea
              rows={5}
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-7 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#2B2B2B] disabled:opacity-50"
          >
            {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </main>
  );
}
