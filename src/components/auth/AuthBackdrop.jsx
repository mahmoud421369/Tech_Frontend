import React, { memo, useEffect, useRef } from 'react';
import {
  FiTool, FiShoppingBag, FiPackage, FiSmartphone, FiMonitor, FiCpu, FiHardDrive,
  FiTruck, FiShoppingCart, FiSettings, FiBattery, FiHeadphones, FiWatch, FiCamera,
  FiPrinter, FiCreditCard, FiClipboard, FiZap, FiBox, FiTag, FiPercent, FiStar,
  FiTablet, FiWifi, FiMapPin, FiHome, FiGift, FiLayers, FiSearch, FiCheckSquare,
  FiDisc, FiServer, FiPhone, FiSpeaker, FiTv, FiBarChart2,
} from 'react-icons/fi';
import { gsap } from 'gsap';

export const SHOW_TEXT = { en: 'Show', ar: 'إظهار', fr: 'Afficher' };
export const HIDE_TEXT = { en: 'Hide', ar: 'إخفاء', fr: 'Masquer' };

const BACKDROP_CSS = `
.ab-bg{will-change:transform,opacity}
.ab-fade{background:linear-gradient(to bottom,var(--pg) 0%,transparent 22%,transparent 70%,var(--pg) 100%)}
.ab-vig{background:radial-gradient(ellipse at 70% 55%,transparent 40%,var(--pg) 130%);opacity:.55}
.ab-dim{background:radial-gradient(ellipse at 50% 55%,rgba(244,245,247,.82) 0%,rgba(244,245,247,.35) 72%);background:radial-gradient(ellipse at 50% 55%,color-mix(in srgb,var(--pg) 84%,transparent) 0%,color-mix(in srgb,var(--pg) 34%,transparent) 72%)}
.ab-glass{background-color:#ffffff;color:var(--tx)}
.lg-dark .ab-glass{background-color:var(--sf);background-color:color-mix(in srgb,var(--sf) 86%,transparent);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
.ab-tile{background:var(--sf2);border:1px solid var(--ln);color:var(--acc);contain:layout paint}
.ab-tile-a{background:var(--sf);background:color-mix(in srgb,var(--acc) 16%,var(--sf));border-color:var(--ln);border-color:color-mix(in srgb,var(--acc) 35%,var(--ln))}
.ab-tile-b{background:var(--acc);border-color:var(--acc);color:#052e1e}
.ab-row{will-change:transform;backface-visibility:hidden}
`;

if (typeof document !== 'undefined' && !document.querySelector('style[data-ab-styles]')) {
  const tag = document.createElement('style');
  tag.setAttribute('data-ab-styles', '');
  tag.textContent = BACKDROP_CSS;
  document.head.appendChild(tag);
}

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const TILE_ICONS = [
  FiTool, FiShoppingBag, FiPackage, FiSmartphone, FiMonitor, FiCpu, FiHardDrive, FiTruck,
  FiShoppingCart, FiSettings, FiBattery, FiHeadphones, FiWatch, FiCamera, FiPrinter, FiCreditCard,
  FiClipboard, FiZap, FiBox, FiTag, FiPercent, FiStar, FiTablet, FiWifi, FiMapPin, FiHome,
  FiGift, FiLayers, FiSearch, FiCheckSquare, FiDisc, FiServer, FiPhone, FiSpeaker, FiTv, FiBarChart2,
];
const TILE_TONES = ['ab-tile', 'ab-tile ab-tile-a', 'ab-tile ab-tile-b', 'ab-tile ab-tile-a'];
const ROWS = 6;
const PER_ROW = 18;
const MOBILE_PER_ROW = 12;

const BG_ROWS = Array.from({ length: ROWS }, (_, r) => Array.from({ length: PER_ROW }, (_, i) => ({
  key: `${r}-${i}`,
  Icon: TILE_ICONS[(r * 7 + i * 5 + (i % 3)) % TILE_ICONS.length],
  tone: TILE_TONES[(r * 2 + i) % TILE_TONES.length],
  extra: i >= MOBILE_PER_ROW,
})));

const Tile = memo(({ Icon, tone, extra }) => (
  <span className={`${tone} ${extra ? 'hidden sm:flex' : 'flex'} mr-3 h-36 w-24 flex-shrink-0 flex-col rounded-2xl p-3 sm:mr-4 sm:h-48 sm:w-32 lg:w-36`}>
    <span className="flex flex-1 items-center justify-center">
      <Icon aria-hidden="true" className="h-11 w-11 sm:h-14 sm:w-14" strokeWidth={1.75} />
    </span>
    <span className="h-1.5 w-full rounded-full bg-current opacity-30" />
    <span className="mt-1.5 h-1.5 w-2/3 rounded-full bg-current opacity-20" />
  </span>
));

const BgRow = memo(({ items }) => (
  <div data-row className="ab-row flex w-max flex-shrink-0">
    {items.map((it) => <Tile key={`a-${it.key}`} Icon={it.Icon} tone={it.tone} extra={it.extra} />)}
    {items.map((it) => <Tile key={`b-${it.key}`} Icon={it.Icon} tone={it.tone} extra={it.extra} />)}
  </div>
));

const AuthBackdrop = memo(() => {
  const ref = useRef(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      const rows = gsap.utils.toArray('[data-row]');
      rows.forEach((row, i) => {
        const forward = i % 2 === 0;
        gsap.fromTo(
          row,
          { xPercent: forward ? 0 : -50 },
          { xPercent: forward ? -50 : 0, duration: 90 + i * 12, ease: 'none', repeat: -1, force3D: true },
        );
      });
      gsap.from(rows, { opacity: 0, duration: 1.2, ease: 'power2.out', stagger: 0.1, clearProps: 'opacity' });
    }, root);
    const onVisibility = () => { gsap.globalTimeline.paused(document.hidden); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.revert();
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[color:var(--pg)]">
      <div data-bg className="ab-bg absolute inset-0">
        <div
          ref={ref} dir="ltr"
          className="absolute -left-[15%] top-1/2 flex w-max -translate-y-1/2 -rotate-[14deg] origin-left flex-col gap-3 opacity-60 sm:gap-4"
        >
          {BG_ROWS.map((items, i) => <BgRow key={i} items={items} />)}
        </div>
      </div>
      <div className="ab-fade absolute inset-0" />
      <div className="ab-vig absolute inset-0" />
      <div className="ab-dim absolute inset-0" />
    </div>
  );
});

export default AuthBackdrop;