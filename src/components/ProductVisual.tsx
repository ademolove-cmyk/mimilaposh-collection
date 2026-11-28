import { useState } from 'react';

interface ProductVisualProps {
  src?: string;
  alt: string;
  className?: string;
}

function AtelierIllustration({ kind, alt }: { kind: string; alt: string }) {
  const renderGraphic = () => {
    switch (kind) {
      case 'sneakers':
        return (
          <svg viewBox="0 0 240 180" className="w-40 h-32 text-[#111111]" fill="none" aria-hidden="true">
            <path
              d="M34 118c18 0 32-10 46-24 10 14 26 20 46 20 18 0 38-8 56-8 14 0 24 8 24 18 0 8-6 14-18 14H40c-10 0-16-6-16-12 0-4 4-8 10-8z"
              stroke="currentColor"
              strokeWidth="2.2"
              fill="#FFFFFF"
            />
            <path d="M84 96l28-30 22 14-24 28" stroke="#C5A059" strokeWidth="2" />
            <path d="M36 132h166" stroke="#111111" strokeWidth="1.5" strokeDasharray="3 3" />
            <circle cx="170" cy="116" r="4" fill="#C5A059" />
          </svg>
        );
      case 'sandals':
        return (
          <svg viewBox="0 0 240 180" className="w-40 h-32 text-[#111111]" fill="none" aria-hidden="true">
            <path
              d="M42 126c40 6 112 6 156-2 10-2 16 4 16 10 0 8-12 12-28 12H58c-16 0-26-6-26-12 0-5 4-9 10-8z"
              fill="#FFFFFF"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <path d="M78 126c4-28 24-44 48-44s42 16 46 42" stroke="#C5A059" strokeWidth="3" />
            <path d="M96 126c4-18 16-28 30-28s26 10 28 28" stroke="currentColor" strokeWidth="2" />
          </svg>
        );
      case 'backpack':
        return (
          <svg viewBox="0 0 240 180" className="w-36 h-32 text-[#111111]" fill="none" aria-hidden="true">
            <rect x="66" y="42" width="108" height="114" rx="22" fill="#18181B" stroke="currentColor" strokeWidth="2.2" />
            <path d="M98 42V30c0-8 10-14 22-14s22 6 22 14v12" stroke="#C5A059" strokeWidth="2.4" />
            <rect x="84" y="96" width="72" height="44" rx="8" stroke="#C5A059" strokeWidth="1.8" />
            <line x1="84" y1="78" x2="156" y2="78" stroke="#F4EFE6" strokeWidth="1.5" />
          </svg>
        );
      case 'belt':
        return (
          <svg viewBox="0 0 240 180" className="w-40 h-32 text-[#111111]" fill="none" aria-hidden="true">
            <ellipse cx="122" cy="94" rx="68" ry="38" stroke="#3B2820" strokeWidth="14" />
            <ellipse cx="122" cy="94" rx="58" ry="29" stroke="#C5A059" strokeWidth="1.2" strokeDasharray="4 4" />
            <rect x="44" y="76" width="32" height="36" rx="4" fill="#F8F6F2" stroke="#C5A059" strokeWidth="3" />
            <line x1="56" y1="94" x2="72" y2="94" stroke="#C5A059" strokeWidth="2.5" />
          </svg>
        );
      case 'wallet':
        return (
          <svg viewBox="0 0 240 180" className="w-40 h-32 text-[#111111]" fill="none" aria-hidden="true">
            <rect x="46" y="54" width="148" height="84" rx="8" fill="#161616" stroke="currentColor" strokeWidth="2" />
            <path d="M46 78h148" stroke="#C5A059" strokeWidth="1.5" />
            <rect x="134" y="84" width="60" height="26" rx="4" fill="#262626" stroke="#C5A059" strokeWidth="1.6" />
            <circle cx="148" cy="97" r="3.5" fill="#C5A059" />
          </svg>
        );
      case 'womens-blazer':
        return (
          <svg viewBox="0 0 240 180" className="w-36 h-32 text-[#111111]" fill="none" aria-hidden="true">
            <path
              d="M72 42l28-10 20 28 20-28 28 10 18 82-22 6-10-48v72H86V82l-10 48-22-6 18-82z"
              fill="#FFFFFF"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path d="M100 32l20 44 20-44" stroke="#C5A059" strokeWidth="1.8" />
            <circle cx="110" cy="96" r="2.5" fill="#C5A059" />
            <circle cx="130" cy="96" r="2.5" fill="#C5A059" />
            <circle cx="110" cy="116" r="2.5" fill="#C5A059" />
            <circle cx="130" cy="116" r="2.5" fill="#C5A059" />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 240 180" className="w-36 h-32 text-[#111111]" fill="none" aria-hidden="true">
            <rect x="64" y="38" width="112" height="104" stroke="#C5A059" strokeWidth="1.8" fill="#FFFFFF" />
            <path d="M64 38l112 104M176 38L64 142" stroke="#E5E0D8" strokeWidth="1.5" />
            <circle cx="120" cy="90" r="22" stroke="#111111" strokeWidth="1.8" fill="#F8F6F2" />
          </svg>
        );
    }
  };

  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F7F4EE] via-[#EFECE6] to-[#E6DFD3] p-6 select-none"
      role="img"
      aria-label={alt}
    >
      {renderGraphic()}
      <span className="mt-3 text-[10px] tracking-[0.22em] uppercase text-[#6E675F] font-medium">
        Mimlaposh Atelier Edition
      </span>
    </div>
  );
}

export function ProductVisual({ src, alt, className = '' }: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  if (!src || src.startsWith('atelier://') || failed) {
    const kind = src?.startsWith('atelier://') ? src.replace('atelier://', '') : 'default';
    return (
      <div className={`w-full h-full overflow-hidden ${className}`}>
        <AtelierIllustration kind={kind} alt={alt} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
