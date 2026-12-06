import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../../common/api/api';
import { addressLine } from '../../common/utils/shopsutils';
import { useAppLanguage, languageDirection } from '../../common/utils/useAppLanguage';
import { useOnScreen } from './Device3D';
import { useShopLogo, safeId } from './ShopCard';

const OFFERS_URL = '/api/users/offers';
const SHOPS_URL = '/api/users/shops/all';
const BANNERS_MAX = 48;
const SHOPS_MAX = 1500;
const NEARBY_MAX = 4;
const PAGE_SIZE = 4;
const PAGES_MAX = 4;
const SLIDE_MS = 6500;
const LENIS_KEY = '__trLenis';

const IMG_URL_MAX = 400;
const IMG_PATH_RE = /^\/api\/public\/offers\/images\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(_thumb)?\.(jpe?g|png|webp)$/i;
const EXTRA_IMAGE_ORIGINS = typeof window !== 'undefined' && window.location.hostname === 'localhost'
  ? ['http://localhost:8080']
  : [];
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const CLEAN_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069<>]/g;

const ROUTES = { offers: '/offers', shops: '/shops' };
const offerRoute = (id) => `/offers?offer=${encodeURIComponent(id)}`;

const has = (obj, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);
const pick = (obj, key, fallback) => (has(obj, key) ? obj[key] : fallback);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cleanText = (v, max) => String(v ?? '').replace(CLEAN_RE, '').trim().slice(0, max);
const warn = (...args) => { if (typeof console !== 'undefined') console.warn('[hero]', ...args); };
const toMs = (v) => {
  const d = Array.isArray(v)
    ? new Date(Number(v[0]), Number(v[1]) - 1, Number(v[2]), Number(v[3]) || 0, Number(v[4]) || 0, Number(v[5]) || 0)
    : new Date(v);
  const t = d.getTime();
  return Number.isFinite(t) ? t : NaN;
};

const pickCoord = (...vals) => {
  for (const v of vals) {
    if (v === undefined || v === null || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
};

const coordsOf = (shop) => {
  const addr = shop?.shopAddress || shop?.address || {};
  const loc = shop?.location || shop?.coordinates || {};
  const lat = pickCoord(
    shop?.langtitude, shop?.latitude, shop?.lat,
    addr.langtitude, addr.latitude, addr.lat,
    loc.langtitude, loc.latitude, loc.lat,
  );
  const lng = pickCoord(
    shop?.longtitude, shop?.longitude, shop?.lng, shop?.lon,
    addr.longtitude, addr.longitude, addr.lng, addr.lon,
    loc.longtitude, loc.longitude, loc.lng, loc.lon,
  );
  if (lat === null || lng === null) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
};

const toRad = (d) => (d * Math.PI) / 180;

const distM = (a, b) => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
};

const NUMBER_LOCALE = { en: 'en', fr: 'fr', ar: 'ar-EG' };

const useDocVisible = () => {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
};

const useLenis = (reduced) => {
  useEffect(() => {
    if (reduced || typeof window === 'undefined' || window[LENIS_KEY]) return undefined;
    const lenis = new Lenis({
      duration: 1.1,
      easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)),
      smoothWheel: true,
      touchMultiplier: 1.2,
    });
    window[LENIS_KEY] = lenis;
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      if (window[LENIS_KEY] === lenis) delete window[LENIS_KEY];
      lenis.destroy();
    };
  }, [reduced]);
};

const TEXT = {
  en: {
    sr: 'Tech Restore home',
    carousel: 'Featured',
    brandA: 'Tech',
    brandB: 'Restore',
    title: 'Broken device? Get it fixed for less.',
    sub: 'Search any device, compare every shop\'s price side by side, and book the best deal in minutes.',
    cta: 'Browse offers',
    ctaShops: 'Browse shops',
    nearTitle: 'Shops near you',
    nearSub: 'The closest repair shops to your location',
    useLocation: 'Use my location',
    locating: 'Finding shops near you',
    locationHint: 'Allow location access and we will list the closest shops first.',
    locationFailed: 'We could not get your location. Allow access and try again.',
    nearEmpty: 'No shops with a saved location were found yet.',
    nearError: 'We could not load shops right now.',
    retry: 'Try again',
    noAddress: 'No address',
    perksTitle: 'Why Tech Restore',
    perks: [
      { art: 'shield', title: 'Verified shops', sub: 'Look for the shield next to a shop name.' },
      { art: 'star', title: 'Real reviews', sub: 'Read ratings before you choose a shop.' },
      { art: 'wrench', title: 'Repair tracking', sub: 'Follow your repair from your account.' },
    ],
    unitM: 'm',
    unitKm: 'km',
    features: [
      { kicker: 'Compare prices', title: 'Every shop\'s offer, side by side', sub: 'Stop guessing. Line up quotes on one screen and keep the money you would have overpaid.', cta: 'Browse offers', to: '/offers', art: 'offers' },
      { kicker: 'Trusted repairs', title: 'Verified shops with real reviews', sub: 'Read what customers say about each shop before you hand over your device.', cta: 'Browse shops', to: '/shops', art: 'shop' },
      { kicker: 'Fast and simple', title: 'From broken to fixed in a few taps', sub: 'Pick a shop, send your request and watch your repair progress on any device.', cta: 'Browse offers', to: '/offers', art: 'devices' },
    ],
    offersKicker: 'Featured offers',
    offersTitle: 'Fresh deals from top shops',
    offersSub: 'Hand-picked offers from verified repair shops, updated all the time.',
    page: 'Page {{n}} of {{total}}',
    viewOffer: 'View offer',
    goTo: 'Go to slide {{n}}',
    pause: 'Pause slideshow',
    play: 'Play slideshow',
  },
  ar: {
    sr: 'الصفحة الرئيسية Tech Restore',
    carousel: 'مميز',
    brandA: 'Tech',
    brandB: 'Restore',
    title: 'جهازك باظ؟ صلّحه بأقل سعر',
    sub: 'دوّر على أي جهاز، قارن سعره في كل محل، واحجز أحسن عرض في دقايق.',
    cta: 'تصفح العروض',
    ctaShops: 'تصفح المحلات',
    nearTitle: 'محلات قريبة منك',
    nearSub: 'أقرب محلات الصيانة لموقعك',
    useLocation: 'استخدم موقعي',
    locating: 'جارٍ البحث عن المحلات القريبة',
    locationHint: 'اسمح بالوصول للموقع وهنعرض لك أقرب المحلات الأول.',
    locationFailed: 'تعذّر تحديد موقعك. اسمح بالوصول وحاول تاني.',
    nearEmpty: 'لا توجد محلات بموقع محفوظ حتى الآن.',
    nearError: 'تعذّر تحميل المحلات الآن.',
    retry: 'حاول مرة أخرى',
    noAddress: 'لا يوجد عنوان',
    perksTitle: 'ليه Tech Restore',
    perks: [
      { art: 'shield', title: 'محلات موثقة', sub: 'دوّر على علامة الدرع جنب اسم المحل.' },
      { art: 'star', title: 'تقييمات حقيقية', sub: 'اقرا التقييمات قبل ما تختار المحل.' },
      { art: 'wrench', title: 'تتبع الصيانة', sub: 'تابع الصيانة من حسابك.' },
    ],
    unitM: 'م',
    unitKm: 'كم',
    features: [
      { kicker: 'قارن الأسعار', title: 'عرض كل محل جنب بعض', sub: 'بلاش تخمين. شوف العروض على شاشة واحدة ووفّر اللي كنت هتدفعه زيادة.', cta: 'تصفح العروض', to: '/offers', art: 'offers' },
      { kicker: 'صيانة موثوقة', title: 'محلات موثقة وتقييمات حقيقية', sub: 'اقرا رأي العملاء في كل محل قبل ما تسلّم جهازك.', cta: 'تصفح المحلات', to: '/shops', art: 'shop' },
      { kicker: 'سريع وسهل', title: 'من العطل للإصلاح في خطوات بسيطة', sub: 'اختار المحل، ابعت طلبك وتابع تقدم الصيانة من أي جهاز.', cta: 'تصفح العروض', to: '/offers', art: 'devices' },
    ],
    offersKicker: 'عروض مميزة',
    offersTitle: 'أحدث العروض من أفضل المحلات',
    offersSub: 'عروض مختارة من محلات صيانة موثوقة، بتتحدث باستمرار.',
    page: 'صفحة {{n}} من {{total}}',
    viewOffer: 'شوف العرض',
    goTo: 'اذهب للشريحة {{n}}',
    pause: 'إيقاف العرض',
    play: 'تشغيل العرض',
  },
  fr: {
    sr: 'Accueil Tech Restore',
    carousel: 'À la une',
    brandA: 'Tech',
    brandB: 'Restore',
    title: 'Appareil en panne ? Réparez-le pour moins.',
    sub: 'Cherchez un appareil, comparez les prix de chaque atelier et réservez la meilleure offre en quelques minutes.',
    cta: 'Voir les offres',
    ctaShops: 'Voir les ateliers',
    nearTitle: 'Ateliers près de vous',
    nearSub: 'Les ateliers les plus proches de votre position',
    useLocation: 'Utiliser ma position',
    locating: 'Recherche des ateliers proches',
    locationHint: 'Autorisez la localisation et nous afficherons d’abord les ateliers les plus proches.',
    locationFailed: 'Impossible d’obtenir votre position. Autorisez l’accès puis réessayez.',
    nearEmpty: 'Aucun atelier avec un emplacement enregistré pour le moment.',
    nearError: 'Impossible de charger les ateliers pour le moment.',
    retry: 'Réessayer',
    noAddress: 'Pas d’adresse',
    perksTitle: 'Pourquoi Tech Restore',
    perks: [
      { art: 'shield', title: 'Ateliers vérifiés', sub: 'Repérez le bouclier à côté du nom de l’atelier.' },
      { art: 'star', title: 'Vrais avis', sub: 'Lisez les notes avant de choisir un atelier.' },
      { art: 'wrench', title: 'Suivi de réparation', sub: 'Suivez votre réparation depuis votre compte.' },
    ],
    unitM: 'm',
    unitKm: 'km',
    features: [
      { kicker: 'Comparez les prix', title: 'L’offre de chaque atelier, côte à côte', sub: 'Fini les approximations. Comparez les devis sur un seul écran et économisez.', cta: 'Voir les offres', to: '/offers', art: 'offers' },
      { kicker: 'Réparations de confiance', title: 'Des ateliers vérifiés et de vrais avis', sub: 'Lisez les avis des clients avant de confier votre appareil.', cta: 'Voir les ateliers', to: '/shops', art: 'shop' },
      { kicker: 'Rapide et simple', title: 'De la panne à la réparation en quelques clics', sub: 'Choisissez un atelier, envoyez votre demande et suivez l’avancement sur tous vos appareils.', cta: 'Voir les offres', to: '/offers', art: 'devices' },
    ],
    offersKicker: 'Offres à la une',
    offersTitle: 'Les bonnes affaires des meilleurs ateliers',
    offersSub: 'Des offres sélectionnées dans des ateliers vérifiés, mises à jour en continu.',
    page: 'Page {{n}} sur {{total}}',
    viewOffer: 'Voir l\'offre',
    goTo: 'Aller à la diapositive {{n}}',
    pause: 'Mettre en pause',
    play: 'Lancer le diaporama',
  },
};

const fill = (s, vars) => {
  let out = s;
  if (vars) for (const k of Object.keys(vars)) out = out.split(`{{${k}}}`).join(String(vars[k]));
  return out;
};

const THEMES = {
  light: {
    '--hs-bg': '#ffffff',
    '--hs-ink': '#052e1e',
    '--hs-skel': 'rgba(0,0,0,.08)',
    '--hs-slide': 'linear-gradient(120deg,#ffffff 0%,#f3f4f6 60%,#e5e7eb 160%)',
    '--hs-muted': '#52665c',
    '--hs-line': '#d1d5db',
    '--hs-edge': '#e5e7eb',
    '--hs-frame': '#e5e7eb',
    '--hs-key': '#f8fafc',
    '--hs-item': '#f3f4f6',
    '--hs-item-hover': '#e5e7eb',
    '--hs-card': '#ffffff',
    '--hs-card-ink': '#052e1e',
    '--hs-card-soft': '#f3f6f4',
    '--sc-bg': '#ffffff',
    '--sc-soft': '#f3f6f4',
    '--sc-ink': '#052e1e',
    '--sc-mut': '#52665c',
    '--sc-kick': '#047857',
    '--sc-accent': '#059669',
    '--sc-line': '#e5e7eb',
    '--sc-skel': 'rgba(5,46,30,.08)',
    '--txt': '#052e1e',
    '--card': '#ffffff',
    '--soft': '#ecf3ef',
  },
  dark: {
    '--hs-bg': '#141414',
    '--hs-ink': '#ffffff',
    '--hs-skel': 'rgba(255,255,255,.08)',
    '--hs-slide': 'linear-gradient(120deg,#161616 0%,#1c1c1c 60%,#262626 160%)',
    '--hs-muted': '#a3b3ab',
    '--hs-line': 'rgba(255,255,255,.16)',
    '--hs-edge': 'rgba(255,255,255,.1)',
    '--hs-frame': '#2a2e2c',
    '--hs-key': '#1b1f1d',
    '--hs-item': '#262626',
    '--hs-item-hover': '#303030',
    '--hs-card': '#1c1c1c',
    '--hs-card-ink': '#ffffff',
    '--hs-card-soft': '#262626',
    '--sc-bg': '#161816',
    '--sc-soft': '#1f2321',
    '--sc-ink': '#ffffff',
    '--sc-mut': '#a3b3ab',
    '--sc-kick': '#39ff88',
    '--sc-accent': '#39ff88',
    '--sc-line': 'rgba(255,255,255,.12)',
    '--sc-skel': 'rgba(255,255,255,.08)',
    '--txt': '#e5ece7',
    '--card': '#1c1c1c',
    '--soft': '#2a2a2a',
  },
};

const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800;900&display=swap';
const FONT_STACK = "'Poppins', 'Cairo', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

const useRootStyle = (darkMode) => useMemo(
  () => ({ ...(darkMode ? THEMES.dark : THEMES.light), backgroundColor: 'var(--hs-bg)', fontFamily: FONT_STACK }),
  [darkMode],
);

const addHint = (id, rel, href, crossOrigin) => {
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = rel;
  link.href = href;
  if (crossOrigin) link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
};

const ensurePoppins = () => {
  if (typeof document === 'undefined' || document.getElementById('navbar-font')) return;
  addHint('hs-preconnect-css', 'preconnect', 'https://fonts.googleapis.com', false);
  addHint('hs-preconnect-font', 'preconnect', 'https://fonts.gstatic.com', true);
  const link = document.createElement('link');
  link.id = 'navbar-font';
  link.rel = 'stylesheet';
  link.href = FONT_URL;
  link.crossOrigin = 'anonymous';
  link.referrerPolicy = 'no-referrer';
  document.head.appendChild(link);
};

const getApiOrigin = () => {
  const raw = String(api?.defaults?.baseURL || '').trim();
  try {
    return new URL(raw || '/', window.location.origin).origin;
  } catch {
    return window.location.origin;
  }
};

const imageUrl = (value, apiOrigin) => {
  if (typeof value !== 'string' || !value || value.length > IMG_URL_MAX) return null;
  let url;
  try {
    url = new URL(value.trim(), apiOrigin);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.origin !== apiOrigin && !EXTRA_IMAGE_ORIGINS.includes(url.origin)) return null;
  if (!IMG_PATH_RE.test(url.pathname)) return null;
  return `${url.origin}${url.pathname}`;
};

const normalizeBanners = (raw) => {
  const origin = getApiOrigin();
  const now = Date.now();
  const seen = new Set();
  const out = [];
  const stats = { received: raw.length, inactive: 0, noBanner: 0, invalid: 0 };
  for (const o of raw) {
    if (!isPlainObject(o)) { stats.invalid += 1; continue; }
    const id = String(o.id ?? '');
    if (!SAFE_ID_RE.test(id) || seen.has(id)) { stats.invalid += 1; continue; }
    const status = String(o.status ?? '').toUpperCase();
    const start = toMs(o.startDate);
    const end = toMs(o.endDate);
    const live = status ? status === 'ACTIVE' : start <= now && now < end;
    if (!live || (Number.isFinite(end) && end <= now)) { stats.inactive += 1; continue; }
    const banner = imageUrl(o.bannerImageUrl, origin) || imageUrl(o.thumbnailUrl, origin);
    if (!banner) { stats.noBanner += 1; continue; }
    seen.add(id);
    out.push({ id, name: cleanText(o.name, 80), shop: cleanText(o.shopName, 40), banner });
  }
  return { banners: out.slice(0, BANNERS_MAX), stats };
};

const useBanners = () => {
  const [state, setState] = useState({ banners: [], loading: true });
  useEffect(() => {
    const controller = new AbortController();
    api.get(OFFERS_URL, { signal: controller.signal })
      .then((res) => {
        const body = res.data;
        const raw = Array.isArray(body) ? body : Array.isArray(body?.content) ? body.content : [];
        const { banners, stats } = normalizeBanners(raw);
        if (!banners.length) warn('no usable banners', JSON.stringify(stats));
        setState({ banners, loading: false });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        warn('offers request failed', err?.response?.status ?? err?.message);
        setState({ banners: [], loading: false });
      });
    return () => controller.abort();
  }, []);
  return state;
};

const normalizeShops = (body) => {
  const raw = Array.isArray(body) ? body : Array.isArray(body?.content) ? body.content : [];
  const out = [];
  for (const s of raw) {
    if (out.length >= SHOPS_MAX) break;
    if (!isPlainObject(s)) continue;
    const id = safeId(s.id);
    if (!id) continue;
    out.push(s);
  }
  return out;
};

const validPos = (pos) => {
  const lat = Number(pos?.coords?.latitude);
  const lng = Number(pos?.coords?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4 };
};

const FOCUS = 'outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#39ff88]';
const MOTION_SAFE = 'motion-reduce:transition-none motion-reduce:active:translate-y-0';
const HOVER_OK = '[@media(hover:hover)]';
const BTN = `inline-flex min-h-10 select-none items-center justify-center gap-2 rounded-xl border-2 border-solid px-4 text-sm font-bold leading-5 transition-[transform,background-color,border-color] duration-200 ease-out active:translate-y-0.5 ${MOTION_SAFE} ${HOVER_OK}:hover:-translate-y-0.5 ${FOCUS}`;
const BTN_PRIMARY = `${BTN} border-[#39ff88] bg-[#39ff88] text-[#052e1e] active:border-[#22e676] active:bg-[#22e676] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const BTN_NEUTRAL = `${BTN} border-[color:var(--sc-line)] bg-[color:var(--sc-bg)] text-[color:var(--sc-ink)] active:bg-[color:var(--sc-soft)] ${HOVER_OK}:hover:bg-[color:var(--sc-soft)]`;
const BTN_SM = '!min-h-8 !px-3 !text-xs sm:!min-h-10 sm:!px-4 sm:!text-sm';
const BTN_LG = '!min-h-9 !px-3.5 !text-xs sm:!min-h-12 sm:!px-6 sm:!text-base';
const SCREEN = 'relative w-full overflow-hidden bg-[color:var(--sc-bg)] [container-type:inline-size]';
const SCREEN_STYLE = { aspectRatio: '16 / 10' };
const PAD = { padding: '3cqw 5cqw 7cqw' };
const fs = (min, vw, max) => ({ fontSize: `clamp(${min}px, ${vw}cqw, ${max}px)` });

const SLIDE_SIZES = {
  lg: {
    kicker: fs(10, 2, 19),
    title: { ...fs(15, 4.4, 52), lineHeight: 1.12 },
    sub: { ...fs(11, 2.3, 24), lineHeight: 1.5, marginTop: '1.4cqw' },
  },
  md: {
    kicker: fs(9, 1.8, 17),
    title: { ...fs(13, 3.5, 42), lineHeight: 1.15 },
    sub: { ...fs(10, 1.95, 20), lineHeight: 1.5, marginTop: '1.2cqw' },
  },
};

const ICON_PATHS = {
  pin: (
    <>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  shield: (
    <>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  star: (
    <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
  ),
  wrench: (
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  ),
  tag: (
    <>
      <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
      <circle cx="7.5" cy="7.5" r=".5" />
    </>
  ),
  store: (
    <>
      <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
      <path d="M2 7h20" />
      <path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M22 12h-4M6 12H2M12 6V2M12 22v-4" />
    </>
  ),
  laptop: (
    <path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16" />
  ),
  phone: (
    <>
      <rect width="14" height="20" x="5" y="2" rx="2" />
      <path d="M12 18h.01" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
};

const Icon = memo(({ name, className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className}>
    {ICON_PATHS[name] || null}
  </svg>
));

const ICON_BOX = {
  sm: ['h-8 w-8 rounded-lg', 'h-4 w-4'],
  md: ['h-10 w-10 rounded-xl', 'h-5 w-5'],
  lg: ['h-14 w-14 rounded-2xl', 'h-7 w-7'],
};

const IconBox = memo(({ name, size = 'md' }) => {
  const [box, icon] = ICON_BOX[size] || ICON_BOX.md;
  return (
    <span aria-hidden="true" className={`grid flex-none place-items-center bg-[color:var(--hs-item)] text-[color:var(--sc-accent)] ${box}`}>
      <Icon name={name} className={icon} />
    </span>
  );
});

const ArrowIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="rtl:-scale-x-100">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const PauseIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10-6.5a1 1 0 0 0 0-1.72l-10-6.5A1 1 0 0 0 8 5.5Z" />
  </svg>
);

const KEY_ROWS = [
  [...'`1234567890-='.split('').map((c) => [c, 1]), ['delete', 2]],
  [['tab', 1.5], ...'QWERTYUIOP[]'.split('').map((c) => [c, 1]), ['\\', 1.5]],
  [['caps', 1.75], ...'ASDFGHJKL;\''.split('').map((c) => [c, 1]), ['return', 2.25]],
  [['shift', 2.25], ...'ZXCVBNM,./'.split('').map((c) => [c, 1]), ['shift', 2.75]],
  [['fn', 1.5], ['ctrl', 1.25], ['opt', 1.25], ['', 6], ['cmd', 1.25], ['opt', 1.25], ['‹', 1.25], ['›', 1.25]],
];

const KEYS = (() => {
  const out = [];
  let y = 22;
  KEY_ROWS.forEach((row, ri) => {
    const total = 770 + ri * 40;
    const unit = total / 15;
    const h = 26 + ri * 1.6;
    let x = 500 - total / 2;
    row.forEach(([label, w], ci) => {
      out.push({
        id: `${ri}-${ci}`,
        label,
        x: x + 2.2,
        y,
        w: w * unit - 4.4,
        h,
        cx: x + (w * unit) / 2,
        fs: label.length > 1 ? 7.5 : 11 + ri * 0.6,
      });
      x += w * unit;
    });
    y += h + 7.5;
  });
  return out;
})();

const KEY_LOOKUP = (() => {
  const map = new Map();
  for (const k of KEYS) if (k.label.length === 1) map.set(k.label.toUpperCase(), k.id);
  map.set(' ', '4-3');
  return map;
})();

const LETTER_IDS = KEYS.filter((k) => /^[A-Z]$/.test(k.label)).map((k) => k.id);
const pressListeners = new Set();
const pressKey = (ch) => { pressListeners.forEach((fn) => fn(ch)); };
const KEY_FLASH_MS = 120;

const keyIdFor = (ch) => {
  const hit = KEY_LOOKUP.get(String(ch).toUpperCase());
  if (hit) return hit;
  return LETTER_IDS[String(ch).charCodeAt(0) % LETTER_IDS.length];
};

const BaseDeck = memo(() => {
  const nodes = useRef(new Map());
  const timers = useRef(new Map());

  useEffect(() => {
    const timerMap = timers.current;
    const release = (id) => {
      const g = nodes.current.get(id);
      if (!g) return;
      const rect = g.firstChild;
      const text = g.lastChild;
      g.style.transform = '';
      if (rect) rect.style.fill = '';
      if (text && text !== rect) text.style.fill = '';
    };
    const onPress = (ch) => {
      if (ch === undefined || ch === null || ch === '') return;
      const id = keyIdFor(ch);
      const g = nodes.current.get(id);
      if (!g) return;
      const rect = g.firstChild;
      const text = g.lastChild;
      g.style.transform = 'translateY(1.5px)';
      if (rect) rect.style.fill = '#39ff88';
      if (text && text !== rect) text.style.fill = '#052e1e';
      clearTimeout(timerMap.get(id));
      timerMap.set(id, setTimeout(() => release(id), KEY_FLASH_MS));
    };
    pressListeners.add(onPress);
    return () => {
      pressListeners.delete(onPress);
      timerMap.forEach((t) => clearTimeout(t));
      timerMap.clear();
    };
  }, []);

  return (
    <svg viewBox="0 0 1000 256" aria-hidden="true" focusable="false" className="block h-auto w-full">
      <path d="M37 0H963L1000 212Q1006 256 958 256H42Q-6 256 0 212Z" fill="var(--hs-frame)" stroke="var(--hs-line)" strokeWidth="3" strokeLinejoin="round" />
      <rect x="37" y="0" width="926" height="7" fill="var(--hs-line)" />
      <rect x="440" y="0" width="120" height="11" rx="5.5" fill="var(--hs-line)" />
      {KEYS.map((k) => (
        <g
          key={k.id}
          ref={(el) => { if (el) nodes.current.set(k.id, el); else nodes.current.delete(k.id); }}
        >
          <rect x={k.x} y={k.y} width={k.w} height={k.h} rx="4.5" fill="var(--hs-key)" stroke="var(--hs-line)" strokeWidth="1.2" />
          {k.label ? (
            <text x={k.cx} y={k.y + k.h * 0.66} textAnchor="middle" fontSize={k.fs} fontWeight="600" fill="var(--hs-muted)" fontFamily="inherit">{k.label}</text>
          ) : null}
        </g>
      ))}
      <rect x="400" y="210" width="200" height="30" rx="7" fill="var(--hs-key)" stroke="var(--hs-line)" strokeWidth="1.5" />
    </svg>
  );
});

const MacBook = memo(({ children }) => (
  <div className="mx-auto w-full min-w-0 max-w-[760px] max-lg:order-1">
    <div className="relative rounded-t-xl border border-b-0 border-solid border-[color:var(--hs-line)] bg-[color:var(--hs-frame)] sm:rounded-t-[20px]" style={{ padding: '1.8% 1.8% 2.2%' }}>
      <span aria-hidden="true" className="absolute start-1/2 top-[0.7%] h-1 w-1 -translate-x-1/2 rounded-full bg-[color:var(--hs-line)] sm:h-1.5 sm:w-1.5" />
      <div className="overflow-hidden rounded-[5px] bg-[color:var(--sc-bg)] sm:rounded-lg">
        <div aria-hidden="true" className="flex h-5 items-center gap-1.5 border-0 border-b border-solid border-[color:var(--sc-line)] bg-[color:var(--sc-soft)] px-2.5 sm:h-7 sm:gap-2 sm:px-3.5">
          <span className="h-2 w-2 rounded-full bg-[#f87171] sm:h-2.5 sm:w-2.5" />
          <span className="h-2 w-2 rounded-full bg-[#fbbf24] sm:h-2.5 sm:w-2.5" />
          <span className="h-2 w-2 rounded-full bg-[#34d399] sm:h-2.5 sm:w-2.5" />
        </div>
        {children}
      </div>
    </div>
    <div className="mx-[-4%] -mt-px">
      <BaseDeck />
    </div>
  </div>
));

const PerksCard = memo(({ t }) => (
  <section aria-label={t.perksTitle} className="w-full min-w-0 rounded-2xl border border-solid border-[color:var(--hs-line)] bg-[color:var(--hs-card)] p-3 text-[color:var(--hs-card-ink)] sm:p-4">
    <h2 className="m-0 mb-3 text-base font-extrabold leading-6">{t.perksTitle}</h2>
    <ul className="m-0 grid list-none gap-2 p-0 md:grid-cols-3 lg:grid-cols-1">
      {t.perks.map((p) => (
        <li key={p.art} className="flex items-center gap-3 rounded-xl bg-[color:var(--hs-item)] p-2">
          <IconBox name={p.art} size="md" />
          <span className="min-w-0">
            <span className="block text-sm font-bold leading-5">{p.title}</span>
            <span className="block text-xs font-medium leading-4 opacity-70">{p.sub}</span>
          </span>
        </li>
      ))}
    </ul>
  </section>
));

const Typed = memo(({ text, active, delay = 0, speed = 0.04, accentFrom = -1 }) => {
  const reduced = useMemo(() => prefersReduced(), []);
  const [n, setN] = useState(() => (reduced ? text.length : 0));

  useEffect(() => {
    if (reduced) { setN(text.length); return undefined; }
    if (!active) { setN(0); return undefined; }
    setN(0);
    const state = { v: 0 };
    let last = 0;
    const press = (upto) => {
      for (let i = last; i < upto; i += 1) pressKey(text[i]);
      last = Math.max(last, upto);
    };
    const tween = gsap.to(state, {
      v: text.length,
      duration: Math.max(0.2, text.length * speed),
      delay,
      ease: 'none',
      onUpdate: () => {
        const k = Math.floor(state.v);
        press(k);
        setN(k);
      },
      onComplete: () => {
        press(text.length);
        setN(text.length);
      },
    });
    return () => tween.kill();
  }, [text, active, reduced, delay, speed]);

  const shown = text.slice(0, n);
  const rest = text.slice(n);
  const typing = !reduced && active && n < text.length;
  const head = accentFrom >= 0 ? shown.slice(0, accentFrom) : shown;
  const tail = accentFrom >= 0 ? shown.slice(accentFrom) : '';

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {head}
        {tail ? <span className="text-[color:var(--sc-accent)]">{tail}</span> : null}
        {typing ? <span className="ms-[0.06em] inline-block h-[0.85em] w-[0.07em] translate-y-[0.1em] animate-pulse bg-current motion-reduce:animate-none" /> : null}
        <span className="invisible">{rest}</span>
      </span>
    </>
  );
});

const INK = 'var(--sc-ink)';
const LINE = 'var(--sc-line)';
const SOFT = 'var(--sc-soft)';
const PAPER = 'var(--sc-bg)';
const GREEN = '#10b981';
const ON_GREEN = '#052e1e';
const STAR_POINTS = '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26';

const OFFER_ROWS = [
  { y: 118, price: '380', best: true },
  { y: 170, price: '450', best: false },
  { y: 222, price: '520', best: false },
];

const AWNING = Array.from({ length: 5 }, (_, i) => ({ x: 40 + i * 64, fill: i % 2 ? PAPER : GREEN }));
const STAR_SLOTS = [0, 1, 2, 3, 4];

const OffersScreenArt = memo(() => (
  <svg viewBox="0 0 400 400" aria-hidden="true" focusable="false" className="h-full w-full">
    <path d="M176 302 168 346H232L224 302Z" fill={PAPER} stroke={INK} strokeWidth="8" strokeLinejoin="round" />
    <path d="M128 352H272" fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round" />
    <rect x="24" y="40" width="352" height="262" rx="18" fill={PAPER} stroke={INK} strokeWidth="9" />
    <rect x="38" y="54" width="324" height="234" rx="10" fill={SOFT} />
    <rect x="54" y="66" width="210" height="30" rx="15" fill={PAPER} stroke={LINE} strokeWidth="2" />
    <g transform="translate(64 72) scale(.75)" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.search}</g>
    <rect x="92" y="78" width="96" height="6" rx="3" fill={LINE} />
    <circle cx="330" cy="81" r="15" fill={GREEN} />
    <g transform="translate(320 71) scale(.85)" fill="none" stroke={ON_GREEN} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.tag}</g>
    {OFFER_ROWS.map((r) => (
      <g key={r.y} transform={`translate(54 ${r.y})`}>
        <rect width="292" height="44" rx="10" fill={PAPER} stroke={r.best ? GREEN : LINE} strokeWidth={r.best ? 3 : 2} />
        <rect x="8" y="8" width="28" height="28" rx="7" fill={SOFT} stroke={LINE} strokeWidth="2" />
        <g transform="translate(12 12) scale(.83)" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.store}</g>
        <rect x="46" y="12" width="84" height="8" rx="4" fill={INK} />
        <rect x="46" y="26" width="56" height="6" rx="3" fill={LINE} />
        <rect x="214" y="10" width="68" height="24" rx="12" fill={r.best ? GREEN : SOFT} />
        <text x="248" y="27" textAnchor="middle" fontSize="14" fontWeight="800" fill={r.best ? ON_GREEN : INK} fontFamily="inherit">{r.price}</text>
      </g>
    ))}
    <circle cx="366" cy="104" r="24" fill={GREEN} stroke={PAPER} strokeWidth="4" />
    <text x="366" y="109" textAnchor="middle" fontSize="14" fontWeight="800" fill={ON_GREEN} fontFamily="inherit">-20%</text>
  </svg>
));

const ShopArt = memo(() => (
  <svg viewBox="0 0 400 400" aria-hidden="true" focusable="false" className="h-full w-full">
    <path d="M24 360H376" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
    <rect x="52" y="104" width="296" height="256" rx="6" fill={PAPER} stroke={INK} strokeWidth="8" strokeLinejoin="round" />
    <path d="M120 88V104M280 88V104" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    <rect x="84" y="36" width="232" height="52" rx="12" fill={SOFT} stroke={INK} strokeWidth="8" />
    <g transform="translate(100 46) scale(1.3)" fill="none" stroke={GREEN} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.wrench}</g>
    <rect x="150" y="52" width="110" height="9" rx="4.5" fill={INK} />
    <rect x="150" y="68" width="72" height="7" rx="3.5" fill={LINE} />
    {AWNING.map((a) => (
      <path key={a.x} d={`M${a.x} 104H${a.x + 64}V146a32 22 0 0 1-64 0Z`} fill={a.fill} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
    ))}
    <rect x="72" y="196" width="150" height="112" rx="10" fill={SOFT} stroke={INK} strokeWidth="7" />
    <g transform="translate(82 226) scale(2.6)" fill="none" stroke={INK} strokeWidth=".9" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.laptop}</g>
    <g transform="translate(150 222) scale(2.6)" fill="none" stroke={GREEN} strokeWidth=".9" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.phone}</g>
    <path d="M84 288H210" fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" />
    <rect x="72" y="318" width="150" height="28" rx="14" fill={PAPER} stroke={LINE} strokeWidth="2" />
    {STAR_SLOTS.map((i) => (
      <polygon key={i} points={STAR_POINTS} transform={`translate(${84 + i * 22} 323) scale(.75)`} fill={GREEN} />
    ))}
    <text x="200" y="338" fontSize="13" fontWeight="800" fill={INK} fontFamily="inherit">4.9</text>
    <rect x="246" y="196" width="84" height="164" rx="10" fill={SOFT} stroke={INK} strokeWidth="7" />
    <rect x="258" y="212" width="60" height="24" rx="6" fill={GREEN} />
    <text x="288" y="229" textAnchor="middle" fontSize="12" fontWeight="800" fill={ON_GREEN} fontFamily="inherit">OPEN</text>
    <rect x="260" y="250" width="56" height="70" rx="6" fill={PAPER} stroke={LINE} strokeWidth="3" />
    <circle cx="322" cy="300" r="4" fill={INK} />
    <circle cx="352" cy="70" r="30" fill={GREEN} stroke={PAPER} strokeWidth="5" />
    <g transform="translate(334 52) scale(1.5)" fill="none" stroke={ON_GREEN} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.shield}</g>
    <circle cx="44" cy="70" r="26" fill={PAPER} stroke={INK} strokeWidth="6" />
    <g transform="translate(28.4 54.4) scale(1.3)" fill="none" stroke={GREEN} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.pin}</g>
  </svg>
));

const SPIN_BASE = 'origin-center [transform-box:fill-box] motion-reduce:animate-none';

const DevicesArt = memo(({ active }) => {
  const rootRef = useRef(null);
  const spin = `${SPIN_BASE} ${active ? 'animate-spin' : ''}`;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !active || prefersReduced()) return undefined;
    const bars = Array.from(root.querySelectorAll('[data-bar]'));
    const labels = Array.from(root.querySelectorAll('[data-pct]'));
    const state = { p: 0 };
    const paint = () => {
      bars.forEach((b) => {
        const v = Math.min(1, state.p * (Number(b.dataset.rate) || 1));
        b.setAttribute('transform', `scale(${Math.max(0.02, v)} 1)`);
      });
      labels.forEach((l) => {
        const v = Math.min(1, state.p * (Number(l.dataset.rate) || 1));
        l.textContent = `${Math.round(v * 100)}%`;
      });
    };
    const tween = gsap.to(state, { p: 1, duration: 3.4, ease: 'power1.inOut', repeat: -1, repeatDelay: 0.7, onUpdate: paint });
    return () => tween.kill();
  }, [active]);

  return (
    <svg ref={rootRef} viewBox="0 0 400 400" aria-hidden="true" focusable="false" className="h-full w-full">
      <path d="M30 392H370" fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" />

      <rect x="50" y="60" width="230" height="150" rx="12" fill={PAPER} stroke={INK} strokeWidth="8" />
      <path d="M26 214H304l-14 22H40Z" fill={PAPER} stroke={INK} strokeWidth="8" strokeLinejoin="round" />
      <circle cx="68" cy="77" r="3.5" fill="#f87171" />
      <circle cx="80" cy="77" r="3.5" fill="#fbbf24" />
      <circle cx="92" cy="77" r="3.5" fill="#34d399" />
      <g transform="translate(165 122)">
        <circle r="22" fill="none" stroke={LINE} strokeWidth="6" />
        <g className={spin}>
          <circle r="22" fill="none" stroke={GREEN} strokeWidth="6" strokeLinecap="round" strokeDasharray="34 104" />
        </g>
      </g>
      <g transform="translate(105 162)">
        <rect width="120" height="10" rx="5" fill={SOFT} stroke={LINE} strokeWidth="1.5" />
        <rect data-bar="1" data-rate="1" width="120" height="10" rx="5" fill={GREEN} transform="scale(.72 1)" />
      </g>
      <text data-pct="1" data-rate="1" x="165" y="196" textAnchor="middle" fontSize="14" fontWeight="800" fill={INK} fontFamily="inherit">72%</text>

      <rect x="232" y="140" width="128" height="158" rx="14" fill={PAPER} stroke={INK} strokeWidth="8" />
      <g transform="translate(264 160) scale(2.6)" fill="none" stroke={GREEN} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.wrench}</g>
      <g transform="translate(252 238)">
        <rect width="88" height="8" rx="4" fill={SOFT} stroke={LINE} strokeWidth="1.5" />
        <rect data-bar="1" data-rate="1.25" width="88" height="8" rx="4" fill={GREEN} transform="scale(.8 1)" />
      </g>
      <text data-pct="1" data-rate="1.25" x="296" y="272" textAnchor="middle" fontSize="14" fontWeight="800" fill={INK} fontFamily="inherit">80%</text>

      <rect x="44" y="190" width="84" height="156" rx="16" fill={PAPER} stroke={INK} strokeWidth="8" />
      <rect x="72" y="199" width="28" height="6" rx="3" fill={LINE} />
      <g transform="translate(86 252)">
        <circle r="20" fill="none" stroke={LINE} strokeWidth="6" />
        <g className={spin}>
          <circle r="20" fill="none" stroke={GREEN} strokeWidth="6" strokeLinecap="round" strokeDasharray="30 96" />
        </g>
      </g>
      <text data-pct="1" data-rate="1.5" x="86" y="288" textAnchor="middle" fontSize="12" fontWeight="800" fill={INK} fontFamily="inherit">100%</text>
      <g transform="translate(60 300)">
        <rect width="52" height="7" rx="3.5" fill={SOFT} stroke={LINE} strokeWidth="1.5" />
        <rect data-bar="1" data-rate="1.5" width="52" height="7" rx="3.5" fill={GREEN} transform="scale(.9 1)" />
      </g>

      <rect x="310" y="300" width="32" height="14" rx="4" fill={SOFT} stroke={INK} strokeWidth="5" />
      <rect x="310" y="372" width="32" height="14" rx="4" fill={SOFT} stroke={INK} strokeWidth="5" />
      <rect x="298" y="314" width="56" height="58" rx="14" fill={PAPER} stroke={INK} strokeWidth="7" />
      <g transform="translate(308 325) scale(1.5)" fill="none" stroke={GREEN} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.check}</g>
    </svg>
  );
});

const IntroArt = memo(() => (
  <svg viewBox="0 0 400 400" aria-hidden="true" focusable="false" className="h-full w-full">
    <path d="M20 372H380" fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" />
    <rect x="24" y="120" width="220" height="150" rx="12" fill={PAPER} stroke={INK} strokeWidth="8" />
    <path d="M10 274H258l-14 22H24Z" fill={PAPER} stroke={INK} strokeWidth="8" strokeLinejoin="round" />
    <rect x="44" y="138" width="180" height="26" rx="13" fill={SOFT} stroke={LINE} strokeWidth="2" />
    <rect x="58" y="148" width="100" height="6" rx="3" fill={LINE} />
    <rect x="44" y="178" width="180" height="30" rx="8" fill={PAPER} stroke={GREEN} strokeWidth="3" />
    <rect x="54" y="188" width="70" height="8" rx="4" fill={INK} />
    <rect x="176" y="184" width="40" height="18" rx="9" fill={GREEN} />
    <rect x="44" y="216" width="180" height="30" rx="8" fill={PAPER} stroke={LINE} strokeWidth="2" />
    <rect x="54" y="226" width="56" height="8" rx="4" fill={LINE} />
    <rect x="176" y="222" width="40" height="18" rx="9" fill={SOFT} />
    <rect x="236" y="150" width="112" height="208" rx="20" fill={PAPER} stroke={INK} strokeWidth="8" />
    <rect x="274" y="162" width="36" height="7" rx="3.5" fill={LINE} />
    <g transform="translate(292 232)">
      <circle r="30" fill="none" stroke={LINE} strokeWidth="8" />
      <circle r="30" fill="none" stroke={GREEN} strokeWidth="8" strokeLinecap="round" strokeDasharray="150 189" transform="rotate(-90)" />
    </g>
    <text x="292" y="238" textAnchor="middle" fontSize="16" fontWeight="800" fill={INK} fontFamily="inherit">80%</text>
    <g transform="translate(256 292)">
      <rect width="72" height="8" rx="4" fill={SOFT} stroke={LINE} strokeWidth="1.5" />
      <rect width="72" height="8" rx="4" fill={GREEN} transform="scale(.8 1)" />
    </g>
  </svg>
));

const NoShopsArt = memo(() => (
  <svg viewBox="0 0 240 160" aria-hidden="true" focusable="false" className="block h-auto w-full">
    <rect x="10" y="10" width="220" height="140" rx="16" fill={SOFT} stroke={LINE} strokeWidth="3" />
    <path d="M10 108Q70 64 120 94T230 62" fill="none" stroke={PAPER} strokeWidth="12" strokeLinecap="round" />
    <path d="M70 10V150M168 10V150" fill="none" stroke={PAPER} strokeWidth="6" />
    <circle cx="120" cy="78" r="46" fill="none" stroke={INK} strokeWidth="3" strokeDasharray="6 8" strokeLinecap="round" />
    <g transform="translate(84 28) scale(3)" fill="none" stroke={GREEN} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.pin}</g>
    <circle cx="192" cy="116" r="22" fill={PAPER} stroke={INK} strokeWidth="4" />
    <g transform="translate(180.4 104.4) scale(.97)" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS.store}</g>
    <path d="M177 101 207 131" fill="none" stroke="#f87171" strokeWidth="4" strokeLinecap="round" />
  </svg>
));

const ARTS = { offers: OffersScreenArt, shop: ShopArt, devices: DevicesArt };
const ART_WIDTH = { offers: 38, shop: 42, devices: 40 };

const FeatureArt = memo(({ kind, active }) => {
  const Art = ARTS[kind] || OffersScreenArt;
  return <Art active={active} />;
});

const TITLE_SPEED = 0.035;
const SUB_SPEED = 0.012;

const SlideText = ({ kicker, title, sub, lead, active, size = 'lg', children }) => {
  const sz = SLIDE_SIZES[size] || SLIDE_SIZES.lg;
  return (
    <div className="relative z-10 flex min-w-0 flex-1 flex-col items-start text-start">
      {lead}
      <p data-anim className="m-0 flex items-center gap-2 font-semibold text-[color:var(--sc-kick)]" style={{ ...sz.kicker, marginBottom: '1cqw' }}>
        <span aria-hidden="true" className="hidden h-0.5 w-6 rounded-full bg-[color:var(--sc-kick)] sm:block" />
        {kicker}
      </p>
      <h2 data-anim className="m-0 font-extrabold text-[color:var(--sc-ink)]" style={sz.title}>
        <Typed text={title} active={active} delay={0.3} speed={TITLE_SPEED} />
      </h2>
      <p data-anim className="m-0 hidden max-w-full text-[color:var(--sc-mut)] sm:block" style={sz.sub}>
        <Typed text={sub} active={active} delay={0.4 + title.length * TITLE_SPEED} speed={SUB_SPEED} />
      </p>
      {children}
    </div>
  );
};

const FeatureSlide = memo(({ item, active }) => (
  <div className="flex h-full w-full items-center" style={{ ...PAD, gap: '3cqw' }}>
    <SlideText kicker={item.kicker} title={item.title} sub={item.sub} active={active}>
      <div data-anim style={{ marginTop: '2.2cqw' }}>
        <Link to={item.to} tabIndex={active ? 0 : -1} className={`${BTN_PRIMARY} ${BTN_LG}`}>
          {item.cta}
          <ArrowIcon />
        </Link>
      </div>
    </SlideText>
    <div aria-hidden="true" className="pointer-events-none flex-none" style={{ width: `${ART_WIDTH[item.art] || 38}cqw` }}>
      <div className="aspect-square w-full">
        <FeatureArt kind={item.art} active={active} />
      </div>
    </div>
  </div>
));

const formatDistance = (m, fmt, t) => {
  if (m < 1000) return `${fmt.format(Math.max(10, Math.round(m / 10) * 10))} ${t.unitM}`;
  return `${fmt.format(Math.round(m / 100) / 10)} ${t.unitKm}`;
};

const NearbyRow = memo(({ item, index, fmt, t }) => {
  const [ref, logo, onError, onLoad] = useShopLogo(item.shop);
  const name = cleanText(item.shop.name, 60);
  const address = cleanText(addressLine(item.shop), 80);
  return (
    <li className={index >= 3 ? 'max-md:hidden' : undefined}>
      <Link
        ref={ref}
        to={`/shops/${item.id}`}
        draggable={false}
        aria-label={name}
        className={`flex items-center gap-3 rounded-xl border border-solid border-transparent bg-[color:var(--hs-item)] p-2 pe-3 transition-colors duration-200 motion-reduce:transition-none ${HOVER_OK}:hover:bg-[color:var(--hs-item-hover)] ${FOCUS}`}
      >
        <span className="grid h-11 w-11 flex-none place-items-center overflow-hidden rounded-lg border border-solid border-[color:var(--hs-line)] bg-white">
          {logo ? (
            <img
              key={logo}
              src={logo}
              alt=""
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              onError={onError}
              onLoad={onLoad}
              className="h-full w-full object-contain object-center p-1"
            />
          ) : (
            <IconBox name="store" size="sm" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold leading-5 text-[color:var(--hs-card-ink)]">{name}</span>
          <span className="block truncate text-xs font-medium leading-4 text-[color:var(--hs-card-ink)] opacity-70">{address || t.noAddress}</span>
        </span>
        <span dir="ltr" className="flex-none rounded-full bg-[#39ff88] px-2.5 py-1 text-xs font-bold tabular-nums text-[#052e1e]">
          {formatDistance(item.d, fmt, t)}
        </span>
      </Link>
    </li>
  );
});

const RowSkeleton = memo(({ index }) => (
  <li aria-hidden="true" className={index >= 3 ? 'max-md:hidden' : undefined}>
    <div className="flex items-center gap-3 rounded-xl bg-[color:var(--hs-item)] p-2">
      <div className="h-11 w-11 flex-none animate-pulse rounded-lg bg-[color:var(--hs-skel)] motion-reduce:animate-none" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-2/3 animate-pulse rounded bg-[color:var(--hs-skel)] motion-reduce:animate-none" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-[color:var(--hs-skel)] motion-reduce:animate-none" />
      </div>
    </div>
  </li>
));

const NearbyShops = memo(({ t, language }) => {
  const [coords, setCoords] = useState(null);
  const [geo, setGeo] = useState('idle');
  const ticket = useRef(0);
  const listRef = useRef(null);
  const fmt = useMemo(() => new Intl.NumberFormat(NUMBER_LOCALE[language] || 'en', { maximumFractionDigits: 1 }), [language]);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setGeo('failed'); return; }
    ticket.current += 1;
    const mine = ticket.current;
    setGeo('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (mine !== ticket.current) return;
        const p = validPos(pos);
        if (!p) { setGeo('failed'); return; }
        setCoords(p);
        setGeo('ready');
      },
      () => { if (mine === ticket.current) setGeo('failed'); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }, []);

  useEffect(() => {
    let off = false;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions.query({ name: 'geolocation' })
        .then((p) => { if (!off && p.state === 'granted') locate(); })
        .catch(() => {});
    }
    return () => { off = true; ticket.current += 1; };
  }, [locate]);

  const shopsQuery = useQuery({
    queryKey: ['hero-shops-all'],
    queryFn: async ({ signal }) => normalizeShops((await api.get(SHOPS_URL, { signal })).data),
    enabled: Boolean(coords),
    staleTime: 5 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const nearby = useMemo(() => {
    if (!coords || !shopsQuery.data) return [];
    const out = [];
    for (const shop of shopsQuery.data) {
      const c = coordsOf(shop);
      const id = safeId(shop.id);
      if (!c || !id) continue;
      out.push({ shop, id, d: distM(coords, c) });
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, NEARBY_MAX);
  }, [coords, shopsQuery.data]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || !nearby.length || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el.children,
        { y: 14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', stagger: 0.07, clearProps: 'transform,opacity' },
      );
    }, el);
    return () => ctx.revert();
  }, [nearby]);

  const skeleton = (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" role="status" aria-label={t.locating}>
      {[0, 1, 2, 3].map((i) => <RowSkeleton key={i} index={i} />)}
    </ul>
  );

  let body;
  if (!coords) {
    body = geo === 'loading' ? skeleton : (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <IconBox name="pin" size="lg" />
        <p className="m-0 max-w-[300px] text-sm font-medium text-[color:var(--hs-card-ink)] opacity-80">
          {geo === 'failed' ? t.locationFailed : t.locationHint}
        </p>
        <button type="button" onClick={locate} className={BTN_PRIMARY}>
          <Icon name="target" className="h-5 w-5" />
          {t.useLocation}
        </button>
      </div>
    );
  } else if (shopsQuery.isPending) {
    body = skeleton;
  } else if (shopsQuery.isError) {
    body = (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <p className="m-0 text-sm font-medium text-[color:var(--hs-card-ink)] opacity-80">{t.nearError}</p>
        <button type="button" onClick={() => shopsQuery.refetch()} className={BTN_NEUTRAL}>{t.retry}</button>
      </div>
    );
  } else if (!nearby.length) {
    body = (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <div className="w-44 max-w-full"><NoShopsArt /></div>
        <p className="m-0 max-w-[300px] text-sm font-medium text-[color:var(--hs-card-ink)] opacity-80">{t.nearEmpty}</p>
      </div>
    );
  } else {
    body = (
      <ul ref={listRef} className="m-0 flex list-none flex-col gap-2 p-0">
        {nearby.map((item, i) => <NearbyRow key={item.id} item={item} index={i} fmt={fmt} t={t} />)}
      </ul>
    );
  }

  return (
    <section
      aria-label={t.nearTitle}
      className="w-full min-w-0 rounded-2xl border border-solid border-[color:var(--hs-line)] bg-[color:var(--hs-card)] p-3 text-[color:var(--hs-card-ink)] sm:p-4"
    >
      <div className="mb-3 flex items-center gap-3">
        <IconBox name="pin" size="md" />
        <div className="min-w-0">
          <h2 className="m-0 truncate text-base font-extrabold leading-6">{t.nearTitle}</h2>
          <p className="m-0 truncate text-xs font-medium opacity-70">{t.nearSub}</p>
        </div>
      </div>
      <div aria-live="polite">{body}</div>
    </section>
  );
});

const BRAND_SPEED = 0.07;

const IntroSlide = memo(({ t, active }) => {
  const brand = `${t.brandA} ${t.brandB}`;
  const titleDelay = 0.3 + brand.length * BRAND_SPEED + 0.15;
  const subDelay = titleDelay + t.title.length * TITLE_SPEED + 0.1;
  return (
    <div className="flex h-full w-full items-center" style={{ ...PAD, gap: '3cqw' }}>
      <div className="relative z-10 flex min-w-0 flex-1 flex-col items-start text-start" style={{ gap: '1.2cqw' }}>
        <h2 data-anim className="m-0 font-extrabold text-[color:var(--sc-ink)]" style={{ ...fs(20, 6.8, 76), lineHeight: 1.05 }}>
          <Typed text={brand} active={active} delay={0.3} speed={BRAND_SPEED} accentFrom={t.brandA.length + 1} />
        </h2>
        <span data-anim aria-hidden="true" className="block rounded-full bg-[#39ff88]" style={{ width: '10cqw', height: '0.8cqw', minHeight: 3 }} />
        <p data-anim className="m-0 font-extrabold text-[color:var(--sc-ink)]" style={{ ...fs(13, 3.7, 42), lineHeight: 1.2 }}>
          <Typed text={t.title} active={active} delay={titleDelay} speed={TITLE_SPEED} />
        </p>
        <p data-anim className="m-0 hidden max-w-full text-[color:var(--sc-mut)] sm:block" style={{ ...fs(10, 2.1, 22), lineHeight: 1.5 }}>
          <Typed text={t.sub} active={active} delay={subDelay} speed={SUB_SPEED} />
        </p>
        <div data-anim className="flex flex-wrap items-center gap-2 sm:gap-3" style={{ marginTop: '0.8cqw' }}>
          <Link to={ROUTES.offers} tabIndex={active ? 0 : -1} className={`${BTN_PRIMARY} ${BTN_LG}`}>{t.cta}</Link>
          <Link to={ROUTES.shops} tabIndex={active ? 0 : -1} className={`${BTN_NEUTRAL} ${BTN_LG}`}>{t.ctaShops}</Link>
        </div>
      </div>
      <div aria-hidden="true" className="pointer-events-none flex-none" style={{ width: '38cqw' }}>
        <div className="aspect-square w-full">
          <IntroArt />
        </div>
      </div>
    </div>
  );
});

const OfferCard = memo(({ offer, active, eager, t, onBad }) => {
  const [ok, setOk] = useState(false);
  const imgRef = useRef(null);
  const fail = useCallback(() => onBad(offer.id, offer.banner), [onBad, offer.id, offer.banner]);
  const loaded = useCallback(() => setOk(true), []);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setOk(true);
  }, [offer.banner]);

  return (
    <li data-anim className="relative min-h-0 list-none">
      <Link
        to={offerRoute(offer.id)}
        tabIndex={active ? 0 : -1}
        draggable={false}
        aria-label={offer.name || offer.shop || t.viewOffer}
        className={`group relative block h-full w-full overflow-hidden rounded-lg border border-solid border-[color:var(--sc-line)] bg-[color:var(--sc-soft)] sm:rounded-xl ${FOCUS}`}
      >
        {!ok && <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-[color:var(--sc-skel)] motion-reduce:animate-none" />}
        <img
          ref={imgRef}
          src={offer.banner}
          alt={offer.name}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : 'low'}
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={loaded}
          onError={fail}
          className={`h-full w-full select-none object-cover transition-[opacity,transform] duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${ok ? 'opacity-100' : 'opacity-0'}`}
        />
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
        <span className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5" style={{ padding: '1cqw 1.2cqw' }}>
          {offer.shop ? <span className="truncate font-semibold text-[#39ff88]" style={fs(8, 1.3, 13)}>{offer.shop}</span> : null}
          <span className="line-clamp-1 font-bold leading-snug text-white" style={fs(9, 1.6, 15)}>{offer.name}</span>
        </span>
      </Link>
    </li>
  );
});

const TICKET_PATH = 'M24 10H296A14 14 0 0 1 310 24V61A14 14 0 0 0 310 89V126A14 14 0 0 1 296 140H24A14 14 0 0 1 10 126V89A14 14 0 0 0 10 61V24A14 14 0 0 1 24 10Z';
const BARS = [[248, 3], [255, 6], [265, 2], [270, 4], [278, 7], [289, 2], [294, 4]];

const TicketArt = memo(() => (
  <svg viewBox="0 0 320 150" aria-hidden="true" focusable="false" className="h-full w-full overflow-visible">
    <g transform="rotate(7 160 75)">
      <path d={TICKET_PATH} fill="var(--sc-soft)" stroke="var(--sc-line)" strokeWidth="3" strokeLinejoin="round" />
    </g>
    <path d={TICKET_PATH} fill="var(--sc-bg)" stroke="var(--sc-line)" strokeWidth="4" strokeLinejoin="round" />
    <rect x="24" y="24" width="196" height="102" rx="8" fill="none" stroke="var(--sc-line)" strokeWidth="2" strokeDasharray="4 5" />
    <line x1="232" y1="20" x2="232" y2="130" stroke="var(--sc-line)" strokeWidth="3" strokeDasharray="3 8" strokeLinecap="round" />
    <text x="76" y="104" textAnchor="middle" fontSize="72" fontWeight="900" fill="#10b981" fontFamily="inherit">%</text>
    <rect x="132" y="46" width="68" height="7" rx="3.5" fill="var(--sc-ink)" />
    <rect x="132" y="62" width="48" height="6" rx="3" fill="var(--sc-line)" />
    <rect x="132" y="76" width="58" height="6" rx="3" fill="var(--sc-line)" />
    <rect x="132" y="94" width="52" height="20" rx="10" fill="none" stroke="var(--sc-ink)" strokeWidth="3" />
    <path d="m198 98 3 6 6.5 1-4.7 4.6 1.1 6.5-5.9-3.1-5.9 3.1 1.1-6.5-4.7-4.6 6.5-1Z" fill="#10b981" />
    <g fill="var(--sc-ink)">
      {BARS.map(([x, w]) => <rect key={x} x={x} y="34" width={w} height="64" />)}
      <rect x="248" y="106" width="30" height="5" rx="2.5" fill="var(--sc-line)" />
    </g>
  </svg>
));

const OffersSlide = memo(({ page, pageNo, pages, active, eager, t, onBad }) => {
  const cols = page.length === 1 ? 1 : 2;
  const rows = page.length > 2 ? 2 : 1;
  return (
    <div className="flex h-full w-full items-center" style={{ ...PAD, gap: '3cqw' }}>
      <SlideText
        kicker={t.offersKicker}
        title={t.offersTitle}
        sub={t.offersSub}
        active={active}
        size="md"
        lead={<div data-anim aria-hidden="true" className="hidden -rotate-6 sm:block" style={{ width: '12cqw', height: '5.6cqw', marginBottom: '1.4cqw' }}><TicketArt /></div>}
      >
        <div data-anim className="flex items-center gap-3" style={{ marginTop: '2cqw' }}>
          <Link to={ROUTES.offers} tabIndex={active ? 0 : -1} className={`${BTN_PRIMARY} ${BTN_LG}`}>
            {t.viewOffer}
            <ArrowIcon />
          </Link>
          <span className="hidden font-semibold text-[color:var(--sc-mut)] md:block" style={fs(9, 1.5, 14)}>{fill(t.page, { n: pageNo, total: pages })}</span>
        </div>
      </SlideText>
      <ul
        className="m-0 grid min-h-0 flex-none list-none self-stretch p-0"
        style={{ width: '52cqw', gap: '1.4cqw', gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gridTemplateRows: `repeat(${rows},minmax(0,1fr))` }}
      >
        {page.map((o, i) => (
          <OfferCard key={o.id} offer={o} active={active} eager={eager && i < 2} t={t} onBad={onBad} />
        ))}
      </ul>
    </div>
  );
});

const Slider = memo(({ pages, t, onScreen, visible, reduced, onBad }) => {
  const features = t.features;
  const lead = 1 + features.length;
  const total = pages.length + lead;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const rootRef = useRef(null);
  const touchX = useRef(null);
  const firstRun = useRef(true);
  const current = Math.min(index, total - 1);
  const running = total > 1 && playing && !!onScreen && visible && !hovered && !reduced;

  const go = useCallback((n) => setIndex(((n % total) + total) % total), [total]);

  useEffect(() => {
    if (!running) return undefined;
    const id = setTimeout(() => setIndex((current + 1) % total), SLIDE_MS);
    return () => clearTimeout(id);
  }, [running, current, total]);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return undefined;
    }
    if (reduced || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-active="true"] [data-anim]',
        { y: 22, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, ease: 'power3.out', stagger: 0.07, overwrite: 'auto', clearProps: 'transform,opacity' },
      );
    }, rootRef);
    return () => ctx.revert();
  }, [current, reduced]);

  const onPointerEnter = useCallback((e) => { if (e.pointerType === 'mouse') setHovered(true); }, []);
  const onPointerLeave = useCallback(() => setHovered(false), []);
  const onTouchStart = useCallback((e) => { touchX.current = e.touches[0].clientX; }, []);
  const onTouchEnd = useCallback((e) => {
    if (touchX.current === null) return;
    const d = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(d) < 40) return;
    const rtl = rootRef.current ? window.getComputedStyle(rootRef.current).direction === 'rtl' : false;
    const forward = rtl ? d > 0 : d < 0;
    go(current + (forward ? 1 : -1));
  }, [current, go]);

  const trackStyle = useMemo(() => ({ transform: `translateX(calc(${-current * 100}% * var(--dx)))` }), [current]);

  return (
    <section
      ref={rootRef}
      aria-roledescription="carousel"
      aria-label={t.carousel}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className={`${SCREEN} touch-pan-y`}
      style={SCREEN_STYLE}
    >
      <div
        aria-live={running ? 'off' : 'polite'}
        className="flex h-full w-full transition-transform duration-700 ease-[cubic-bezier(.65,0,.35,1)] motion-reduce:transition-none"
        style={trackStyle}
      >
        <div role="group" aria-roledescription="slide" aria-hidden={current !== 0} data-active={current === 0} className="h-full w-full flex-none">
          <IntroSlide t={t} active={current === 0} />
        </div>
        {features.map((item, i) => (
          <div key={item.kicker} role="group" aria-roledescription="slide" aria-hidden={current !== i + 1} data-active={current === i + 1} className="h-full w-full flex-none">
            <FeatureSlide item={item} active={current === i + 1} />
          </div>
        ))}
        {pages.map((page, i) => (
          <div key={page[0].id} role="group" aria-roledescription="slide" aria-hidden={current !== lead + i} data-active={current === lead + i} className="h-full w-full flex-none">
            <OffersSlide page={page} pageNo={i + 1} pages={pages.length} active={current === lead + i} eager={current === lead + i} t={t} onBad={onBad} />
          </div>
        ))}
      </div>
      {total > 1 ? (
        <div className="absolute inset-x-0 z-20 flex items-center justify-center gap-0.5" style={{ bottom: '1.2cqw' }}>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? t.pause : t.play}
            className={`grid h-6 w-6 place-items-center rounded-full text-[color:var(--sc-ink)] transition hover:bg-[color:var(--sc-soft)] sm:h-7 sm:w-7 ${FOCUS}`}
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          {Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={fill(t.goTo, { n: i + 1 })}
              aria-current={i === current}
              className={`grid h-5 place-items-center px-0.5 sm:h-6 sm:px-1 ${FOCUS}`}
            >
              <span className={`block h-2 rounded-full transition-all sm:h-2.5 duration-300 motion-reduce:transition-none ${i === current ? 'w-5 bg-[color:var(--sc-ink)] sm:w-7' : 'w-2 border-2 border-[color:var(--sc-mut)] sm:w-2.5'}`} />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
});

const SkBlock = ({ w, h, r = '1.2cqw' }) => (
  <div className="animate-pulse bg-[color:var(--sc-skel)] motion-reduce:animate-none" style={{ width: `${w}cqw`, height: `${h}cqw`, borderRadius: r }} />
);

const ScreenSkeleton = memo(() => (
  <div aria-hidden="true" className={SCREEN} style={SCREEN_STYLE}>
    <div className="flex h-full w-full flex-col items-center justify-center" style={{ ...PAD, gap: '1.8cqw' }}>
      <SkBlock w={46} h={7} />
      <SkBlock w={10} h={0.8} r="999px" />
      <SkBlock w={34} h={3} />
      <SkBlock w={52} h={2} />
      <div className="flex" style={{ gap: '1.4cqw', marginTop: '1.4cqw' }}>
        <SkBlock w={14} h={4.2} r="1.4cqw" />
        <SkBlock w={14} h={4.2} r="1.4cqw" />
      </div>
    </div>
  </div>
));

const HeroLayout = memo(({ darkMode, language, t }) => {
  const [wrapRef, onScreen] = useOnScreen();
  const rootStyle = useRootStyle(darkMode);
  const dir = languageDirection(language);
  const visible = useDocVisible();
  const reduced = useMemo(() => prefersReduced(), []);
  const { banners, loading } = useBanners();
  const [bad, setBad] = useState(() => new Set());

  useLenis(reduced);

  const pages = useMemo(() => {
    const live = banners.filter((b) => !bad.has(b.id));
    const out = [];
    for (let i = 0; i < live.length && out.length < PAGES_MAX; i += PAGE_SIZE) out.push(live.slice(i, i + PAGE_SIZE));
    return out;
  }, [banners, bad]);

  const markBad = useCallback((id, url) => {
    warn('banner image failed to load', url);
    setBad((p) => (p.has(id) ? p : new Set(p).add(id)));
  }, []);

  return (
    <div
      ref={wrapRef}
      dir={dir}
      lang={language}
      style={rootStyle}
      className="relative isolate w-full overflow-x-clip text-[var(--hs-ink)] [--dx:1] rtl:[--dx:-1]"
    >
      <h1 className="sr-only">{t.sr}</h1>
      <div className="border-y border-solid border-[color:var(--hs-edge)] bg-[image:var(--hs-slide)] px-4 py-5 sm:px-8 lg:px-12 lg:py-8">
        <div className="mx-auto grid w-full max-w-[1440px] items-start gap-6 lg:grid-cols-[minmax(0,300px)_minmax(0,760px)] lg:justify-center lg:gap-8">
          <div className="flex w-full min-w-0 flex-col gap-4 max-lg:order-2 max-lg:mx-auto max-lg:max-w-[760px]">
            <NearbyShops t={t} language={language} />
            <PerksCard t={t} />
          </div>
          <MacBook>
            {loading ? <ScreenSkeleton /> : <Slider pages={pages} t={t} onScreen={onScreen} visible={visible} reduced={reduced} onBad={markBad} />}
          </MacBook>
        </div>
      </div>
    </div>
  );
});

const HeroShowcase = ({ darkMode = false }) => {
  const language = useAppLanguage();
  const t = pick(TEXT, language, TEXT.en);

  useEffect(() => {
    ensurePoppins();
  }, []);

  return <HeroLayout darkMode={darkMode} language={language} t={t} />;
};

export default memo(HeroShowcase);