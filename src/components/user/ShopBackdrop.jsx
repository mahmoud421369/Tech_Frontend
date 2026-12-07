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
.ab-dim-c{background:rgba(236,253,245,.68);background:color-mix(in srgb,var(--hero-a,var(--pg)) 68%,transparent)}
.ab-fade-c{background:linear-gradient(to bottom,transparent 55%,var(--hero-a,var(--pg)) 140%)}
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

const TILE_FULL = 'mr-3 h-36 w-24 rounded-2xl p-3 sm:mr-4 sm:h-48 sm:w-32 lg:w-36';
const TILE_COMPACT = 'mr-2 h-20 w-16 rounded-xl p-2 sm:mr-3 sm:h-24 sm:w-20';
const ICON_FULL = 'h-11 w-11 sm:h-14 sm:w-14';
const ICON_COMPACT = 'h-7 w-7 sm:h-9 sm:w-9';

const Tile = memo(({ Icon, tone, extra, compact }) => (
  <span className={`${tone} ${extra ? 'hidden sm:flex' : 'flex'} ${compact ? TILE_COMPACT : TILE_FULL} flex-shrink-0 flex-col`}>
    <span className="flex flex-1 items-center justify-center">
      <Icon aria-hidden="true" className={compact ? ICON_COMPACT : ICON_FULL} strokeWidth={1.75} />
    </span>
    <span className={`w-full rounded-full bg-current opacity-30 ${compact ? 'h-1' : 'h-1.5'}`} />
    <span className={`w-2/3 rounded-full bg-current opacity-20 ${compact ? 'mt-1 h-1' : 'mt-1.5 h-1.5'}`} />
  </span>
));

const BgRow = memo(({ items, compact }) => (
  <div data-row className="ab-row flex w-max flex-shrink-0">
    {items.map((it) => <Tile key={`a-${it.key}`} Icon={it.Icon} tone={it.tone} extra={it.extra} compact={compact} />)}
    {items.map((it) => <Tile key={`b-${it.key}`} Icon={it.Icon} tone={it.tone} extra={it.extra} compact={compact} />)}
  </div>
));

const ShopBackdrop = memo(({ contained = false, compact = contained, rows = contained ? 4 : ROWS }) => {
  const rootRef = useRef(null);
  const wrapRef = useRef(null);
  const count = Math.max(1, Math.min(ROWS, Number(rows) || ROWS));

  useEffect(() => {
    const root = rootRef.current;
    const wrap = wrapRef.current;
    if (!root || !wrap || prefersReduced()) return undefined;
    let tweens = [];
    let visible = true;
    let hidden = typeof document !== 'undefined' && document.hidden;
    const apply = () => {
      const paused = !visible || hidden;
      tweens.forEach((tw) => tw.paused(paused));
    };
    const ctx = gsap.context(() => {
      const rowEls = gsap.utils.toArray('[data-row]');
      tweens = rowEls.map((row, i) => {
        const forward = i % 2 === 0;
        return gsap.fromTo(
          row,
          { xPercent: forward ? 0 : -50 },
          {
            xPercent: forward ? -50 : 0,
            duration: (compact ? 60 : 90) + i * 12,
            ease: 'none',
            repeat: -1,
            force3D: true,
          },
        );
      });
      gsap.from(rowEls, { opacity: 0, duration: 1.2, ease: 'power2.out', stagger: 0.1, clearProps: 'opacity' });
    }, wrap);
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        apply();
      })
      : null;
    io?.observe(root);
    const onVisibility = () => { hidden = document.hidden; apply(); };
    document.addEventListener('visibilitychange', onVisibility);
    apply();
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.revert();
    };
  }, [compact, count]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={`pointer-events-none z-0 overflow-hidden ${contained ? 'absolute inset-0' : 'fixed inset-0 bg-[color:var(--pg)]'}`}
    >
      <div data-bg className="ab-bg absolute inset-0">
        <div
          ref={wrapRef}
          dir="ltr"
          className={`absolute -left-[15%] top-1/2 flex w-max -translate-y-1/2 -rotate-[14deg] origin-left flex-col opacity-60 ${compact ? 'gap-2 sm:gap-3' : 'gap-3 sm:gap-4'}`}
        >
          {BG_ROWS.slice(0, count).map((items, i) => <BgRow key={i} items={items} compact={compact} />)}
        </div>
      </div>
      {contained ? (
        <>
          <div className="ab-fade-c absolute inset-0" />
          <div className="ab-dim-c absolute inset-0" />
        </>
      ) : (
        <>
          <div className="ab-fade absolute inset-0" />
          <div className="ab-vig absolute inset-0" />
          <div className="ab-dim absolute inset-0" />
        </>
      )}
    </div>
  );
});

export default ShopBackdrop;