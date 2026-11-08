import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo } from 'react';
import {
  FiShoppingCart, FiTruck, FiTrash2, FiChevronDown, FiCheck, FiMapPin, FiPackage, FiArrowLeft, FiLock, FiShield, FiMinus, FiPlus, FiClock, FiRefreshCw,
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, QueryClientProvider } from '@tanstack/react-query';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import queryClient from '../common/utils/queryClient';
import useAuthStore from '../common/store/Auth';
import { money } from '../components/user/Device3D';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import { useResolvedImage, resolveImageSrc } from '../common/utils/productutils';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';

export { queryClient };

const CART_TRANSLATIONS = { en: enTranslations.cart, ar: arTranslations.cart, fr: frTranslations.cart };
const getCartTranslation = (language, key) => CART_TRANSLATIONS[language]?.[key] || CART_TRANSLATIONS.en?.[key] || key;

const LOCAL_TEXT = {
  en: {
    confirmTitle: 'Confirm your order', confirmText: 'Please review your order before placing it.',
    confirmOrder: 'Confirm order', cancel: 'Cancel', deliverTo: 'Deliver to', itemsLabel: 'Items', paymentLabel: 'Payment',
    clearCart: 'Clear cart', secureCheckout: 'Secure checkout', each: 'each', shoppingCart: 'Shopping cart',
    estimatedDelivery: 'Estimated delivery', recommended: 'Recommended for you', viewProduct: 'View product',
    cartErrorTitle: 'We could not load your cart', cartErrorText: 'Something went wrong while loading your cart. Please try again.', tryAgain: 'Try again',
    imageUnavailable: 'Image unavailable',
  },
  ar: {
    confirmTitle: 'تأكيد طلبك', confirmText: 'يرجى مراجعة طلبك قبل إتمامه.',
    confirmOrder: 'تأكيد الطلب', cancel: 'إلغاء', deliverTo: 'التوصيل إلى', itemsLabel: 'المنتجات', paymentLabel: 'الدفع',
    clearCart: 'إفراغ السلة', secureCheckout: 'دفع آمن', each: 'للقطعة', shoppingCart: 'سلة التسوق',
    estimatedDelivery: 'التوصيل المتوقع', recommended: 'مقترح لك', viewProduct: 'عرض المنتج',
    cartErrorTitle: 'تعذر تحميل السلة', cartErrorText: 'حدث خطأ أثناء تحميل سلتك. يرجى المحاولة مرة أخرى.', tryAgain: 'حاول مرة أخرى',
    imageUnavailable: 'الصورة غير متاحة',
  },
  fr: {
    confirmTitle: 'Confirmer votre commande', confirmText: 'Vérifiez votre commande avant de la valider.',
    confirmOrder: 'Confirmer la commande', cancel: 'Annuler', deliverTo: 'Livrer à', itemsLabel: 'Articles', paymentLabel: 'Paiement',
    clearCart: 'Vider le panier', secureCheckout: 'Paiement sécurisé', each: 'l’unité', shoppingCart: 'Panier',
    estimatedDelivery: 'Livraison estimée', recommended: 'Suggestions pour vous', viewProduct: 'Voir le produit',
    cartErrorTitle: 'Impossible de charger votre panier', cartErrorText: 'Une erreur est survenue lors du chargement de votre panier. Veuillez réessayer.', tryAgain: 'Réessayer',
    imageUnavailable: 'Image indisponible',
  },
};
const localText = (language, key) => LOCAL_TEXT[language]?.[key] || LOCAL_TEXT.en[key];

const productPath = (id) => `/devices/${encodeURIComponent(id)}`;

const DATE_LOCALES = { en: 'en-GB', ar: 'ar-EG', fr: 'fr-FR' };
const DELIVERY_DAYS = 3;
const MAX_QTY = 99;
const MAX_PRODUCTS = 500;
const RECOMMENDED_COUNT = 4;
const PRIORITY_IMAGES = 2;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const CTRL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/g;
const EMPTY_LIST = Object.freeze([]);
const EMPTY_OBJECT = Object.freeze({});
const EMPTY_SET = new Set();
const SKELETON_ROWS = [1, 2, 3, 4];

const CART_CSS = `
  @font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
  html.lenis,html.lenis body{height:auto}
  .lenis.lenis-smooth{scroll-behavior:auto!important}
  .lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
  .lenis.lenis-stopped{overflow:clip}
  .ct{--dx:1;--pg:#ffffff;--pgtx:#052e1e;--pgmu:rgba(5,46,30,.68);--band:#047857;--bandtx:#ffffff;--card:#ffffff;--txt:#052e1e;--mut:rgba(5,46,30,.68);--line:#e5e7eb;--bd:#000000;--shd:#000000;--soft:#f3f4f6;--acc:#059669;--ring:#000000;--ink:#000000;--sale:#c2410c;background:var(--pg);color:var(--pgtx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  .ct[dir=rtl]{--dx:-1}
  .ct-dark{--pg:#141414;--pgtx:#ffffff;--pgmu:rgba(255,255,255,.66);--band:#022c22;--bandtx:#39ff88;--card:#1c1c1e;--txt:#ffffff;--mut:rgba(255,255,255,.66);--line:rgba(255,255,255,.16);--bd:rgba(255,255,255,.42);--shd:#0b4a35;--soft:#2a2a2e;--acc:#39ff88;--ring:#39ff88;--ink:#000000;--sale:#fdba74;color-scheme:dark}
  .ct[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
  .ct[lang=ar] *{letter-spacing:0!important}
  .ct button,.ct input{font-family:inherit}
  @keyframes ctFade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes ctPop { from { opacity: 0; transform: translateY(-4px) scale(.98); } to { opacity: 1; transform: none; } }
  @keyframes ctZoom { from { opacity: 0; transform: translateY(10px) scale(.96); } to { opacity: 1; transform: none; } }
  @keyframes ctRise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  @keyframes ctFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
  @keyframes ctTwinkle { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
  @keyframes ctOrbit { to { stroke-dashoffset: -44; } }
  .ct-fade { animation: ctFade .14s ease-out both; }
  .ct-pop { animation: ctPop .12s ease-out both; transform-origin: top; }
  .ct-zoom { animation: ctZoom .2s cubic-bezier(.2,.8,.2,1) both; }
  .ct-rise { animation: ctRise .22s cubic-bezier(.2,.8,.2,1) both; }
  .ct-float { animation: ctFloat 3.2s ease-in-out infinite; }
  .ct-float-2 { animation: ctFloat 4s ease-in-out .6s infinite; }
  .ct-float-3 { animation: ctFloat 3.6s ease-in-out 1.1s infinite; }
  .ct-twinkle { animation: ctTwinkle 2s ease-in-out infinite; }
  .ct-orbit { animation: ctOrbit 6s linear infinite; }
  .ct-sb { scrollbar-width: thin; scrollbar-color: var(--acc) var(--soft); }
  @media (prefers-reduced-motion: reduce) {
    .ct-fade, .ct-pop, .ct-zoom, .ct-rise, .ct-float, .ct-float-2, .ct-float-3, .ct-twinkle, .ct-orbit { animation: none; }
  }
`;

let cartStylesInjected = false;
const injectCartStylesOnce = () => {
  if (cartStylesInjected || typeof document === 'undefined') return;
  if (document.head.querySelector('style[data-cart-styles]')) { cartStylesInjected = true; return; }
  const tag = document.createElement('style');
  tag.setAttribute('data-cart-styles', 'true');
  tag.textContent = `${EXTRAS_CSS}${CART_CSS}`;
  document.head.appendChild(tag);
  cartStylesInjected = true;
};
injectCartStylesOnce();

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const SH = (n) => `[box-shadow:calc(var(--dx)*${n}px)_${n}px_0_0_var(--shd)]`;

const BTN =
  'inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-xl font-bold ' +
  'transition-[transform,background-color,border-color,box-shadow,opacity] duration-150 motion-reduce:transition-none active:translate-y-0.5 active:[box-shadow:none] ' +
  `disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const BTN_ACCENT = `${BTN} border-[3px] border-black bg-[#39ff88] text-emerald-950 ${SH(3)} hover:bg-[#7dffb0]`;
const BTN_PLAIN = `${BTN} border-2 border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH(2)} hover:bg-[color:var(--soft)]`;

const CARD = `rounded-2xl border-[3px] border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH(4)}`;
const CARD_INNER = `rounded-2xl border-[3px] border-dotted border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH(4)}`;
const PLAIN = 'rounded-2xl border-[3px] border-solid border-[color:var(--bd)] text-[color:var(--pgtx)]';
const HEAD = 'rounded-xl border-2 border-dotted border-[color:var(--bd)] bg-transparent text-[color:var(--txt)]';
const DOTTED_ROW = 'rounded-xl border-2 border-dotted border-[color:var(--bd)] bg-transparent';

const TILE = 'flex flex-shrink-0 items-center justify-center rounded-lg border-2 border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--acc)]';

const cleanText = (v, max = 120) => String(v ?? '').normalize('NFKC').replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, max);
const round2 = (n) => Math.round(n * 100) / 100;
const toMoney = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0;
};

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const showToast = (icon, title, timer = 2500) => toast({ icon, title: cleanText(title, 200), timer });

const friendlyError = (err, fallback) => {
  const status = err?.response?.status;
  const data = err?.response?.data || {};
  const raw = cleanText(data.message, 200);
  const code = cleanText(data.error_code || data.code, 40);
  if (/cart is empty/i.test(raw)) return 'Your cart is empty. Add a product before placing an order.';
  if (/stock|insufficient|not enough/i.test(raw)) {
    return status && status < 500 ? raw : 'Not enough stock is available for the requested quantity. Please lower the quantity and try again.';
  }
  if (/address/i.test(raw)) return 'The selected delivery address could not be used. Please choose another address.';
  if (/order not found/i.test(raw) || status === 404) return 'We could not find this order. Please refresh and try again.';
  if (status === 403) return 'You are not allowed to perform this action.';
  if (status >= 500 || /RUNTIME_ERROR|RT_001/i.test(`${raw} ${code}`) || !raw) return fallback;
  return raw;
};

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenisInstance = null;

const useLenis = () => {
  useEffect(() => {
    if (prefersReduced()) return undefined;
    const lenis = new Lenis({
      duration: 1.1,
      easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
    });
    lenisInstance = lenis;
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      if (lenisInstance === lenis) lenisInstance = null;
    };
  }, []);
};

const useLenisLock = (locked) => {
  useEffect(() => {
    if (!lenisInstance) return undefined;
    if (locked) lenisInstance.stop();
    else lenisInstance.start();
    return () => { lenisInstance?.start(); };
  }, [locked]);
};

const scrollToTopNow = () => {
  if (lenisInstance) lenisInstance.scrollTo(0, { immediate: true, force: true });
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
};

const useStagger = (key) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const items = Array.from(el.children);
    if (!items.length) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 24 },
        { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.07, ease: 'power3.out', clearProps: 'opacity,visibility,transform' },
      );
    }, el);
    return () => ctx.revert();
  }, [key]);
  return ref;
};

const cartKeyFor = (userId) => ['cartItems', userId ?? 'anon'];
const addrKeyFor = (userId) => ['addresses', userId ?? 'anon'];

const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;

const imageValue = (i) => {
  if (typeof i === 'string') return i;
  if (!i || typeof i !== 'object') return '';
  const v = i.url || i.imageUrl || i.path || i.src || i.location || i.fileName || i.name || '';
  return typeof v === 'string' ? v : '';
};

const cleanImage = (v) => {
  let s = imageValue(v);
  if (typeof s !== 'string') return '';
  s = s.trim().replace(/^["']+|["']+$/g, '');
  if (!s || s.length > 2048 || /[\u0000-\u001f\u007f<>`]/.test(s)) return '';
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch { return ''; }
  }
  s = s.replace(/(https?:)\/+(?=[^/])/i, '$1//');
  const at = s.search(/https?:\/\//i);
  if (at > 0) s = s.slice(at);
  else if (s.startsWith('//')) s = `https:${s}`;
  return UNSAFE_SCHEME.test(s) ? '' : s;
};

const safeImgSrc = (value) => {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  if (!s || s.startsWith('//') || s.length > 4096) return '';
  if (s.startsWith('blob:')) return s;
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(s)) return s;
  if (typeof window === 'undefined') return '';
  try {
    const u = new URL(s, window.location.origin);
    if (u.username || u.password) return '';
    if (u.protocol === 'https:') return s;
    if (u.protocol !== 'http:') return '';
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (window.location.protocol === 'https:' && !local) return u.href.replace(/^http:/, 'https:');
    return s;
  } catch {
    return '';
  }
};

const COVER_KEYS = [
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
  'productImageUrl', 'productImage',
];
const LIST_KEYS = ['images', 'imageUrls', 'gallery', 'photos', 'pictures', 'imagePaths'];
const OLD_PRICE_FIELDS = ['originalPrice', 'oldPrice', 'compareAtPrice', 'listPrice'];

const firstFromList = (list) => {
  if (!Array.isArray(list)) return '';
  const max = Math.min(list.length, 6);
  for (let i = 0; i < max; i += 1) {
    const v = cleanImage(list[i]);
    if (v) return v;
  }
  return '';
};

const pickCover = (p) => {
  if (!p || typeof p !== 'object') return '';
  for (const k of COVER_KEYS) {
    const v = cleanImage(p[k]);
    if (v) return v;
  }
  for (const k of LIST_KEYS) {
    const v = firstFromList(p[k]);
    if (v) return v;
  }
  return '';
};

const pickImage = (item) => pickCover(item) || pickCover(item?.product) || '';

const pickOldPrice = (item) => {
  const nested = item?.product || EMPTY_OBJECT;
  for (const k of OLD_PRICE_FIELDS) {
    const v = toMoney(item?.[k] ?? nested[k]);
    if (v > 0) return v;
  }
  return 0;
};

const productIdOf = (item) => {
  const id = item?.productId ?? item?.product?.id;
  return id == null ? '' : String(id);
};

const normalizeCart = (items) =>
  (Array.isArray(items) ? items : [])
    .filter((i) => i && i.id != null && ID_RE.test(String(i.id)))
    .map((i) => {
      const price = toMoney(i.productPrice ?? i.product?.price);
      const oldPrice = pickOldPrice(i);
      return {
        ...i,
        _img: pickImage(i),
        productName: cleanText(i.productName ?? i.product?.name, 160),
        productPrice: price,
        productOldPrice: oldPrice > price && price > 0 ? oldPrice : 0,
        quantity: Math.min(MAX_QTY, Math.max(1, Math.trunc(Number(i.quantity)) || 1)),
      };
    });

const normalizeAddresses = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((a) => a && a.id != null && ID_RE.test(String(a.id)))
    .map((a) => ({ ...a, street: cleanText(a.street, 120), city: cleanText(a.city, 60) }));

const fetchCart = async ({ signal }) => {
  const items = (await api.get('/api/cart', { signal })).data?.items;
  return Array.isArray(items) ? items : [];
};
const fetchAddresses = async ({ signal }) => {
  const content = (await api.get('/api/users/addresses', { signal })).data?.content;
  return Array.isArray(content) ? content : [];
};
const fetchProducts = async ({ signal }) => {
  const res = await api.get('/api/products', { signal });
  const list = res.data?.content || res.data || [];
  if (!Array.isArray(list)) return EMPTY_LIST;
  const out = [];
  for (const p of list) {
    if (out.length >= MAX_PRODUCTS) break;
    if (!p || p.id == null || !ID_RE.test(String(p.id))) continue;
    out.push({
      id: String(p.id),
      name: cleanText(p.name, 160),
      price: toMoney(p.price),
      img: pickCover(p),
    });
  }
  return out;
};

export function prefetchCart(token) {
  const state = useAuthStore.getState();
  if (!(token || state.accessToken)) return;
  queryClient.prefetchQuery({ queryKey: cartKeyFor(state.userId), queryFn: fetchCart, staleTime: 15000 });
  queryClient.prefetchQuery({ queryKey: addrKeyFor(state.userId), queryFn: fetchAddresses, staleTime: 5 * 60 * 1000 });
}

const Sparkle = ({ x, y, s = 1, delay = 0, fill = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="ct-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--txt)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const ArtFrame = ({ children }) => (
  <svg viewBox="0 0 240 200" className="h-44 w-auto max-w-full sm:h-52" role="img" aria-hidden="true" focusable="false">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle cx="120" cy="96" r="58" fill="none" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--txt)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
    {children}
  </svg>
);

const EmptyCartArt = memo(() => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const body = `${uid}body`;
  const glow = `${uid}glow`;
  const shine = `${uid}shine`;
  return (
    <svg viewBox="0 0 280 220" className="h-48 w-auto max-w-full sm:h-60" role="img" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={body} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b6ffd2" />
          <stop offset="0.55" stopColor="#39ff88" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <radialGradient id={glow} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#39ff88" stopOpacity=".38" />
          <stop offset="1" stopColor="#39ff88" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".75" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle cx="140" cy="108" r="104" fill={`url(#${glow})`} />
      <circle cx="140" cy="108" r="86" fill="var(--soft)" />
      <circle className="ct-orbit" cx="140" cy="108" r="70" fill="none" stroke="var(--acc)" strokeOpacity=".7" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 10" />
      <ellipse cx="144" cy="198" rx="74" ry="8" fill="var(--txt)" opacity=".12" />

      <g className="ct-float-3">
        <g transform="rotate(-12 58 84)">
          <rect x="34" y="52" width="50" height="66" rx="12" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
          <rect x="42" y="62" width="34" height="38" rx="6" fill="var(--soft)" />
          <path d="M48 90 L56 80 L62 87 L68 78 L72 90 Z" fill="var(--acc)" opacity=".8" />
          <circle cx="51" cy="69" r="3" fill="#39ff88" stroke="var(--txt)" strokeWidth="1.5" />
          <rect x="49" y="105" width="20" height="4" rx="2" fill="var(--txt)" opacity=".55" />
        </g>
      </g>

      <g className="ct-float">
        <g transform="rotate(10 224 70)">
          <rect x="198" y="38" width="52" height="64" rx="12" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
          <rect x="212" y="52" width="24" height="24" rx="5" fill="#39ff88" stroke="var(--txt)" strokeWidth="2.5" />
          <path d="M217 47 V52 M224 47 V52 M231 47 V52 M217 76 V81 M224 76 V81 M231 76 V81 M207 58 H212 M207 66 H212 M236 58 H241 M236 66 H241" stroke="var(--txt)" strokeWidth="2" strokeLinecap="round" />
          <rect x="208" y="88" width="32" height="4" rx="2" fill="var(--txt)" opacity=".55" />
        </g>
      </g>

      <g className="ct-float-2">
        <path d="M70 70 H92 L106 146 H206" fill="none" stroke="var(--txt)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M96 94 H214 Q222 94 220 102 L206 140 Q204 146 198 146 H112 Q106 146 104 140 Z" fill={`url(#${body})`} stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M104 100 H212 Q216 100 215 104 L211 114 H108 Z" fill={`url(#${shine})`} opacity=".7" />
        <path d="M130 100 L134 142 M158 100 L158 142 M186 100 L182 142" stroke="var(--txt)" strokeOpacity=".28" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="122" cy="170" r="13" fill="var(--card)" stroke="var(--txt)" strokeWidth="4" />
        <circle cx="122" cy="170" r="4.5" fill="#39ff88" stroke="var(--txt)" strokeWidth="2" />
        <circle cx="190" cy="170" r="13" fill="var(--card)" stroke="var(--txt)" strokeWidth="4" />
        <circle cx="190" cy="170" r="4.5" fill="#39ff88" stroke="var(--txt)" strokeWidth="2" />
      </g>

      <g className="ct-float">
        <circle cx="158" cy="58" r="17" fill="var(--card)" stroke="var(--txt)" strokeWidth="3.5" strokeDasharray="3 5" />
        <path d="M158 49 V67 M149 58 H167" stroke="var(--acc)" strokeWidth="4.5" strokeLinecap="round" />
      </g>

      <g transform="translate(26 150) scale(.8)">
        <path className="ct-twinkle" d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z" fill="#39ff88" stroke="var(--txt)" strokeWidth="1.8" strokeLinejoin="round" />
      </g>
      <g transform="translate(252 150) scale(.65)">
        <path className="ct-twinkle" style={{ animationDelay: '.9s' }} d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z" fill="var(--card)" stroke="var(--txt)" strokeWidth="1.8" strokeLinejoin="round" />
      </g>
      <circle cx="40" cy="30" r="4" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
      <circle cx="262" cy="104" r="3.5" fill="#39ff88" stroke="var(--txt)" strokeWidth="2" />
    </svg>
  );
});

const SuccessArt = memo(() => (
  <ArtFrame>
    <g className="ct-float-2" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <rect x="78" y="98" width="84" height="62" rx="6" fill="var(--card)" />
      <rect x="70" y="82" width="100" height="22" rx="6" fill="var(--soft)" />
      <rect x="112" y="82" width="16" height="78" fill="#39ff88" />
      <path d="M120 82 C104 62 88 70 98 80 C104 86 118 82 120 82 Z M120 82 C136 62 152 70 142 80 C136 86 122 82 120 82 Z" fill="#39ff88" strokeWidth="3" />
    </g>
    <g className="ct-float">
      <circle cx="172" cy="68" r="26" fill="#39ff88" stroke="var(--txt)" strokeWidth="4" />
      <path d="M160 68 L169 77 L185 58" fill="none" stroke="#022c22" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </ArtFrame>
));

const ErrorArt = memo(() => (
  <ArtFrame>
    <g className="ct-float">
      <path d="M120 48 L176 146 H64 Z" fill="var(--card)" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M120 68 L162 140 H78 Z" fill="#39ff88" opacity=".45" />
      <path d="M120 88 V114" stroke="var(--txt)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="120" cy="128" r="4.5" fill="var(--txt)" />
      <path d="M48 100 a14 14 0 0 1 14 -14 M42 110 a24 24 0 0 1 20 -24" fill="none" stroke="var(--sale)" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <path d="M192 100 a14 14 0 0 0 -14 -14 M198 110 a24 24 0 0 0 -20 -24" fill="none" stroke="var(--sale)" strokeWidth="3" strokeLinecap="round" opacity=".8" />
    </g>
  </ArtFrame>
));

const ProductFallbackArt = memo(({ name, darkMode }) => (
  <svg viewBox="0 0 200 150" className="h-full w-full p-3" role="img" aria-label={name || ''} focusable="false">
    <rect x="46" y="26" width="108" height="86" rx="16" fill="none" stroke="var(--mut)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 6" transform="translate(7 7)" />
    <rect x="46" y="26" width="108" height="86" rx="16" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
    <circle cx="76" cy="52" r="9" fill={darkMode ? '#fde68a' : '#fcd34d'} stroke="var(--txt)" strokeWidth="2.5" />
    <path d="M47 98 L78 68 L98 88 L120 60 L153 98 Q153 112 137 112 H63 Q47 112 47 98 Z" fill="var(--soft)" stroke="var(--txt)" strokeWidth="3" strokeLinejoin="round" />
    <path d="M110 70 L120 60 L130 72" fill="none" stroke="var(--mut)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity=".6" />
    <circle cx="150" cy="106" r="17" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
    <path d="M150 98 V107" stroke="var(--txt)" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="150" cy="113" r="2.2" fill="var(--txt)" />
    <path d="M30 44 V56 M24 50 H36" stroke="var(--acc)" strokeWidth="3" strokeLinecap="round" />
    <path d="M172 34 V42 M168 38 H176" stroke="var(--acc)" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="36" cy="108" r="3.5" fill="none" stroke="var(--mut)" strokeWidth="2" />
  </svg>
));

const ProductThumb = memo(({ raw, name, darkMode, priority = false, ratio = 'aspect-[4/3]' }) => {
  const { src: hookSrc, failed, onError: hookError } = useResolvedImage(raw);
  const direct = useMemo(() => {
    if (!raw || typeof raw !== 'string') return '';
    const path = /^(https?:)?\/\//i.test(raw) || raw.startsWith('/') || raw.startsWith('blob:') ? raw : `/${raw}`;
    try { return String(resolveImageSrc(path) || path); } catch { return ''; }
  }, [raw]);
  const usingDirect = !hookSrc;
  const src = useMemo(() => safeImgSrc(hookSrc || direct), [hookSrc, direct]);
  const [directBad, setDirectBad] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => { setDirectBad(false); }, [raw]);
  useEffect(() => { setLoaded(false); }, [src]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src]);

  const handleLoad = useCallback(() => setLoaded(true), []);
  const handleError = useCallback((e) => {
    if (usingDirect) setDirectBad(true);
    else hookError?.(e);
  }, [usingDirect, hookError]);
  const showArt = !src || (usingDirect ? directBad : failed);

  return (
    <div className={`relative w-full overflow-hidden bg-white [contain:layout_paint] ${ratio}`}>
      {showArt ? (
        <div className="absolute inset-0 bg-[color:var(--soft)]">
          <ProductFallbackArt name={name} darkMode={darkMode} />
        </div>
      ) : (
        <>
          {!loaded && <div aria-hidden="true" className="absolute inset-0 animate-pulse bg-black/5 motion-reduce:animate-none" />}
          <img
            key={src}
            ref={imgRef}
            src={src}
            alt={name || ''}
            width={480}
            height={384}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'low'}
            referrerPolicy="no-referrer"
            draggable={false}
            onLoad={handleLoad}
            onError={handleError}
            className={`absolute inset-0 h-full w-full bg-white object-contain p-2 transition-opacity duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      )}
    </div>
  );
});

const IconTile = memo(({ Icon, className = 'h-10 w-10', iconClassName = 'h-5 w-5' }) => (
  <span aria-hidden="true" className={`${TILE} ${className}`}>
    <Icon className={iconClassName} />
  </span>
));

const SkeletonBlock = ({ className }) => (
  <div className={`animate-pulse rounded-xl bg-[color:var(--soft)] motion-reduce:animate-none ${className}`} />
);

const CartPageSkeleton = memo(({ withAside = true }) => (
  <div
    role="status"
    aria-busy="true"
    className={`grid items-start gap-6 ${withAside ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : ''}`}
  >
    <div className="grid gap-6 md:grid-cols-2">
      {SKELETON_ROWS.map((i) => <SkeletonBlock key={i} className="h-[200px]" />)}
    </div>
    {withAside && (
      <div className="space-y-4">
        <SkeletonBlock className="h-8 w-40" />
        <SkeletonBlock className="h-5 w-full" />
        <SkeletonBlock className="h-12 w-full" />
      </div>
    )}
  </div>
));

const StepIndicator = memo(({ current, t }) => {
  const steps = [
    { id: 'cart', Icon: FiShoppingCart, label: t('cart') },
    { id: 'checkout', Icon: FiMapPin, label: t('delivery') },
    { id: 'complete', Icon: FiCheck, label: t('done') },
  ];
  const idx = steps.findIndex((s) => s.id === current);
  return (
    <ol className="flex select-none items-center" aria-label="Checkout progress">
      {steps.map((s, i) => {
        const reached = i <= idx;
        return (
          <React.Fragment key={s.id}>
            <li className="flex items-center gap-2" aria-current={i === idx ? 'step' : undefined}>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-extrabold transition-colors duration-150 motion-reduce:transition-none ${
                  reached ? 'border-black bg-[#39ff88] text-emerald-950' : 'border-dotted border-[color:var(--bd)] bg-[color:var(--soft)] text-[color:var(--mut)]'
                }`}
              >
                {i < idx ? <FiCheck className="h-4 w-4" strokeWidth={3} /> : <s.Icon className="h-4 w-4" />}
              </span>
              <span className={`text-xs font-bold sm:text-sm ${reached ? '' : 'text-[color:var(--mut)]'}`}>{s.label}</span>
            </li>
            {i < steps.length - 1 && (
              <li aria-hidden="true" className="mx-2 h-1.5 flex-1 overflow-hidden rounded-full bg-[color:var(--line)] sm:mx-4">
                <div className={`h-full rounded-full bg-[#39ff88] transition-[width] duration-200 ease-out motion-reduce:transition-none ${i < idx ? 'w-full' : 'w-0'}`} />
              </li>
            )}
          </React.Fragment>
        );
      })}
    </ol>
  );
});

const STEP_BTN = `${BTN} h-8 w-8 flex-shrink-0 !rounded-full text-[color:var(--txt)] hover:bg-[color:var(--soft)] active:!translate-y-0`;

const CartItem = memo(({ item, priority, onUpdate, onRemove, onOpen, t, viewLabel, eachLabel, deliveryLabel, busy, darkMode }) => {
  const qty = Number(item.quantity);
  const lineTotal = round2(item.productPrice * qty);
  const oldPrice = item.productOldPrice;
  const hasDiscount = oldPrice > item.productPrice && item.productPrice > 0;
  const discountPct = hasDiscount ? Math.round((1 - item.productPrice / oldPrice) * 100) : 0;
  const pid = productIdOf(item);
  const dec = useCallback(() => onUpdate(item.id, qty - 1), [onUpdate, item.id, qty]);
  const inc = useCallback(() => onUpdate(item.id, qty + 1), [onUpdate, item.id, qty]);
  const remove = useCallback(() => onRemove(item.id), [onRemove, item.id]);
  const open = useCallback(() => onOpen(pid), [onOpen, pid]);
  return (
    <article
      aria-busy={busy}
      className={`flex h-full min-w-0 flex-col gap-4 p-3 transition-opacity duration-150 sm:p-4 ${CARD} ${busy ? 'opacity-60' : ''}`}
    >
      <div className={`${HEAD} flex items-start justify-between gap-3 px-3.5 py-3`}>
        <h2 className="line-clamp-2 min-w-0 flex-1 text-sm font-bold leading-snug">{item.productName}</h2>
        <div className="flex-shrink-0 text-end">
          <p dir="ltr" className="text-base font-extrabold tabular-nums">{money(lineTotal)}</p>
          {hasDiscount && (
            <p dir="ltr" className="mt-0.5 flex items-center justify-end gap-1.5 text-xs font-medium tabular-nums">
              <span className="line-through opacity-70">{money(round2(oldPrice * qty))}</span>
              <span className="font-bold text-[color:var(--sale)]">-{discountPct}%</span>
            </p>
          )}
          {qty > 1 && (
            <p dir="ltr" className="mt-0.5 text-xs font-medium tabular-nums opacity-80">{money(item.productPrice)} {eachLabel}</p>
          )}
        </div>
      </div>

      <div className="flex flex-1 gap-3 px-1 pb-1 sm:gap-4">
        <button
          type="button"
          onClick={open}
          aria-label={`${viewLabel}: ${item.productName}`}
          className={`relative h-24 w-24 flex-shrink-0 cursor-pointer self-start overflow-hidden rounded-xl border-2 border-dotted border-[color:var(--bd)] bg-white sm:h-28 sm:w-28 ${FOCUS}`}
        >
          <ProductThumb raw={item._img} name={item.productName} darkMode={darkMode} priority={priority} ratio="aspect-square" />
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <ul className="space-y-1.5 text-xs font-medium text-[color:var(--mut)]">
            {deliveryLabel && (
              <li className="inline-flex max-w-full items-center gap-1.5 rounded-lg border-2 border-dotted border-[color:var(--bd)] px-2 py-1 font-bold text-[color:var(--txt)]">
                <FiClock className="h-4 w-4 flex-shrink-0 text-[color:var(--acc)]" aria-hidden="true" />
                <span className="truncate">{deliveryLabel}</span>
              </li>
            )}
            <li className="flex items-center gap-1.5">
              <FiTruck className="h-4 w-4 flex-shrink-0 text-[color:var(--acc)]" aria-hidden="true" />
              <span className="truncate">{t('cashOnDelivery')}</span>
            </li>
          </ul>

          <div className="mt-auto flex items-center justify-between gap-2">
            <div className="inline-flex items-center rounded-full border-2 border-dotted border-[color:var(--bd)] bg-[color:var(--card)] p-0.5">
              <button type="button" className={STEP_BTN} disabled={busy} onClick={dec} aria-label={qty <= 1 ? t('removeItem') : t('decreaseQuantity')}>
                {qty <= 1 ? <FiTrash2 className="h-4 w-4 text-rose-500" aria-hidden="true" /> : <FiMinus className="h-4 w-4" aria-hidden="true" />}
              </button>
              <span className="min-w-8 text-center text-sm font-extrabold tabular-nums" aria-live="polite">{qty}</span>
              <button type="button" className={STEP_BTN} disabled={busy || qty >= MAX_QTY} onClick={inc} aria-label={t('increaseQuantity')}>
                <FiPlus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              aria-label={`${t('removeItem')}: ${item.productName}`}
              className={`${BTN_PLAIN} h-9 w-9 text-rose-500 hover:text-rose-600`}
            >
              <FiTrash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
});

const RecommendedCard = memo(({ product, onOpen, darkMode, viewLabel }) => {
  const open = useCallback(() => onOpen(product.id), [onOpen, product.id]);
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={open}
        aria-label={`${viewLabel}: ${product.name}`}
        className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-xl border-2 border-dotted border-[color:var(--bd)] bg-transparent text-start text-[color:var(--pgtx)] ${SH(3)} transition-[transform,box-shadow] duration-150 hover:-translate-y-px active:translate-y-0.5 active:[box-shadow:none] motion-reduce:transition-none ${FOCUS}`}
      >
        <ProductThumb raw={product.img} name={product.name} darkMode={darkMode} ratio="aspect-square" />
        <span className="flex flex-1 flex-col gap-1 p-3">
          <span className="line-clamp-2 text-xs font-semibold leading-snug sm:text-sm">{product.name}</span>
          <span dir="ltr" className="mt-auto text-sm font-extrabold tabular-nums">{money(product.price)}</span>
        </span>
      </button>
    </li>
  );
});

const Recommended = memo(({ products, onOpen, darkMode, title, viewLabel }) => {
  const listRef = useStagger(products.length);
  return (
    <section aria-label={title} className={`p-3 sm:p-4 ${PLAIN}`}>
      <h2 className="mb-4 px-1 text-base font-extrabold sm:text-lg">{title}</h2>
      <ul ref={listRef} className="grid grid-cols-2 gap-4 px-1 pb-1 sm:grid-cols-4">
        {products.map((p) => (
          <RecommendedCard key={p.id} product={p} onOpen={onOpen} darkMode={darkMode} viewLabel={viewLabel} />
        ))}
      </ul>
    </section>
  );
});

const ConfirmOrder = ({ address, count, total, processing, onConfirm, onCancel, labels, t }) => {
  const dialogRef = useRef(null);
  const confirmRef = useRef(null);
  const processingRef = useRef(processing);
  const titleId = useId();
  const descId = useId();
  processingRef.current = processing;

  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    confirmRef.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!processingRef.current) onCancel();
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = dialogRef.current?.querySelectorAll('button:not([disabled])');
      if (!nodes || !nodes.length) { e.preventDefault(); return; }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true });
    };
  }, [onCancel]);

  const stop = useCallback((e) => e.stopPropagation(), []);
  const backdrop = useCallback(() => { if (!processingRef.current) onCancel(); }, [onCancel]);

  const rows = [
    [FiMapPin, labels.deliverTo, address],
    [FiPackage, labels.itemsLabel, String(count)],
    [FiTruck, labels.paymentLabel, t('cashOnDelivery')],
  ];

  return (
    <div data-lenis-prevent className="ct-fade fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4" onClick={backdrop}>
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={stop}
        className={`ct-zoom w-full max-w-md p-3 sm:p-4 ${CARD}`}
      >
        <div className={`${HEAD} flex items-center gap-3 px-3.5 py-3`}>
          <IconTile Icon={FiCheck} className="h-10 w-10 !rounded-full" />
          <h2 id={titleId} className="text-lg font-extrabold leading-tight sm:text-xl">{labels.confirmTitle}</h2>
        </div>

        <div className="px-1 pb-1 pt-4">
          <p id={descId} className="text-sm font-medium text-[color:var(--mut)]">{labels.confirmText}</p>

          <dl className="mt-4 space-y-3 text-sm font-medium">
            {rows.map(([Icon, label, value]) => (
              <div key={label} className="flex items-start gap-3">
                <IconTile Icon={Icon} className="h-8 w-8 !rounded-full" iconClassName="h-4 w-4" />
                <div className="min-w-0 flex-1">
                  <dt className="text-xs font-bold text-[color:var(--mut)]">{label}</dt>
                  <dd className="break-words font-bold">{value}</dd>
                </div>
              </div>
            ))}
          </dl>

          <div className={`${DOTTED_ROW} mt-4 flex items-center justify-between px-3 py-2.5`}>
            <span className="text-sm font-bold">{t('total')}</span>
            <span dir="ltr" className="text-xl font-extrabold tabular-nums">{money(total)}</span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" onClick={onCancel} disabled={processing} className={`${BTN_PLAIN} min-h-12 py-3 text-sm`}>{labels.cancel}</button>
            <button ref={confirmRef} type="button" onClick={onConfirm} disabled={processing} className={`${BTN_ACCENT} min-h-12 py-3 text-sm`}>
              {processing
                ? <><span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> {t('processing')}</>
                : <><FiCheck className="h-5 w-5" aria-hidden="true" /> {labels.confirmOrder}</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const SectionTitle = ({ Icon, children }) => (
  <h2 className={`${HEAD} mb-3 flex items-center gap-2.5 px-3.5 py-3 text-base font-extrabold`}>
    <IconTile Icon={Icon} className="h-8 w-8" iconClassName="h-4 w-4" />
    <span>{children}</span>
  </h2>
);

const Summary = memo(({ step, total, originalTotal, units, itemCount, canOrder, processing, onCheckout, onOrder, t, secureLabel }) => {
  const isCart = step === 'cart';
  const hasSavings = originalTotal > total;
  return (
    <aside aria-label={t('orderSummary')} className={`p-3 sm:p-4 lg:sticky lg:top-32 ${PLAIN}`}>
      <div className="mb-4 flex items-center justify-between gap-3 px-1">
        <h2 className="text-lg font-extrabold">{t('orderSummary')}</h2>
        <span className="rounded-full border-2 border-dotted border-[color:var(--bd)] bg-white px-2.5 py-0.5 text-xs font-bold text-emerald-950">
          <span dir="ltr">{itemCount}</span> {itemCount !== 1 ? t('items') : t('item')}
        </span>
      </div>
      <div className="px-1 pb-1">
        <dl className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="font-medium text-[color:var(--mut)]">{t('subtotal')} (<span dir="ltr">{units}</span>)</dt>
            <dd dir="ltr" className="flex items-center gap-2 font-bold tabular-nums">
              {hasSavings && <span className="text-xs font-medium text-[color:var(--mut)] line-through">{money(originalTotal)}</span>}
              <span>{money(total)}</span>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="font-medium text-[color:var(--mut)]">{t('delivery')}</dt>
            <dd className="text-end text-xs font-bold text-[color:var(--acc)]">{t('deliveryFees')}</dd>
          </div>
        </dl>
        <div className="my-4 flex items-center justify-between py-2.5">
          <span className="text-base font-extrabold">{t('total')}</span>
          <span dir="ltr" className="text-2xl font-extrabold tabular-nums">{money(total)}</span>
        </div>
        {isCart ? (
          <button type="button" onClick={onCheckout} className={`${BTN_ACCENT} min-h-12 w-full py-3.5 text-sm`}>
            <FiTruck className="h-4 w-4" aria-hidden="true" /> {t('checkout')}
          </button>
        ) : (
          <button type="button" onClick={onOrder} disabled={!canOrder} className={`${BTN_ACCENT} min-h-12 w-full py-3.5 text-sm`}>
            {processing
              ? <><span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> {t('processing')}</>
              : <><FiCheck className="h-5 w-5" aria-hidden="true" /> {t('placeOrder')}</>}
          </button>
        )}
        <ul className="mt-4 space-y-2 text-xs font-medium text-[color:var(--mut)]">
          <li className="flex items-center gap-2"><FiShield className="h-4 w-4 flex-shrink-0 text-[color:var(--acc)]" aria-hidden="true" />{secureLabel}</li>
          <li className="flex items-center gap-2"><FiTruck className="h-4 w-4 flex-shrink-0 text-[color:var(--acc)]" aria-hidden="true" />{t('cashOnDelivery')} · {t('payOnReceive')}</li>
        </ul>
      </div>
    </aside>
  );
});

function CartContent({ darkMode }) {
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const t = useCallback((key) => getCartTranslation(language, key), [language]);
  const clearLabel = localText(language, 'clearCart');
  const secureLabel = localText(language, 'secureCheckout');
  const eachLabel = localText(language, 'each');
  const viewLabel = localText(language, 'viewProduct');
  const navigate = useNavigate();
  const qc = useQueryClient();
  useLenis();

  const token = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);
  const isAuthenticated = !!token;
  const cartKey = useMemo(() => cartKeyFor(userId), [userId]);
  const addrKey = useMemo(() => addrKeyFor(userId), [userId]);

  const [checkoutStep, setCheckoutStep] = useState('cart');
  const [selectedAddress, setSelectedAddress] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submittingRef = useRef(false);
  const qtyQueueRef = useRef(Promise.resolve());
  const dropRef = useRef(null);
  const inflightRef = useRef(new Set());
  const [busyIds, setBusyIds] = useState(EMPTY_SET);
  useLenisLock(confirmOpen);

  const lock = useCallback((id) => {
    if (inflightRef.current.has(id)) return false;
    inflightRef.current.add(id);
    setBusyIds((s) => new Set(s).add(id));
    return true;
  }, []);
  const unlock = useCallback((id) => {
    inflightRef.current.delete(id);
    setBusyIds((s) => {
      if (!s.has(id)) return s;
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  }, []);

  const prevUserRef = useRef(userId);
  useEffect(() => {
    const prev = prevUserRef.current;
    prevUserRef.current = userId;
    if (prev == null || prev === userId) return;
    setCheckoutStep('cart');
    setOrderId(null);
    setSelectedAddress('');
    setShowDropdown(false);
    setConfirmOpen(false);
    submittingRef.current = false;
    setIsProcessing(false);
    inflightRef.current.clear();
    setBusyIds(EMPTY_SET);
  }, [userId]);

  const { data: rawCart = EMPTY_LIST, isLoading: isCartLoading, isError: isCartError, refetch: refetchCart } = useQuery({
    queryKey: cartKey,
    queryFn: fetchCart,
    select: normalizeCart,
    enabled: isAuthenticated,
    staleTime: 15000,
    retry: shouldRetry,
    refetchOnWindowFocus: false,
  });
  const { data: addresses = EMPTY_LIST, isLoading: isAddressLoading } = useQuery({
    queryKey: addrKey,
    queryFn: fetchAddresses,
    select: normalizeAddresses,
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    retry: shouldRetry,
    refetchOnWindowFocus: false,
  });

  const needsImages = useMemo(() => rawCart.some((i) => !i._img), [rawCart]);
  const wantsProducts = isAuthenticated && rawCart.length > 0 && (needsImages || checkoutStep === 'cart');
  const { data: products = EMPTY_LIST } = useQuery({
    queryKey: ['cartProducts'],
    queryFn: fetchProducts,
    enabled: wantsProducts,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const imageMap = useMemo(() => {
    if (!needsImages) return EMPTY_OBJECT;
    const map = {};
    for (const p of products) if (p.img) map[p.id] = p.img;
    return map;
  }, [needsImages, products]);

  const cartItems = useMemo(() => {
    if (!needsImages) return rawCart;
    return rawCart.map((i) => (i._img ? i : { ...i, _img: imageMap[productIdOf(i)] || '' }));
  }, [rawCart, needsImages, imageMap]);

  const recommended = useMemo(() => {
    if (!products.length) return EMPTY_LIST;
    const inCart = new Set(rawCart.map(productIdOf));
    const out = [];
    for (const p of products) {
      if (out.length >= RECOMMENDED_COUNT) break;
      if (!p.name || p.price <= 0 || inCart.has(p.id)) continue;
      out.push(p);
    }
    return out;
  }, [products, rawCart]);

  const deliveryLabel = useMemo(() => {
    try {
      const date = new Date();
      date.setDate(date.getDate() + DELIVERY_DAYS);
      const text = new Intl.DateTimeFormat(DATE_LOCALES[language] || DATE_LOCALES.en, { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
      return `${localText(language, 'estimatedDelivery')}: ${text}`;
    } catch {
      return '';
    }
  }, [language]);

  useEffect(() => {
    if (!addresses.length) return;
    if (!addresses.some((a) => a.id === selectedAddress)) setSelectedAddress(addresses[0].id);
  }, [addresses, selectedAddress]);

  useEffect(() => {
    if (checkoutStep === 'checkout' && !isCartLoading && cartItems.length === 0) setCheckoutStep('cart');
  }, [checkoutStep, isCartLoading, cartItems.length]);

  useEffect(() => { scrollToTopNow(); setConfirmOpen(false); }, [checkoutStep]);

  const { cartTotal, originalTotal, totalUnits } = useMemo(() => {
    let total = 0;
    let original = 0;
    let units = 0;
    for (const i of cartItems) {
      total += i.productPrice * i.quantity;
      original += (i.productOldPrice || i.productPrice) * i.quantity;
      units += i.quantity;
    }
    return { cartTotal: round2(total), originalTotal: round2(original), totalUnits: units };
  }, [cartItems]);

  useEffect(() => {
    if (!showDropdown) return undefined;
    const onDown = (e) => { if (!dropRef.current?.contains(e.target)) setShowDropdown(false); };
    const onKey = (e) => { if (e.key === 'Escape') setShowDropdown(false); };
    document.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [showDropdown]);

  const rollback = useCallback((ctx) => { if (ctx?.previousCart) qc.setQueryData(cartKey, ctx.previousCart); }, [qc, cartKey]);
  const optimistic = useCallback((updater) => async (arg) => {
    await qc.cancelQueries({ queryKey: cartKey });
    const previousCart = qc.getQueryData(cartKey);
    qc.setQueryData(cartKey, (old) => updater(Array.isArray(old) ? old : [], arg));
    return { previousCart };
  }, [qc, cartKey]);
  const settle = useCallback(() => qc.invalidateQueries({ queryKey: cartKey }), [qc, cartKey]);

  const updateQuantityMut = useMutation({
    mutationFn: ({ itemId, qty }) => {
      const run = qtyQueueRef.current.catch(() => {}).then(() => api.put(`/api/cart/items/${encodeURIComponent(itemId)}`, { quantity: qty }));
      qtyQueueRef.current = run;
      return run;
    },
    onMutate: optimistic((old, { itemId, qty }) => old.map((i) => (i.id === itemId ? { ...i, quantity: qty } : i))),
    onError: (e, v, ctx) => { rollback(ctx); showToast('error', friendlyError(e, "We couldn't update the quantity. Your previous quantity was kept."), 4000); },
    onSettled: (d, e, v) => { unlock(v.itemId); return settle(); },
  });
  const removeMut = useMutation({
    mutationFn: (itemId) => api.delete(`/api/cart/items/${encodeURIComponent(itemId)}`),
    onMutate: optimistic((old, itemId) => old.filter((i) => i.id !== itemId)),
    onError: (e, v, ctx) => { rollback(ctx); showToast('error', friendlyError(e, "We couldn't remove this item. Please try again."), 3500); },
    onSettled: (d, e, itemId) => { unlock(itemId); return settle(); },
  });
  const clearMut = useMutation({
    mutationFn: () => api.delete('/api/cart'),
    onMutate: optimistic(() => []),
    onError: (e, v, ctx) => { rollback(ctx); showToast('error', friendlyError(e, "We couldn't clear your cart. Please try again."), 3500); },
    onSettled: settle,
  });

  const { mutate: removeItem } = removeMut;
  const { mutate: updateItemQty } = updateQuantityMut;
  const { mutate: clearAll, isPending: isClearing } = clearMut;

  const updateQuantity = useCallback((itemId, qty) => {
    const n = Math.trunc(Number(qty));
    if (!Number.isFinite(n)) return;
    if (n > MAX_QTY) { showToast('warning', `You can order up to ${MAX_QTY} units of an item.`, 3000); return; }
    const found = (qc.getQueryData(cartKey) || []).find((i) => i.id === itemId);
    const max = Number(found?.stock ?? found?.availableStock ?? found?.productStock);
    if (Number.isFinite(max) && n > max) { showToast('warning', `Only ${max} left in stock.`, 3000); return; }
    if (!lock(itemId)) return;
    if (n < 1) removeItem(itemId); else updateItemQty({ itemId, qty: n });
  }, [removeItem, updateItemQty, lock, qc, cartKey]);
  const removeFromCart = useCallback((id) => { if (lock(id)) removeItem(id); }, [removeItem, lock]);
  const clearCart = useCallback(() => { if (!isClearing) clearAll(); }, [clearAll, isClearing]);
  const openProduct = useCallback((pid) => { if (pid && ID_RE.test(String(pid))) navigate(productPath(pid)); }, [navigate]);
  const closeConfirm = useCallback(() => setConfirmOpen(false), []);

  const createOrder = useCallback(async () => {
    if (!isAuthenticated) {
      setConfirmOpen(false);
      showToast('info', t('loginRequired'), 2500);
      navigate('/login');
      return;
    }
    if (!selectedAddress || !addresses.some((a) => a.id === selectedAddress)) { setConfirmOpen(false); showToast('warning', t('selectAddressAlert'), 3000); return; }
    if (cartItems.length === 0) { setConfirmOpen(false); showToast('warning', 'Your cart is empty. Add a product before placing an order.', 3000); return; }
    if (!Number.isFinite(cartTotal) || cartTotal <= 0) { setConfirmOpen(false); showToast('warning', 'Your order total must be greater than zero.', 3500); return; }
    if (submittingRef.current) return;
    submittingRef.current = true;

    setIsProcessing(true);
    try {
      const res = await api.post('/api/users/orders', { deliveryAddressId: String(selectedAddress), paymentMethod: 'CASH' });
      const newId = res.data?.id;
      setOrderId(newId != null && ID_RE.test(String(newId)) ? String(newId) : null);
      qc.setQueryData(cartKey, []);
      window.dispatchEvent(new Event('cart:updated'));
      setCheckoutStep('complete');
    } catch (err) {
      showToast('error', friendlyError(err, t('orderFailed')), 4000);
    } finally {
      submittingRef.current = false;
      setIsProcessing(false);
      setConfirmOpen(false);
    }
  }, [isAuthenticated, selectedAddress, cartItems.length, cartTotal, addresses, navigate, qc, cartKey, t]);

  const selectedAddr = useMemo(() => addresses.find((a) => a.id === selectedAddress), [addresses, selectedAddress]);
  const toggleDropdown = useCallback(() => setShowDropdown((v) => !v), []);
  const pickAddress = useCallback((id) => { setSelectedAddress(id); setShowDropdown(false); }, []);
  const goCheckout = useCallback(() => setCheckoutStep('checkout'), []);
  const backToCart = useCallback(() => { setShowDropdown(false); setCheckoutStep('cart'); }, []);
  const goShopping = useCallback(() => navigate('/devices'), [navigate]);
  const goLogin = useCallback(() => navigate('/login'), [navigate]);
  const retryCart = useCallback(() => { refetchCart(); }, [refetchCart]);

  const loading = isAuthenticated && checkoutStep !== 'complete' && (isCartLoading || (checkoutStep === 'checkout' && isAddressLoading));
  const headIcon = checkoutStep === 'cart' ? FiShoppingCart : checkoutStep === 'checkout' ? FiTruck : FiCheck;
  const canOrder = !!selectedAddress && cartItems.length > 0 && cartTotal > 0 && !isProcessing;
  const requestOrder = useCallback(() => { if (canOrder) setConfirmOpen(true); }, [canOrder]);
  const confirmLabels = useMemo(() => ({
    confirmTitle: localText(language, 'confirmTitle'),
    confirmText: localText(language, 'confirmText'),
    confirmOrder: localText(language, 'confirmOrder'),
    cancel: localText(language, 'cancel'),
    deliverTo: localText(language, 'deliverTo'),
    itemsLabel: localText(language, 'itemsLabel'),
    paymentLabel: localText(language, 'paymentLabel'),
  }), [language]);
  const showError = isCartError && cartItems.length === 0;
  const showSteps = cartItems.length > 0 || checkoutStep === 'complete';
  const showAside = !loading && ((checkoutStep === 'cart' && cartItems.length > 0) || checkoutStep === 'checkout');
  const title = checkoutStep === 'cart' ? t('yourCart') : checkoutStep === 'checkout' ? t('checkout') : t('orderConfirmed');
  const subtitle = checkoutStep === 'cart'
    ? `${cartItems.length} ${cartItems.length !== 1 ? t('items') : t('item')}`
    : checkoutStep === 'checkout' ? t('almostThere') : t('thankYou');
  const shell = `ct ${darkMode ? 'ct-dark' : ''} min-h-screen [overflow-x:clip] px-4 pb-28 pt-36 sm:px-6 md:pb-14 md:pt-32`;
  const gridRef = useStagger(`${checkoutStep}:${loading ? 1 : 0}:${cartItems.length > 0 ? 1 : 0}`);

  if (!isAuthenticated) {
    return (
      <main dir={dir} lang={language} className={shell}>
        <Toaster darkMode={darkMode} />
        <div className={`mx-auto flex max-w-md flex-col items-center gap-4 p-8 text-center ${CARD}`}>
          <IconTile Icon={FiLock} className="h-14 w-14 !rounded-full" iconClassName="h-6 w-6" />
          <h1 className="text-2xl font-extrabold tracking-tight rtl:tracking-normal">{t('loginRequired')}</h1>
          <button type="button" onClick={goLogin} className={`${BTN_ACCENT} min-h-12 w-full py-3.5 text-sm`}>{t('goToLogin')}</button>
        </div>
      </main>
    );
  }

  return (
    <main dir={dir} lang={language} className={shell} aria-busy={loading}>
      <Toaster darkMode={darkMode} />
      <div className="mx-auto max-w-[88rem]">
        <header className="mb-6 flex items-center gap-3">
          <IconTile Icon={headIcon} className="h-11 w-11 !rounded-full" iconClassName="h-5 w-5" />
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight tracking-tight rtl:tracking-normal sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm font-medium text-[color:var(--pgmu)]">{subtitle}</p>
          </div>
        </header>

        {showSteps && !loading && (
          <section aria-label="Checkout progress" className={`mb-6 max-w-xl px-4 py-3 ${CARD}`}>
            <StepIndicator current={checkoutStep} t={t} />
          </section>
        )}

        {loading ? <CartPageSkeleton withAside={checkoutStep !== 'complete'} /> : (
          <div key={checkoutStep} className={`ct-rise grid items-start gap-6 ${showAside ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : ''}`}>
            <div className="min-w-0 space-y-6">
              {checkoutStep === 'cart' && showError && (
                <div role="alert" className={`flex flex-col items-center gap-3 px-4 py-10 text-center ${CARD}`}>
                  <ErrorArt />
                  <p className="text-lg font-extrabold">{localText(language, 'cartErrorTitle')}</p>
                  <p className="max-w-md text-sm font-medium text-[color:var(--mut)]">{localText(language, 'cartErrorText')}</p>
                  <button type="button" onClick={retryCart} className={`${BTN_ACCENT} mt-2 min-h-11 px-6 py-3 text-sm`}>
                    <FiRefreshCw className="h-4 w-4" aria-hidden="true" />{localText(language, 'tryAgain')}
                  </button>
                </div>
              )}

              {checkoutStep === 'cart' && !showError && cartItems.length === 0 && (
                <div className={`flex flex-col items-center gap-3 px-4 py-10 text-center ${CARD}`}>
                  <EmptyCartArt />
                  <p className="text-lg font-extrabold">{t('empty')}</p>
                  <p className="max-w-md text-sm font-medium text-[color:var(--mut)]">{t('addProducts')}</p>
                  <button type="button" onClick={goShopping} className={`${BTN_ACCENT} mt-2 min-h-11 px-6 py-3 text-sm`}>{t('browseDevices')}</button>
                </div>
              )}

              {checkoutStep === 'cart' && cartItems.length > 0 && (
                <>
                  <section aria-label={localText(language, 'shoppingCart')} className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <h2 className="truncate text-base font-extrabold sm:text-lg">
                          {localText(language, 'shoppingCart')} <span dir="ltr" className="text-sm font-bold opacity-80">({totalUnits})</span>
                        </h2>
                      </div>
                      <button type="button" onClick={clearCart} disabled={isClearing} className={`${BTN_PLAIN} min-h-9 px-3 text-xs !text-rose-600`}>
                        <FiTrash2 className="h-4 w-4" aria-hidden="true" />{clearLabel}
                      </button>
                    </div>
                    <div ref={gridRef} className="grid items-stretch gap-6 md:grid-cols-2">
                      {cartItems.map((item, index) => (
                        <CartItem
                          key={item.id}
                          item={item}
                          priority={index < PRIORITY_IMAGES}
                          onUpdate={updateQuantity}
                          onRemove={removeFromCart}
                          onOpen={openProduct}
                          t={t}
                          viewLabel={viewLabel}
                          eachLabel={eachLabel}
                          deliveryLabel={deliveryLabel}
                          busy={busyIds.has(item.id)}
                          darkMode={darkMode}
                        />
                      ))}
                    </div>
                  </section>

                  {recommended.length > 0 && (
                    <Recommended
                      products={recommended}
                      onOpen={openProduct}
                      darkMode={darkMode}
                      title={localText(language, 'recommended')}
                      viewLabel={viewLabel}
                    />
                  )}
                </>
              )}

              {checkoutStep === 'checkout' && (
                <div className="space-y-6">
                  <button type="button" onClick={backToCart} className={`${BTN_PLAIN} min-h-11 px-4 py-2 text-xs`}>
                    <FiArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" /> {t('backToCart')}
                  </button>

                  <section className={`relative z-30 p-3 sm:p-4 ${CARD}`}>
                    <SectionTitle Icon={FiMapPin}>{t('deliveryAddress')}</SectionTitle>
                    <div ref={dropRef} className="relative px-1 pb-1">
                      <button
                        type="button"
                        onClick={toggleDropdown}
                        aria-expanded={showDropdown}
                        aria-haspopup="listbox"
                        className={`${BTN_PLAIN} min-h-12 w-full justify-between px-4 py-3 text-start text-sm`}
                      >
                        <span className="me-2 flex-1 truncate">{selectedAddr ? `${selectedAddr.street}, ${selectedAddr.city}` : t('selectAddress')}</span>
                        <FiChevronDown aria-hidden="true" className={`h-4 w-4 flex-shrink-0 transition-transform duration-150 motion-reduce:transition-none ${showDropdown ? 'rotate-180' : ''}`} />
                      </button>
                      {showDropdown && (
                        <ul
                          role="listbox"
                          data-lenis-prevent
                          className={`ct-pop ct-sb absolute start-1 end-1 z-[90] mt-3 max-h-52 overflow-y-auto overscroll-contain rounded-2xl p-1 ${CARD_INNER}`}
                        >
                          {addresses.length > 0 ? addresses.map((addr) => {
                            const active = selectedAddress === addr.id;
                            return (
                              <li
                                key={addr.id}
                                role="option"
                                aria-selected={active}
                                tabIndex={0}
                                onClick={() => pickAddress(addr.id)}
                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickAddress(addr.id); } }}
                                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold outline-none transition-colors duration-100 ${
                                  active ? 'bg-[#39ff88] font-extrabold text-emerald-950' : 'hover:bg-[color:var(--soft)] focus-visible:bg-[color:var(--soft)]'
                                }`}
                              >
                                <span className="me-2 flex-1 truncate">{addr.street}, {addr.city}</span>
                                {active && <FiCheck aria-hidden="true" className="h-4 w-4 flex-shrink-0" strokeWidth={3} />}
                              </li>
                            );
                          }) : <li className="px-4 py-6 text-center text-sm font-medium text-[color:var(--mut)]">{t('noAddresses')}</li>}
                        </ul>
                      )}
                    </div>
                  </section>

                  <section className={`p-3 sm:p-4 ${CARD}`}>
                    <SectionTitle Icon={FiPackage}>{t('orderSummary')}</SectionTitle>
                    <div className="space-y-3 px-1 pb-1 text-sm font-medium">
                      {cartItems.map((item) => (
                        <div key={item.id} className={`${DOTTED_ROW} flex items-center gap-3 p-2.5`}>
                          <div className="w-14 flex-shrink-0 overflow-hidden rounded-xl border-2 border-dotted border-[color:var(--bd)]">
                            <ProductThumb raw={item._img} name={item.productName} darkMode={darkMode} ratio="aspect-square" />
                          </div>
                          <span className="min-w-0 flex-1 truncate">{item.productName} <span dir="ltr" className="text-[color:var(--mut)]">×{item.quantity}</span></span>
                          <span dir="ltr" className="flex-shrink-0 font-extrabold tabular-nums">{money(round2(item.productPrice * item.quantity))}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {checkoutStep === 'complete' && (
                <div className={`mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-8 text-center ${CARD}`}>
                  <SuccessArt />
                  <div>
                    <h2 className="text-2xl font-extrabold tracking-tight rtl:tracking-normal">{t('orderConfirmed')}</h2>
                    <p className="mt-3 text-sm font-medium text-[color:var(--mut)]">{t('orderConfirmedMessage')}</p>
                  </div>
                  {orderId != null && <p className="text-sm font-extrabold tabular-nums" dir="ltr">#{cleanText(orderId, 8)}</p>}
                  <p className={`${DOTTED_ROW} w-full p-4 text-sm font-medium`}>{t('orderPreparing')}</p>
                  <button type="button" onClick={goShopping} className={`${BTN_ACCENT} min-h-12 w-full py-3.5 text-sm`}>{t('continueShopping')}</button>
                </div>
              )}
            </div>

            {showAside && (
              <Summary
                step={checkoutStep}
                total={cartTotal}
                originalTotal={originalTotal}
                units={totalUnits}
                itemCount={cartItems.length}
                canOrder={canOrder}
                processing={isProcessing}
                onCheckout={goCheckout}
                onOrder={requestOrder}
                t={t}
                secureLabel={secureLabel}
              />
            )}
          </div>
        )}
      </div>

      {confirmOpen && selectedAddr && (
        <ConfirmOrder
          address={`${selectedAddr.street}, ${selectedAddr.city}`}
          count={totalUnits}
          total={cartTotal}
          processing={isProcessing}
          onConfirm={createOrder}
          onCancel={closeConfirm}
          labels={confirmLabels}
          t={t}
        />
      )}
    </main>
  );
}

const CartContentMemo = memo(CartContent);

export default function Cart(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <CartContentMemo darkMode={!!props.darkMode} />
    </QueryClientProvider>
  );
}