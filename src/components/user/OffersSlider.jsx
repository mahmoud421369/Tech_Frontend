import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo,
} from 'react';
import {
  FiChevronLeft, FiChevronRight,
} from 'react-icons/fi';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import api from '../../common/api/api';
import queryClient from '../../common/utils/queryClient';
import useAuthStore from '../../common/store/Auth';
import enTranslations from '../../locales/en/translation.json';
import arTranslations from '../../locales/ar/translation.json';
import frTranslations from '../../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../../common/utils/useAppLanguage';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

const LOCAL_TEXT = {
  en: { grabDeal: 'Grab the deal' },
  ar: { grabDeal: 'اغتنم العرض' },
  fr: { grabDeal: 'Profitez-en' },
};

const NS = {
  en: enTranslations.offersSlider,
  ar: arTranslations.offersSlider,
  fr: frTranslations.offersSlider,
};

const t = (language, key, vars) => {
  let s = NS[language]?.[key] || LOCAL_TEXT[language]?.[key] || NS.en?.[key] || LOCAL_TEXT.en[key] || key;
  if (typeof s !== 'string') return key;
  if (vars) for (const k in vars) s = s.split(`{{${k}}}`).join(String(vars[k]));
  return s;
};

const LOCALES = { en: 'en-US', ar: 'ar-EG', fr: 'fr-FR' };
const dateFmts = {};
const numFmts = {};
const rtfs = {};
const dateFmt = (language) => dateFmts[language]
  || (dateFmts[language] = new Intl.DateTimeFormat(LOCALES[language] || LOCALES.en, { month: 'short', day: 'numeric', year: 'numeric' }));
const numFmt = (language) => numFmts[language]
  || (numFmts[language] = new Intl.NumberFormat(LOCALES[language] || LOCALES.en, { maximumFractionDigits: 2 }));
const rtf = (language) => rtfs[language]
  || (rtfs[language] = new Intl.RelativeTimeFormat(LOCALES[language] || LOCALES.en, { numeric: 'auto' }));

const MAX_OFFERS = 12;
const MAX_FETCHED = 100;
const AUTOPLAY_MS = 5500;
const SOON_DAYS = 3;
const LENIS_KEY = '__trLenis';
const EMPTY = Object.freeze([]);
const SKELETONS = Object.freeze([1, 2, 3]);
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DS = { ease: 'power3.out', dur: 0.5 };

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const clean = (v, max = 200) => (typeof v === 'string'
  ? v.replace(/[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
  : '');

const pick = (obj, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined);

const toDate = (v) => {
  if (v == null || v === '') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const normalizeOffer = (o) => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const raw = Number(o.discountValue);
  const type = o.discountType === 'PERCENTAGE' ? 'PERCENTAGE' : 'FIXED';
  const hasDiscount = o.discountValue !== null && o.discountValue !== '' && Number.isFinite(raw) && raw > 0;
  const value = hasDiscount ? (type === 'PERCENTAGE' ? Math.min(raw, 100) : Math.min(raw, 1e9)) : 0;
  return {
    id: o.id != null && ID_RE.test(String(o.id)) ? String(o.id) : null,
    name: clean(o.name, 120),
    description: clean(o.description, 140),
    shopName: clean(o.shopName, 60),
    status: clean(o.status, 20) || 'Active',
    discountType: type,
    discountValue: value,
    hasDiscount,
    endDate: toDate(o.endDate)?.toISOString() || null,
    createdAt: Date.parse(o.createdAt) || 0,
  };
};

const fetchOffers = async ({ signal }) => {
  const { data } = await api.get('/api/users/offers', { signal });
  return Array.isArray(data?.content) ? data.content.slice(0, MAX_FETCHED) : [];
};

const selectLatest = (list) => {
  const out = [];
  for (const item of list) {
    const o = normalizeOffer(item);
    if (o) out.push(o);
  }
  return out.sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_OFFERS);
};

const STATUS_KEYS = { active: 'statusActive', expired: 'statusExpired', pending: 'statusPending' };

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
.of-root{--dx:1;--nb:#e5e7eb;--nbh:#d5d8de;--nba:#c4c8d0;--nbt:#052e1e;--pg:#f4f5f7;--card:#ffffff;--txt:#052e1e;--mut:rgba(5,46,30,.74);--line:#e5e7eb;--bd:#d1d5db;--shd:#e5e7eb;--soft:#f3f4f6;--acc:#059669;--ring:#047857;--good:#047857;--warn:#b45309;--sale:#c2410c;--bone-a:rgba(17,24,39,.06);--bone-b:rgba(17,24,39,.12);background:var(--pg);color:var(--txt);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent;text-align:start}
.of-root[dir=rtl]{--dx:-1}
.of-dark{--nb:#2a3b32;--nbh:#35493e;--nba:#415a4c;--nbt:#f2fbf6;--pg:#0a120e;--card:#111d17;--txt:#f2fbf6;--mut:rgba(242,251,246,.72);--line:#26372e;--bd:#3a4d42;--shd:#0c1f17;--soft:#1a2b22;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--warn:#fbbf24;--sale:#fdba74;--bone-a:rgba(242,251,246,.07);--bone-b:rgba(242,251,246,.16);color-scheme:dark}
.of-root[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.of-root[lang=ar] *{letter-spacing:0!important}
.of-root[lang=ar] :is(h2,h3){line-height:1.45}
.of-root[lang=ar] :is(p,span){line-height:1.7}
.of-root :is(h2,h3){text-wrap:balance}
.of-root p{text-wrap:pretty}
.of-ticket{--stub:6rem;--tka:var(--good);--tku:var(--sale);position:relative;display:flex;width:100%;height:100%;min-height:230px;border-radius:24px;border:1px solid var(--nb);background:var(--card);color:var(--txt);transition:transform .3s cubic-bezier(.22,1,.36,1),border-color .3s}
.of-ticket-off{--tka:var(--mut);--tku:var(--mut)}
@media (hover:hover){.of-ticket:not(.of-ticket-skel):hover{transform:translateY(-4px);border-color:var(--nbh)}.of-ticket:not(.of-ticket-skel):hover .of-notch{border-color:var(--nbh)}}
@media (min-width:1280px){.of-ticket{--stub:7.5rem}}
.of-stub{flex:none;display:flex;align-items:center;justify-content:center;width:var(--stub);border-inline-start:2px dashed var(--nbh)}
.of-notch{position:absolute;z-index:2;box-sizing:border-box;width:28px;height:28px;border-radius:50%;border:1px solid var(--nb);background:var(--pg);pointer-events:none;transition:border-color .3s;inset-inline-start:calc(100% - var(--stub) - 13px)}
.of-notch-t{top:-15px;clip-path:inset(50% 0 0 0)}
.of-notch-b{bottom:-15px;clip-path:inset(0 0 50% 0)}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-stopped{overflow:clip}
@keyframes ofShimmer{from{background-position:160% 0}to{background-position:-60% 0}}
@keyframes ofFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ofTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes ofIn{from{opacity:0;transform:translate3d(0,10px,0)}to{opacity:1;transform:none}}
.of-float{animation:ofFloat 3.2s ease-in-out infinite}
.of-twinkle{animation:ofTwinkle 2s ease-in-out infinite}
.of-in{animation:ofIn .28s cubic-bezier(.22,1,.36,1) both}
.anim-paused .of-float,.anim-paused .of-twinkle{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){.of-ticket,.of-notch{transition:none}.of-float,.of-twinkle,.of-in{animation:none}}
`;

let ofStylesInjected = false;
const injectOfStylesOnce = () => {
  if (ofStylesInjected || typeof document === 'undefined') return;
  const existing = document.querySelector('style[data-offers-styles]');
  if (existing) {
    if (existing.textContent !== OF_CSS) existing.textContent = OF_CSS;
  } else {
    const tag = document.createElement('style');
    tag.setAttribute('data-offers-styles', 'true');
    tag.textContent = OF_CSS;
    document.head.appendChild(tag);
  }
  ofStylesInjected = true;
};
injectOfStylesOnce();

const T = {
  micro: 'text-[11px] leading-4 font-medium tracking-[0.01em] rtl:tracking-normal',
  caption: 'text-xs leading-[1.125rem] font-semibold',
  body: 'text-sm leading-[1.375rem] font-medium',
  strong: 'text-sm leading-5 font-semibold',
  h2: 'text-lg leading-7 font-bold tracking-[-0.01em] rtl:tracking-normal sm:text-xl sm:leading-7',
};
const SH3 = '[box-shadow:calc(var(--dx)*3px)_3px_0_0_var(--shd)]';
const SH4 = '[box-shadow:calc(var(--dx)*4px)_4px_0_0_var(--shd)]';
const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const ARROW = `inline-flex h-11 w-11 cursor-pointer select-none items-center justify-center rounded-full border-2 border-solid border-[color:var(--nb)] bg-[color:var(--nb)] text-[color:var(--nbt)] outline-none ${SH3} transition-[transform,box-shadow,background-color,border-color] duration-200 ease-out active:translate-y-0.5 active:border-[#22e676] active:bg-[#22e676] active:text-[#052e1e] active:[box-shadow:none] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:border-[#7dffb0] [@media(hover:hover)]:hover:bg-[#7dffb0] [@media(hover:hover)]:hover:text-[#052e1e] ${FOCUS}`;
const CARD = `rounded-2xl border-[3px] border-solid border-[color:var(--card)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH4}`;

const useSvgId = () => `of${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;

const Spark = ({ x, y, s = 1, delay = 0, fill = '#fbbf24' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path className="of-twinkle" style={{ animationDelay: `${delay}s` }} d="M0-6C.8-2 2-.8 6 0 2 .8.8 2 0 6-.8 2-2 .8-6 0-2-.8-.8-2 0-6Z" fill={fill} />
  </g>
);

const GiftArt = memo(({ className = '' }) => {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true" focusable="false" fill="none">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a7f3d0" />
          <stop offset="1" stopColor="#10b981" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="44" fill="#10b981" opacity=".12" />
      <ellipse cx="48" cy="83" rx="26" ry="4" fill="#064e3b" opacity=".16" />
      <g className="of-float">
        <rect x="24" y="46" width="48" height="34" rx="8" fill={`url(#${id}a)`} />
        <rect x="24" y="50" width="48" height="6" fill="#064e3b" opacity=".18" />
        <rect x="19" y="36" width="58" height="16" rx="7" fill={`url(#${id}b)`} />
        <rect x="43" y="36" width="10" height="44" rx="2" fill={`url(#${id}c)`} />
        <path d="M47 36C39 18 22 22 26 31c3 7 14 6 21 5Z" fill={`url(#${id}c)`} />
        <path d="M49 36c8-18 25-14 21-5-3 7-14 6-21 5Z" fill={`url(#${id}c)`} />
        <circle cx="48" cy="35" r="5" fill="#f59e0b" />
        <rect x="29" y="59" width="5" height="15" rx="2.5" fill="#fff" opacity=".4" />
      </g>
      <Spark x={17} y={22} />
      <Spark x={80} y={20} s={0.8} delay={0.7} fill="#10b981" />
      <Spark x={83} y={64} s={0.6} delay={1.3} />
    </svg>
  );
});

const BagArt = memo(({ className = '' }) => {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="44" fill="#10b981" opacity=".12" />
      <ellipse cx="46" cy="83" rx="26" ry="4" fill="#064e3b" opacity=".16" />
      <g className="of-float">
        <path d="M34 38v-6a12 12 0 0 1 24 0v6" stroke="#047857" strokeWidth="5" />
        <path d="M26 34h40a6 6 0 0 1 6 5.500l3 33a7 7 0 0 1-7 7.500H24a7 7 0 0 1-7-7.500l3-33a6 6 0 0 1 6-5.500Z" fill={`url(#${id}a)`} />
        <circle cx="34" cy="43" r="3" fill="#064e3b" opacity=".5" />
        <circle cx="58" cy="43" r="3" fill="#064e3b" opacity=".5" />
        <rect x="25" y="52" width="5" height="18" rx="2.500" fill="#fff" opacity=".4" />
        <circle cx="66" cy="62" r="16" fill={`url(#${id}b)`} stroke="#fff" strokeWidth="3" />
        <path d="M60 68l12-12" stroke="#fff" strokeWidth="3.500" />
        <circle cx="60.500" cy="57" r="2.800" fill="#fff" />
        <circle cx="71.500" cy="67" r="2.800" fill="#fff" />
      </g>
      <Spark x={18} y={24} s={0.8} delay={0.4} />
      <Spark x={76} y={24} delay={1.1} fill="#10b981" />
    </svg>
  );
});

const META_ART = {
  shop: (
    <>
      <rect x="4" y="9" width="16" height="12" rx="2.500" fill="#10b981" opacity=".22" />
      <path d="M5 3h14l2.500 6a3.200 3.200 0 0 1-6.300.600 3.300 3.300 0 0 1-6.400 0A3.200 3.200 0 0 1 2.500 9Z" fill="#10b981" />
      <rect x="9.500" y="14" width="5" height="7" rx="1.500" fill="#047857" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" fill="#f59e0b" opacity=".22" />
      <circle cx="12" cy="12" r="7" fill="#f59e0b" />
      <path d="M12 8.500V12l2.800 1.800" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4.500" width="18" height="17" rx="4" fill="#10b981" opacity=".22" />
      <path d="M3 8.500a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v1.500H3Z" fill="#10b981" />
      <path d="M8 2.500v4M16 2.500v4" stroke="#047857" strokeWidth="2" strokeLinecap="round" />
      <rect x="7" y="13" width="4" height="4" rx="1.200" fill="#047857" />
    </>
  ),
};

const MetaArt = ({ name }) => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] flex-shrink-0" aria-hidden="true" focusable="false">
    {META_ART[name]}
  </svg>
);

const Sk = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-xl bg-[color:var(--bone-a)] bg-[linear-gradient(100deg,var(--bone-a)_30%,var(--bone-b)_50%,var(--bone-a)_70%)] bg-[length:220%_100%] [animation:ofShimmer_1.1s_linear_infinite] motion-reduce:[animation:none] ${className}`}
  />
);

const SkeletonCard = memo(({ className = '' }) => (
  <div aria-hidden="true" className={`of-ticket of-ticket-skel ${className}`}>
    <span className="of-notch of-notch-t" />
    <span className="of-notch of-notch-b" />
    <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 p-5 sm:p-6">
      <Sk className="h-10 w-28" />
      <Sk className="h-4 w-4/5" />
      <Sk className="h-3.5 w-full" />
      <Sk className="h-3.5 w-2/3" />
      <Sk className="h-4 w-1/2" />
    </div>
    <div className="of-stub flex-col gap-4 px-2">
      <Sk className="h-16 w-16 !rounded-full" />
      <Sk className="h-3 w-14" />
    </div>
  </div>
));

const OfferCard = memo(({ offer, language }) => {
  const isPercentage = offer.discountType === 'PERCENTAGE';
  const statusLower = offer.status.toLowerCase();
  const statusKey = pick(STATUS_KEYS, statusLower);
  const statusText = statusKey ? t(language, statusKey) : offer.status;
  const stubText = statusLower === 'active' ? t(language, 'grabDeal') : statusText;
  const expired = statusLower === 'expired';

  const timing = useMemo(() => {
    const days = daysLeftOf(offer.endDate);
    return {
      remaining: days === null ? '' : rtf(language).format(days, 'day'),
      urgent: days !== null && days <= SOON_DAYS,
      ends: t(language, 'ends', { date: formatDate(offer.endDate, language) }),
    };
  }, [offer.endDate, language]);

  const amount = useMemo(() => (offer.hasDiscount ? numFmt(language).format(offer.discountValue) : ''), [offer.hasDiscount, offer.discountValue, language]);
  const suffix = isPercentage ? '%' : '';
  const Art = isPercentage ? GiftArt : BagArt;

  return (
    <article className={`of-ticket ${expired ? 'of-ticket-off' : ''}`} aria-label={offer.name}>
      <span className="of-notch of-notch-t" aria-hidden="true" />
      <span className="of-notch of-notch-b" aria-hidden="true" />

      <div className="flex min-w-0 flex-1 flex-col items-start justify-center gap-2 p-4 xl:p-6">
        {offer.hasDiscount && (
          <p data-reveal="" className="flex max-w-full flex-wrap items-baseline gap-x-2 text-[color:var(--tka)]">
            {!isPercentage && <span className="text-sm font-bold">{t(language, 'currency')}</span>}
            <span
              dir="ltr"
              data-count={offer.discountValue}
              data-suffix={suffix}
              data-final={`${amount}${suffix}`}
              className="text-4xl font-extrabold leading-none tabular-nums xl:text-5xl"
            >
              {`${amount}${suffix}`}
            </span>
            <span className="text-base font-bold">{t(language, 'off')}</span>
          </p>
        )}
        <h3 data-reveal="" className="line-clamp-2 w-full text-base font-extrabold leading-6">{offer.name}</h3>
        <p data-reveal="" className={`line-clamp-2 w-full ${T.caption} font-medium text-[color:var(--mut)]`}>
          {offer.description || t(language, 'defaultDescription')}
        </p>
        <div data-reveal="" className={`mt-1 flex w-full flex-col items-start gap-1.5 ${T.caption}`}>
          <span className="flex min-w-0 max-w-full items-center gap-1.5 font-bold">
            <MetaArt name="shop" />
            <span className="truncate">{offer.shopName || t(language, 'partnerShop')}</span>
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {timing.remaining && (
              <span className={`flex items-center gap-1 font-bold ${timing.urgent ? 'text-[color:var(--tku)]' : 'text-[color:var(--txt)]'}`}>
                <MetaArt name="clock" />{timing.remaining}
              </span>
            )}
            <span className="flex items-center gap-1 font-semibold text-[color:var(--mut)]">
              <MetaArt name="calendar" />
              <span dir="auto">{timing.ends}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="of-stub px-2">
        <div data-stub="" className="flex flex-col items-center gap-3 py-5 text-center">
          <Art className={`h-20 w-20 xl:h-24 xl:w-24 ${expired ? 'opacity-60 grayscale' : ''}`} />
          <span className="line-clamp-2 text-xs font-extrabold leading-4 text-[color:var(--tka)]">{stubText}</span>
        </div>
      </div>
    </article>
  );
});

const computeCount = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return 1;
  return window.matchMedia('(min-width: 1024px)').matches ? 3 : window.matchMedia('(min-width: 640px)').matches ? 2 : 1;
};

const useVisibleCount = () => {
  const [count, setCount] = useState(computeCount);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const sm = window.matchMedia('(min-width: 640px)');
    const lg = window.matchMedia('(min-width: 1024px)');
    const update = () => setCount(lg.matches ? 3 : sm.matches ? 2 : 1);
    update();
    sm.addEventListener('change', update);
    lg.addEventListener('change', update);
    return () => { sm.removeEventListener('change', update); lg.removeEventListener('change', update); };
  }, []);
  return count;
};

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const useOnScreen = () => {
  const ref = useRef(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setOnScreen(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin: '100px 0px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, onScreen];
};

const useLenis = () => {
  useEffect(() => {
    if (prefersReducedMotion() || window[LENIS_KEY]) return undefined;
    let lenis;
    try {
      lenis = new Lenis({ duration: 1.1, smoothWheel: true, syncTouch: false, autoRaf: false });
    } catch {
      return undefined;
    }
    window[LENIS_KEY] = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      if (window[LENIS_KEY] === lenis) delete window[LENIS_KEY];
    };
  }, []);
};

const useTicketMotion = (trackRef, ready, language) => {
  const languageRef = useRef(language);
  languageRef.current = language;
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!ready || !track || prefersReducedMotion()) return undefined;
    const counters = Array.from(track.querySelectorAll('[data-count]'));
    const ctx = gsap.context(() => {
      const pick$ = gsap.utils.selector(track);
      const state = { progress: 0 };
      const paint = () => {
        counters.forEach((node) => {
          if (!node.firstChild) return;
          node.firstChild.nodeValue = state.progress >= 1
            ? node.dataset.final
            : `${numFmt(languageRef.current).format(Math.round(Number(node.dataset.count) * state.progress))}${node.dataset.suffix}`;
        });
      };
      gsap.timeline({
        defaults: { ease: DS.ease },
        scrollTrigger: { trigger: track, start: 'top 90%', once: true },
        onStart: paint,
      })
        .fromTo(Array.from(track.children), { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.08, clearProps: 'opacity,transform' })
        .fromTo(pick$('[data-reveal]'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, stagger: { amount: 0.35 }, clearProps: 'opacity,transform' }, 0.15)
        .fromTo(pick$('[data-stub]'), { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.5, stagger: 0.08, ease: 'back.out(1.7)', clearProps: 'opacity,transform' }, 0.3)
        .to(state, { progress: 1, duration: 1.1, ease: 'power2.out', onUpdate: paint }, 0.15);
    }, track);
    return () => {
      ctx.revert();
      counters.forEach((node) => { if (node.firstChild) node.firstChild.nodeValue = node.dataset.final; });
    };
  }, [trackRef, ready]);
};

const OffersSliderContent = ({ darkMode = false }) => {
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const isRtl = dir === 'rtl';

  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);

  const { data, isLoading: queryLoading } = useQuery({
    queryKey: ['offers', 'slider', userId ?? 'anon'],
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
  const trackRef = useRef(null);
  const placed = useRef(false);

  useLenis();
  useTicketMotion(trackRef, !isLoading && offers.length > 0, language);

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
  const cardStyle = useMemo(() => ({ minWidth: `${cardPct}%` }), [cardPct]);
  const pips = useMemo(() => Array.from({ length: maxIndex + 1 }, (_, i) => i), [maxIndex]);

  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const instant = !placed.current || prefersReducedMotion();
    placed.current = true;
    const tween = instant
      ? gsap.set(el, { xPercent: offset })
      : gsap.to(el, { xPercent: offset, duration: DS.dur, ease: DS.ease, overwrite: 'auto' });
    return () => { tween.kill(); };
  }, [offset, offers.length, isLoading]);

  return (
    <section
      ref={wrapRef}
      dir={dir}
      lang={language}
      aria-label={t(language, 'title')}
      className={`of-root ${darkMode ? 'of-dark' : ''} relative overflow-hidden py-8 sm:py-12 [content-visibility:auto] [contain-intrinsic-size:auto_520px] ${onScreen ? '' : 'anim-paused'}`}
    >
      <div className="relative w-full px-4 text-start sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 max-w-2xl items-center gap-3">
            <span aria-hidden="true" className="flex h-14 w-14 flex-shrink-0 items-center justify-center sm:h-16 sm:w-16">
              <BagArt className="h-full w-full" />
            </span>
            <div className="min-w-0">
              <h2 className={T.h2}>{t(language, 'title')}</h2>
              <p className={`mt-0.5 max-w-md ${T.body} text-[color:var(--mut)]`}>{t(language, 'subtitle')}</p>
            </div>
          </div>
          {showArrows && (
            <div className="flex gap-3 pe-2">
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
          <div className="grid grid-cols-1 gap-4 px-2 pb-1 pt-1.5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-busy="true" aria-label={t(language, 'title')}>
            {SKELETONS.map((i) => <SkeletonCard key={i} className={i === 3 ? 'hidden lg:flex' : i === 2 ? 'hidden sm:flex' : ''} />)}
          </div>
        ) : offers.length === 0 ? (
          <div className={`of-in flex flex-col items-start gap-3 px-5 py-8 text-start sm:py-10 ${CARD}`}>
            <GiftArt className="h-40 w-40 sm:h-48 sm:w-48" />
            <h3 className={T.h2}>{t(language, 'noOffers')}</h3>
            <p className={`max-w-sm ${T.body} text-[color:var(--mut)]`}>{t(language, 'checkBack')}</p>
          </div>
        ) : (
          <>
            <div
              className="overflow-hidden pb-1 pt-1.5"
              role="region"
              aria-roledescription="carousel"
              aria-label={t(language, 'title')}
              onMouseEnter={setHoverOn}
              onMouseLeave={setHoverOff}
              onFocus={setHoverOn}
              onBlur={setHoverOff}
            >
              <div ref={trackRef} className="flex will-change-transform">
                {offers.map((offer, i) => (
                  <div
                    key={offer.id ?? `o-${i}`}
                    style={cardStyle}
                    className="box-border flex px-2"
                    aria-hidden={i < currentIndex || i >= currentIndex + visibleCount}
                  >
                    <OfferCard offer={offer} language={language} />
                  </div>
                ))}
              </div>
            </div>

            {maxIndex > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-1" role="group" aria-label={t(language, 'chooseSlide')}>
                {pips.map((i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCurrentIndex(i)}
                    aria-label={t(language, 'goToSlide', { n: i + 1 })}
                    aria-current={i === currentIndex}
                    className={`group flex h-6 cursor-pointer items-center px-0.5 outline-none ${FOCUS} rounded-full`}
                  >
                    <span
                      className={`block h-3 rounded-full border-2 border-solid transition-[width,background-color,border-color] duration-300 motion-reduce:transition-none ${
                        i === currentIndex
                          ? 'w-8 border-[#39ff88] bg-[#39ff88]'
                          : 'w-3 border-[color:var(--nb)] bg-[color:var(--nb)] [@media(hover:hover)]:group-hover:border-[#7dffb0] [@media(hover:hover)]:group-hover:bg-[#7dffb0]'
                      }`}
                    />
                  </button>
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