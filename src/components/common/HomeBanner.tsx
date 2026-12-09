import React from 'react';

/**
 * Home page hero (tablet / desktop): the owner's "Maishaa & Medhaat, Official Workspace Ambassadors" artwork.
 * Exported as WebP at its real widths (1000 and 1491 px). Phones (< md) render the compact logo + title instead.
 */
export const HomeBanner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={className}>
    <h1 className="sr-only">MAISHAA WORKSPACE</h1>
    <img
      src="/images/maishaa-hero-1491.webp"
      srcSet="/images/maishaa-hero-1000.webp 1000w, /images/maishaa-hero-1491.webp 1491w"
      sizes="(min-width: 1536px) 1400px, 92vw"
      width={1491}
      height={1055}
      alt="MAISHAA & MEDHAAT, official MAISHAA Workspace ambassadors, with a laptop and PDF, DOCX and PPTX tool icons"
      className="w-full h-auto rounded-2xl shadow-[0_8px_30px_-8px_rgba(11,42,111,0.35)] select-none"
      decoding="async"
      draggable={false}
    />
  </div>
);
