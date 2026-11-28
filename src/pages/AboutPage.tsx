import { useStore } from '../context/StoreContext';

export function AboutPage() {
  const { settings, navigate } = useStore();
  const about = settings.about_content;

  return (
    <main className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-16">
      <section className="max-w-3xl">
        <p className="text-xs uppercase tracking-[0.22em] text-[#9A7835] font-semibold">
          Our House &amp; Heritage
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#111111] leading-tight">
          Style That Speaks. Elegance That Lasts.
        </h1>
        <p className="mt-6 text-base text-[#524E49] leading-relaxed">
          {about?.intro ||
            'Founded with a singular vision to bridge timeless craftsmanship and accessible luxury, Mimlaposh Collection curates refined footwear, leather goods, and contemporary apparel for discerning women and men across Nigeria, West Africa, and the global diaspora.'}
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-[#E5E0D8]">
        <div className="p-8 bg-[#FAF9F6] border border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-[0.16em] text-[#9A7835] font-semibold">
            Brand Vision
          </p>
          <p className="mt-3 font-display text-2xl font-semibold text-[#111111] leading-snug">
            {about?.vision ||
              'To become Africa’s most trusted affordable luxury fashion house, celebrated globally for enduring quality, sculptural silhouettes, and effortless confidence.'}
          </p>
        </div>
        <div className="p-8 bg-[#FAF9F6] border border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-[0.16em] text-[#9A7835] font-semibold">
            Brand Mission
          </p>
          <p className="mt-3 font-display text-2xl font-semibold text-[#111111] leading-snug">
            {about?.mission ||
              'To deliver meticulously sourced clothing, shoes, handbags, and accessories at transparent prices, backed by seamless checkout and attentive concierge care.'}
          </p>
        </div>
      </section>

      <section className="pt-8 border-t border-[#E5E0D8]">
        <h2 className="font-display text-3xl font-semibold text-[#111111]">
          Core Values &amp; Commitment
        </h2>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {(about?.values || [
            'Uncompromising Craftsmanship',
            'Accessible Luxury & Honest Pricing',
            'Confidence Through Timeless Style',
            'Customer-First Concierge Service',
          ]).map((val, idx) => (
            <div key={val} className="p-6 border border-[#E5E0D8] bg-white">
              <span className="font-mono text-xs text-[#9A7835]">0{idx + 1}.</span>
              <h3 className="mt-2 text-base font-semibold text-[#111111]">{val}</h3>
              <p className="mt-2 text-xs text-[#6E675F] leading-relaxed">
                Every order undergoes multi-point quality verification before leaving our Lagos dispatch studio.
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="p-8 sm:p-12 bg-[#111111] text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-3xl font-semibold">Experience the Collection</h2>
          <p className="mt-1 text-sm text-[#B5AEA4]">
            Explore our latest shoes, structured bags, and tailored apparel.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-7 py-3.5 bg-[#C5A059] text-[#111111] text-xs font-semibold uppercase tracking-[0.16em] whitespace-nowrap"
        >
          Shop Collection
        </button>
      </section>
    </main>
  );
}
