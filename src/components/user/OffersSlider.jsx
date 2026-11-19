import React, { useState, useEffect, useCallback, useId, useMemo, memo } from 'react';
import { FiChevronLeft, FiChevronRight, FiCalendar, FiPercent, FiTag, FiClock } from 'react-icons/fi';
import { RiStore2Line } from 'react-icons/ri';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import api from '../../common/api/api';
import queryClient from '../../common/utils/queryClient';
import useAuthStore from '../../common/store/Auth';
import { Defs3D, Device3DStyles, useOnScreen } from './Device3D';
import enTranslations from '../../locales/en/translation.json';
import arTranslations from '../../locales/ar/translation.json';
import frTranslations from '../../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../../common/utils/useAppLanguage';

const NS = {
  en: enTranslations.offersSlider,
  ar: arTranslations.offersSlider,
  fr: frTranslations.offersSlider,
};

const t = (language, key, vars) => {
  let s = NS[language]?.[key] || NS.en?.[key] || key;
  if (vars) for (const k in vars) s = s.split(`{{${k}}}`).join(String(vars[k]));
  return s;
};

const LOCALES = { en: 'en-US', ar: 'ar-EG', fr: 'fr-FR' };
const dateFmts = {};
const numFmts = {};
const rtfs = {};
const dateFmt = (language) =>
  dateFmts[language] || (dateFmts[language] = new Intl.DateTimeFormat(LOCALES[language] || LOCALES.en, { month: 'short', day: 'numeric', year: 'numeric' }));
const numFmt = (language) =>
  numFmts[language] || (numFmts[language] = new Intl.NumberFormat(LOCALES[language] || LOCALES.en, { maximumFractionDigits: 2 }));
const rtf = (language) =>
  rtfs[language] || (rtfs[language] = new Intl.RelativeTimeFormat(LOCALES[language] || LOCALES.en, { numeric: 'auto' }));

const MAX_OFFERS = 12;
const MAX_FETCHED = 100;
const AUTOPLAY_MS = 5500;
const SOON_DAYS = 3;
const EMPTY = [];
const SKELETONS = [1, 2, 3];
const FONT_LATIN = 'font-[Poppins,ui-sans-serif,system-ui,sans-serif]';

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const fetchOffers = async ({ signal }) => {
  const { data } = await api.get('/api/users/offers', { signal });
  return Array.isArray(data?.content)
    ? data.content.filter((o) => o && typeof o === 'object' && !Array.isArray(o)).slice(0, MAX_FETCHED)
    : [];
};

const selectLatest = (list) => {
  const ts = (o) => Date.parse(o.createdAt) || 0;
  return [...list].sort((a, b) => ts(b) - ts(a)).slice(0, MAX_OFFERS);
};

const STATUS_STYLES = {
  active: 'bg-emerald-600 text-white',
  expired: 'bg-rose-600 text-white',
  pending: 'bg-amber-400 text-amber-950',
};
const STATUS_KEYS = { active: 'statusActive', expired: 'statusExpired', pending: 'statusPending' };

const pick = (obj, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined);
const clean = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const pad = (n) => String(n).padStart(2, '0');

const toDate = (v) => {
  if (v == null || v === '') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const formatDate = (d, language) => {
  const date = toDate(d);
  return date ? dateFmt(language).format(date) : t(language, 'notAvailable');
};

const daysLeftOf = (end) => {
  const e = toDate(end);
  if (!e) return null;
  const diff = Math.ceil((e.getTime() - Date.now()) / 86400000);
  return diff < 0 ? null : diff;
};

const OF_CSS = `
.of-root{--dx:1;--bd:#e5e7eb;--sf:#ffffff;--sf2:#f3f4f6;--tx:#052e1e;--mu:rgba(5,46,30,.68);--acc:#059669;--ln:#000000;--shd:#000000;--pg:#ffffff;--neon:#39ff88;--sale:#c2410c;--on:#022c22;background:var(--pg);color:var(--tx)}
.of-root[dir=rtl]{--dx:-1}
.of-dark{--bd:rgba(255,255,255,.16);--sf:#1c1c1e;--sf2:#2a2a2e;--tx:#ffffff;--mu:rgba(255,255,255,.66);--acc:#39ff88;--ln:rgba(255,255,255,.16);--shd:#0b4a35;--pg:#141414;--sale:#fb923c;--on:#022c22}
.of-ticket{--stub:6.5rem;position:relative;display:flex;width:100%;height:100%;min-height:200px;background:var(--sf);color:var(--tx);border:3px solid var(--ln);box-shadow:calc(var(--dx)*6px) 6px 0 var(--shd);transition:transform .35s cubic-bezier(.22,1,.36,1),box-shadow .35s cubic-bezier(.22,1,.36,1)}
@media (hover:hover){.of-ticket:hover{transform:translate(calc(var(--dx)*3px),3px);box-shadow:calc(var(--dx)*3px) 3px 0 var(--shd)}}
@media (min-width:640px){.of-ticket{--stub:8rem}}
.of-stub{position:relative;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:space-between;width:var(--stub);background:var(--sf2);border-inline-end:3px dashed var(--ln)}
.of-notch{position:absolute;z-index:2;width:24px;height:24px;border-radius:50%;background:var(--pg);border:3px solid var(--ln);inset-inline-start:calc(var(--stub) - 13.5px)}
.of-notch-t{top:-15px;clip-path:inset(50% 0 0 0)}
.of-notch-b{bottom:-15px;clip-path:inset(0 0 50% 0)}
.of-code{flex:none;align-self:stretch;width:16px;margin-block:14px;margin-inline:4px 12px;opacity:.5;background:repeating-linear-gradient(to bottom,var(--tx) 0 2px,transparent 2px 4px,var(--tx) 4px 5px,transparent 5px 9px,var(--tx) 9px 12px,transparent 12px 14px)}
.of-num{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;background:var(--neon);color:#022c22;border:2px solid #000;box-shadow:calc(var(--dx)*2px) 2px 0 var(--shd);font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1}
.of-ul{text-decoration:underline;text-decoration-color:var(--neon);text-decoration-thickness:4px;text-underline-offset:5px;text-decoration-skip-ink:none}
.of-bar{display:inline-block;width:48px;height:14px;background:var(--neon);border:2px solid var(--ln)}
.of-squig path{stroke:var(--neon)}
.of-sk{height:200px;background:var(--sf2);border:3px solid var(--ln);box-shadow:calc(var(--dx)*6px) 6px 0 var(--shd)}
.of-empty{background-color:var(--sf2);background-image:radial-gradient(color-mix(in srgb,var(--neon) 28%,transparent) 1.4px,transparent 1.4px);background-size:20px 20px}
.of-pip{height:12px;border:2px solid var(--ln);border-radius:999px;background:var(--sf);cursor:pointer;transition:width .25s ease,background-color .25s ease}
.of-pip-on{background:var(--neon);border-color:#000}
.of-pip:focus-visible{outline:3px solid var(--neon);outline-offset:3px}
@keyframes ofFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-6px,0)}}
@keyframes ofTwinkle{0%,100%{opacity:.35;transform:scale(.8)}50%{opacity:1;transform:scale(1.1)}}
@keyframes ofFade{from{opacity:0}to{opacity:1}}
.of-float{animation:ofFloat 4.2s ease-in-out infinite}
.of-float-slow{animation:ofFloat 5.6s ease-in-out infinite;animation-delay:-1.6s}
.of-twinkle{transform-box:fill-box;transform-origin:center;animation:ofTwinkle 2.8s ease-in-out infinite}
.of-twinkle-b{transform-box:fill-box;transform-origin:center;animation:ofTwinkle 2.8s ease-in-out infinite;animation-delay:-1.4s}
.of-fade-in{animation:ofFade .2s ease-out both}
.anim-paused .of-float,.anim-paused .of-float-slow,.anim-paused .of-twinkle,.anim-paused .of-twinkle-b{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){.of-ticket,.of-pip{transition:none}.of-float,.of-float-slow,.of-twinkle,.of-twinkle-b,.of-fade-in{animation:none}}
`;

let ofStylesInjected = false;
const injectOfStylesOnce = () => {
  if (ofStylesInjected || typeof document === 'undefined') return;
  const existing = document.querySelector('style[data-offers-styles]');
  if (existing) {
    if (existing.textContent !== OF_CSS) existing.textContent = OF_CSS;
    ofStylesInjected = true;
    return;
  }
  const tag = document.createElement('style');
  tag.setAttribute('data-offers-styles', 'true');
  tag.textContent = OF_CSS;
  document.head.appendChild(tag);
  ofStylesInjected = true;
};
injectOfStylesOnce();

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--neon)]';
const ARROW = `inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-[3px] border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] [box-shadow:calc(var(--dx)*3px)_3px_0_0_var(--shd)] transition-[transform,box-shadow,background-color,color] duration-150 enabled:hover:bg-[color:var(--neon)] enabled:hover:text-emerald-950 active:translate-y-0.5 active:[box-shadow:none] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${FOCUS}`;
const CHIP = 'inline-flex items-center gap-1 border-2 border-black px-1.5 py-px text-[10px] font-extrabold uppercase leading-normal tracking-[.04em] rtl:tracking-normal';
const MUTED = 'text-[color:var(--mu)]';

const OfferDefs = memo(({ gid }) => (
  <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${gid}front`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#047857" /></linearGradient>
      <linearGradient id={`${gid}tag`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#f59e0b" /></linearGradient>
    </defs>
  </svg>
));

const OfferArt = memo(({ gid, className = '' }) => (
  <svg viewBox="0 0 160 120" className={className} role="presentation" aria-hidden="true" focusable="false">
    <ellipse cx="78" cy="109" rx="56" ry="7" fill="#000" opacity=".28" />
    <polygon points="26,62 56,50 118,50 88,62" fill="#a7f3d0" />
    <rect x="26" y="62" width="62" height="44" rx="3" fill={`url(#${gid}front)`} />
    <polygon points="88,62 118,50 118,94 88,106" fill="#065f46" />
    <rect x="51" y="62" width="12" height="44" fill="#fbbf24" />
    <polygon points="51,62 63,62 93,50 81,50" fill="#fde68a" />
    <polygon points="88,78 118,66 118,74 88,86" fill="#d97706" />
    <path d="M72 52c-10-14-26-10-22-3 3 5 14 5 22 3zM72 52c10-14 26-10 22-3-3 5-14 5-22 3z" fill="#f59e0b" />
    <circle cx="72" cy="52" r="4" fill="#fbbf24" />
    <rect x="26" y="62" width="10" height="44" rx="3" fill="#fff" opacity=".16" />
    <g transform="translate(96 8) rotate(12)">
      <rect x="2" y="4" width="54" height="40" rx="9" fill="#b45309" opacity=".35" />
      <rect x="0" y="0" width="54" height="40" rx="9" fill={`url(#${gid}tag)`} />
      <rect x="0" y="0" width="54" height="12" rx="9" fill="#fff" opacity=".25" />
      <circle cx="8" cy="20" r="3.5" fill="#fff" opacity=".9" />
      <circle cx="25" cy="15" r="4.5" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="41" cy="28" r="4.5" fill="none" stroke="#fff" strokeWidth="3" />
      <line x1="43" y1="11" x2="24" y2="32" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    </g>
    <path d="M0-6 1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5z" fill="#34d399" transform="translate(16 36)" />
    <path d="M0-6 1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5z" fill="#fbbf24" transform="translate(146 76) scale(.8)" />
  </svg>
));

const Sparkle = ({ x, y, s = 1, fill, className }) => (
  <path
    className={className}
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
    fill={fill}
  />
);

const EmptyOffersArt = memo(({ darkMode }) => {
  const p = useId().replace(/:/g, '');
  const accent = darkMode ? '#39FF88' : '#34D399';
  const accentSoft = darkMode ? '#39FF88' : '#6EE7B7';
  const surface = darkMode ? '#2A2A2A' : '#FFFFFF';
  const bg = darkMode ? '#1E1E1E' : '#F3F4F6';
  const stroke = darkMode ? '#525252' : '#A7F3D0';
  const ink = darkMode ? '#000000' : '#022C22';
  const orange = darkMode ? '#FB923C' : '#F97316';
  const gold = '#FBBF24';
  return (
    <svg viewBox="0 0 240 180" className="h-40 w-auto sm:h-48" role="img" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${p}glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={accent} stopOpacity={darkMode ? 0.28 : 0.32} />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="120" cy="92" r="88" fill={`url(#${p}glow)`} />
      <circle cx="120" cy="92" r="72" fill="none" stroke={stroke} strokeWidth="1.5" strokeDasharray="2 7" strokeLinecap="round" />
      <ellipse cx="120" cy="158" rx="66" ry="7" fill={darkMode ? '#000' : '#064E3B'} opacity={darkMode ? 0.45 : 0.14} />

      <g className="of-float">
        <g transform="rotate(-6 120 94)">
          <rect x="50" y="60" width="152" height="84" rx="12" fill={ink} />
          <rect x="44" y="52" width="152" height="84" rx="12" fill={surface} />
          <path d="M56 52H96V136H56a12 12 0 0 1-12-12V64a12 12 0 0 1 12-12z" fill={accent} />
          <rect x="44" y="52" width="152" height="84" rx="12" fill="none" stroke={ink} strokeWidth="3" />
          <path d="M96 62V126" stroke={ink} strokeWidth="2.5" strokeDasharray="4 5" strokeLinecap="round" />
          <circle cx="96" cy="52" r="9" fill={bg} />
          <circle cx="96" cy="136" r="9" fill={bg} />
          <path d="M87 52A9 9 0 0 0 105 52" fill="none" stroke={ink} strokeWidth="3" />
          <path d="M87 136A9 9 0 0 1 105 136" fill="none" stroke={ink} strokeWidth="3" />
          <circle cx="60" cy="80" r="6" fill="none" stroke={ink} strokeWidth="4" />
          <circle cx="80" cy="108" r="6" fill="none" stroke={ink} strokeWidth="4" />
          <path d="M82 76L58 112" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />
          <rect x="112" y="70" width="62" height="10" rx="5" fill={ink} />
          <rect x="112" y="90" width="46" height="6" rx="3" fill={stroke} />
          <rect x="112" y="102" width="34" height="6" rx="3" fill={stroke} />
          <rect x="146" y="114" width="40" height="14" rx="7" fill={accent} stroke={ink} strokeWidth="2.5" />
          <path d="M159 121h14" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>

      <g className="of-float-slow">
        <circle cx="198" cy="36" r="17" fill={orange} stroke={ink} strokeWidth="3" />
        <circle cx="192" cy="30" r="3" fill="none" stroke="#fff" strokeWidth="2.2" />
        <circle cx="204" cy="42" r="3" fill="none" stroke="#fff" strokeWidth="2.2" />
        <path d="M205 28L191 44" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      </g>

      <g className="of-float-slow">
        <circle cx="38" cy="136" r="11" fill={gold} stroke={ink} strokeWidth="3" />
        <circle cx="38" cy="136" r="5.5" fill="none" stroke={ink} strokeWidth="2" opacity="0.55" />
        <circle cx="54" cy="148" r="8" fill={gold} stroke={ink} strokeWidth="3" />
        <circle cx="54" cy="148" r="3.5" fill="none" stroke={ink} strokeWidth="2" opacity="0.55" />
      </g>

      <Sparkle x={34} y={50} s={0.9} fill={accent} className="of-twinkle" />
      <Sparkle x={214} y={96} s={0.65} fill={orange} className="of-twinkle-b" />
      <Sparkle x={196} y={148} s={0.55} fill={accent} className="of-twinkle" />
      <Sparkle x={86} y={22} s={0.5} fill={gold} className="of-twinkle-b" />
      <circle cx="18" cy="96" r="2.5" fill={accentSoft} className="of-twinkle" />
      <circle cx="226" cy="64" r="2.5" fill={accent} className="of-twinkle-b" />
    </svg>
  );
});

const UnderlinedTitle = memo(({ text }) => {
  const s = String(text || '');
  const i = s.lastIndexOf(' ');
  const head = i > 0 ? s.slice(0, i + 1) : '';
  const tail = i > 0 ? s.slice(i + 1) : s;
  return (
    <>
      {head}
      <span className="relative inline-block">
        {tail}
        <svg aria-hidden="true" focusable="false" viewBox="0 0 100 10" preserveAspectRatio="none" className="of-squig pointer-events-none absolute inset-x-0 -bottom-2 h-2.5 w-full">
          <path d="M1 6 C 20 2, 40 9, 60 5 S 90 3, 99 6" fill="none" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </span>
    </>
  );
});

const OfferCard = memo(({ offer, index, language, gid }) => {
  const isPercentage = offer.discountType === 'PERCENTAGE';
  const raw = Number(offer.discountValue);
  const hasDiscount = offer.discountValue !== null && offer.discountValue !== '' && Number.isFinite(raw) && raw > 0;
  const value = isPercentage ? Math.min(raw, 100) : raw;
  const rawStatus = clean(offer.status, 20) || 'Active';
  const statusLower = rawStatus.toLowerCase();
  const statusKey = pick(STATUS_KEYS, statusLower);
  const statusText = statusKey ? t(language, statusKey) : rawStatus;
  const statusCls = pick(STATUS_STYLES, statusLower) || 'bg-gray-600 text-white';

  const timing = useMemo(() => {
    const days = daysLeftOf(offer.endDate);
    return {
      remaining: days === null ? '' : rtf(language).format(days, 'day'),
      urgent: days !== null && days <= SOON_DAYS,
      ends: t(language, 'ends', { date: formatDate(offer.endDate, language) }),
    };
  }, [offer.endDate, language]);

  const amount = useMemo(() => (hasDiscount ? numFmt(language).format(value) : ''), [hasDiscount, value, language]);

  return (
    <article className="of-ticket">
      <span className="of-notch of-notch-t" aria-hidden="true" />
      <span className="of-notch of-notch-b" aria-hidden="true" />

      <div className="of-stub px-2 pb-1 pt-3">
        {hasDiscount ? (
          <div className="flex flex-col items-center leading-none" dir="ltr">
            <div className="flex items-baseline gap-0.5">
              {!isPercentage && <span className="text-xs font-extrabold">{t(language, 'currency')}</span>}
              <span className="text-3xl font-black tabular-nums tracking-tight">{amount}</span>
              {isPercentage && <FiPercent aria-hidden="true" className="h-5 w-5 self-center" strokeWidth={3} />}
            </div>
            <span className="mt-1 text-[10px] font-extrabold uppercase tracking-widest">{t(language, 'off')}</span>
          </div>
        ) : (
          <span className="of-num !h-9 !w-9"><FiTag aria-hidden="true" className="h-4 w-4" /></span>
        )}
        <OfferArt gid={gid} className="h-14 w-full sm:h-16" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 py-3 pe-2 ps-4 sm:py-4 sm:ps-5">
        <div className="flex items-center justify-between gap-2">
          <span className="of-num">{pad(index + 1)}</span>
          <span className={`${CHIP} ${statusCls}`}>{statusText}</span>
        </div>
        <h3 className="line-clamp-2 text-[13px] font-extrabold uppercase leading-snug sm:text-sm">
          <span className="of-ul">{clean(offer.name, 120)}</span>
        </h3>
        <p className={`line-clamp-2 min-h-[2.5rem] text-xs font-medium leading-5 ${MUTED}`}>
          {clean(offer.description, 140) || t(language, 'defaultDescription')}
        </p>
        <div className="mt-auto flex flex-col gap-1 border-t-2 border-dashed border-[color:var(--ln)] pt-2.5 text-[11px]">
          <span className="flex min-w-0 items-center gap-1.5 font-bold uppercase">
            <RiStore2Line aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="truncate">{clean(offer.shopName, 60) || t(language, 'partnerShop')}</span>
          </span>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {timing.remaining ? (
              <span className={`flex items-center gap-1 font-extrabold ${timing.urgent ? 'text-[color:var(--sale)]' : MUTED}`}>
                <FiClock aria-hidden="true" className="h-3 w-3 flex-shrink-0" />{timing.remaining}
              </span>
            ) : <span />}
            <span className={`flex items-center gap-1 font-semibold ${MUTED}`}>
              <FiCalendar aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
              <span dir="ltr">{timing.ends}</span>
            </span>
          </div>
        </div>
      </div>

      <span className="of-code" aria-hidden="true" />
    </article>
  );
});

const SkeletonCard = memo(({ className = '' }) => (
  <div aria-hidden="true" className={`of-sk animate-pulse motion-reduce:animate-none ${className}`} />
));

const computeCount = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return 1;
  return window.matchMedia('(min-width: 1280px)').matches ? 3 : window.matchMedia('(min-width: 768px)').matches ? 2 : 1;
};
const useVisibleCount = () => {
  const [count, setCount] = useState(computeCount);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const md = window.matchMedia('(min-width: 768px)');
    const xl = window.matchMedia('(min-width: 1280px)');
    const update = () => setCount(xl.matches ? 3 : md.matches ? 2 : 1);
    update();
    md.addEventListener('change', update);
    xl.addEventListener('change', update);
    return () => { md.removeEventListener('change', update); xl.removeEventListener('change', update); };
  }, []);
  return count;
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const OffersSliderContent = ({ darkMode = false, standalone = false }) => {
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const isRtl = dir === 'rtl';
  const isAr = language === 'ar';
  const gid = useId().replace(/:/g, '');

  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);

  const { data, isLoading: queryLoading } = useQuery({
    queryKey: ['offers', userId ?? 'anon'],
    queryFn: fetchOffers,
    select: selectLatest,
    enabled: !!accessToken,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: shouldRetry,
    refetchOnWindowFocus: false,
  });
  const offers = data || EMPTY;
  const isLoading = !!accessToken && queryLoading;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [wrapRef, onScreen] = useOnScreen();
  const visibleCount = useVisibleCount();

  const maxIndex = Math.max(0, offers.length - visibleCount);
  const showArrows = offers.length > visibleCount;

  useEffect(() => { setCurrentIndex((i) => Math.min(i, maxIndex)); }, [maxIndex]);

  const next = useCallback(() => setCurrentIndex((i) => (i >= maxIndex ? 0 : i + 1)), [maxIndex]);
  const goPrev = useCallback(() => setCurrentIndex((i) => Math.max(0, i - 1)), []);
  const goNext = useCallback(() => setCurrentIndex((i) => Math.min(maxIndex, i + 1)), [maxIndex]);
  const setHoverOn = useCallback(() => setHovered(true), []);
  const setHoverOff = useCallback(() => setHovered(false), []);

  useEffect(() => {
    if (isLoading || !showArrows || hovered || !onScreen || prefersReducedMotion()) return undefined;
    const id = setInterval(() => { if (!document.hidden) next(); }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [isLoading, showArrows, hovered, onScreen, next]);

  const atStart = currentIndex === 0;
  const atEnd = currentIndex >= maxIndex;
  const cardPct = 100 / visibleCount;
  const offset = currentIndex * cardPct * (isRtl ? 1 : -1);
  const trackStyle = useMemo(() => ({ transform: `translate3d(${offset}%,0,0)` }), [offset]);
  const cardStyle = useMemo(() => ({ minWidth: `${cardPct}%` }), [cardPct]);
  const pips = useMemo(() => Array.from({ length: maxIndex + 1 }, (_, i) => i), [maxIndex]);

  return (
    <section
      ref={wrapRef}
      dir={dir}
      lang={language}
      className={`of-root ${darkMode ? 'of-dark' : ''} relative overflow-hidden py-14 sm:py-20 [content-visibility:auto] [contain-intrinsic-size:auto_520px] ${onScreen ? '' : 'anim-paused'} ${isAr ? 'font-cairo' : FONT_LATIN}`}
    >
      {standalone && <Defs3D />}
      <Device3DStyles />
      <OfferDefs gid={gid} />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 sm:mb-14">
          <div className="min-w-0 max-w-3xl">
            <p className={`mb-5 flex items-center gap-3 text-sm font-bold uppercase ${isAr ? 'tracking-normal' : 'tracking-wide'}`}>
              <span className="of-bar" aria-hidden="true" />{t(language, 'badge')}
            </p>
            <h2 className={`text-3xl font-extrabold [text-wrap:balance] sm:text-5xl lg:text-6xl ${isAr ? 'leading-[1.4] tracking-normal' : 'leading-[1.18] tracking-[-0.04em]'}`}>
              <UnderlinedTitle text={t(language, 'title')} />
            </h2>
            <p className={`mt-5 max-w-2xl text-base font-medium leading-relaxed sm:text-lg ${MUTED}`}>{t(language, 'subtitle')}</p>
          </div>
          {showArrows && (
            <div className="flex gap-3 pb-2 pe-2">
              <button type="button" onClick={goPrev} disabled={atStart} aria-label={t(language, 'previous')} className={ARROW}>
                <FiChevronLeft className={`h-5 w-5 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              <button type="button" onClick={goNext} disabled={atEnd} aria-label={t(language, 'next')} className={ARROW}>
                <FiChevronRight className={`h-5 w-5 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </div>
          )}
        </header>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 pb-4 pe-2 md:grid-cols-2 xl:grid-cols-3" role="status" aria-busy="true" aria-label={t(language, 'title')}>
            {SKELETONS.map((i) => <SkeletonCard key={i} className={i === 3 ? 'hidden xl:block' : i === 2 ? 'hidden md:block' : ''} />)}
          </div>
        ) : offers.length === 0 ? (
          <div className="of-empty of-fade-in flex flex-col items-center gap-3 rounded-3xl border-[3px] border-dashed border-[color:var(--ln)] px-5 py-10 text-center sm:py-14">
            <EmptyOffersArt darkMode={darkMode} />
            <p className="max-w-md text-lg font-extrabold uppercase [text-wrap:balance] sm:text-2xl">{t(language, 'noOffers')}</p>
            <p className={`max-w-md text-sm font-medium leading-relaxed sm:text-base ${MUTED}`}>{t(language, 'checkBack')}</p>
          </div>
        ) : (
          <>
            <div
              className="overflow-hidden pb-4 pt-1.5"
              role="region"
              aria-roledescription="carousel"
              aria-label={t(language, 'title')}
              onMouseEnter={setHoverOn}
              onMouseLeave={setHoverOff}
              onFocus={setHoverOn}
              onBlur={setHoverOff}
            >
              <div
                className="flex will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                style={trackStyle}
              >
                {offers.map((offer, i) => (
                  <div key={offer.id ?? i} style={cardStyle} className="box-border flex px-2 pe-3" aria-hidden={i < currentIndex || i >= currentIndex + visibleCount}>
                    <OfferCard offer={offer} index={i} language={language} gid={gid} />
                  </div>
                ))}
              </div>
            </div>

            {maxIndex > 0 && (
              <div className="mt-6 flex justify-center gap-2" role="group" aria-label={t(language, 'chooseSlide')}>
                {pips.map((i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCurrentIndex(i)}
                    aria-label={t(language, 'goToSlide', { n: i + 1 })}
                    aria-current={i === currentIndex}
                    className={`of-pip ${i === currentIndex ? 'of-pip-on w-8' : 'w-3'}`}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

const OffersSliderMemo = memo(OffersSliderContent);

const OffersSlider = (props) => (
  <QueryClientProvider client={queryClient}>
    <OffersSliderMemo {...props} />
  </QueryClientProvider>
);

export default memo(OffersSlider);