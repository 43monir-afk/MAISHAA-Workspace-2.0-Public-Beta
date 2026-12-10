import React from 'react';
import { ArrowRight, ShieldCheck, Zap, Laptop, Sparkles } from 'lucide-react';

/**
 * Home page hero.
 *
 * Dark navy glass panel: the headline, what the site is and two actions on the left, and on the right the
 * workspace artwork in a glass frame with a few facts floating over it. The colours follow the sidebar so the
 * page reads as one surface, and every number shown here is a plain fact about the product, never a made-up
 * statistic.
 */
export const HomeHero: React.FC<{
  language: string;
  onStart: () => void;
  onBrowseTools: () => void;
}> = ({ language, onStart, onBrowseTools }) => {
  const bn = language === 'bn';
  const tr = (b: string, e: string) => (bn ? b : e);

  const chips = [
    { icon: ShieldCheck, label: tr('ফাইল সার্ভারে যায় না', 'Files never leave your device') },
    { icon: Zap, label: tr('সাইন আপ ছাড়াই চলে', 'No sign-up needed') },
    { icon: Laptop, label: tr('মোবাইলেও চলে', 'Works on phones too') },
  ];

  return (
    <section className="relative overflow-hidden rounded-3xl bg-[#071226] text-white">
      {/* light behind the glass */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute top-1/3 left-1/2 h-72 w-72 rounded-full bg-amber-300/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
      </div>

      <div className="relative grid gap-10 p-6 sm:p-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-12 lg:p-12">
        {/* ── left: what this is, and what to do ── */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-teal-300/25 bg-teal-300/10 px-3 py-1 text-[11px] font-bold tracking-wide text-teal-200">
            <Sparkles className="h-3.5 w-3.5" />
            {tr('এক জায়গায় সব অফিস কাজ', 'One workspace. Every office task.')}
          </span>

          <h1 className="mt-5 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl xl:text-[3.4rem]">
            {tr('আপনার ফাইলের', 'Your files,')}
            <br />
            <span className="bg-gradient-to-r from-teal-300 via-teal-200 to-emerald-200 bg-clip-text text-transparent">
              {tr('সব কাজ এক জায়গায়', 'all handled in one place')}
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-slate-300/90">
            {tr(
              'পিডিএফ এডিট, ছবি, কনভার্ট, ব্যাকগ্রাউন্ড রিমুভ, ফর্ম ও টেমপ্লেট — সবই ব্রাউজারে চলে। ফাইল আপনার ডিভাইসেই থাকে, কোথাও আপলোড হয় না।',
              'Edit PDFs, work on images, convert files, remove backgrounds, fill forms and build templates — all in the browser. Your files stay on your device.'
            )}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStart}
              className="group inline-flex items-center gap-2 rounded-full bg-teal-400 px-6 py-3 text-sm font-bold text-[#06202b] shadow-lg shadow-teal-500/25 transition hover:bg-teal-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#071226]"
            >
              {tr('ফাইল দিয়ে শুরু করুন', 'Start with a file')}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={onBrowseTools}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold text-white backdrop-blur transition hover:border-white/35 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#071226]"
            >
              {tr('সব টুল দেখুন', 'See all tools')}
            </button>
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2.5">
            {chips.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-slate-300/85">
                <Icon className="h-4 w-4 shrink-0 text-teal-300" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        {/* ── right: the artwork, framed in glass ── */}
        <div className="relative">
          <div className="relative rounded-[1.75rem] border border-white/12 bg-white/[0.06] p-2.5 shadow-[0_24px_70px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <img
              src="/images/maishaa-hero-1491.webp"
              srcSet="/images/maishaa-hero-1000.webp 1000w, /images/maishaa-hero-1491.webp 1491w"
              sizes="(min-width: 1024px) 640px, 92vw"
              width={1491}
              height={1055}
              alt={tr(
                'মাইশা ও মেধাত, MAISHAA Workspace-এর শুভেচ্ছাদূত, ল্যাপটপ ও PDF, DOCX, PPTX আইকনসহ',
                'Maishaa and Medhaat, MAISHAA Workspace ambassadors, with a laptop and PDF, DOCX and PPTX icons'
              )}
              className="w-full rounded-[1.4rem] object-cover"
              decoding="async"
              draggable={false}
            />
            <div aria-hidden className="pointer-events-none absolute inset-2.5 rounded-[1.4rem] ring-1 ring-inset ring-white/15" />
          </div>

          {/* two plain facts, floating on glass */}
          <div className="absolute -left-3 top-8 hidden rounded-2xl border border-white/15 bg-[#0a1a30]/80 px-4 py-3 shadow-xl backdrop-blur-xl sm:block">
            <p className="text-lg font-black leading-none text-teal-300">100%</p>
            <p className="mt-1 text-[11px] font-semibold text-slate-300">{tr('ব্রাউজারেই প্রসেস', 'Processed in-browser')}</p>
          </div>
          <div className="absolute -right-2 bottom-8 hidden rounded-2xl border border-white/15 bg-[#0a1a30]/80 px-4 py-3 shadow-xl backdrop-blur-xl sm:block">
            <p className="text-lg font-black leading-none text-amber-300">৳0</p>
            <p className="mt-1 text-[11px] font-semibold text-slate-300">{tr('মূল টুল ফ্রি', 'Core tools free')}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
