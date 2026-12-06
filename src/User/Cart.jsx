import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useContext, createContext, memo,
} from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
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

gsap.config({ nullTargetWarn: false });

const CART_TRANSLATIONS = { en: enTranslations.cart, ar: arTranslations.cart, fr: frTranslations.cart };
const getCartTranslation = (language, key) => CART_TRANSLATIONS[language]?.[key] || CART_TRANSLATIONS.en?.[key] || key;

const LOCAL_TEXT = {
  en: {
    confirmTitle: 'Confirm your order', confirmText: 'Please review your order before placing it.',
    confirmOrder: 'Confirm order', cancel: 'Cancel', deliverTo: 'Deliver to', itemsLabel: 'Items', paymentLabel: 'Payment',
    clearCart: 'Clear cart', secureCheckout: 'Secure checkout', each: 'each', getItBy: 'Get it by', freeDelivery: 'Free delivery',
    recommended: 'You may also like', viewProduct: 'View product', quantity: 'Qty', youSave: 'You save',
    cartErrorTitle: 'We could not load your cart', cartErrorText: 'Something went wrong while loading your cart. Please try again.', tryAgain: 'Try again',
    close: 'Close', paymentMethod: 'Payment method', onlyLeft: 'Only {{count}} left in stock',
    outOfStock: 'Out of stock', addToCart: 'Add to cart', addedToCart: 'Added to your cart',
    addFailed: 'We couldn’t add this item. Please try again.', shoppingCart: 'Shopping cart',
    save: 'Save product', saved: 'Saved', off: 'off', saveValue: 'Save {{value}}', originalPrice: 'Original price', discountedPrice: 'Price after discount', noDescription: 'No description available', condNew: 'New', condUsed: 'Used', condRefurb: 'Refurbished', viewOrders: 'My orders',
    decrease: 'Decrease quantity', increase: 'Increase quantity',
  },
  ar: {
    confirmTitle: 'تأكيد طلبك', confirmText: 'يرجى مراجعة طلبك قبل إتمامه.',
    confirmOrder: 'تأكيد الطلب', cancel: 'إلغاء', deliverTo: 'التوصيل إلى', itemsLabel: 'المنتجات', paymentLabel: 'الدفع',
    clearCart: 'إفراغ السلة', secureCheckout: 'دفع آمن', each: 'للقطعة', getItBy: 'يصلك بحلول', freeDelivery: 'توصيل مجاني',
    recommended: 'قد يعجبك أيضًا', viewProduct: 'عرض المنتج', quantity: 'الكمية', youSave: 'وفّرت',
    cartErrorTitle: 'تعذر تحميل السلة', cartErrorText: 'حدث خطأ أثناء تحميل سلتك. يرجى المحاولة مرة أخرى.', tryAgain: 'حاول مرة أخرى',
    close: 'إغلاق', paymentMethod: 'طريقة الدفع', onlyLeft: 'متبقي {{count}} فقط في المخزون',
    outOfStock: 'غير متوفر', addToCart: 'أضف إلى السلة', addedToCart: 'تمت الإضافة إلى سلتك',
    addFailed: 'تعذرت إضافة هذا المنتج. حاول مرة أخرى.', shoppingCart: 'سلة التسوق',
    save: 'حفظ المنتج', saved: 'تم الحفظ', off: 'خصم', saveValue: 'وفّر {{value}}', originalPrice: 'السعر الأصلي', discountedPrice: 'السعر بعد الخصم', noDescription: 'لا يوجد وصف متاح', condNew: 'جديد', condUsed: 'مستعمل', condRefurb: 'مجدّد', viewOrders: 'طلباتي',
    decrease: 'تقليل الكمية', increase: 'زيادة الكمية',
  },
  fr: {
    confirmTitle: 'Confirmer votre commande', confirmText: 'Vérifiez votre commande avant de la valider.',
    confirmOrder: 'Confirmer la commande', cancel: 'Annuler', deliverTo: 'Livrer à', itemsLabel: 'Articles', paymentLabel: 'Paiement',
    clearCart: 'Vider le panier', secureCheckout: 'Paiement sécurisé', each: 'l’unité', getItBy: 'Livraison d’ici le', freeDelivery: 'Livraison gratuite',
    recommended: 'Vous aimerez aussi', viewProduct: 'Voir le produit', quantity: 'Qté', youSave: 'Vous économisez',
    cartErrorTitle: 'Impossible de charger votre panier', cartErrorText: 'Une erreur est survenue lors du chargement de votre panier. Veuillez réessayer.', tryAgain: 'Réessayer',
    close: 'Fermer', paymentMethod: 'Mode de paiement', onlyLeft: 'Plus que {{count}} en stock',
    outOfStock: 'Rupture de stock', addToCart: 'Ajouter au panier', addedToCart: 'Ajouté à votre panier',
    addFailed: 'Impossible d’ajouter cet article. Veuillez réessayer.', shoppingCart: 'Panier',
    save: 'Enregistrer le produit', saved: 'Enregistré', off: 'de remise', saveValue: 'Économisez {{value}}', originalPrice: 'Prix d’origine', discountedPrice: 'Prix après remise', noDescription: 'Aucune description disponible', condNew: 'Neuf', condUsed: 'Occasion', condRefurb: 'Reconditionné', viewOrders: 'Mes commandes',
    decrease: 'Diminuer la quantité', increase: 'Augmenter la quantité',
  },
};
const localText = (language, key) => LOCAL_TEXT[language]?.[key] || LOCAL_TEXT.en[key];
const fill = (text, vars) => {
  let out = text;
  for (const k in vars) out = out.split(`{{${k}}}`).join(String(vars[k]));
  return out;
};

const productPath = (id) => `/device/${encodeURIComponent(id)}`;

const DATE_LOCALES = { en: 'en-GB', ar: 'ar-EG', fr: 'fr-FR' };
const DELIVERY_DAYS = 3;
const MAX_QTY = 99;
const LOW_STOCK_LIMIT = 5;
const SAVED_KEY = 'nb_saved_products';
const SAVED_MAX = 500;
const COUNT_FORMAT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const COND_KEYS = { NEW: 'condNew', USED: 'condUsed', REFURBISHED: 'condRefurb', REFURB: 'condRefurb', RENEWED: 'condRefurb' };
const MAX_PRODUCTS = 500;
const RECOMMENDED_COUNT = 8;
const PRIORITY_IMAGES = 2;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const CTRL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/g;
const EMPTY_LIST = Object.freeze([]);
const EMPTY_OBJECT = Object.freeze({});
const EMPTY_SET = new Set();
const SK_ROWS = [0, 1, 2];
const PAYMENT_CASH = 'CASH';
const STEP_IDS = ['cart', 'checkout', 'complete'];
const CLEAR_PROPS = 'transform,opacity,visibility';
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';

const CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.ct{--dx:1;--brand:#39ff88;--brand-ink:#052e1e;--nb:#eceef1;--nbh:#e2e5e9;--nba:#d6dade;--nbt:#052e1e;--pg:#f6f7f9;--card:#ffffff;--menu:#ffffff;--txt:#052e1e;--mut:rgba(5,46,30,.72);--line:#f1f3f5;--bd:#e9ecef;--shd:#f0f2f4;--soft:#f8f9fb;--hover:#f1f3f5;--acc:#059669;--ring:#047857;--good:#047857;--warn:#b45309;--bad:#be123c;--sale:#c2410c;--bone-a:rgba(17,24,39,.05);--bone-b:rgba(17,24,39,.1);background:var(--pg);color:var(--txt);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.ct[dir=rtl]{--dx:-1}
.ct-dark{--nb:#26372e;--nbh:#2f4338;--nba:#395044;--nbt:#f2fbf6;--pg:#0a120e;--card:#111d17;--menu:#17291f;--txt:#f2fbf6;--mut:rgba(242,251,246,.72);--line:#1a2a22;--bd:#253529;--shd:#0c1f17;--soft:#142119;--hover:#1d3128;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--warn:#fbbf24;--bad:#fb7185;--sale:#fdba74;--bone-a:rgba(242,251,246,.07);--bone-b:rgba(242,251,246,.16);color-scheme:dark}
.ct[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.ct[lang=ar] *{letter-spacing:0!important}
.ct[lang=ar] :is(h1,h2,h3){line-height:1.45}
.ct[lang=ar] :is(p,dt,dd){line-height:1.7}
.ct :is(h1,h2,h3){text-wrap:balance}
.ct :is(p,dd,summary){text-wrap:pretty}
.ct button,.ct input,.ct select{font-family:inherit}
.ct-cv{content-visibility:auto;contain-intrinsic-size:auto 320px}
.ct-flip{display:inline-block}
[dir=rtl] .ct-flip{transform:scaleX(-1)}
.ct-scrim{background-color:rgba(2,12,8,.6)}
.ct-sb,.ct-hs{scrollbar-width:thin;scrollbar-color:var(--bd) transparent}
.ct-sb::-webkit-scrollbar,.ct-hs::-webkit-scrollbar{height:8px;width:8px}
.ct-sb::-webkit-scrollbar-track,.ct-hs::-webkit-scrollbar-track{background:transparent}
.ct-sb::-webkit-scrollbar-thumb,.ct-hs::-webkit-scrollbar-thumb{background:var(--bd);border-radius:9999px}
.ct-sb::-webkit-scrollbar-thumb:hover,.ct-hs::-webkit-scrollbar-thumb:hover{background:var(--nba)}
.ct-sb::-webkit-scrollbar-button,.ct-hs::-webkit-scrollbar-button{display:none;width:0;height:0}
@keyframes ctShimmer{from{background-position:160% 0}to{background-position:-60% 0}}
@keyframes ctFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ctTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
.ct-float{animation:ctFloat 3.2s ease-in-out infinite}
.ct-float-2{animation:ctFloat 4s ease-in-out .6s infinite}
.ct-twinkle{animation:ctTwinkle 2s ease-in-out infinite}
@keyframes ctPop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}
.ct-pop{animation:ctPop .35s cubic-bezier(.34,1.56,.64,1) both}
@media (prefers-reduced-motion:reduce){.ct-float,.ct-float-2,.ct-twinkle,.ct-pop{animation:none}}
`;

let stylesInjected = false;
const addPreconnect = (href, withCors) => {
  if (document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = href;
  if (withCors) link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
};
const injectStylesOnce = () => {
  if (stylesInjected || typeof document === 'undefined') return;
  if (!document.getElementById('cart-fonts')) {
    addPreconnect('https://fonts.googleapis.com', false);
    addPreconnect('https://fonts.gstatic.com', true);
    const font = document.createElement('link');
    font.id = 'cart-fonts';
    font.rel = 'stylesheet';
    font.href = FONT_URL;
    font.crossOrigin = 'anonymous';
    font.referrerPolicy = 'no-referrer';
    document.head.appendChild(font);
  }
  if (!document.querySelector('style[data-cart-styles]')) {
    const tag = document.createElement('style');
    tag.setAttribute('data-cart-styles', 'true');
    tag.textContent = `${EXTRAS_CSS}${CSS}`;
    document.head.appendChild(tag);
  }
  stylesInjected = true;
};
injectStylesOnce();

const DS = {
  ease: 'power3.out',
  easeIn: 'power2.in',
  dur: { fast: 0.14, base: 0.2, slow: 0.28 },
  stagger: 0.05,
  maxStagger: 8,
};

const T = {
  micro: 'text-[11px] leading-4 font-medium tracking-[0.01em] rtl:tracking-normal',
  caption: 'text-xs leading-[1.125rem] font-semibold',
  body: 'text-sm leading-5 font-semibold',
  strong: 'text-sm leading-5 font-bold',
  title: 'text-base leading-6 font-bold tracking-[-0.01em] rtl:tracking-normal',
  h1: 'text-2xl leading-8 font-bold tracking-[-0.02em] rtl:tracking-normal sm:text-3xl sm:leading-9',
};

const HOVER_OK = '[@media(hover:hover)]';
const MOTION_SAFE = 'motion-reduce:transition-none motion-reduce:active:scale-100 motion-reduce:active:translate-y-0';
const SH3 = '[box-shadow:calc(var(--dx)*2px)_2px_0_0_var(--shd)]';
const SH2 = '[box-shadow:calc(var(--dx)*1px)_1px_0_0_var(--shd)]';
const SH4 = '[box-shadow:calc(var(--dx)*3px)_3px_0_0_var(--shd)]';
const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const FOCUS_IN = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-[color:var(--ring)]';
const BTN = `inline-flex min-h-11 w-full cursor-pointer select-none items-center justify-center gap-2 rounded-xl border border-solid px-4 text-sm font-bold leading-5 outline-none transition-[transform,box-shadow,background-color,border-color] duration-200 ease-out ${SH3} active:translate-y-0.5 active:[box-shadow:none] disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none ${MOTION_SAFE} ${HOVER_OK}:hover:-translate-y-0.5 ${FOCUS}`;
const BTN_Y = `${BTN} border-[#39ff88] bg-[#39ff88] text-[#052e1e] active:border-[#22e676] active:bg-[#22e676] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const BTN_O = `${BTN} border-[color:var(--bd)] bg-[color:var(--nb)] text-[color:var(--nbt)] active:border-[color:var(--nba)] active:bg-[color:var(--nba)] ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--nbh)]`;
const LINK = `inline-flex min-h-9 cursor-pointer select-none items-center gap-1.5 rounded-lg px-2 ${T.caption} font-bold text-[color:var(--txt)] outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-[color:var(--hover)] active:scale-95 active:bg-[color:var(--nb)] disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress ${MOTION_SAFE} ${FOCUS}`;
const LINK_BAD = LINK.replace('text-[color:var(--txt)]', 'text-[color:var(--bad)]');
const CARD = `rounded-2xl border border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH4}`;
const BAND = `${T.strong} flex items-center justify-between gap-3 border-b border-solid border-[color:var(--line)] bg-[color:var(--soft)] px-4 py-3`;
const PANEL = 'rounded-xl border border-solid border-[color:var(--line)] bg-[color:var(--soft)]';
const DIVIDE = 'divide-y divide-solid divide-[color:var(--line)]';
const RULE = 'border-t border-solid border-[color:var(--line)]';
const SELECTED = 'bg-[#39ff88] text-[#052e1e] !font-bold';
const STEP_BTN = `grid h-10 w-10 flex-none cursor-pointer place-items-center bg-[color:var(--card)] text-[color:var(--txt)] outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-[color:var(--soft)] active:scale-90 active:bg-[color:var(--nb)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[color:var(--card)] ${MOTION_SAFE} ${FOCUS_IN}`;

const cleanText = (v, max = 120) => String(v ?? '').normalize('NFKC').replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, max);
const round2 = (n) => Math.round(n * 100) / 100;
const toMoney = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0;
};
const hashSeed = (s) => {
  let h = 5381;
  const str = String(s ?? '');
  for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
};

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);
const showToast = (icon, title, timer = 2500, text = '') => toast({
  icon, title: cleanText(title, 200), ...(text ? { text: cleanText(text, 200) } : {}), timer,
});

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

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';
const prefersReduced = () => hasMatchMedia() && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const LENIS_KEY = '__trLenis';
const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);

const useLenis = () => {
  useEffect(() => {
    if (prefersReduced() || getLenis()) return undefined;
    let lenis;
    try {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1, autoRaf: false });
    } catch {
      return undefined;
    }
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

const useLenisLock = (locked) => {
  useEffect(() => {
    const lenis = getLenis();
    if (!lenis) return undefined;
    if (locked) lenis.stop();
    else lenis.start();
    return () => { getLenis()?.start(); };
  }, [locked]);
};

const scrollToTopNow = () => {
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
};

const useStagger = (key) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const items = Array.from(el.children).slice(0, DS.maxStagger);
    if (!items.length) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: DS.dur.slow, stagger: DS.stagger, ease: DS.ease, clearProps: CLEAR_PROPS, overwrite: 'auto' },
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
const STOCK_FIELDS = ['stock', 'availableStock', 'productStock'];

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

const pickStock = (item) => {
  const nested = item?.product || EMPTY_OBJECT;
  for (const k of STOCK_FIELDS) {
    const raw = item?.[k] ?? nested[k];
    const n = Number(raw);
    if (raw != null && raw !== '' && Number.isFinite(n) && n >= 0) return Math.trunc(n);
  }
  return null;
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
        _stock: pickStock(i),
        productName: cleanText(i.productName ?? i.product?.name, 160),
        productPrice: price,
        productOldPrice: oldPrice > price && price > 0 ? oldPrice : 0,
        quantity: Math.min(MAX_QTY, Math.max(1, Math.trunc(Number(i.quantity)) || 1)),
      };
    });

const normalizeAddresses = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((a) => a && a.id != null && ID_RE.test(String(a.id)))
    .map((a) => ({ ...a, id: String(a.id), street: cleanText(a.street, 120), city: cleanText(a.city, 60) }));

const computeFinal = (price, type, value) => {
  if (!(price > 0) || !(value > 0) || !type) return price;
  if (type === 'PERCENTAGE') return value < 100 ? round2(price - (price * value) / 100) : price;
  return value < price ? round2(price - value) : price;
};

const snippetOf = (text, max = 140) => {
  const v = String(text ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (v.length <= max) return v;
  const cut = v.slice(0, max);
  const i = cut.lastIndexOf(' ');
  return `${cut.slice(0, i > max * 0.6 ? i : max).trimEnd()}…`;
};

const normalizeProduct = (p) => {
  const price = toMoney(p.price);
  const legacy = Math.min(Math.max(Number(p.discount) || 0, 0), 100);
  const apiFinal = Number(p.finalPrice);
  const discountValue = Number(p.discountValue) || 0;
  const apiType = p.discountType || null;
  let finalPrice = price;
  if (apiFinal > 0 && apiFinal < price) finalPrice = apiFinal;
  else if (discountValue > 0 && apiType) finalPrice = computeFinal(price, apiType, discountValue);
  else if (legacy) finalPrice = round2(price * (1 - legacy / 100));
  const saving = round2(Math.max(0, price - finalPrice));
  return {
    id: String(p.id),
    rid: p.id,
    name: cleanText(p.name, 160),
    price,
    finalPrice,
    saving,
    discount: price > 0 ? (saving / price) * 100 : 0,
    img: pickCover(p),
    category: cleanText(p.categoryName, 40),
    shop: cleanText(p.shopName, 40),
    rating: Math.min(Math.max(Number(p.rating ?? p.averageRating) || 0, 0), 5),
    reviews: Math.max(0, Number(p.reviewCount ?? p.ratingCount ?? p.reviewsCount) || 0),
    snippet: snippetOf(p.description),
    cond: String(p.condition ?? p.productCondition ?? '').trim().toUpperCase().slice(0, 20),
    stock: typeof p.stock === 'number' && Number.isFinite(p.stock) ? p.stock : null,
  };
};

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
    if (!p || p.deleted || p.id == null || !ID_RE.test(String(p.id))) continue;
    out.push(normalizeProduct(p));
  }
  return out;
};

export function prefetchCart(token) {
  const state = useAuthStore.getState();
  if (!(token || state.accessToken)) return;
  queryClient.prefetchQuery({ queryKey: cartKeyFor(state.userId), queryFn: fetchCart, staleTime: 15000 });
  queryClient.prefetchQuery({ queryKey: addrKeyFor(state.userId), queryFn: fetchAddresses, staleTime: 5 * 60 * 1000 });
}

const ILLO = {
  package: (
    <>
      <path d="M7 16 24 8l17 8-17 8Z" fill="var(--soft)" />
      <path d="M7 16v18l17 8V24Z" fill="var(--card)" />
      <path d="M41 16v18l-17 8V24Z" fill="#39ff88" />
      <path d="M15.5 12l17 8" />
    </>
  ),
  truck: (
    <>
      <path d="M4 12h24v22H4Z" fill="var(--card)" />
      <path d="M28 18h8l8 8v8H28Z" fill="#39ff88" />
      <path d="M9 20h14" />
      <circle cx="14" cy="36" r="4.5" fill="var(--soft)" />
      <circle cx="36" cy="36" r="4.5" fill="var(--soft)" />
    </>
  ),
  check: (
    <>
      <circle cx="24" cy="24" r="17" fill="#39ff88" />
      <path d="M16 24.5l6 6 11-12.5" strokeWidth="3.2" />
    </>
  ),
  card: (
    <>
      <rect x="5" y="11" width="38" height="27" rx="5" fill="var(--card)" />
      <path d="M5 18h38v7H5Z" fill="#39ff88" />
      <path d="M11 32h10" />
    </>
  ),
  pin: (
    <>
      <path d="M24 43S9 30 9 19a15 15 0 0 1 30 0c0 11-15 24-15 24Z" fill="var(--card)" />
      <circle cx="24" cy="19" r="6" fill="#39ff88" />
    </>
  ),
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  lock: (
    <>
      <path d="M16 21v-6a8 8 0 0 1 16 0v6" />
      <rect x="9" y="21" width="30" height="21" rx="5" fill="#39ff88" />
      <circle cx="24" cy="31" r="3" fill="var(--txt)" />
    </>
  ),
  cart: (
    <>
      <path d="M5 8h6l5 22h21" />
      <path d="M14 14h28l-3 14H17Z" fill="var(--card)" />
      <path d="M15 20h26" stroke="#39ff88" strokeWidth="5" strokeLinecap="butt" />
      <circle cx="20" cy="38" r="3.5" fill="var(--soft)" />
      <circle cx="34" cy="38" r="3.5" fill="var(--soft)" />
    </>
  ),
  trash: (
    <>
      <path d="M8 12h32" />
      <path d="M19 12V8h10v4" />
      <path d="M12 12l2 29h20l2-29Z" fill="#fb7185" />
      <path d="M20 20v14M28 20v14" />
    </>
  ),
  bag: (
    <>
      <path d="M17 22v-6a7 7 0 0 1 14 0v6" />
      <path d="M8 18h32l-2 24H10Z" fill="#39ff88" />
    </>
  ),
  refresh: (
    <>
      <path d="M38 20a15 15 0 0 0-27-5M10 28a15 15 0 0 0 27 5" />
      <path d="M11 7v9h9M37 41v-9h-9" />
    </>
  ),
  alert: (
    <>
      <path d="M24 7 42 38H6Z" fill="#fbbf24" />
      <path d="M24 18v10" />
      <circle cx="24" cy="33" r="1.6" fill="var(--txt)" />
    </>
  ),
};

const GLYPHS = {
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  left: <path d="M15 5l-7 7 7 7" />,
  down: <path d="M5 9l7 7 7-7" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
};

const Glyph = memo(({ name, className = 'h-4 w-4', strokeWidth = 2.5 }) => (
  <svg
    viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
  >
    {GLYPHS[name]}
  </svg>
));

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--txt)" stroke="none" opacity=".1" />
    {ILLO[name] || ILLO.package}
  </svg>
));

const IconTile = memo(({ name, className = 'h-9 w-9' }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center ${className}`}>
    <Illo name={name} className="h-full w-full" />
  </span>
));

const Sparkle = ({ x, y, s = 1, delay = 0, fill: tint = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="ct-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={tint} stroke="var(--txt)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const EmptyCartArt = memo(() => (
  <svg viewBox="0 0 260 190" className="h-44 w-auto max-w-full sm:h-52" role="img" aria-hidden="true" focusable="false" fill="none">
    <g className="ct-float">
      <rect x="92" y="14" width="64" height="58" rx="14" stroke="var(--mut)" strokeWidth="2.5" strokeDasharray="5 6" strokeLinecap="round" />
      <path d="M106 52 L118 40 L128 49 L138 36 L146 52" stroke="var(--mut)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity=".7" />
      <circle cx="141" cy="27" r="3" fill="var(--mut)" opacity=".7" />
    </g>
    <g className="ct-float-2">
      <circle cx="176" cy="30" r="15" fill="#39ff88" stroke="var(--txt)" strokeWidth="3" />
      <path d="M176 23 V37 M169 30 H183" stroke="#052e1e" strokeWidth="3.5" strokeLinecap="round" />
    </g>
    <g stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M40 72 H62 L78 134 H196" />
      <path d="M68 92 H206 Q214 92 212 100 L200 128 Q198 134 192 134 H84 Q78 134 76 128 Z" fill="var(--card)" />
      <path d="M80 106 H208" stroke="#39ff88" strokeWidth="9" strokeLinecap="butt" />
      <circle cx="102" cy="158" r="12" fill="var(--card)" />
      <circle cx="176" cy="158" r="12" fill="var(--card)" />
    </g>
    <circle cx="102" cy="158" r="3.5" fill="#39ff88" />
    <circle cx="176" cy="158" r="3.5" fill="#39ff88" />
    <path d="M30 108 H48 M20 120 H40" stroke="var(--mut)" strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
    <Sparkle x={34} y={40} s={0.8} />
    <Sparkle x={228} y={64} s={0.65} delay={0.9} fill="var(--card)" />
    <Sparkle x={236} y={140} s={0.8} delay={1.5} />
  </svg>
));

const Sk = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-xl bg-[color:var(--bone-a)] bg-[linear-gradient(100deg,var(--bone-a)_30%,var(--bone-b)_50%,var(--bone-a)_70%)] bg-[length:220%_100%] [animation:ctShimmer_1.1s_linear_infinite] motion-reduce:[animation:none] ${className}`}
  />
);

const Btn = ({ variant = 'primary', loading = false, className = '', children, onClick, ...rest }) => (
  <button
    type="button" aria-busy={loading || undefined} onClick={loading ? undefined : onClick}
    className={`${variant === 'outline' ? BTN_O : BTN_Y} ${loading ? 'pointer-events-none' : ''} ${className}`} {...rest}
  >
    {loading && <span aria-hidden="true" className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
    {children}
  </button>
);

const ART_SPARKLE = 'M0 -6 C.7 -2 2 -.7 6 0 C2 .7 .7 2 0 6 C-.7 2 -2 .7 -6 0 C-2 -.7 -.7 -2 0 -6Z';

const ART_SCENES = [
  (
    <>
      <ellipse cx="60" cy="101" rx="24" ry="3.5" fill="var(--txt)" stroke="none" opacity=".1" />
      <rect x="40" y="22" width="40" height="76" rx="9" fill="var(--card)" />
      <rect x="45" y="31" width="30" height="52" rx="4" fill="#39ff88" />
      <path d="M52 27h16" />
      <path d="M51 44h18M51 52h12" stroke="#052e1e" strokeWidth="2.2" />
      <circle cx="60" cy="90.5" r="2" fill="var(--txt)" stroke="none" />
      <circle cx="88" cy="38" r="9" fill="var(--card)" />
      <path d="M84 38l3 3 5-6" strokeWidth="2.2" />
    </>
  ),
  (
    <>
      <ellipse cx="60" cy="98" rx="38" ry="3.5" fill="var(--txt)" stroke="none" opacity=".1" />
      <rect x="27" y="30" width="66" height="46" rx="5" fill="var(--card)" />
      <rect x="32" y="35" width="56" height="36" rx="2.5" fill="#39ff88" />
      <path d="M40 46h24M40 54h16" stroke="#052e1e" strokeWidth="2.2" />
      <path d="M16 82h88l-6 10H22Z" fill="var(--soft)" />
      <path d="M52 82h16" />
      <circle cx="92" cy="26" r="8" fill="var(--card)" />
      <path d="M88.5 26h7M92 22.5v7" strokeWidth="2.2" />
    </>
  ),
  (
    <>
      <ellipse cx="60" cy="100" rx="28" ry="3.5" fill="var(--txt)" stroke="none" opacity=".1" />
      <path d="M31 70V60a29 29 0 0 1 58 0v10" />
      <rect x="24" y="64" width="16" height="28" rx="7" fill="#39ff88" />
      <rect x="80" y="64" width="16" height="28" rx="7" fill="#39ff88" />
      <path d="M32 72v10M88 72v10" stroke="#052e1e" strokeWidth="2.2" />
      <path d="M50 44c3-4 17-4 20 0" opacity=".5" />
      <circle cx="60" cy="52" r="6" fill="var(--card)" />
    </>
  ),
];

const ProductArt = memo(({ seed }) => {
  const scene = ART_SCENES[hashSeed(seed) % ART_SCENES.length];
  const tilt = hashSeed(`${seed}-a`) % 3;
  return (
    <svg
      viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true" focusable="false" fill="none"
      stroke="var(--txt)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" preserveAspectRatio="xMidYMid slice"
    >
      <rect width="120" height="120" fill="var(--soft)" stroke="none" />
      <circle cx="60" cy="62" r="44" fill="var(--card)" stroke="none" opacity=".75" />
      <circle cx="60" cy="62" r="44" stroke="var(--bd)" strokeWidth="1.5" strokeDasharray="3 6" />
      <g transform={`rotate(${tilt - 1} 60 60)`}>{scene}</g>
      <path transform="translate(22 28)" d={ART_SPARKLE} fill="#39ff88" strokeWidth="1.5" />
      <path transform="translate(100 96) scale(.8)" d={ART_SPARKLE} fill="var(--card)" strokeWidth="1.5" />
      <circle cx="18" cy="92" r="2.5" fill="var(--card)" strokeWidth="1.6" />
    </svg>
  );
});

const ItemThumb = memo(({ raw, name, priority = false }) => {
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

  const onLoad = useCallback(() => setLoaded(true), []);
  const onError = useCallback((e) => {
    if (usingDirect) setDirectBad(true);
    else hookError?.(e);
  }, [usingDirect, hookError]);
  const showArt = !src || (usingDirect ? directBad : failed);

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-white [contain:layout_paint]">
      {showArt ? (
        <div className="absolute inset-0" role="img" aria-label={name || ''}>
          <ProductArt seed={name || raw} />
        </div>
      ) : (
        <>
          {!loaded && <Sk className="absolute inset-0 !rounded-none" />}
          <img
            key={src} ref={imgRef} src={src} alt={name || ''} width={240} height={240}
            loading={priority ? 'eager' : 'lazy'} decoding="async" fetchpriority={priority ? 'high' : 'low'}
            referrerPolicy="no-referrer" draggable={false} onLoad={onLoad} onError={onError}
            className={`absolute inset-0 h-full w-full object-contain p-1.5 transition-opacity duration-300 motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      )}
    </div>
  );
});

const ModalCtx = createContext(null);
const useModalClose = () => useContext(ModalCtx);
const modalStack = [];

const ModalFrame = ({ onClose, locked = false, label, children }) => {
  const panelRef = useRef(null);
  const scrimRef = useRef(null);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const lockedRef = useRef(locked);
  onCloseRef.current = onClose;
  lockedRef.current = locked;

  const requestClose = useCallback(() => {
    if (closingRef.current || lockedRef.current) return;
    closingRef.current = true;
    const panel = panelRef.current;
    const scrim = scrimRef.current;
    if (!panel || !scrim || prefersReduced()) {
      onCloseRef.current?.();
      return;
    }
    gsap.killTweensOf([panel, scrim]);
    const tl = gsap.timeline({ onComplete: () => onCloseRef.current?.() });
    tl.to(panel, { autoAlpha: 0, y: 12, scale: 0.98, duration: DS.dur.fast, ease: DS.easeIn }, 0);
    tl.to(scrim, { autoAlpha: 0, duration: DS.dur.fast, ease: 'none' }, 0);
  }, []);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const scrim = scrimRef.current;
    if (!panel || !scrim || prefersReduced()) return undefined;
    const wide = hasMatchMedia() && window.matchMedia('(min-width: 640px)').matches;
    const tl = gsap.timeline();
    tl.fromTo(scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: DS.dur.base, ease: 'none', clearProps: 'opacity,visibility' }, 0);
    tl.fromTo(
      panel,
      { autoAlpha: 0, y: wide ? 12 : 48, scale: wide ? 0.98 : 1 },
      { autoAlpha: 1, y: 0, scale: 1, duration: DS.dur.slow, ease: DS.ease, clearProps: CLEAR_PROPS },
      0,
    );
    return () => { tl.kill(); };
  }, []);

  useEffect(() => {
    const token = {};
    modalStack.push(token);
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    const onKey = (e) => {
      if (modalStack[modalStack.length - 1] !== token) return;
      if (e.key === 'Escape') { e.preventDefault(); requestClose(); return; }
      if (e.key !== 'Tab') return;
      const nodes = panelRef.current?.querySelectorAll('button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])');
      if (!nodes || !nodes.length) { e.preventDefault(); return; }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      const at = modalStack.indexOf(token);
      if (at >= 0) modalStack.splice(at, 1);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      gsap.killTweensOf([panelRef.current, scrimRef.current]);
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [requestClose]);

  return (
    <ModalCtx.Provider value={requestClose}>
      <div data-lenis-prevent className="fixed inset-0 z-[1000] flex items-end justify-center p-0 sm:items-center sm:p-4">
        <div ref={scrimRef} className="ct-scrim absolute inset-0" onClick={requestClose} aria-hidden="true" />
        <div
          ref={panelRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-label={label}
          className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden !rounded-b-none p-3 outline-none sm:max-w-md sm:!rounded-2xl sm:p-4 ${CARD}`}
        >
          {children}
        </div>
      </div>
    </ModalCtx.Provider>
  );
};

const ModalClose = ({ variant = 'outline', className = '', children, ...rest }) => {
  const close = useModalClose();
  return <Btn variant={variant} onClick={close} className={className} {...rest}>{children}</Btn>;
};

const Steps = memo(({ current, t }) => {
  const idx = Math.max(0, STEP_IDS.indexOf(current));
  const arts = ['cart', 'pin', 'check'];
  const labels = [t('cart'), t('delivery'), t('done')];
  return (
    <ol className={`mb-5 flex items-center gap-2 p-3 sm:gap-3 sm:p-4 ${CARD}`} aria-label={t('orderSummary')}>
      {labels.map((label, i) => {
        const done = i < idx || current === 'complete';
        const now = i === idx && current !== 'complete';
        return (
          <li key={label} aria-current={now ? 'step' : undefined} className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 last:flex-none">
            <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full border border-solid ${done ? 'border-[#39ff88] bg-[#39ff88] text-[#052e1e]' : now ? 'border-[color:var(--acc)] bg-[color:var(--card)]' : 'border-[color:var(--line)] bg-[color:var(--soft)]'}`}>
              {done ? <Glyph name="check" className="h-5 w-5" strokeWidth={3.5} /> : <Illo name={arts[i]} className={`h-6 w-6 ${now ? '' : 'opacity-50 grayscale'}`} />}
            </span>
            <span className={`truncate ${T.caption} ${now ? '!font-extrabold' : ''} ${done || now ? '' : 'text-[color:var(--mut)]'}`}>{label}</span>
            {i < labels.length - 1 && <span aria-hidden="true" className={`h-1 min-w-3 flex-1 rounded-full ${i < idx || current === 'complete' ? 'bg-[#39ff88]' : 'bg-[color:var(--line)]'}`} />}
          </li>
        );
      })}
    </ol>
  );
});

const QtyStepper = memo(({ value, max, onChange, disabled, label, decLabel, incLabel }) => {
  const canDec = !disabled && value > 1;
  const canInc = !disabled && value < max;
  const dec = useCallback(() => onChange(value - 1), [onChange, value]);
  const inc = useCallback(() => onChange(value + 1), [onChange, value]);
  return (
    <div
      role="group" aria-label={label} dir="ltr" aria-busy={disabled || undefined}
      className={`inline-flex items-center overflow-hidden rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--card)] ${SH2}`}
    >
      <button type="button" onClick={dec} disabled={!canDec} aria-label={decLabel} className={STEP_BTN}>
        <Glyph name="minus" className="h-4 w-4" strokeWidth={3} />
      </button>
      <output aria-live="polite" className={`min-w-10 select-none border-x border-solid border-[color:var(--line)] px-2 text-center ${T.strong} leading-10 tabular-nums`}>{value}</output>
      <button type="button" onClick={inc} disabled={!canInc} aria-label={incLabel} className={STEP_BTN}>
        <Glyph name="plus" className="h-4 w-4" strokeWidth={3} />
      </button>
    </div>
  );
});

const CartRow = memo(({ item, priority, onUpdate, onRemove, onOpen, t, language, viewLabel, eachLabel, busy, deliveryText }) => {
  const qty = Number(item.quantity);
  const lineTotal = round2(item.productPrice * qty);
  const oldPrice = item.productOldPrice;
  const hasDiscount = oldPrice > item.productPrice && item.productPrice > 0;
  const discountPct = hasDiscount ? Math.round((1 - item.productPrice / oldPrice) * 100) : 0;
  const pid = productIdOf(item);
  const stockMax = item._stock != null ? Math.max(1, Math.min(MAX_QTY, item._stock)) : MAX_QTY;
  const remove = useCallback(() => onRemove(item.id), [onRemove, item.id]);
  const open = useCallback(() => onOpen(pid), [onOpen, pid]);
  const change = useCallback((n) => onUpdate(item.id, n), [onUpdate, item.id]);
  return (
    <li aria-busy={busy} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-3 p-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:gap-x-4 sm:p-4">
      <button
        type="button" onClick={open} aria-label={`${viewLabel}: ${item.productName}`}
        className={`h-fit w-full cursor-pointer overflow-hidden rounded-xl border border-solid border-[color:var(--line)] bg-white transition-[transform,border-color] duration-150 ease-out hover:border-[color:var(--bd)] active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${FOCUS}`}
      >
        <ItemThumb raw={item._img} name={item.productName} priority={priority} />
      </button>

      <div className="flex min-w-0 flex-col gap-2">
        <h3 className={`line-clamp-2 ${T.strong} sm:text-base sm:leading-6`}>
          <button type="button" onClick={open} className={`cursor-pointer rounded text-start underline-offset-4 hover:underline ${FOCUS}`}>{item.productName || '—'}</button>
        </h3>
        {item._stock != null && item._stock > 0 && item._stock <= LOW_STOCK_LIMIT && (
          <p className={`flex items-center gap-1.5 ${T.caption} text-[color:var(--warn)]`}>
            <Illo name="alert" className="h-4 w-4 flex-none" />
            {fill(localText(language, 'onlyLeft'), { count: item._stock })}
          </p>
        )}
        <p className={`flex flex-wrap items-center gap-x-1.5 ${T.caption} font-medium text-[color:var(--mut)]`}>
          <Illo name="truck" className="h-6 w-6 flex-none" />
          <span className="font-bold text-[color:var(--good)]">{localText(language, 'freeDelivery')}</span>
          {deliveryText && <span>· {localText(language, 'getItBy')} <span className="font-bold text-[color:var(--txt)]">{deliveryText}</span></span>}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <QtyStepper
            value={qty} max={stockMax} onChange={change} disabled={busy}
            label={`${localText(language, 'quantity')}: ${item.productName}`}
            decLabel={`${localText(language, 'decrease')}: ${item.productName}`}
            incLabel={`${localText(language, 'increase')}: ${item.productName}`}
          />
          <button type="button" disabled={busy} onClick={remove} aria-label={`${t('removeItem')}: ${item.productName}`} className={LINK_BAD}>
            <Illo name="trash" className="h-5 w-5" /> {t('removeItem')}
          </button>
        </div>
      </div>

      <div className="col-span-2 flex items-baseline justify-between gap-3 border-t border-dashed border-[color:var(--line)] pt-3 sm:col-span-1 sm:block sm:border-0 sm:pt-0 sm:text-end">
        <p dir="ltr" className="text-base font-extrabold tabular-nums sm:text-lg">{money(lineTotal)}</p>
        <div className="flex flex-col gap-0.5 sm:items-end">
          {hasDiscount && (
            <p dir="ltr" className={`flex items-center gap-1.5 ${T.micro} tabular-nums sm:justify-end`}>
              <span className="text-[color:var(--mut)] line-through">{money(round2(oldPrice * qty))}</span>
              <span className="rounded bg-[#fbbf24] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-amber-950">-{discountPct}%</span>
            </p>
          )}
          {qty > 1 && <p dir="ltr" className={`${T.micro} tabular-nums text-[color:var(--mut)]`}>{money(item.productPrice)} {eachLabel}</p>}
        </div>
      </div>
    </li>
  );
});

const CartList = memo(({ items, onUpdate, onRemove, onOpen, t, language, viewLabel, eachLabel, busyIds, clearLabel, onClear, clearing, deliveryText }) => {
  const listRef = useStagger('rows');
  return (
    <section aria-label={localText(language, 'shoppingCart')} className={`min-w-0 overflow-hidden ${CARD}`}>
      <header className={BAND}>
        <h2 className="flex items-center gap-2">
          <IconTile name="cart" className="h-7 w-7" />
          {t('items')} <span dir="ltr" className="tabular-nums text-[color:var(--mut)]">({items.length})</span>
        </h2>
        <button type="button" onClick={onClear} disabled={clearing} aria-busy={clearing || undefined} className={LINK_BAD}>
          <Illo name="trash" className="h-5 w-5" /> {clearLabel}
        </button>
      </header>
      <ul ref={listRef} className={DIVIDE}>
        {items.map((item, index) => (
          <CartRow
            key={item.id} item={item} priority={index < PRIORITY_IMAGES} onUpdate={onUpdate} onRemove={onRemove} onOpen={onOpen}
            t={t} language={language} viewLabel={viewLabel} eachLabel={eachLabel} busy={busyIds.has(item.id)} deliveryText={deliveryText}
          />
        ))}
      </ul>
    </section>
  );
});

const readSaved = () => {
  if (typeof window === 'undefined') return [];
  try {
    const v = JSON.parse(window.localStorage.getItem(SAVED_KEY) || '[]');
    if (!Array.isArray(v)) return [];
    const clean = v.filter((x) => (typeof x === 'string' && ID_RE.test(x)) || (typeof x === 'number' && Number.isFinite(x)));
    return Array.from(new Set(clean)).slice(-SAVED_MAX);
  } catch {
    return [];
  }
};

const useSavedProducts = () => {
  const [ids, setIds] = useState(readSaved);
  const toggle = useCallback((id) => {
    if (id == null || !ID_RE.test(String(id))) return;
    setIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-SAVED_MAX);
      try { window.localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      return next;
    });
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const HeartIcon = memo(({ filled, className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20s-7-4.4-9-9.2A5 5 0 0 1 12 6a5 5 0 0 1 9 4.8C19 15.6 12 20 12 20Z" />
  </svg>
));

const StarIcon = memo(({ className = 'h-3 w-3' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" fill="currentColor">
    <path d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.5 6 20.9l1.3-6.7-5-4.7 6.8-.8Z" />
  </svg>
));

const PCARD = `ct-solid rounded-2xl border border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH4} transition-[transform,box-shadow] duration-200 ease-out motion-reduce:transition-none ${HOVER_OK}:hover:-translate-y-1 ${HOVER_OK}:hover:[box-shadow:calc(var(--dx)*4px)_4px_0_0_var(--shd)]`;
const ROUND_BTN = `absolute z-10 grid place-items-center rounded-full border border-solid border-[color:var(--bd)] bg-white text-[#052e1e] ${SH2} transition-[transform,background-color] duration-150 active:scale-95 motion-reduce:transition-none ${HOVER_OK}:hover:bg-[#39ff88] ${FOCUS}`;

const ProductCard = memo(({ product, language, isSaved, onSave, onAddToCart }) => {
  const [btn, setBtn] = useState('idle');
  const mounted = useRef(true);
  const timer = useRef();
  const busy = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);

  const out = product.stock != null && product.stock <= 0;
  const low = product.stock != null && product.stock > 0 && product.stock <= LOW_STOCK_LIMIT;
  const hasDiscount = product.saving > 0;
  const percent = Math.round(product.discount);
  const hasRating = product.rating > 0;
  const condKey = COND_KEYS[product.cond];
  const to = productPath(product.id);
  const addLabel = localText(language, 'addToCart');
  const saveLabel = localText(language, isSaved ? 'saved' : 'save');

  const handleSave = useCallback(() => onSave(product.id), [onSave, product.id]);
  const handleCart = useCallback(async () => {
    if (out || busy.current) return;
    busy.current = true;
    setBtn('adding');
    let ok = false;
    try {
      ok = await onAddToCart(product);
    } finally {
      busy.current = false;
    }
    if (!mounted.current) return;
    setBtn(ok ? 'added' : 'idle');
    if (ok) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { if (mounted.current) setBtn('idle'); }, 1400);
    }
  }, [out, onAddToCart, product]);

  return (
    <article aria-label={product.name} className={`${PCARD} group relative flex h-full w-full min-w-0 flex-col overflow-hidden`}>
      <div className="relative z-[2] aspect-square w-full flex-shrink-0 overflow-hidden border-b border-solid border-[color:var(--line)] bg-white [contain:layout_paint]">
        <span className={`block h-full w-full transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${HOVER_OK}:group-hover:scale-105 ${out ? 'grayscale' : ''}`}>
          <ItemThumb raw={product.img} name={product.name} />
        </span>
        <Link to={to} tabIndex={-1} aria-hidden="true" draggable={false} className="absolute inset-0 z-[1]" />

        {((hasDiscount && percent >= 1) || condKey) && (
          <div className="pointer-events-none absolute start-2 top-2 z-10 flex flex-col items-start gap-1.5" dir="ltr">
            {hasDiscount && percent >= 1 && (
              <span className="inline-flex h-6 items-center rounded-md border border-solid border-[#fbbf24] bg-[#fbbf24] px-2 text-[11px] font-bold leading-none tabular-nums text-[#3b2300]">-{percent}%</span>
            )}
            {condKey && (
              <span className="inline-flex h-6 items-center rounded-md border border-solid border-[#39ff88] bg-[#39ff88] px-2 text-[11px] font-bold leading-none text-[#052e1e]">{localText(language, condKey)}</span>
            )}
          </div>
        )}

        <button type="button" onClick={handleSave} aria-pressed={isSaved} aria-label={saveLabel} title={saveLabel} className={`${ROUND_BTN} end-2 top-2 h-9 w-9`}>
          <HeartIcon key={String(isSaved)} filled={isSaved} className={`h-4 w-4 ${isSaved ? 'ct-pop text-rose-500' : ''}`} />
        </button>

        {out && (
          <span className={`absolute inset-x-0 bottom-0 z-10 bg-black/75 py-1.5 text-center ${T.caption} text-white`}>{localText(language, 'outOfStock')}</span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:p-3.5">
        {(product.category || product.shop) && (
          <p className={`flex items-center gap-1.5 ${T.micro} text-[color:var(--mut)]`}>
            {product.category && <span className="line-clamp-1 font-bold text-[color:var(--good)]">{product.category}</span>}
            {product.category && product.shop && <span aria-hidden="true">•</span>}
            {product.shop && <span className="line-clamp-1">{product.shop}</span>}
          </p>
        )}

        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug" title={product.name}>
          <Link to={to} className={`rounded outline-none after:absolute after:inset-0 after:z-[1] ${FOCUS}`}>{product.name}</Link>
        </h3>

        {hasRating ? (
          <p className={`flex items-center gap-1 ${T.caption}`}>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-white" dir="ltr">
              <span className="tabular-nums">{product.rating.toFixed(1)}</span>
              <StarIcon />
            </span>
            {product.reviews > 0 && <span dir="ltr" className="font-medium tabular-nums text-[color:var(--mut)]">({COUNT_FORMAT.format(product.reviews)})</span>}
          </p>
        ) : (
          <p className={`line-clamp-1 ${T.caption} font-medium text-[color:var(--mut)]`}>{product.snippet || localText(language, 'noDescription')}</p>
        )}

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5" dir="ltr">
          <p className="text-lg font-extrabold leading-tight tabular-nums">
            <span className="sr-only">{hasDiscount ? `${localText(language, 'discountedPrice')}: ` : ''}</span>{money(product.finalPrice)}
          </p>
          {hasDiscount && (
            <>
              <p className={`${T.caption} font-medium tabular-nums text-[color:var(--mut)] line-through`}>
                <span className="sr-only">{localText(language, 'originalPrice')}: </span>{money(product.price)}
              </p>
              {percent >= 1 && <p className={`${T.caption} !font-bold tabular-nums text-[color:var(--sale)]`}>{percent}% {localText(language, 'off')}</p>}
            </>
          )}
        </div>

        {hasDiscount && <p className={`${T.caption} text-[color:var(--good)]`}>{fill(localText(language, 'saveValue'), { value: money(product.saving) })}</p>}

        {low && (
          <p className={`flex items-center gap-1.5 ${T.caption} !font-bold text-[color:var(--warn)]`}>
            <Illo name="alert" className="h-4 w-4 flex-shrink-0" />
            <span>{fill(localText(language, 'onlyLeft'), { count: product.stock })}</span>
          </p>
        )}

        <Btn onClick={handleCart} loading={btn === 'adding'} disabled={out} aria-label={addLabel} className="relative z-[2] mt-auto !min-h-10 !px-3 text-xs">
          {btn === 'added' ? <Glyph name="check" className="ct-pop h-4 w-4" strokeWidth={3} /> : btn === 'adding' ? null : <Illo name="cart" className="h-5 w-5" />}
          <span className="truncate">{addLabel}</span>
        </Btn>
      </div>
    </article>
  );
});

const Recommended = memo(({ products, language, onAddToCart, title }) => {
  const [saved, toggleSaved] = useSavedProducts();
  return (
    <section aria-label={title} className={`ct-cv overflow-hidden ${CARD}`}>
      <h2 className={BAND}>
        <span className="flex items-center gap-2"><IconTile name="bag" className="h-7 w-7" />{title}</span>
      </h2>
      <ul data-lenis-prevent className="ct-hs flex snap-x gap-4 overflow-x-auto overscroll-contain bg-[color:var(--soft)] p-4 pb-5">
        {products.map((p) => (
          <li key={p.id} className="flex w-44 flex-none snap-start sm:w-52">
            <ProductCard product={p} language={language} isSaved={saved.has(p.id) || saved.has(p.rid)} onSave={toggleSaved} onAddToCart={onAddToCart} />
          </li>
        ))}
      </ul>
    </section>
  );
});

const ConfirmOrder = ({ address, count, total, processing, onConfirm, onCancel, labels, paymentText, t }) => {
  const rows = [
    ['pin', labels.deliverTo, address],
    ['package', labels.itemsLabel, String(count)],
    ['card', labels.paymentLabel, paymentText],
  ];
  return (
    <ModalFrame onClose={onCancel} locked={processing} label={labels.confirmTitle}>
      <header className="flex flex-shrink-0 items-center gap-3 px-1 py-1">
        <IconTile name="check" className="h-12 w-12" />
        <h2 className={`min-w-0 flex-1 ${T.title} sm:text-lg`}>{labels.confirmTitle}</h2>
        <ModalClose aria-label={labels.close} disabled={processing} className="!h-10 !min-h-10 !w-10 flex-shrink-0 !px-0"><Glyph name="x" className="h-4 w-4" /></ModalClose>
      </header>
      <div data-lenis-prevent className="ct-sb min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 py-4">
        <p className={`${T.body} text-[color:var(--mut)]`}>{labels.confirmText}</p>
        <dl className="mt-4 space-y-3">
          {rows.map(([art, label, value]) => (
            <div key={label} className="flex items-start gap-3">
              <IconTile name={art} className="h-9 w-9" />
              <div className="min-w-0 flex-1">
                <dt className={`${T.micro} text-[color:var(--mut)]`}>{label}</dt>
                <dd className={`${T.strong} break-words`}>{value}</dd>
              </div>
            </div>
          ))}
        </dl>
        <div className={`${PANEL} mt-4 flex items-center justify-between px-3.5 py-3`}>
          <span className={T.strong}>{t('total')}</span>
          <b dir="ltr" className="text-xl font-extrabold tabular-nums">{money(total)}</b>
        </div>
      </div>
      <footer className={`grid flex-shrink-0 grid-cols-2 gap-3 ${RULE} px-1 pt-3`}>
        <ModalClose disabled={processing}>{labels.cancel}</ModalClose>
        <Btn onClick={onConfirm} loading={processing}>{processing ? t('processing') : labels.confirmOrder}</Btn>
      </footer>
    </ModalFrame>
  );
};

const Summary = memo(({ step, total, originalTotal, units, itemCount, canOrder, processing, onCheckout, onOrder, t, language, paymentNote, darkMode, dir }) => {
  const isCart = step === 'cart';
  const saving = round2(originalTotal - total);
  const action = isCart ? (
    <Btn onClick={onCheckout}><Illo name="truck" className="h-7 w-7" /> {t('checkout')}</Btn>
  ) : (
    <Btn onClick={onOrder} loading={processing} disabled={!canOrder && !processing}>
      {processing ? t('processing') : <><Illo name="check" className="h-7 w-7" /> {t('placeOrder')}</>}
    </Btn>
  );
  const mobileBar = typeof document === 'undefined' ? null : createPortal(
    <div
      dir={dir} lang={language} data-cart-mobile-bar
      className={`ct ${darkMode ? 'ct-dark' : ''} lg:hidden`}
      style={{ background: 'transparent', minHeight: 0 }}
    >
      <div className="fixed inset-x-0 bottom-0 z-[900] flex items-center gap-3 border-t border-solid border-[color:var(--bd)] bg-[color:var(--card)] px-4 pt-3 shadow-[0_-6px_18px_rgba(0,0,0,.05)] [padding-bottom:max(.75rem,env(safe-area-inset-bottom))]">
        <div className="min-w-0">
          <p className={`${T.micro} text-[color:var(--mut)]`}>{t('total')}</p>
          <b dir="ltr" className="block truncate text-lg font-extrabold tabular-nums">{money(total)}</b>
        </div>
        <div className="min-w-0 flex-1">{action}</div>
      </div>
    </div>,
    document.body,
  );
  return (
    <>
      <aside aria-label={t('orderSummary')} className={`overflow-hidden lg:sticky lg:top-28 ${CARD}`}>
        <div className={BAND}>
          <h2>{t('orderSummary')}</h2>
          <span className={`rounded-full border border-solid border-[color:var(--line)] bg-[color:var(--card)] px-2.5 py-0.5 ${T.micro} font-bold`}>
            <span dir="ltr" className="tabular-nums">{itemCount}</span> {itemCount !== 1 ? t('items') : t('item')}
          </span>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <dl className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <dt className={`${T.body} text-[color:var(--mut)]`}>{t('subtotal')} (<span dir="ltr" className="tabular-nums">{units}</span>)</dt>
              <dd dir="ltr" className={`${T.strong} tabular-nums`}>{money(originalTotal > total ? originalTotal : total)}</dd>
            </div>
            {saving > 0 && (
              <div className="flex items-center justify-between gap-3">
                <dt className={`${T.body} text-[color:var(--sale)]`}>{localText(language, 'youSave')}</dt>
                <dd dir="ltr" className={`${T.strong} tabular-nums text-[color:var(--sale)]`}>-{money(saving)}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <dt className={`${T.body} text-[color:var(--mut)]`}>{t('delivery')}</dt>
              <dd className={`text-end ${T.caption} text-[color:var(--good)]`}>{t('deliveryFees')}</dd>
            </div>
          </dl>
          <div className={`flex items-center justify-between gap-3 ${RULE} pt-4`}>
            <span className={T.title}>{t('total')}</span>
            <b dir="ltr" className="text-2xl font-extrabold leading-8 tabular-nums">{money(total)}</b>
          </div>
          <div className="hidden lg:block">{action}</div>
          <ul className={`space-y-2 ${RULE} pt-4 ${T.caption} font-medium text-[color:var(--mut)]`}>
            <li className="flex items-center gap-2"><Illo name="shield" className="h-6 w-6 flex-shrink-0" />{localText(language, 'secureCheckout')}</li>
            <li className="flex items-center gap-2"><Illo name="card" className="h-6 w-6 flex-shrink-0" />{paymentNote}</li>
          </ul>
        </div>
      </aside>
      {mobileBar}
    </>
  );
});

const CartSkeleton = memo(({ withAside = true, label }) => (
  <div role="status" aria-busy="true" className={`grid items-start gap-6 ${withAside ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : ''}`}>
    <span className="sr-only">{label}</span>
    <div aria-hidden="true" className={`overflow-hidden ${CARD}`}>
      <div className={`${BAND} h-12`}><Sk className="h-4 w-24" /></div>
      <div className={DIVIDE}>
        {SK_ROWS.map((i) => (
          <div key={i} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 p-4 sm:grid-cols-[7rem_minmax(0,1fr)_6rem]">
            <Sk className="h-24 w-full sm:h-28" />
            <div className="space-y-3"><Sk className="h-4 w-4/5" /><Sk className="h-3 w-2/5" /><Sk className="h-10 w-24" /></div>
            <Sk className="hidden h-5 w-full sm:block" />
          </div>
        ))}
      </div>
    </div>
    {withAside && (
      <div aria-hidden="true" className={`flex flex-col gap-4 p-4 ${CARD}`}>
        <Sk className="h-8 w-2/3" /><Sk className="h-5 w-full" /><Sk className="h-5 w-full" /><Sk className="h-12 w-full" />
      </div>
    )}
  </div>
));

const CONFETTI = (() => {
  const colors = ['#39ff88', '#fbbf24', '#60a5fa', '#f472b6', '#a78bfa', '#34d399'];
  const out = [];
  const total = 18;
  for (let i = 0; i < total; i += 1) {
    const angle = (i / total) * Math.PI * 2 + (i % 2) * 0.18;
    const dist = 58 + (i % 4) * 13;
    out.push({
      id: i,
      dx: Math.round(Math.cos(angle) * dist * 10) / 10,
      dy: Math.round(Math.sin(angle) * dist * 10) / 10,
      rot: (i * 53) % 270,
      color: colors[i % colors.length],
      shape: i % 3,
    });
  }
  return out;
})();

const SuccessArt = memo(() => {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    if (prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.set('.sa-check', { strokeDasharray: 1, strokeDashoffset: 1 });
      gsap.set('.sa-cf', { autoAlpha: 0, x: 0, y: 0, scale: 0.4, transformOrigin: '50% 50%' });
      gsap.set('.sa-ring', { autoAlpha: 0, transformOrigin: '50% 50%' });
      const tl = gsap.timeline({ defaults: { ease: DS.ease } });
      tl.from('.sa-bg', { scale: 0.6, autoAlpha: 0, duration: 0.55, transformOrigin: '50% 50%' })
        .from('.sa-orbit', { autoAlpha: 0, scale: 0.8, duration: 0.6, transformOrigin: '50% 50%' }, '<0.1')
        .from('.sa-box', { y: 26, autoAlpha: 0, duration: 0.5 }, '-=0.35')
        .from('.sa-lid', { y: -18, autoAlpha: 0, duration: 0.4 }, '-=0.15')
        .from('.sa-badge', { scale: 0, duration: 0.55, ease: 'back.out(2)', transformOrigin: '50% 50%' }, '-=0.05')
        .to('.sa-check', { strokeDashoffset: 0, duration: 0.4, ease: 'power2.out' }, '-=0.1')
        .fromTo('.sa-ring', { scale: 1, autoAlpha: 0.7 }, { scale: 2.1, autoAlpha: 0, duration: 0.8, ease: 'power2.out' }, '<')
        .to('.sa-cf', {
          autoAlpha: 1,
          scale: 1,
          x: (i, el) => Number(el.dataset.dx),
          y: (i, el) => Number(el.dataset.dy),
          rotation: (i, el) => Number(el.dataset.rot),
          duration: 0.8,
          stagger: 0.012,
        }, '-=0.55')
        .to('.sa-cf', { autoAlpha: 0, y: '+=16', duration: 0.6, ease: DS.easeIn, stagger: 0.01 }, '+=0.25')
        .from('.sa-chip', { autoAlpha: 0, y: 10, duration: 0.4, stagger: 0.08 }, '-=1');
      gsap.to('.sa-float', { y: -5, duration: 1.9, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.6 });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={ref} className="w-full">
      <svg viewBox="0 0 260 210" className="mx-auto h-48 w-auto max-w-full sm:h-56" role="img" aria-hidden="true" focusable="false" fill="none">
        <defs>
          <radialGradient id="saGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#39ff88" stopOpacity=".34" />
            <stop offset="60%" stopColor="#39ff88" stopOpacity=".1" />
            <stop offset="100%" stopColor="#39ff88" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="saBox" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7dffb0" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <linearGradient id="saSide" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="saBadge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#4ade80" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
        </defs>

        <circle className="sa-bg" cx="130" cy="108" r="98" fill="url(#saGlow)" />
        <circle className="sa-orbit" cx="130" cy="108" r="76" stroke="var(--bd)" strokeWidth="1.5" strokeDasharray="3 7" strokeLinecap="round" />
        <ellipse cx="130" cy="184" rx="62" ry="8" fill="var(--txt)" opacity=".08" />

        <g className="sa-float">
          <g className="sa-box">
            <path d="M72 100 130 78l58 22v62l-58 22-58-22Z" fill="url(#saBox)" />
            <path d="M72 100 130 122v62l-58-22Z" fill="url(#saBox)" />
            <path d="M188 100 130 122v62l58-22Z" fill="url(#saSide)" />
            <path d="M118 118 130 122v62l-12-4.6Z" fill="#ecfdf5" opacity=".9" />
            <path d="M130 122v62" stroke="#ecfdf5" strokeWidth="10" opacity=".0" />
            <path d="M72 100 130 122l58-22" stroke="#ecfdf5" strokeOpacity=".55" strokeWidth="1.5" strokeLinejoin="round" />
          </g>
          <g className="sa-lid">
            <path d="M72 100 130 78l58 22-58 22Z" fill="#a7f3d0" />
            <path d="M101 89 159 111" stroke="#ecfdf5" strokeWidth="9" strokeLinecap="round" opacity=".85" />
            <path d="M130 122v-9" stroke="#ecfdf5" strokeWidth="9" opacity="0" />
          </g>
          <g className="sa-badge">
            <circle className="sa-ring" cx="192" cy="62" r="30" stroke="#39ff88" strokeWidth="2" />
            <circle cx="192" cy="62" r="30" fill="url(#saBadge)" stroke="var(--card)" strokeWidth="5" />
            <path className="sa-check" pathLength="1" d="M179 62.5l9 9 17-19" stroke="#ffffff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>

        <g transform="translate(192 62)">
          {CONFETTI.map((c) => (
            <g key={c.id} className="sa-cf" data-dx={c.dx} data-dy={c.dy} data-rot={c.rot}>
              {c.shape === 0 && <rect x="-3.5" y="-1.8" width="7" height="3.6" rx="1.2" fill={c.color} />}
              {c.shape === 1 && <circle r="2.6" fill={c.color} />}
              {c.shape === 2 && <path d="M0 -3.6 3.4 2.6H-3.4Z" fill={c.color} />}
            </g>
          ))}
        </g>

        <g className="sa-chip">
          <rect x="22" y="70" width="46" height="22" rx="11" fill="var(--card)" stroke="var(--bd)" />
          <circle cx="34" cy="81" r="4.5" fill="#39ff88" />
          <path d="M43 81h18" stroke="var(--mut)" strokeWidth="3" strokeLinecap="round" opacity=".5" />
        </g>
        <g className="sa-chip">
          <rect x="196" y="140" width="46" height="22" rx="11" fill="var(--card)" stroke="var(--bd)" />
          <circle cx="208" cy="151" r="4.5" fill="#fbbf24" />
          <path d="M217 151h18" stroke="var(--mut)" strokeWidth="3" strokeLinecap="round" opacity=".5" />
        </g>
      </svg>
    </div>
  );
});

const SuccessCard = memo(({ orderId, t, language, onShop, onOrders }) => {
  const ref = useStagger('done');
  return (
    <div ref={ref} className={`mx-auto flex w-full max-w-lg flex-col items-center gap-4 px-4 py-8 text-center sm:px-8 ${CARD}`}>
      <SuccessArt />
      <p role="status" aria-live="polite" className={`inline-flex items-center justify-center gap-2 rounded-xl border border-solid border-[#39ff88] bg-[#39ff88] px-4 py-2 ${T.strong} text-[#052e1e] ${SH3}`}>
        <Glyph name="check" className="h-4 w-4 flex-none" strokeWidth={3.5} />
        <span>{t('orderConfirmed')}</span>
      </p>
      <div>
        <h2 className={`${T.title} sm:text-xl`}>{t('thankYou')}</h2>
        <p className={`mt-2 ${T.body} text-[color:var(--mut)]`}>{t('orderConfirmedMessage')}</p>
      </div>
      {orderId != null && (
        <p dir="ltr" className={`rounded-full border border-solid border-[color:var(--line)] bg-[color:var(--soft)] px-4 py-1.5 ${T.strong} tabular-nums text-[color:var(--good)]`}>#{cleanText(orderId, 8).toUpperCase()}</p>
      )}
      <p className={`${PANEL} flex w-full items-center gap-3 p-3 text-start ${T.body}`}>
        <IconTile name="truck" className="h-9 w-9" />
        <span className="min-w-0">{t('orderPreparing')}</span>
      </p>
      <div className="grid w-full gap-3 sm:grid-cols-2">
        <Btn variant="outline" onClick={onOrders} className="min-h-12">{localText(language, 'viewOrders')}</Btn>
        <Btn onClick={onShop} className="min-h-12">{t('continueShopping')}</Btn>
      </div>
    </div>
  );
});

const StateCard = ({ variant, art, title, text, children, role }) => (
  <div role={role} className={`flex flex-col items-center gap-3 px-4 py-10 text-center sm:py-12 ${CARD}`}>
    {variant === 'empty' ? <EmptyCartArt /> : <IconTile name={art} className="h-24 w-24" />}
    <p className={`${T.title} sm:text-xl`}>{title}</p>
    {text && <p className={`max-w-sm ${T.body} text-[color:var(--mut)]`}>{text}</p>}
    {children}
  </div>
);

function CartContent({ darkMode }) {
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const t = useCallback((key) => getCartTranslation(language, key), [language]);
  const clearLabel = localText(language, 'clearCart');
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
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submittingRef = useRef(false);
  const qtyQueueRef = useRef(Promise.resolve());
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
    setConfirmOpen(false);
    submittingRef.current = false;
    setIsProcessing(false);
    inflightRef.current.clear();
    setBusyIds(EMPTY_SET);
  }, [userId]);

  useEffect(() => {
    const prev = document.title;
    document.title = 'Cart | Tech-Restore';
    return () => { document.title = prev; };
  }, []);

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

  const deliveryText = useMemo(() => {
    try {
      const date = new Date();
      date.setDate(date.getDate() + DELIVERY_DAYS);
      return new Intl.DateTimeFormat(DATE_LOCALES[language] || DATE_LOCALES.en, { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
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
    const max = pickStock(found);
    if (max != null && n > max) { showToast('warning', `Only ${max} left in stock.`, 3000); return; }
    if (!lock(itemId)) return;
    if (n < 1) removeItem(itemId); else updateItemQty({ itemId, qty: n });
  }, [removeItem, updateItemQty, lock, qc, cartKey]);
  const removeFromCart = useCallback((id) => { if (lock(id)) removeItem(id); }, [removeItem, lock]);
  const clearCart = useCallback(() => { if (!isClearing) clearAll(); }, [clearAll, isClearing]);
  const openProduct = useCallback((pid) => { if (pid && ID_RE.test(String(pid))) navigate(productPath(pid)); }, [navigate]);
  const closeConfirm = useCallback(() => setConfirmOpen(false), []);
  const addRecommended = useCallback(async (product) => {
    if (product?.rid == null || !ID_RE.test(String(product.rid))) return false;
    try {
      const res = await api.post('/api/cart/items', { productId: product.rid, quantity: 1 });
      if (res.status < 200 || res.status >= 300) throw new Error('Unexpected response');
      window.dispatchEvent(new Event('cart:updated'));
      await qc.invalidateQueries({ queryKey: cartKey });
      showToast('success', localText(language, 'addedToCart'), 2500);
      return true;
    } catch (err) {
      showToast('error', friendlyError(err, localText(language, 'addFailed')), 3500);
      return false;
    }
  }, [qc, cartKey, language]);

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
      const res = await api.post('/api/users/orders', { deliveryAddressId: String(selectedAddress), paymentMethod: PAYMENT_CASH });
      const newId = res.data?.id;
      const safeId = newId != null && ID_RE.test(String(newId)) ? String(newId) : null;
      qc.setQueryData(cartKey, []);
      window.dispatchEvent(new Event('cart:updated'));
      setOrderId(safeId);
      setCheckoutStep('complete');
      showToast('success', t('orderConfirmed'), 4500, t('orderConfirmedMessage'));
    } catch (err) {
      showToast('error', friendlyError(err, t('orderFailed')), 4000);
    } finally {
      submittingRef.current = false;
      setIsProcessing(false);
      setConfirmOpen(false);
    }
  }, [isAuthenticated, selectedAddress, cartItems.length, cartTotal, addresses, navigate, qc, cartKey, t]);

  const selectedAddr = useMemo(() => addresses.find((a) => a.id === selectedAddress), [addresses, selectedAddress]);
  const goCheckout = useCallback(() => setCheckoutStep('checkout'), []);
  const backToCart = useCallback(() => setCheckoutStep('cart'), []);
  const goShopping = useCallback(() => navigate('/devices'), [navigate]);
  const goOrders = useCallback(() => navigate('/my-orders'), [navigate]);
  const goLogin = useCallback(() => navigate('/login'), [navigate]);
  const retryCart = useCallback(() => { refetchCart(); }, [refetchCart]);

  const paymentText = t('cashOnDelivery');
  const paymentNote = `${t('cashOnDelivery')} · ${t('payOnReceive')}`;

  const loading = isAuthenticated && checkoutStep !== 'complete' && (isCartLoading || (checkoutStep === 'checkout' && isAddressLoading));
  const canOrder = !!selectedAddress && cartItems.length > 0 && cartTotal > 0 && !isProcessing;
  const requestOrder = useCallback(() => { if (canOrder) setConfirmOpen(true); }, [canOrder]);
  const confirmLabels = useMemo(() => ({
    confirmTitle: localText(language, 'confirmTitle'),
    confirmText: localText(language, 'confirmText'),
    confirmOrder: localText(language, 'confirmOrder'),
    cancel: localText(language, 'cancel'),
    close: localText(language, 'close'),
    deliverTo: localText(language, 'deliverTo'),
    itemsLabel: localText(language, 'itemsLabel'),
    paymentLabel: localText(language, 'paymentLabel'),
  }), [language]);
  const showError = isCartError && cartItems.length === 0;
  const showSteps = cartItems.length > 0 || checkoutStep === 'complete';
  const showAside = !loading && ((checkoutStep === 'cart' && cartItems.length > 0) || checkoutStep === 'checkout');
  const title = checkoutStep === 'cart' ? t('yourCart') : checkoutStep === 'checkout' ? t('checkout') : t('orderConfirmed');
  const shell = `ct ${darkMode ? 'ct-dark' : ''} min-h-screen [overflow-x:clip]`;
  const inner = 'mx-auto w-full max-w-[1280px] px-4 pb-32 pt-6 sm:px-6 lg:px-8 lg:pb-16';
  const gridRef = useStagger(`${checkoutStep}:${loading ? 1 : 0}:${cartItems.length > 0 ? 1 : 0}:${showError ? 1 : 0}`);

  if (!isAuthenticated) {
    return (
      <div dir={dir} lang={language} className={shell}>
        <Toaster darkMode={darkMode} />
        <main className={inner}>
          <div className="mx-auto max-w-md">
            <StateCard variant="art" art="lock" title={t('loginRequired')}>
              <Btn onClick={goLogin} className="mt-2 min-h-12 text-base">{t('goToLogin')}</Btn>
            </StateCard>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div dir={dir} lang={language} className={shell} aria-busy={loading}>
      <Toaster darkMode={darkMode} />
      <div className={inner}>
        <header className="mb-5 flex items-center gap-3 sm:mb-6">
          <IconTile name="cart" className="h-12 w-12 sm:h-14 sm:w-14" />
          <h1 className={T.h1}>
            {title}
            {checkoutStep === 'cart' && cartItems.length > 0 && (
              <span className={`ms-2 ${T.body} text-[color:var(--mut)]`}>(<span dir="ltr" className="tabular-nums">{cartItems.length}</span> {cartItems.length !== 1 ? t('items') : t('item')})</span>
            )}
          </h1>
        </header>

        {showSteps && !loading && <Steps current={checkoutStep} t={t} />}

        <main className="relative z-0 min-w-0">
          {loading ? <CartSkeleton withAside={checkoutStep !== 'complete'} label={t('processing')} /> : (
            <div ref={gridRef} className={`grid items-start gap-6 ${showAside ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : ''}`}>
              <div className="min-w-0 space-y-6">
                {checkoutStep === 'cart' && showError && (
                  <StateCard variant="art" art="alert" role="alert" title={localText(language, 'cartErrorTitle')} text={localText(language, 'cartErrorText')}>
                    <Btn onClick={retryCart} className="mt-2 !w-auto"><Illo name="refresh" className="h-6 w-6" /> {localText(language, 'tryAgain')}</Btn>
                  </StateCard>
                )}

                {checkoutStep === 'cart' && !showError && cartItems.length === 0 && (
                  <StateCard variant="empty" title={t('empty')} text={t('addProducts')} />
                )}

                {checkoutStep === 'cart' && cartItems.length > 0 && (
                  <>
                    <CartList
                      items={cartItems} onUpdate={updateQuantity} onRemove={removeFromCart} onOpen={openProduct} t={t} language={language}
                      viewLabel={viewLabel} eachLabel={eachLabel} busyIds={busyIds}
                      clearLabel={clearLabel} onClear={clearCart} clearing={isClearing} deliveryText={deliveryText}
                    />
                    {recommended.length > 0 && (
                      <Recommended products={recommended} language={language} onAddToCart={addRecommended} title={localText(language, 'recommended')} />
                    )}
                  </>
                )}

                {checkoutStep === 'checkout' && (
                  <>
                    <button type="button" onClick={backToCart} className={`${LINK} !text-sm`}>
                      <Glyph name="left" className="ct-flip h-4 w-4" /> {t('backToCart')}
                    </button>

                    <section aria-label={t('deliveryAddress')} className={`overflow-hidden ${CARD}`}>
                      <h2 className={BAND}><span className="flex items-center gap-2"><IconTile name="pin" className="h-7 w-7" />{t('deliveryAddress')}</span></h2>
                      <div className="p-3 sm:p-4">
                        {addresses.length === 0 ? (
                          <p className={`${PANEL} px-3 py-5 text-center ${T.body} text-[color:var(--mut)]`}>{t('noAddresses')}</p>
                        ) : (
                          <div role="radiogroup" aria-label={t('deliveryAddress')} className="grid gap-3 sm:grid-cols-2">
                            {addresses.map((a) => {
                              const on = a.id === selectedAddress;
                              return (
                                <button
                                  key={a.id} type="button" role="radio" aria-checked={on} onClick={() => setSelectedAddress(a.id)}
                                  className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-solid p-3 text-start ${T.body} ${on ? `border-[#39ff88] ${SELECTED} ${SH3}` : `border-[color:var(--line)] bg-[color:var(--card)] hover:bg-[color:var(--soft)] ${SH2}`} transition-[background-color,transform,box-shadow] duration-150 ease-out ${HOVER_OK}:hover:-translate-y-0.5 active:translate-y-0.5 active:[box-shadow:none] ${MOTION_SAFE} ${FOCUS}`}
                                >
                                  <span aria-hidden="true" className={`flex h-5 w-5 flex-none items-center justify-center rounded-full border border-solid ${on ? 'border-[#052e1e]' : 'border-[color:var(--bd)]'}`}>
                                    {on && <span className="h-2.5 w-2.5 rounded-full bg-[#052e1e]" />}
                                  </span>
                                  <span className="min-w-0 break-words">{a.street}, {a.city}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </section>

                    <section aria-label={t('orderSummary')} className={`overflow-hidden ${CARD}`}>
                      <h2 className={BAND}><span className="flex items-center gap-2"><IconTile name="package" className="h-7 w-7" />{t('orderSummary')}</span></h2>
                      <ul className={DIVIDE}>
                        {cartItems.map((item) => (
                          <li key={item.id} className="flex items-center gap-3 p-3 sm:px-4">
                            <button
                              type="button" onClick={() => openProduct(productIdOf(item))} aria-label={`${viewLabel}: ${item.productName}`}
                              className={`w-16 flex-shrink-0 cursor-pointer overflow-hidden rounded-xl border border-solid border-[color:var(--line)] bg-white transition-[transform,border-color] duration-150 ease-out hover:border-[color:var(--bd)] active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${FOCUS}`}
                            >
                              <ItemThumb raw={item._img} name={item.productName} />
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className={`line-clamp-2 ${T.strong}`}>{item.productName || '—'}</p>
                              <p dir="ltr" className={`mt-0.5 ${T.caption} font-medium tabular-nums text-[color:var(--mut)] rtl:text-end`}>{item.quantity} × {money(item.productPrice)}</p>
                            </div>
                            <b dir="ltr" className={`flex-shrink-0 ${T.strong} font-extrabold tabular-nums`}>{money(round2(item.productPrice * item.quantity))}</b>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </>
                )}

                {checkoutStep === 'complete' && (
                  <SuccessCard orderId={orderId} t={t} language={language} onShop={goShopping} onOrders={goOrders} />
                )}
              </div>

              {showAside && (
                <Summary
                  step={checkoutStep} total={cartTotal} originalTotal={originalTotal} units={totalUnits} itemCount={cartItems.length}
                  canOrder={canOrder} processing={isProcessing} onCheckout={goCheckout} onOrder={requestOrder} t={t} language={language}
                  paymentNote={paymentNote} darkMode={darkMode} dir={dir}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {confirmOpen && selectedAddr && (
        <ConfirmOrder
          address={`${selectedAddr.street}, ${selectedAddr.city}`} count={totalUnits} total={cartTotal} processing={isProcessing}
          onConfirm={createOrder} onCancel={closeConfirm} labels={confirmLabels} paymentText={paymentText} t={t}
        />
      )}
    </div>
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