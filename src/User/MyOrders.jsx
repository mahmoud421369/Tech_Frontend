import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, memo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FiX, FiCheck, FiChevronDown, FiSliders } from 'react-icons/fi';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import queryClient from '../common/utils/queryClient';
import { authHeaders, useAuthGuard } from '../common/utils/auth';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import { useResolvedImage, resolveImageSrc } from '../common/utils/productutils';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import { priceStep, useModalLock } from '../components/user/ListingKit';
import {
  FOCUS, PRESS, prefersReduced, fold, useIsDesktop, useLenisPause, FilterSidebar, FilterGroup,
  FilterOption, SortList, PriceRange, Dropdown, SearchField, Pager, FilterToolbar, Chip, CountBadge,
} from '../components/user/FilterKit';
import { safeImgSrc, pickCover } from '../components/user/ProductCard';

const CSS = `
.mo{--pg:#f1f3f5;--card:#fff;--txt:#052e1e;--mut:rgba(5,46,30,.72);--bd:#dde1e6;--soft:#f3f4f6;--ring:#047857;--good:#047857;--bad:#be123c;--art:#f3f4f6;--art-ink:#064e3b;--paper:#fff;--sf:var(--card);--sf2:var(--soft);--tx:var(--txt);--mu:var(--mut);--ln:var(--bd);--nbh:#c4c9d0;--scrim:rgba(0,0,0,.6);background:var(--pg);color:var(--txt);color-scheme:light;font-family:'Poppins',ui-sans-serif,system-ui,'Cairo',sans-serif;-webkit-font-smoothing:antialiased}
.mo-dark{--pg:#0a120e;--card:#111d17;--txt:#f2fbf6;--mut:rgba(242,251,246,.72);--bd:#26372e;--soft:#1a2b22;--ring:#39ff88;--good:#39ff88;--bad:#fb7185;--art:#1a2b22;--art-ink:#6ee7b7;--paper:#2e4a3c;--nbh:#35493e;--scrim:rgba(0,0,0,.72);color-scheme:dark}
.mo[lang=ar]{font-family:'Cairo','Poppins',sans-serif}
.mo button,.mo input,.mo select{font-family:inherit}
.mo-done{--card:#047857;--txt:#fff;--mut:rgba(255,255,255,.85);--bd:rgba(255,255,255,.24);--soft:rgba(255,255,255,.14);--good:#fff}
.mo-dark .mo-done{--card:#10291d;--bd:#2f6b4f;--soft:#1a3a2a;--good:#39ff88}
.mo-row{content-visibility:auto;contain-intrinsic-size:auto 466px}
@media(max-width:767px){.mo-row{contain-intrinsic-size:auto 340px}}
@keyframes moFloat{50%{transform:translateY(-4px)}}
@keyframes moSpin{to{transform:rotate(360deg)}}
@keyframes moRoad{to{stroke-dashoffset:48}}
.mo-spin{animation:moSpin 6s linear infinite}
.mo-road{animation:moRoad 1.2s linear infinite}
.mo-float{animation:moFloat 3s ease-in-out infinite}
@media(prefers-reduced-motion:reduce){.mo-float,.mo-spin,.mo-road{animation:none}}
`;

if (typeof document !== 'undefined' && !document.querySelector('style[data-myorders-styles]')) {
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';
  font.referrerPolicy = 'no-referrer';
  const style = document.createElement('style');
  style.setAttribute('data-myorders-styles', 'true');
  style.textContent = `${EXTRAS_CSS}${CSS}`;
  document.head.append(font, style);
}

const LENIS_KEY = '__trLenis';
const POLL_MS = 20000;
const SEARCH_MAX = 60;
const SEARCH_DELAY = 300;
const SEARCH_BAD_RE = /[^\p{L}\p{N}\p{M} ._#-]/gu;
const PAGE_SIZES = Object.freeze([9, 18, 27]);
const MAX_ORDERS = 1000;
const MAX_ITEMS = 200;
const MAX_PRODUCTS = 1000;
const PREVIEW = 2;
const ID_RE = /^[\w-]{1,64}$/;
const NUM_RE = /^\d{1,10}$/;
const CTRL_RE = /[\p{Cc}\p{Cf}<>]/gu;
const EMPTY = Object.freeze([]);
const EMPTY_MAP = Object.freeze(Object.create(null));
const FLOW = ['PENDING', 'CONFIRMED', 'PROCESSING', 'FINISHPROCESSING', 'SHIPPED', 'DELIVERED'];
const STATUSES = [...FLOW, 'CANCELLED'];
const FINAL = new Set(['DELIVERED', 'CANCELLED']);
const STATUS_TEXT = {
  PENDING: ['Pending', 'Waiting for confirmation'],
  CONFIRMED: ['Confirmed', 'Order confirmed'],
  PROCESSING: ['Processing', 'Being prepared'],
  FINISHPROCESSING: ['Ready', 'Ready to ship'],
  SHIPPED: ['Shipped', 'On the way to you'],
  DELIVERED: ['Delivered', 'Delivered successfully'],
  CANCELLED: ['Cancelled', 'Order cancelled'],
};
const PERIODS = [['3m', 'Last 3 months', 3], ['6m', 'Last 6 months', 6], ['12m', 'Last 12 months', 12], ['all', 'All time', 0]];
const SORTS = {
  newest: ['Newest first', (a, b) => b.ts - a.ts],
  oldest: ['Oldest first', (a, b) => a.ts - b.ts],
  high: ['Highest total', (a, b) => b.total - a.total],
  low: ['Lowest total', (a, b) => a.total - b.total],
};
const TR = { en: enTranslations.account, ar: arTranslations.account, fr: frTranslations.account };

const text = (v, max) => String(v ?? '').normalize('NFKC').replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanSearch = (v) => String(v ?? '').slice(0, SEARCH_MAX * 2).normalize('NFKC').replace(SEARCH_BAD_RE, '').replace(/ +/g, ' ').slice(0, SEARCH_MAX);
const amount = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
const money = (n) => `EGP ${n.toFixed(2)}`;
const dateFmt = new Intl.DateTimeFormat('en-EG', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Africa/Cairo' });
const shortId = (id) => id.slice(0, 8).toUpperCase();

const enrich = (o, images) => {
  const items = (Array.isArray(o.orderItems) ? o.orderItems : EMPTY)
    .filter((it) => it && typeof it === 'object')
    .slice(0, MAX_ITEMS)
    .map((it, i) => ({
      key: String(it.id ?? i),
      name: text(it.productName, 160),
      shop: text(it.shopName, 80),
      qty: Math.min(9999, Math.trunc(amount(it.quantity))),
      price: amount(it.priceAtCheckout),
      img: pickCover(it) || pickCover({ imageUrl: it.productImageUrl || it.productImage }) || pickCover(it.product)
        || images[String(it.productId ?? it.product?.id)] || '',
    }));
  const id = String(o.id);
  return {
    id,
    items,
    status: STATUSES.includes(o.status) ? o.status : 'PENDING',
    payment: text(o.paymentMethod, 30).replace(/_/g, ' '),
    ts: Date.parse(o.createdAt) || 0,
    total: amount(o.totalPrice),
    search: fold(`${id} ${items.map((i) => `${i.name} ${i.shop}`).join(' ')}`),
  };
};

const useLenisScroll = () => {
  useEffect(() => {
    if (prefersReduced() || window[LENIS_KEY]) return undefined;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, autoRaf: false });
    window[LENIS_KEY] = lenis;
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

const INK = '#064e3b';
const MINT = '#39ff88';
const DEEP = '#10b981';
const PALE = '#d1fae5';
const TONES = {
  PENDING: '#fbbf24', CONFIRMED: MINT, PROCESSING: '#818cf8', FINISHPROCESSING: '#22d3ee', SHIPPED: '#38bdf8', DELIVERED: MINT, CANCELLED: '#fb7185',
};

const parcel = (x, y, k = 1, off = false) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0-24 26-12 0 0-26-12Z" fill={off ? '#f1f5f9' : '#a7f3d0'} />
    <path d="M-26-12 0 0v28l-26-12Z" fill={off ? '#cbd5e1' : MINT} />
    <path d="M26-12 0 0v28l26-12Z" fill={off ? '#94a3b8' : DEEP} />
    <path d="m-15-19 26 12v11l-6-2-4 3V-6l-26-12Z" fill="#fff" opacity=".7" />
  </g>
);

const mark = (x, y, color, d) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="15" fill={color} stroke="#fff" strokeWidth="4" />
    <path d={d} fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

const receipt = (
  <g>
    <rect x="86" y="14" width="62" height="82" rx="9" fill="var(--paper)" stroke={DEEP} strokeWidth="2" />
    <rect x="101" y="9" width="32" height="11" rx="5" fill="var(--art-ink)" />
    <rect x="95" y="30" width="18" height="18" rx="5" fill={PALE} />
    <path d="M119 35h20M119 43h13M95 60h44M95 70h34" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
    <rect x="95" y="79" width="26" height="8" rx="4" fill={MINT} />
  </g>
);

const SCENES = {
  PENDING: (
    <>
      {receipt}
      <g className="mo-float">{mark(158, 66, TONES.PENDING, 'M0-7v7l5 4')}</g>
    </>
  ),
  CONFIRMED: (
    <>
      {receipt}
      <g className="mo-float">
        <path d="m160 36 22 8v17c0 15-9 24-22 30-13-6-22-15-22-30V44Z" fill={MINT} stroke="#fff" strokeWidth="4" />
        <path d="m150 62 7 7 14-15" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </>
  ),
  PROCESSING: (
    <>
      <g className="mo-float">
        <rect x="94" y="23" width="22" height="38" rx="5" fill="var(--art-ink)" transform="rotate(-12 105 42)" />
        <rect x="119" y="30" width="26" height="30" rx="5" fill="var(--paper)" stroke={DEEP} strokeWidth="2" />
        <circle cx="132" cy="45" r="6" fill={TONES.PROCESSING} />
      </g>
      <path d="m78 52-12-12 40-4 14 16ZM162 52l12-12-40-4-14 16Z" fill="#a7f3d0" />
      <path d="M78 52h42v44L78 86Z" fill={MINT} />
      <path d="M162 52h-42v44l42-10Z" fill={DEEP} />
      <g transform="translate(180 30)">
        <g className="mo-spin">
          <circle r="13" fill="none" stroke={TONES.PROCESSING} strokeWidth="7" strokeDasharray="5.100 5.100" />
          <circle r="9" fill="none" stroke={TONES.PROCESSING} strokeWidth="6" />
        </g>
      </g>
    </>
  ),
  FINISHPROCESSING: (
    <>
      <rect x="70" y="90" width="100" height="7" rx="3" fill="var(--art-ink)" />
      {parcel(97, 62)}
      {parcel(143, 62)}
      <g className="mo-float">
        {parcel(120, 34, 0.9)}
        {mark(166, 30, TONES.FINISHPROCESSING, 'm-6 0 4 4 8-8')}
      </g>
    </>
  ),
  SHIPPED: (
    <>
      <path className="mo-road" d="M20 98h200" stroke="var(--art-ink)" strokeWidth="3" strokeDasharray="14 10" opacity=".45" />
      <path d="M32 48h26M20 62h34M40 76h18" stroke={TONES.SHIPPED} strokeWidth="4" strokeLinecap="round" />
      <g className="mo-float">
        <rect x="66" y="36" width="82" height="48" rx="10" fill="var(--paper)" stroke={DEEP} strokeWidth="2" />
        <rect x="66" y="68" width="82" height="9" fill={MINT} />
        {parcel(107, 52, 0.45)}
        <path d="M151 50h20c4 0 7 2 9 5l12 17v12h-41Z" fill={DEEP} />
        <path d="M157 56h13l10 15h-23Z" fill="#e0f2fe" />
      </g>
      {[90, 170].map((x) => (
        <g key={x}>
          <circle cx={x} cy="86" r="11" fill="var(--art-ink)" />
          <circle cx={x} cy="86" r="4" fill="#fff" />
        </g>
      ))}
      <g className="mo-float">
        <path d="M205 20c-8 0-13 6-13 13 0 10 13 22 13 22s13-12 13-22c0-7-5-13-13-13Z" fill={TONES.SHIPPED} />
        <circle cx="205" cy="33" r="5" fill="#fff" />
      </g>
    </>
  ),
  DELIVERED: (
    <>
      <path d="M76 96V30a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8v66Z" fill="var(--paper)" stroke={DEEP} strokeWidth="2" />
      <path d="M86 96V34h44v62Z" fill={DEEP} />
      <rect x="95" y="43" width="26" height="18" rx="4" fill={PALE} />
      <circle cx="122" cy="70" r="3.500" fill="#fff" />
      <rect x="64" y="94" width="130" height="6" rx="3" fill="var(--art-ink)" />
      {parcel(158, 66)}
      <g className="mo-float">{mark(188, 36, MINT, 'm-6 0 4 4 8-8')}</g>
    </>
  ),
  CANCELLED: (
    <>
      {parcel(120, 60, 1.25, true)}
      <g className="mo-float">{mark(162, 34, TONES.CANCELLED, 'm-5-5 10 10M5-5-5 5')}</g>
    </>
  ),
};

const OrderArt = memo(({ status }) => (
  <svg viewBox="0 0 240 108" className="h-16 w-full md:h-28" aria-hidden="true" focusable="false">
    {SCENES[status]}
  </svg>
));

const ProductArt = () => (
  <svg viewBox="0 0 56 56" className="h-full w-full" aria-hidden="true" focusable="false">
    <rect x="17" y="9" width="22" height="38" rx="5" fill="var(--art-ink)" stroke={DEEP} strokeWidth="1.500" />
    <rect x="19.500" y="13" width="17" height="29" rx="2" fill="var(--paper)" />
    <path d="m19.500 36 6-8 4 5 3-3 4 6v6h-17Z" fill={MINT} />
    <circle cx="31" cy="20" r="3" fill="#fbbf24" />
    <path d="M25 11h6M25 44.500h6" stroke="#a7f3d0" strokeWidth="1.500" strokeLinecap="round" />
    <path d="M45 11v8M41 15h8" stroke={DEEP} strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const ItemThumb = memo(({ raw, name, priority }) => {
  const { src: hooked, failed, onError } = useResolvedImage(raw);
  const [broken, setBroken] = useState('');
  const [ready, setReady] = useState('');
  const direct = useMemo(() => {
    if (!raw) return '';
    const path = /^(https?:)?\/\//i.test(raw) || raw.startsWith('/') ? raw : `/${raw}`;
    try { return String(resolveImageSrc(path) || path); } catch { return ''; }
  }, [raw]);
  const src = safeImgSrc(String(hooked || direct));
  const show = !!src && broken !== src && !(hooked && failed);
  const loaded = show && ready === src;
  return (
    <div
      role={loaded ? undefined : 'img'} aria-label={loaded ? undefined : name}
      className={`relative h-14 w-14 flex-none overflow-hidden rounded-xl ${loaded ? 'border border-solid border-[color:var(--bd)] bg-white' : ''}`}
    >
      {!loaded && <ProductArt />}
      {show && (
        <img
          key={src} src={src} alt={name} width={56} height={56} decoding="async" loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer" crossOrigin="anonymous" draggable={false}
          onLoad={() => setReady(src)} onError={(e) => (hooked ? onError?.(e) : setBroken(src))}
          className={`absolute inset-0 h-full w-full object-contain p-1 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  );
});

const OrderCard = memo(({ order, priority, t, onCancel }) => {
  const [open, setOpen] = useState(false);
  const { id, status, items } = order;
  const step = FLOW.indexOf(status);
  const extra = items.length - PREVIEW;
  const label = t(`status_${status}`, STATUS_TEXT[status][0]);
  const action = `inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-bold ${PRESS} ${FOCUS}`;
  return (
    <article data-card="" aria-label={`${t('order', 'Order')} ${shortId(id)}`} className={`mo-row flex flex-col overflow-hidden rounded-3xl border border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${status === 'DELIVERED' ? 'mo-done' : ''}`}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-3 text-xs">
        <b dir="ltr" className="text-sm tabular-nums text-[color:var(--good)]">#{shortId(id)}</b>
        <span className="text-[color:var(--mut)]">{order.ts ? dateFmt.format(order.ts) : '—'}</span>
        <span className="ms-auto text-[color:var(--mut)]">{order.payment}</span>
      </header>
      <div className="grid grid-cols-[8rem_minmax(0,1fr)] content-center items-center gap-x-3 px-3 py-3 md:block md:px-4">
        <div className="row-span-2 rounded-2xl bg-[color:var(--art)] py-2">
          <OrderArt status={status} />
        </div>
          <div className={`min-w-0 md:mt-2 md:text-center ${step < 0 ? 'row-span-2' : 'self-end'}`}>
            <p className="text-sm font-extrabold md:text-base">{label}</p>
            <p className="text-xs text-[color:var(--mut)]">{t(`statusMsg_${status}`, STATUS_TEXT[status][1])}</p>
          </div>
        {step >= 0 && (
          <div role="progressbar" aria-label={label} aria-valuemin={1} aria-valuemax={FLOW.length} aria-valuenow={step + 1} className="mt-2 flex gap-1 self-start">
            {FLOW.map((s, i) => (
              <span key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-[color:var(--bd)]">
                {i <= step && <span data-step="" className="block h-full origin-left bg-[#39ff88] rtl:origin-right" />}
              </span>
            ))}
          </div>
        )}
      </div>
      <ul className="px-3 md:px-4">
        {items.length === 0 && <li className="py-3 text-center text-sm text-[color:var(--mut)]">{t('noItems', 'No items')}</li>}
        {(open ? items : items.slice(0, PREVIEW)).map((it, i) => (
          <li key={it.key} className="flex items-center gap-3 py-2">
            <ItemThumb raw={it.img} name={it.name} priority={priority && i === 0} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{it.name || '—'}</p>
              <p className="truncate text-xs text-[color:var(--mut)]">{it.shop || '—'}</p>
              <p dir="ltr" className="text-xs text-[color:var(--mut)] rtl:text-end">{it.qty} × {money(it.price)}</p>
            </div>
            <b dir="ltr" className="text-sm tabular-nums">{money(it.price * it.qty)}</b>
          </li>
        ))}
      </ul>
      <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-solid border-[color:var(--bd)] px-4 py-2">
        <div className="flex gap-1">
          {!FINAL.has(status) && (
            <button type="button" onClick={() => onCancel(id)} className={`${action} text-[color:var(--bad)]`}>
              <FiX aria-hidden="true" /> {t('cancelOrder', 'Cancel order')}
            </button>
          )}
          {extra > 0 && (
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={action}>
              {open ? t('showLess', 'Show less') : `+${extra} ${t('items', 'items')}`}
              <FiChevronDown aria-hidden="true" className={open ? 'rotate-180' : ''} />
            </button>
          )}
        </div>
        <p className="flex items-baseline gap-2">
          <span className="text-xs text-[color:var(--mut)]">{t('total', 'Total')}</span>
          <b dir="ltr" className="text-base font-extrabold tabular-nums">{order.total ? money(order.total) : '—'}</b>
        </p>
      </footer>
    </article>
  );
});

const ConfirmDialog = ({ t, onAnswer }) => {
  const ref = useRef(null);
  useLenisPause(true);
  useEffect(() => {
    const prev = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector('button')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onAnswer(false);
      if (e.key !== 'Tab') return;
      const [a, b] = ref.current.querySelectorAll('button');
      e.preventDefault();
      (document.activeElement === a ? b : a).focus();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.({ preventScroll: true });
    };
  }, [onAnswer]);
  const btn = `min-h-11 cursor-pointer rounded-xl border border-solid px-3 text-sm font-bold ${PRESS} ${FOCUS}`;
  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4">
      <div aria-hidden="true" onClick={() => onAnswer(false)} className="absolute inset-0 bg-[color:var(--scrim)]" />
      <div ref={ref} role="alertdialog" aria-modal="true" aria-label={t('cancelOrderTitle', 'Cancel order?')} className="relative w-full max-w-sm rounded-3xl bg-[color:var(--card)] p-5 text-center">
        <h2 className="text-lg font-extrabold">{t('cancelOrderTitle', 'Cancel order?')}</h2>
        <p className="mt-2 text-sm text-[color:var(--mut)]">{t('cancelOrderText', 'The order will be cancelled and this cannot be undone.')}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={() => onAnswer(false)} className={`${btn} border-[color:var(--bd)]`}>{t('keepOrder', 'Keep order')}</button>
          <button type="button" onClick={() => onAnswer(true)} className={`${btn} border-rose-700 bg-rose-700 text-white`}>{t('confirmCancel', 'Yes, cancel order')}</button>
        </div>
      </div>
    </div>
  );
};

const FilterSheet = ({ onClose, title, closeLabel, clearLabel, applyLabel, hasFilters, onClear, children }) => {
  const panelRef = useRef(null);
  const veilRef = useRef(null);
  const closing = useRef(false);
  const startY = useRef(null);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (prefersReduced()) { onClose(); return; }
    gsap.to(veilRef.current, { opacity: 0, duration: 0.24 });
    gsap.to(panelRef.current, { yPercent: 100, duration: 0.24, ease: 'power2.in', overwrite: true, onComplete: onClose });
  }, [onClose]);

  useModalLock(true, close);
  useLenisPause(true);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from(veil, { opacity: 0, duration: 0.25 });
      gsap.from(panel, { yPercent: 100, duration: 0.36, ease: 'power3.out' });
    });
    return () => {
      gsap.killTweensOf([panel, veil]);
      ctx.revert();
    };
  }, []);

  const onDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    startY.current = e.clientY;
  };
  const onMove = (e) => {
    if (startY.current != null) gsap.set(panelRef.current, { y: Math.max(0, e.clientY - startY.current) });
  };
  const onUp = (e) => {
    if (startY.current == null) return;
    const moved = e.clientY - startY.current;
    startY.current = null;
    if (moved > 90) close();
    else gsap.to(panelRef.current, { y: 0, duration: 0.2 });
  };

  const btn = `min-h-11 cursor-pointer rounded-full border border-solid px-4 text-sm font-bold ${PRESS} ${FOCUS}`;
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[1100] flex items-end">
      <div ref={veilRef} aria-hidden="true" onClick={close} className="absolute inset-0 bg-[color:var(--scrim)]" />
      <div ref={panelRef} className="relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl bg-[color:var(--card)]">
        <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="flex cursor-grab touch-none justify-center py-3">
          <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-[color:var(--bd)]" />
        </div>
        <div className="flex items-center justify-between border-b border-solid border-[color:var(--bd)] px-5 pb-3">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button type="button" onClick={close} aria-label={closeLabel} className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-solid border-[color:var(--bd)] ${FOCUS}`}>
            <FiX aria-hidden="true" />
          </button>
        </div>
        <div data-lenis-prevent="" className="fk-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex gap-3 border-t border-solid border-[color:var(--bd)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {hasFilters && <button type="button" onClick={onClear} className={`${btn} flex-1 border-[color:var(--bd)]`}>{clearLabel}</button>}
          <button type="button" onClick={close} className={`${btn} flex-[2] border-[#39ff88] bg-[#39ff88] text-[#052e1e]`}>{applyLabel}</button>
        </div>
      </div>
    </div>
  );
};

const MyOrdersContent = ({ darkMode }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const isDesktop = useIsDesktop();
  const token = useAuthGuard();
  const t = useCallback((k, fb) => TR[language]?.[k] || TR.en?.[k] || fb, [language]);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [confirmId, setConfirmId] = useState('');
  const busy = useRef(new Set());
  const gridRef = useRef(null);
  const closeDrawer = useCallback(() => setDrawer(false), []);
  const headingRef = useRef(null);
  useLenisScroll();

  const periodRaw = params.get('period');
  const period = PERIODS.some(([v]) => v === periodRaw) ? periodRaw : '3m';
  const sortRaw = params.get('sort');
  const sort = Object.prototype.hasOwnProperty.call(SORTS, sortRaw || '') ? sortRaw : 'newest';
  const statusKey = params.get('status') || '';
  const statuses = useMemo(() => STATUSES.filter((s) => statusKey.split(',').includes(s)), [statusKey]);
  const pay = text(params.get('pay'), 30);
  const num = (k) => (NUM_RE.test(params.get(k) || '') ? Number(params.get(k)) : null);
  const min = num('min');
  const max = num('max');
  const size = PAGE_SIZES.includes(num('size')) ? num('size') : PAGE_SIZES[0];
  const page = Math.min(MAX_ORDERS, Math.max(1, num('page') || 1));

  const setQuery = useCallback((patch) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries({ page: null, ...patch }).forEach(([k, v]) => {
        if (v == null || v === '' || (k === 'page' && v === 1)) next.delete(k);
        else next.set(k, String(v));
      });
      return next;
    }, { replace: true });
  }, [setParams]);

  const onSearch = useCallback((v) => {
    setSearch(cleanSearch(v));
    setQuery({});
  }, [setQuery]);

  useEffect(() => { document.title = 'Orders | Tech-Restore'; }, []);
  useEffect(() => { if (isDesktop) setDrawer(false); }, [isDesktop]);

  const cfg = useMemo(() => ({ headers: authHeaders() }), [token]);

  const { data: orders = EMPTY, isLoading, isError, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/users/orders', { ...cfg, signal });
      const list = res.data?.content ?? res.data;
      return Array.isArray(list)
        ? list.filter((o) => o && o.id != null && ID_RE.test(String(o.id))).slice(0, MAX_ORDERS)
        : EMPTY;
    },
    enabled: !!token,
    staleTime: 30000,
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: false,
    retry: (n, e) => n < 2 && ![400, 401, 403, 404].includes(e?.response?.status),
  });

  const { data: images = EMPTY_MAP } = useQuery({
    queryKey: ['productImages'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/products', { ...cfg, signal });
      const list = res.data?.content || res.data;
      const map = Object.create(null);
      (Array.isArray(list) ? list.slice(0, MAX_PRODUCTS) : EMPTY).forEach((p) => {
        const src = p && ID_RE.test(String(p.id)) ? pickCover(p) : '';
        if (src) map[String(p.id)] = src;
      });
      return map;
    },
    enabled: !!token && orders.some((o) => o.orderItems?.some((it) => it && !pickCover(it) && !pickCover(it.product))),
    staleTime: 300000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const cache = useRef({ images, map: new WeakMap() });
  const all = useMemo(() => {
    if (cache.current.images !== images) cache.current = { images, map: new WeakMap() };
    const { map } = cache.current;
    return orders.map((o) => {
      if (!map.has(o)) map.set(o, enrich(o, images));
      return map.get(o);
    });
  }, [orders, images]);

  const allRef = useRef(all);
  allRef.current = all;

  const maxPrice = useMemo(() => {
    const top = all.reduce((m, o) => Math.max(m, o.total), 0);
    const step = priceStep(top);
    return top ? Math.ceil(top / step) * step : 0;
  }, [all]);

  const { filtered, statusCounts, payCounts } = useMemo(() => {
    const term = fold(search).replace(/^#/, '').trim();
    const months = PERIODS.find(([v]) => v === period)[2];
    const cutoff = months ? Date.now() - months * 30.44 * 86400000 : 0;
    const sc = Object.create(null);
    const pc = Object.create(null);
    const out = [];
    all.forEach((o) => {
      if (o.payment && !(o.payment in pc)) pc[o.payment] = 0;
      if ((cutoff && o.ts < cutoff) || (term && !o.search.includes(term))) return;
      if ((min != null && o.total < min) || (max != null && o.total > max)) return;
      const okStatus = !statuses.length || statuses.includes(o.status);
      const okPay = !pay || o.payment === pay;
      if (okPay) sc[o.status] = (sc[o.status] || 0) + 1;
      if (okStatus && o.payment) pc[o.payment] += 1;
      if (okStatus && okPay) out.push(o);
    });
    return { filtered: out.sort(SORTS[sort][1]), statusCounts: sc, payCounts: pc };
  }, [all, search, period, min, max, statuses, pay, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, totalPages);
  const items = useMemo(() => filtered.slice((current - 1) * size, current * size), [filtered, current, size]);
  const loading = isLoading || !token;
  const animKey = items.map((o) => o.id).join('|');

  useEffect(() => {
    if (!loading && !isError && page !== current) setQuery({ page: current });
  }, [loading, isError, page, current, setQuery]);

  useEffect(() => {
    if (!gridRef.current || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-card]', { autoAlpha: 0, y: 16, duration: 0.38, ease: 'power2.out', stagger: 0.045, clearProps: 'opacity,visibility,transform' });
      gsap.from('[data-step]', { scaleX: 0, duration: 0.3, delay: 0.2, stagger: 0.02, clearProps: 'transform' });
    }, gridRef);
    return () => ctx.revert();
  }, [animKey]);

  const changePage = useCallback((p) => {
    setQuery({ page: p });
    const lenis = window[LENIS_KEY];
    if (lenis) lenis.scrollTo(0, { duration: 0.8 });
    else window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
    headingRef.current?.focus({ preventScroll: true });
  }, [setQuery]);

  const answer = useCallback(async (ok) => {
    const id = confirmId;
    setConfirmId('');
    if (!ok || !ID_RE.test(id) || busy.current.has(id)) return;
    const target = allRef.current.find((o) => o.id === id);
    if (!target || FINAL.has(target.status)) return;
    busy.current.add(id);
    try {
      await api.delete(`/api/users/orders/${encodeURIComponent(id)}/cancel`, cfg);
      qc.setQueryData(['orders'], (list = []) => list.map((o) => (String(o.id) === id ? { ...o, status: 'CANCELLED' } : o)));
      toast({ icon: 'success', title: t('orderCancelled', 'Order cancelled'), timer: 2500 });
    } catch (e) {
      const known = { 401: 'Your session has expired. Please log in again.', 403: 'You are not allowed to perform this action.', 404: 'We could not find this order. Please refresh.' };
      toast({ icon: 'error', title: known[e?.response?.status] || "We couldn't cancel this order. Please try again.", timer: 3500 });
    } finally {
      busy.current.delete(id);
      qc.invalidateQueries({ queryKey: ['orders'] });
    }
  }, [confirmId, cfg, qc, t]);

  const reset = (extra) => {
    setSearch('');
    setQuery({ period: null, sort: null, status: null, pay: null, min: null, max: null, ...extra });
  };
  const activeCount = statuses.length + (pay ? 1 : 0) + (period !== '3m' ? 1 : 0) + (min != null || max != null ? 1 : 0);
  const hasFilters = activeCount > 0 || !!search || sort !== 'newest';
  const clearLabel = t('clear', 'Clear');

  const panel = (
    <>
      <FilterGroup title={t('sortBy', 'Sort by')}>
        <SortList
          label={t('sortBy', 'Sort by')} value={sort} onChange={(v) => setQuery({ sort: v === 'newest' ? null : v })}
          options={Object.entries(SORTS).map(([value, [fb]]) => ({ value, label: t(`sort_${value}`, fb) }))}
        />
      </FilterGroup>
      <FilterGroup title={t('status', 'Status')} count={statuses.length} showClear={statuses.length > 0} onClear={() => setQuery({ status: null })} clearLabel={clearLabel}>
        {STATUSES.map((s) => (
          <FilterOption
            key={s} active={statuses.includes(s)} count={statusCounts[s] || 0} label={t(`status_${s}`, STATUS_TEXT[s][0])}
            onClick={() => setQuery({ status: (statuses.includes(s) ? statuses.filter((x) => x !== s) : [...statuses, s]).join(',') })}
          />
        ))}
      </FilterGroup>
      <FilterGroup title={t('period', 'Period')} showClear={period !== '3m'} onClear={() => setQuery({ period: null })} clearLabel={clearLabel}>
        {PERIODS.map(([v, fb]) => (
          <FilterOption key={v} radio active={period === v} label={t(`period_${v}`, fb)} onClick={() => setQuery({ period: v === '3m' ? null : v })} />
        ))}
      </FilterGroup>
      {maxPrice > 0 && (
        <FilterGroup title={t('orderTotal', 'Order total (EGP)')} showClear={min != null || max != null} onClear={() => setQuery({ min: null, max: null })} clearLabel={clearLabel}>
          <PriceRange
            min={0} max={maxPrice} step={priceStep(maxPrice)} value={[min ?? 0, max ?? maxPrice]}
            minLabel={t('minPrice', 'Minimum total')} maxLabel={t('maxPrice', 'Maximum total')}
            onChange={([a, b]) => setQuery({ min: a > 0 ? a : null, max: b < maxPrice ? b : null })}
          />
        </FilterGroup>
      )}
      {Object.keys(payCounts).length > 0 && (
        <FilterGroup title={t('paymentMethod', 'Payment method')} showClear={!!pay} onClear={() => setQuery({ pay: null })} clearLabel={clearLabel}>
          {Object.entries(payCounts).map(([v, c]) => (
            <FilterOption key={v} radio active={pay === v} count={c} label={v} onClick={() => setQuery({ pay: pay === v ? null : v })} />
          ))}
        </FilterGroup>
      )}
    </>
  );

  const grid = 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3';
  const cta = `mt-3 min-h-11 cursor-pointer rounded-full bg-[#39ff88] px-5 text-sm font-bold text-[#052e1e] ${PRESS} ${FOCUS}`;
  let content;
  if (loading) {
    content = (
      <div className={grid} role="status" aria-label={t('loading', 'Loading…')}>
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-80 animate-pulse rounded-3xl bg-[color:var(--soft)] motion-reduce:animate-none" />)}
      </div>
    );
  } else if (isError && !all.length) {
    content = (
      <div role="alert" className="py-16 text-center">
        <h2 className="text-lg font-extrabold">{t('ordersError', 'Could not load your orders')}</h2>
        <button type="button" onClick={() => refetch()} className={cta}>{t('tryAgain', 'Try again')}</button>
      </div>
    );
  } else if (!filtered.length) {
    content = (
      <div className="flex flex-col items-center py-12 text-center">
        <OrderArt status="PENDING" />
        <h2 className="mt-3 text-lg font-extrabold">{t('noItemsFound', 'No orders found')}</h2>
        <button type="button" onClick={() => (all.length ? reset({ period: 'all' }) : navigate('/devices'))} className={cta}>
          {all.length ? t('showAllOrders', 'Show all orders') : t('startShopping', 'Start shopping')}
        </button>
      </div>
    );
  } else {
    content = (
      <>
        <div ref={gridRef} className={grid}>
          {items.map((o, i) => <OrderCard key={o.id} order={o} priority={i < 3} t={t} onCancel={setConfirmId} />)}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
          <Pager page={current} totalPages={totalPages} onChange={changePage} navLabel={t('pagination', 'Pagination')} prevLabel={t('prevPage', 'Previous page')} nextLabel={t('nextPage', 'Next page')} />
          <Dropdown
            className="w-48" label={t('perPage', 'Rows')} value={size}
            onChange={(v) => setQuery({ size: v === PAGE_SIZES[0] ? null : v })}
            options={PAGE_SIZES.map((n) => ({ value: n, label: String(n) }))}
          />
        </div>
      </>
    );
  }

  return (
    <div dir={dir} lang={language} className={`mo ${darkMode ? 'mo-dark' : ''} min-h-screen [overflow-x:clip]`}>
      <Toaster darkMode={darkMode} />
      <main className="mx-auto grid w-full max-w-[1680px] gap-6 px-4 pb-32 pt-5 sm:px-6 md:pb-12 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {isDesktop && (
          <div data-lenis-prevent="" className="fk-noscroll sticky top-4 max-h-[calc(100dvh-2rem)] self-start overflow-y-auto">
            <FilterSidebar label={t('filters', 'Filters')} title={t('filters', 'Filters')} bodyClassName="p-5">{panel}</FilterSidebar>
          </div>
        )}
        <section className="min-w-0">
          <h1 ref={headingRef} tabIndex={-1} className="sr-only">{t('orders', 'Orders')}</h1>
          <FilterToolbar
            count={filtered.length} countLabel={t('orders', 'Orders')} hasFilters={hasFilters}
            onClearAll={() => reset()} clearAllLabel={t('clearAll', 'Clear all')}
          >
            <SearchField
              value={search} max={SEARCH_MAX} delay={SEARCH_DELAY} placeholder={t('findItems', 'Find items')} ariaLabel={t('search', 'Search')} clearLabel={clearLabel}
              onChange={onSearch}
            />
            {!isDesktop && (
              <Chip onClick={() => setDrawer(true)} ariaHaspopup="dialog" icon={<FiSliders aria-hidden="true" />}>
                {t('filters', 'Filters')} {activeCount > 0 && <CountBadge count={activeCount} />}
              </Chip>
            )}
          </FilterToolbar>
          {content}
        </section>
      </main>
      {drawer && !isDesktop && (
        <FilterSheet
          onClose={closeDrawer} title={t('filters', 'Filters')} closeLabel={t('close', 'Close')}
          clearLabel={t('clearAll', 'Clear all')} applyLabel={`${t('showResults', 'Show results')} (${filtered.length})`}
          hasFilters={hasFilters} onClear={() => reset()}
        >
          {panel}
        </FilterSheet>
      )}
      {confirmId && <ConfirmDialog t={t} onAnswer={answer} />}
    </div>
  );
};

export { queryClient };

export default function MyOrders(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <MyOrdersContent darkMode={!!props.darkMode} />
    </QueryClientProvider>
  );
}