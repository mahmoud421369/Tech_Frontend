import React, {
  memo, useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo, useId,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../../common/api/api';
import { resolveLogoSources, rawLogoOf, rememberLogoSource } from '../../common/utils/productutils';
import { readLogoEntry, writeLogo, LOGO_STALE_MS } from '../../common/utils/imageCache';
import { getShopRole, addressLine } from '../../common/utils/shopsutils';

const LOGO_RETRIES = 3;
const LOADED_MAX = 600;
const ID_RE = /^[\w-]{1,64}$/;
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap';
const LENIS_KEY = '__trLenis';

export const FONT = '[font-family:Poppins,ui-sans-serif,system-ui,sans-serif]';
export const HOVER_OK = '[@media(hover:hover)]';
export const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
export const PRESS = 'transition-[transform,background-color,color,border-color,opacity] duration-200 ease-out active:scale-[0.98] motion-reduce:transition-none';
const GRAY_LINE = 'border-[color:var(--line)]';
export const CARD = `border border-solid ${GRAY_LINE} bg-[color:var(--card)] text-[color:var(--txt)] ${FONT}`;
export const CHIP = 'border border-solid border-[#39ff88] bg-[#39ff88] text-[#052e1e]';
export const BTN_BASE = `inline-flex min-h-11 cursor-pointer select-none items-center justify-center gap-2 rounded-xl border border-solid px-5 py-2.5 text-sm font-semibold ${FONT} ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50`;
export const BTN_PRIMARY = `${BTN_BASE} border-[#39ff88] bg-[#39ff88] text-[#052e1e] active:border-[#22e676] active:bg-[#22e676] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
export const BTN_SECONDARY = `${BTN_BASE} border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)] ${HOVER_OK}:hover:border-[#39ff88] ${HOVER_OK}:hover:bg-[color:var(--soft)]`;
export const BTN_ICON = `inline-flex cursor-pointer select-none items-center justify-center rounded-xl border border-solid border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)] ${PRESS} ${FOCUS} ${HOVER_OK}:hover:border-[color:var(--bd)] ${HOVER_OK}:hover:bg-[color:var(--soft)] disabled:cursor-not-allowed disabled:opacity-40`;
export const FIELD = 'rounded-xl border border-solid border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)]';
export const TEXT_LINK = `rounded-md hover:underline hover:decoration-2 hover:underline-offset-4 ${FOCUS}`;

const LIGHT_VARS = Object.freeze({
  '--card': '#ffffff',
  '--soft': '#f3f4f6',
  '--txt': '#052e1e',
  '--mut': 'rgba(5,46,30,.74)',
  '--line': '#e5e7eb',
  '--nbh': '#d1d5db',
  '--bd': '#d1d5db',
  '--imgbg': '#f3f4f6',
  '--hover': '#e5e7eb',
  '--good': '#374151',
  '--ring': '#6b7280',
  '--bone-a': 'rgba(17,24,39,.06)',
  '--bone-b': 'rgba(17,24,39,.12)',
  colorScheme: 'light',
});

const ensureFont = () => {
  if (typeof document === 'undefined' || document.getElementById('poppins-font')) return;
  const pre1 = document.createElement('link');
  pre1.rel = 'preconnect';
  pre1.href = 'https://fonts.googleapis.com';
  const pre2 = document.createElement('link');
  pre2.rel = 'preconnect';
  pre2.href = 'https://fonts.gstatic.com';
  pre2.crossOrigin = 'anonymous';
  const css = document.createElement('link');
  css.id = 'poppins-font';
  css.rel = 'stylesheet';
  css.href = FONT_HREF;
  css.referrerPolicy = 'no-referrer';
  document.head.append(pre1, pre2, css);
};
ensureFont();

const prefersReduced = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const safeId = (id) => {
  if (typeof id !== 'string' && typeof id !== 'number') return '';
  const s = String(id);
  return ID_RE.test(s) ? s : '';
};

export const safeImgSrc = (value) => {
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

const withVersion = (src, v) => {
  if (!src || !v || src.startsWith('blob:') || src.startsWith('data:')) return src;
  const hash = src.indexOf('#');
  const base = hash === -1 ? src : src.slice(0, hash);
  return base.includes('?') ? `${base}#v=${v}` : `${base}?v=${v}`;
};

export const phoneHref = (phone) => {
  const digits = String(phone || '').replace(/[^\d+]/g, '').slice(0, 20);
  return digits ? `tel:${digits}` : undefined;
};

const NUMBER_LOCALE = { en: 'en', fr: 'fr', ar: 'ar-EG' };
const numFormats = {};
export const formatStat = (language, value) => {
  const locale = NUMBER_LOCALE[language] || 'en';
  const fmt = (numFormats[locale] ||= new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }));
  return value > 0 ? `${fmt.format(value)}+` : fmt.format(0);
};

export const toCount = (...vals) => {
  for (const v of vals) {
    if (v === undefined || v === null || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return 0;
};

export const shopFallback = (s) => ({
  reviews: toCount(s.reviewCount, s.reviewsCount, s.totalReviews, s.numReviews, s.ratingCount, s.reviews?.length),
  products: toCount(s.productCount, s.productsCount, s.totalProducts, s.numProducts, s.products?.length),
});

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

const fmtCoord = (n) => Number(n).toFixed(6);

const ROUTE_BASE = Object.freeze({
  drive: 'https://routing.openstreetmap.de/routed-car/route/v1/driving/',
  walk: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/',
});
const TILE_SIZE = 256;
const MAX_TILES = 64;
const ROUTE_TIMEOUT_MS = 15000;
const MAX_ROUTE_POINTS = 20000;
const MAX_STEPS = 500;
const ARRIVE_M = 35;
const REROUTE_MIN_M = 150;
const REROUTE_GAP_MS = 10000;

const DIR_TEXT = Object.freeze({
  en: {
    title: 'Directions', close: 'Close', shopPlace: 'Shop location', travelMode: 'Travel mode',
    byCar: 'By car', onFoot: 'On foot', useMyLocation: 'Use my location', locating: 'Locating…',
    clearLocation: 'Clear my location', locationFailed: 'We could not get your location. Allow location access and try again.',
    locationHint: 'Share your location to see the route from where you are.',
    startDriving: 'Start driving', startWalking: 'Start walking', stopNav: 'Stop navigation',
    routeLoading: 'Calculating route…', routeFailed: 'We could not calculate a route. Try again in a moment.',
    stepsTitle: 'Turn by turn', zoomIn: 'Zoom in', zoomOut: 'Zoom out', attribution: '© OpenStreetMap contributors',
    noLocation: 'This shop has not added its location yet.', mapLoading: 'Loading map',
    addressOnly: 'Showing the shop address. Exact coordinates are needed for in-app directions.',
    you: 'You', unitM: 'm', unitKm: 'km', unitMin: 'min', unitH: 'h',
    expand: 'Larger view', collapse: 'Smaller view', fullscreen: 'Full screen', exitFullscreen: 'Exit full screen',
  },
  ar: {
    title: 'الاتجاهات', close: 'إغلاق', shopPlace: 'موقع المتجر', travelMode: 'وسيلة التنقل',
    byCar: 'بالسيارة', onFoot: 'سيرًا على الأقدام', useMyLocation: 'استخدم موقعي', locating: 'جارٍ تحديد الموقع…',
    clearLocation: 'مسح موقعي', locationFailed: 'تعذّر تحديد موقعك. اسمح بالوصول إلى الموقع وحاول مرة أخرى.',
    locationHint: 'شارك موقعك لعرض الطريق من مكانك.',
    startDriving: 'ابدأ القيادة', startWalking: 'ابدأ المشي', stopNav: 'إيقاف الملاحة',
    routeLoading: 'جارٍ حساب الطريق…', routeFailed: 'تعذّر حساب الطريق. حاول مرة أخرى بعد قليل.',
    stepsTitle: 'خطوة بخطوة', zoomIn: 'تكبير', zoomOut: 'تصغير', attribution: '© مساهمو OpenStreetMap',
    noLocation: 'لم يضف هذا المتجر موقعه بعد.', mapLoading: 'جارٍ تحميل الخريطة',
    addressOnly: 'تُعرض عنوان المتجر فقط. نحتاج إحداثيات دقيقة لعرض الاتجاهات داخل التطبيق.',
    you: 'أنت', unitM: 'م', unitKm: 'كم', unitMin: 'د', unitH: 'س',
    expand: 'عرض أكبر', collapse: 'عرض أصغر', fullscreen: 'ملء الشاشة', exitFullscreen: 'إنهاء ملء الشاشة',
  },
  fr: {
    title: 'Itinéraire', close: 'Fermer', shopPlace: 'Emplacement de la boutique', travelMode: 'Mode de déplacement',
    byCar: 'En voiture', onFoot: 'À pied', useMyLocation: 'Utiliser ma position', locating: 'Localisation…',
    clearLocation: 'Effacer ma position', locationFailed: 'Impossible d’obtenir votre position. Autorisez l’accès puis réessayez.',
    locationHint: 'Partagez votre position pour voir le trajet depuis votre emplacement.',
    startDriving: 'Démarrer la conduite', startWalking: 'Démarrer la marche', stopNav: 'Arrêter la navigation',
    routeLoading: 'Calcul du trajet…', routeFailed: 'Impossible de calculer un trajet. Réessayez dans un instant.',
    stepsTitle: 'Étape par étape', zoomIn: 'Zoom avant', zoomOut: 'Zoom arrière', attribution: '© contributeurs OpenStreetMap',
    noLocation: 'Cette boutique n’a pas encore indiqué son emplacement.', mapLoading: 'Chargement de la carte',
    addressOnly: 'Seule l’adresse de la boutique est affichée. Les coordonnées exactes sont nécessaires pour l’itinéraire intégré.',
    you: 'Vous', unitM: 'm', unitKm: 'km', unitMin: 'min', unitH: 'h',
    expand: 'Vue agrandie', collapse: 'Vue réduite', fullscreen: 'Plein écran', exitFullscreen: 'Quitter le plein écran',
  },
});

const STEP_TEXT = Object.freeze({
  en: {
    depart: 'Head out on {name}', departNo: 'Head out', arrive: 'You have arrived at {title}',
    roundabout: 'At the roundabout take exit {n}', onto: 'onto {name}', merge: 'Merge', cont: 'Continue',
    turn: {
      left: 'Turn left', right: 'Turn right', 'slight left': 'Bear left', 'slight right': 'Bear right',
      'sharp left': 'Turn sharp left', 'sharp right': 'Turn sharp right', straight: 'Continue straight', uturn: 'Make a U-turn',
    },
  },
  ar: {
    depart: 'انطلق من {name}', departNo: 'انطلق', arrive: 'لقد وصلت إلى {title}',
    roundabout: 'عند الدوار اتخذ المخرج {n}', onto: 'إلى {name}', merge: 'ادمج', cont: 'تابع',
    turn: {
      left: 'انعطف يسارًا', right: 'انعطف يمينًا', 'slight left': 'ابقَ إلى اليسار', 'slight right': 'ابقَ إلى اليمين',
      'sharp left': 'انعطف يسارًا بحدة', 'sharp right': 'انعطف يمينًا بحدة', straight: 'تابع مباشرة', uturn: 'قم باستدارة',
    },
  },
  fr: {
    depart: 'Départ sur {name}', departNo: 'Départ', arrive: 'Vous êtes arrivé à {title}',
    roundabout: 'Au rond-point, prenez la sortie {n}', onto: 'sur {name}', merge: 'Insérez-vous', cont: 'Continuez',
    turn: {
      left: 'Tournez à gauche', right: 'Tournez à droite', 'slight left': 'Serrez à gauche', 'slight right': 'Serrez à droite',
      'sharp left': 'Tournez franchement à gauche', 'sharp right': 'Tournez franchement à droite', straight: 'Continuez tout droit', uturn: 'Faites demi-tour',
    },
  },
});

const toRad = (d) => (d * Math.PI) / 180;

const distM = (a, b) => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
};

const project = (lat, lng, z) => {
  const size = TILE_SIZE * 2 ** z;
  const sin = Math.sin(toRad(Math.max(-85.0511, Math.min(85.0511, lat))));
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
};

const fitView = (points, w, h, fixedZoom) => {
  const bounds = (z) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of points) {
      const q = project(p.lat, p.lng, z);
      if (q.x < minX) minX = q.x;
      if (q.y < minY) minY = q.y;
      if (q.x > maxX) maxX = q.x;
      if (q.y > maxY) maxY = q.y;
    }
    return { minX, minY, maxX, maxY };
  };
  let z = fixedZoom || 3;
  if (!fixedZoom) {
    const pad = 64;
    for (let t = 18; t >= 3; t -= 1) {
      const b = bounds(t);
      z = t;
      if (b.maxX - b.minX <= w - pad * 2 && b.maxY - b.minY <= h - pad * 2) break;
    }
  }
  const b = bounds(z);
  return { z, x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
};

const formatDist = (m, dt) => {
  const v = Number(m) || 0;
  if (v < 1000) return `${Math.max(10, Math.round(v / 10) * 10)} ${dt('unitM')}`;
  return `${(v / 1000).toFixed(v < 10000 ? 1 : 0)} ${dt('unitKm')}`;
};

const formatDur = (s, dt) => {
  const min = Math.max(1, Math.round((Number(s) || 0) / 60));
  if (min < 60) return `${min} ${dt('unitMin')}`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r ? `${h} ${dt('unitH')} ${r} ${dt('unitMin')}` : `${h} ${dt('unitH')}`;
};

const stepText = (lang, step, title) => {
  const ST = STEP_TEXT[lang] || STEP_TEXT.en;
  const name = step.name;
  if (step.type === 'arrive') return ST.arrive.replace('{title}', title);
  if (step.type === 'depart') return name ? ST.depart.replace('{name}', name) : ST.departNo;
  if (step.type === 'roundabout' || step.type === 'rotary') return ST.roundabout.replace('{n}', String(step.exit || 1));
  const base = ST.turn[step.modifier] || (step.type === 'merge' ? ST.merge : ST.cont);
  return name ? `${base} ${ST.onto.replace('{name}', name)}` : base;
};

let routeSeq = 0;

const parseRoute = (data) => {
  const r = data?.code === 'Ok' ? data?.routes?.[0] : null;
  const raw = r?.geometry?.coordinates;
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const coords = [];
  let minLat = 90;
  let minLng = 180;
  let maxLat = -90;
  let maxLng = -180;
  for (const c of raw.slice(0, MAX_ROUTE_POINTS)) {
    const lng = Number(c?.[0]);
    const lat = Number(c?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    coords.push({ lat, lng });
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  if (coords.length < 2) return null;
  const steps = [];
  const legs = Array.isArray(r.legs) ? r.legs.slice(0, 5) : [];
  for (const leg of legs) {
    for (const s of Array.isArray(leg?.steps) ? leg.steps : []) {
      if (steps.length >= MAX_STEPS) break;
      const m = s?.maneuver;
      const lng = Number(m?.location?.[0]);
      const lat = Number(m?.location?.[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      steps.push({
        type: String(m.type || '').slice(0, 24),
        modifier: String(m.modifier || '').slice(0, 24),
        exit: Number(m.exit) || 0,
        name: String(s.name || '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, 80),
        distance: Number(s.distance) || 0,
        lat,
        lng,
      });
    }
  }
  if (!steps.length) return null;
  routeSeq += 1;
  return {
    id: routeSeq,
    coords,
    steps,
    distance: Number(r.distance) || 0,
    duration: Number(r.duration) || 0,
    sw: { lat: minLat, lng: minLng },
    ne: { lat: maxLat, lng: maxLng },
  };
};

const loadedSrcs = new Set();
const markLoaded = (src) => {
  if (!src) return;
  if (loadedSrcs.size >= LOADED_MAX) loadedSrcs.clear();
  loadedSrcs.add(src);
};

const observeOnce = (() => {
  let io;
  const callbacks = new WeakMap();
  return (el, cb) => {
    if (typeof IntersectionObserver === 'undefined') { cb(); return undefined; }
    io ||= new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const fn = callbacks.get(e.target);
        io.unobserve(e.target);
        callbacks.delete(e.target);
        fn?.();
      }
    }, { rootMargin: '300px' });
    callbacks.set(el, cb);
    io.observe(el);
    return () => { io.unobserve(el); callbacks.delete(el); };
  };
})();

const useSeen = () => {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return undefined;
    return observeOnce(ref.current, () => setSeen(true));
  }, [seen]);
  return [ref, seen];
};

const useReveal = (ref, delay = 0) => {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    let tween;
    gsap.set(el, { autoAlpha: 0, y: 18 });
    const stop = observeOnce(el, () => {
      tween = gsap.to(el, {
        autoAlpha: 1, y: 0, duration: 0.55, delay, ease: 'power3.out', clearProps: 'opacity,visibility,transform',
      });
    });
    return () => {
      stop?.();
      tween?.kill();
      gsap.set(el, { clearProps: 'opacity,visibility,transform' });
    };
  }, [ref, delay]);
};

export const useSmoothScroll = (enabled = true) => {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || prefersReduced()) return undefined;
    const lenis = new Lenis({
      duration: 1.1,
      easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)),
      smoothWheel: true,
      touchMultiplier: 1.2,
    });
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [enabled]);
};

const useIconSpin = (angle = 35) => {
  const ref = useRef(null);
  const enter = useCallback((e) => {
    if (e?.pointerType && e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el || prefersReduced()) return;
    gsap.to(el, { rotate: angle, scale: 1.12, duration: 0.6, ease: 'elastic.out(1,0.4)', overwrite: true });
  }, [angle]);
  const leave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    gsap.to(el, { rotate: 0, scale: 1, duration: 0.35, ease: 'power3.out', overwrite: true });
  }, []);
  useEffect(() => () => { if (ref.current) gsap.killTweensOf(ref.current); }, []);
  return [ref, enter, leave];
};

const ILLO = {
  package: (
    <>
      <path d="M7 16 24 8l17 8-17 8Z" fill="var(--soft)" />
      <path d="M7 16v18l17 8V24Z" fill="var(--card)" />
      <path d="M41 16v18l-17 8V24Z" fill="#39ff88" />
      <path d="M15.5 12l17 8" />
    </>
  ),
  wrench: <path d="M33 6a10 10 0 0 0-9 13L7 36a4 4 0 0 0 5 5l17-17a10 10 0 0 0 13-9l-6 5-5-1-1-5Z" fill="#39ff88" />,
  store: (
    <>
      <path d="M7 20h34v21H7Z" fill="var(--card)" />
      <path d="M5 9h38l3 11H2Z" fill="#39ff88" />
      <path d="M20 41V29h8v12" fill="var(--soft)" />
    </>
  ),
  star: <path d="M24 5l5.600 12 13.100 1.600-9.700 9 2.600 13L24 33.800 12.400 40.600l2.600-13-9.700-9L18.400 17Z" fill="#fbbf24" />,
  pin: (
    <>
      <path d="M24 43S9 30 9 19a15 15 0 0 1 30 0c0 11-15 24-15 24Z" fill="var(--card)" />
      <circle cx="24" cy="19" r="6" fill="#39ff88" />
    </>
  ),
  phone: (
    <>
      <rect x="13" y="4" width="22" height="38" rx="6" fill="var(--card)" />
      <rect x="17" y="10" width="14" height="22" rx="2" fill="#39ff88" stroke="none" />
      <path d="M21 37h6" />
    </>
  ),
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  compass: (
    <>
      <circle cx="24" cy="24" r="17" fill="var(--card)" />
      <path d="M31 17l-5 10-10 4 5-10Z" fill="#39ff88" />
      <circle cx="24" cy="24" r="2" fill="var(--txt)" stroke="none" />
    </>
  ),
  car: (
    <>
      <path d="M8 26l4-10a4 4 0 0 1 4-3h16a4 4 0 0 1 4 3l4 10Z" fill="var(--soft)" />
      <rect x="5" y="25" width="38" height="11" rx="4" fill="#39ff88" />
      <circle cx="14" cy="37" r="4.500" fill="var(--card)" />
      <circle cx="34" cy="37" r="4.500" fill="var(--card)" />
    </>
  ),
  walk: (
    <>
      <circle cx="26" cy="9" r="4" fill="#39ff88" />
      <path d="M26 15l-5 9 6 5-2 12" />
      <path d="M21 24l-6 4M26 15l7 7M27 29l7 4" />
    </>
  ),
  target: (
    <>
      <circle cx="24" cy="24" r="16" fill="var(--card)" />
      <circle cx="24" cy="24" r="8" fill="#39ff88" />
      <path d="M24 3v8M24 37v8M3 24h8M37 24h8" />
    </>
  ),
  close: <path d="M12 12l24 24M36 12L12 36" />,
};

export const Illo = memo(({ name, className = 'h-6 w-6' }) => {
  const art = Object.prototype.hasOwnProperty.call(ILLO, name) ? ILLO[name] : ILLO.store;
  return (
    <svg
      viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
      stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
    >
      <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--txt)" stroke="none" opacity=".1" />
      {art}
    </svg>
  );
});

export const IconTile = memo(({ name, className = 'h-8 w-8' }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center ${className}`}>
    <Illo name={name} className="h-[85%] w-[85%]" />
  </span>
));

export const Sk = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-xl bg-[color:var(--bone-a)] bg-[linear-gradient(100deg,var(--bone-a)_30%,var(--bone-b)_50%,var(--bone-a)_70%)] bg-[length:220%_100%] [animation:ctShimmer_1.1s_linear_infinite] motion-reduce:[animation:none] ${className}`}
  />
);

export const useShopLogo = (shop, eager = false) => {
  const [ref, seen] = useSeen();
  const sid = safeId(shop.id);
  const listRaw = rawLogoOf(shop) || '';
  const entry = useMemo(() => (listRaw || !sid ? undefined : readLogoEntry(sid)), [sid, listRaw]);
  const q = useQuery({
    queryKey: ['shopLogoRaw', sid],
    queryFn: async ({ signal }) => {
      const res = await api.get(`/api/shops/${encodeURIComponent(sid)}`, { signal });
      const found = rawLogoOf(res.data) || '';
      writeLogo(sid, found || null);
      return found;
    },
    initialData: entry ? (entry.u || '') : undefined,
    initialDataUpdatedAt: entry ? entry.t : undefined,
    enabled: (eager || seen) && !listRaw && Boolean(sid),
    staleTime: LOGO_STALE_MS,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
  const raw = listRaw || q.data || '';
  const sources = useMemo(() => resolveLogoSources(raw), [raw]);
  const [idx, setIdx] = useState(0);
  const [ver, setVer] = useState(0);
  const [broken, setBroken] = useState(false);
  const retries = useRef(0);
  const timer = useRef(null);
  const lastFailed = useRef('');

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = null;
    retries.current = 0;
    lastFailed.current = '';
    setIdx(0);
    setBroken(false);
  }, [raw]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const src = useMemo(
    () => (broken ? '' : withVersion(safeImgSrc(sources[idx] || ''), ver)),
    [broken, sources, idx, ver],
  );

  const onError = useCallback((e) => {
    const failed = e?.currentTarget?.getAttribute('src') || '';
    if (!failed || failed !== src || lastFailed.current === failed) return;
    lastFailed.current = failed;
    if (idx < sources.length - 1) { setIdx(idx + 1); return; }
    if (timer.current) return;
    if (retries.current >= LOGO_RETRIES) { setBroken(true); return; }
    retries.current += 1;
    timer.current = setTimeout(() => {
      timer.current = null;
      setIdx(0);
      setVer(Date.now());
    }, 700 * retries.current);
  }, [src, idx, sources.length]);

  const onLoad = useCallback((e) => {
    const loaded = e?.currentTarget?.getAttribute('src') || '';
    if (!loaded || loaded !== src) return;
    retries.current = 0;
    markLoaded(src);
    rememberLogoSource(raw, sources[idx]);
  }, [src, raw, sources, idx]);

  return [ref, src, onError, onLoad];
};

const roleArt = (role) => (role === 'REPAIRER' ? 'wrench' : role === 'SELLER' ? 'package' : 'store');
const SERVICE_TEXT = Object.freeze({
  SELLER: { en: 'Sell', fr: 'Vendre', ar: 'بيع' },
  REPAIRER: { en: 'Repair', fr: 'Réparer', ar: 'إصلاح' },
});
const rolesOf = (role) => (role === 'SELLER' ? ['SELLER'] : role === 'REPAIRER' ? ['REPAIRER'] : ['SELLER', 'REPAIRER']);

const PlaceholderArt = memo(({ role }) => {
  const art = ILLO[roleArt(role)];
  return (
    <svg viewBox="0 0 160 120" className="sp-float h-full max-h-40 w-auto max-w-full p-2" aria-hidden="true" focusable="false" fill="none">
      <g stroke="var(--txt)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <rect x="36" y="32" width="88" height="70" fill="var(--card)" />
        <rect x="44" y="62" width="40" height="32" fill="var(--soft)" />
        <svg x="46" y="61" width="36" height="36" viewBox="0 0 48 48" strokeWidth="2.6">
          {art}
        </svg>
        <rect x="92" y="62" width="24" height="40" fill="#39ff88" />
        <path d="M110 80v6" />
        <path d="M38 28H122L132 48a13 13 0 0 1-26 0a13 13 0 0 1-26 0a13 13 0 0 1-26 0a13 13 0 0 1-26 0Z" fill="#39ff88" />
        <path d="M59 28L54 48M80 28V48M101 28L106 48" strokeWidth="2" />
        <rect x="58" y="12" width="44" height="14" fill="var(--card)" />
        <path d="M66 19h28" strokeWidth="2.500" />
        <path d="M18 102H142" />
      </g>
    </svg>
  );
});

export const ShopImage = memo(({ src, name, role, eager = false, onError, onLoad }) => {
  const [loaded, setLoaded] = useState(() => loadedSrcs.has(src));
  const imgRef = useRef(null);

  useEffect(() => {
    setLoaded(loadedSrcs.has(src));
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      markLoaded(src);
      setLoaded(true);
    }
  }, [src]);

  const handleLoad = useCallback((e) => {
    setLoaded(true);
    onLoad?.(e);
  }, [onLoad]);

  if (!src) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-transparent">
        <PlaceholderArt role={role} />
      </div>
    );
  }
  return (
    <>
      {!loaded && <Sk className="absolute inset-0 !rounded-none" />}
      <img
        key={src} ref={imgRef} src={src} alt={String(name || '').slice(0, 120)} width={480} height={300}
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'low'} decoding="async" referrerPolicy="no-referrer" draggable={false}
        onLoad={handleLoad} onError={onError}
        className={`absolute inset-0 h-full w-full bg-transparent object-contain object-center p-3 ct-blend transition-[opacity,transform] duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${HOVER_OK}:group-hover:scale-105 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
});

const STAT_ITEMS = Object.freeze([
  { key: 'statOrders', field: 'orders', art: 'package' },
  { key: 'statRepairs', field: 'repairs', art: 'wrench' },
]);

export const ShopStats = memo(({ orders, repairs, loading, language, t }) => {
  const values = { orders, repairs };
  return (
    <dl className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {STAT_ITEMS.map(({ key, field, art }) => {
        const value = values[field];
        return (
          <div key={key} className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
            <dt className="flex min-w-0 items-center gap-1.5 text-[color:var(--mut)]">
              <IconTile name={art} className="h-7 w-7" />
              <span className="truncate">{t(key)}</span>
            </dt>
            <dd dir="ltr" className="m-0 font-semibold tabular-nums text-[color:var(--txt)]">
              {value == null && loading
                ? <Sk className="inline-block h-3.5 w-8 !rounded" />
                : value == null ? '—' : formatStat(language, value)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
});

export const ShopCardSkeleton = memo(() => (
  <div aria-hidden="true" className={`${CARD} flex h-full flex-col overflow-hidden rounded-2xl`}>
    <div className="p-2 pb-0">
      <Sk className="aspect-[16/10] w-full !rounded-2xl" />
    </div>
    <div className="flex flex-col gap-3 p-3 sm:p-4">
      <Sk className="h-4 w-20" />
      <Sk className="h-5 w-2/3" />
      <Sk className="h-3 w-4/5" />
      <Sk className="h-3 w-3/5" />
      <Sk className="h-3 w-1/2" />
      <Sk className="h-11 w-full !rounded-xl" />
    </div>
  </div>
));

const BRAND = '#ffffff';
const ROUTE_LINE = '#39ff88';
const ROUTE_CASING = '#052e1e';
const INK = '#374151';
const MODAL_BTN = `${BTN_BASE} border-gray-200 bg-gray-100 text-gray-900 active:bg-gray-200 ${HOVER_OK}:hover:border-gray-300 ${HOVER_OK}:hover:bg-gray-200`;
const MODAL_FIX = "[&_[fill='#39ff88']]:fill-gray-200";

const MapFrame = memo(({ url, title, loadingLabel }) => {
  const [ready, setReady] = useState(false);
  return (
    <>
      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-100" role="status" aria-label={loadingLabel}>
          <IconTile name="pin" className="h-14 w-14" />
          <Sk className="h-3 w-32" />
        </div>
      )}
      <iframe
        key={url}
        src={url}
        title={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        allow="fullscreen"
        onLoad={() => setReady(true)}
        className={`absolute inset-0 h-full w-full border-0 bg-white transition-opacity duration-300 motion-reduce:transition-none ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
});

const RouteMap = memo(({ dest, me, route, activeStep, target, dt, hud }) => {
  const boxRef = useRef(null);
  const dragRef = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      setSize((p) => (p.w === w && p.h === h ? p : { w, h }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const targetKey = target?.key;
  useEffect(() => {
    if (!size.w || !size.h || !target) return;
    setView(fitView(target.points, size.w, size.h, target.zoom));
  }, [size.w, size.h, targetKey]);

  const zoomBy = useCallback((d) => {
    setView((v) => {
      if (!v) return v;
      const z = Math.max(3, Math.min(18, v.z + d));
      if (z === v.z) return v;
      const f = 2 ** (z - v.z);
      return { z, x: v.x * f, y: v.y * f };
    });
  }, []);

  const onDown = useCallback((e) => {
    if (e.target.closest('button') || !view) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
  }, [view]);

  const onMove = useCallback((e) => {
    const d = dragRef.current;
    if (!d) return;
    const nx = d.vx - (e.clientX - d.x);
    const ny = d.vy - (e.clientY - d.y);
    setView((v) => (v ? { ...v, x: nx, y: ny } : v));
  }, []);

  const onUp = useCallback(() => { dragRef.current = null; }, []);

  const scene = useMemo(() => {
    if (!view || !size.w || !size.h) return null;
    const offX = view.x - size.w / 2;
    const offY = view.y - size.h / 2;
    const n = 2 ** view.z;
    const tx0 = Math.floor(offX / TILE_SIZE);
    const tx1 = Math.floor((offX + size.w) / TILE_SIZE);
    const ty0 = Math.max(0, Math.floor(offY / TILE_SIZE));
    const ty1 = Math.min(n - 1, Math.floor((offY + size.h) / TILE_SIZE));
    const tiles = [];
    for (let ty = ty0; ty <= ty1; ty += 1) {
      for (let tx = tx0; tx <= tx1; tx += 1) {
        if (tiles.length >= MAX_TILES) break;
        tiles.push({ key: `${view.z}/${tx}/${ty}`, src: `https://tile.openstreetmap.org/${view.z}/${((tx % n) + n) % n}/${ty}.png`, left: tx * TILE_SIZE - offX, top: ty * TILE_SIZE - offY });
      }
    }
    const at = (p) => {
      const q = project(p.lat, p.lng, view.z);
      return { x: q.x - offX, y: q.y - offY };
    };
    let path = '';
    if (route) {
      const stride = Math.max(1, Math.floor(route.coords.length / 900));
      const parts = [];
      for (let i = 0; i < route.coords.length; i += stride) {
        const q = at(route.coords[i]);
        parts.push(`${parts.length ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
      }
      const last = at(route.coords[route.coords.length - 1]);
      parts.push(`L${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
      path = parts.join('');
    }
    return {
      tiles,
      path,
      dest: at(dest),
      me: me ? at(me) : null,
      step: activeStep ? at(activeStep) : null,
    };
  }, [view, size.w, size.h, route, dest, me, activeStep]);

  return (
    <div
      ref={boxRef}
      role="region"
      aria-label={dt('shopPlace')}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="absolute inset-0 touch-none select-none overflow-hidden bg-gray-100 [cursor:grab] active:[cursor:grabbing]"
    >
      {!scene && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3" role="status" aria-label={dt('mapLoading')}>
          <IconTile name="pin" className="h-14 w-14" />
          <Sk className="h-3 w-32" />
        </div>
      )}
      {scene && (
        <>
          {scene.tiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.src}
              alt=""
              width={TILE_SIZE}
              height={TILE_SIZE}
              draggable={false}
              decoding="async"
              referrerPolicy="strict-origin-when-cross-origin"
              className="pointer-events-none absolute max-w-none"
              style={{ left: tile.left, top: tile.top, width: TILE_SIZE, height: TILE_SIZE }}
            />
          ))}
          <svg width={size.w} height={size.h} className="pointer-events-none absolute inset-0" aria-hidden="true" focusable="false">
            {scene.path && (
              <>
                <path d={scene.path} fill="none" stroke={ROUTE_CASING} strokeWidth="11" strokeLinejoin="round" strokeLinecap="round" opacity=".85" />
                <path d={scene.path} fill="none" stroke={ROUTE_LINE} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
              </>
            )}
            {scene.step && (
              <circle cx={scene.step.x} cy={scene.step.y} r="8" fill="#fff" stroke={INK} strokeWidth="3.5" />
            )}
            {scene.me && (
              <g transform={`translate(${scene.me.x} ${scene.me.y})`}>
                <circle r="17" fill={INK} opacity=".2" />
                <circle r="8" fill={BRAND} stroke={INK} strokeWidth="3.5" />
              </g>
            )}
            <g transform={`translate(${scene.dest.x} ${scene.dest.y})`}>
              <ellipse cx="0" cy="1" rx="8" ry="3" fill={INK} opacity=".25" />
              <path d="M0 0L-10 -19A12 12 0 1 1 10 -19Z" fill={BRAND} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <circle cx="0" cy="-27" r="4.500" fill={INK} />
            </g>
          </svg>
        </>
      )}

      {hud}

      <div className="absolute end-3 top-auto bottom-8 flex flex-col gap-2">
        <button type="button" onClick={() => zoomBy(1)} aria-label={dt('zoomIn')} title={dt('zoomIn')} className={`${BTN_ICON} h-11 w-11 text-xl font-bold`}>+</button>
        <button type="button" onClick={() => zoomBy(-1)} aria-label={dt('zoomOut')} title={dt('zoomOut')} className={`${BTN_ICON} h-11 w-11 text-xl font-bold`}>−</button>
      </div>

      <p dir="ltr" className="pointer-events-none absolute bottom-0 end-0 m-0 rounded-ss-lg bg-white/90 px-2 py-0.5 text-[10px] font-medium text-gray-700">{dt('attribution')}</p>
    </div>
  );
});

const DirectionsModal = memo(({ shop, title, lang, onClose }) => {
  const dt = useCallback((key) => DIR_TEXT[lang]?.[key] || DIR_TEXT.en[key] || key, [lang]);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const geoRef = useRef(0);
  const watchRef = useRef(null);
  const lastReroute = useRef(0);
  const titleId = useId();
  const descId = useId();
  const [mode, setMode] = useState('drive');
  const [me, setMe] = useState(null);
  const [routeFrom, setRouteFrom] = useState(null);
  const [geoState, setGeoState] = useState('idle');
  const [route, setRoute] = useState(null);
  const [routeState, setRouteState] = useState('idle');
  const [navigating, setNavigating] = useState(false);
  const [nextIdx, setNextIdx] = useState(1);
  const [focus, setFocus] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const full = expanded || isFs;
  const canFs = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  const coords = useMemo(() => coordsOf(shop), [shop]);
  const address = useMemo(() => String(addressLine(shop) || '').trim().slice(0, 200), [shop]);
  const hl = lang === 'ar' || lang === 'fr' ? lang : 'en';
  const fallbackUrl = !coords && address
    ? `https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=16&hl=${hl}&output=embed`
    : '';

  const stopNav = useCallback(() => {
    if (watchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current);
    }
    watchRef.current = null;
    setNavigating(false);
  }, []);

  useEffect(() => () => {
    geoRef.current += 1;
    if (watchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current);
    }
    watchRef.current = null;
  }, []);

  useEffect(() => {
    const el = dialogRef.current;
    const onFs = () => setIsFs(document.fullscreenElement === el);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (el && document.fullscreenElement === el) {
        const p = document.exitFullscreen?.();
        p?.catch?.(() => { });
      }
    };
  }, []);

  useLayoutEffect(() => {
    const el = dialogRef.current;
    if (!el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(
      el,
      { autoAlpha: 0, y: 24, scale: 0.98 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, ease: 'power3.out', clearProps: 'opacity,visibility,transform' },
    );
    return () => { tween.kill(); };
  }, []);

  const toggleExpand = useCallback(() => setExpanded((v) => !v), []);

  const toggleFs = useCallback(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      const p = document.exitFullscreen?.();
      p?.catch?.(() => { });
      return;
    }
    setExpanded(true);
    const p = el.requestFullscreen?.();
    p?.catch?.(() => { });
  }, []);

  const validPos = (pos) => {
    const lat = Number(pos?.coords?.latitude);
    const lng = Number(pos?.coords?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat, lng };
  };

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setGeoState('failed'); return; }
    const ticket = ++geoRef.current;
    setGeoState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (ticket !== geoRef.current) return;
        const p = validPos(pos);
        if (!p) { setGeoState('failed'); return; }
        setMe(p);
        setRouteFrom(p);
        setFocus(null);
        setGeoState('ready');
      },
      () => { if (ticket === geoRef.current) setGeoState('failed'); },
      { enableHighAccuracy: mode === 'drive', timeout: 12000, maximumAge: 30000 },
    );
  }, [mode]);

  const clearLocation = useCallback(() => {
    geoRef.current += 1;
    stopNav();
    setMe(null);
    setRouteFrom(null);
    setRoute(null);
    setRouteState('idle');
    setFocus(null);
    setGeoState('idle');
  }, [stopNav]);

  const startNav = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setGeoState('failed'); return; }
    if (watchRef.current !== null) return;
    setNavigating(true);
    setFocus(null);
    setNextIdx(1);
    setGeoState('loading');
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const p = validPos(pos);
        if (!p) return;
        setMe(p);
        setGeoState('ready');
        setFocus(null);
        setRouteFrom((prev) => prev || p);
      },
      () => {
        stopNav();
        setGeoState('failed');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
  }, [stopNav]);

  useEffect(() => {
    if (!routeFrom || !coords) return undefined;
    let alive = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ROUTE_TIMEOUT_MS);
    setRouteState('loading');
    const url = `${ROUTE_BASE[mode]}${fmtCoord(routeFrom.lng)},${fmtCoord(routeFrom.lat)};${fmtCoord(coords.lng)},${fmtCoord(coords.lat)}?overview=full&geometries=geojson&steps=true&alternatives=false`;
    fetch(url, {
      signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' },
    })
      .then((res) => {
        if (!res.ok) throw new Error('route');
        return res.json();
      })
      .then((data) => {
        if (!alive) return;
        const parsed = parseRoute(data);
        if (!parsed) throw new Error('route');
        setRoute(parsed);
        setNextIdx(1);
        setRouteState('ready');
      })
      .catch(() => { if (alive) setRouteState('failed'); })
      .finally(() => clearTimeout(timer));
    return () => {
      alive = false;
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [routeFrom, mode, coords]);

  useEffect(() => {
    if (!navigating || !me || !route) return;
    const steps = route.steps;
    setNextIdx((i) => {
      let n = Math.min(Math.max(1, i), steps.length - 1);
      while (n < steps.length - 1 && distM(me, steps[n]) < ARRIVE_M) n += 1;
      return n;
    });
    const stride = Math.max(1, Math.floor(route.coords.length / 600));
    let min = Infinity;
    for (let i = 0; i < route.coords.length; i += stride) {
      const d = distM(me, route.coords[i]);
      if (d < min) min = d;
    }
    const spacing = (route.distance / Math.max(1, route.coords.length)) * stride;
    if (min > Math.max(REROUTE_MIN_M, spacing * 1.5) && Date.now() - lastReroute.current > REROUTE_GAP_MS) {
      lastReroute.current = Date.now();
      setRouteFrom({ lat: me.lat, lng: me.lng });
    }
  }, [me, navigating, route]);

  const steps = route?.steps || [];
  const idx = steps.length ? Math.min(Math.max(1, nextIdx), steps.length - 1) : 0;
  const upcoming = steps[idx];
  const last = steps[steps.length - 1];
  const arrived = Boolean(navigating && me && last && idx === steps.length - 1 && distM(me, last) < ARRIVE_M);

  const target = useMemo(() => {
    if (!coords) return null;
    if (focus) return { key: `f:${focus.n}`, points: [focus.pt], zoom: 17 };
    if (navigating && me) return { key: `n:${me.lat.toFixed(5)},${me.lng.toFixed(5)}`, points: [me], zoom: 17 };
    if (route) {
      const pts = [route.sw, route.ne, coords];
      if (me) pts.push(me);
      return { key: `r:${route.id}`, points: pts };
    }
    if (me) return { key: `m:${me.lat.toFixed(4)},${me.lng.toFixed(4)}`, points: [me, coords] };
    return { key: 'd', points: [coords], zoom: 16 };
  }, [coords, focus, navigating, me, route]);

  const hud = upcoming && route ? (
    <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center gap-3 rounded-xl border border-solid border-[#39ff88] bg-[#39ff88] px-4 py-3 text-[#052e1e]" role="status" aria-live="polite">
      <span className="min-w-0 flex-1 text-sm font-bold leading-5">
        {arrived ? stepText(lang, last, title) : stepText(lang, upcoming, title)}
      </span>
      {!arrived && (
        <span dir="ltr" className="flex-shrink-0 text-sm font-bold tabular-nums">
          {formatDist(navigating && me ? distM(me, upcoming) : steps[idx - 1]?.distance, dt)}
        </span>
      )}
    </div>
  ) : null;

  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const lenis = typeof window !== 'undefined' ? window[LENIS_KEY] : null;
    lenis?.stop?.();
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const nodes = dialogRef.current?.querySelectorAll('button:not([disabled]),a[href]');
      if (!nodes || !nodes.length) return;
      const first = nodes[0];
      const lastNode = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastNode.focus(); }
      else if (!e.shiftKey && document.activeElement === lastNode) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      lenis?.start?.();
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
    };
  }, [onClose]);

  const onBackdrop = useCallback((e) => {
    e.stopPropagation();
    if (e.target === e.currentTarget) onClose();
  }, [onClose]);
  const swallow = useCallback((e) => e.stopPropagation(), []);

  const modeBtn = (value, art, label) => {
    const active = mode === value;
    return (
      <button
        type="button"
        aria-pressed={active}
        onClick={() => setMode(value)}
        className={`${FONT} ${FOCUS} ${PRESS} inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-solid px-3 text-sm font-semibold ${active ? 'border-gray-300 bg-gray-200 text-gray-900' : `border-gray-200 bg-white text-gray-900 ${HOVER_OK}:hover:border-gray-300 ${HOVER_OK}:hover:bg-gray-50`}`}
      >
        <Illo name={art} className="h-6 w-6" />
        <span className="truncate">{label}</span>
      </button>
    );
  };

  const statusText = geoState === 'failed'
    ? dt('locationFailed')
    : routeState === 'failed'
      ? dt('routeFailed')
      : routeState === 'loading'
        ? dt('routeLoading')
        : !coords && address
          ? dt('addressOnly')
          : !me && !navigating
            ? dt('locationHint')
            : '';

  return (
    <div
      className={`ct-in fixed inset-0 z-[1100] flex items-end justify-center bg-gray-900/60 sm:items-center ${MODAL_FIX} ${full ? '' : 'sm:p-4'}`}
      style={LIGHT_VARS}
      onClick={onBackdrop}
      onKeyDown={swallow}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-lenis-prevent=""
        onClick={swallow}
        className={`${FONT} flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border border-solid border-gray-200 bg-white text-gray-900 ${full ? 'max-w-none sm:rounded-none' : 'max-w-3xl sm:h-[min(90vh,760px)] sm:rounded-2xl'}`}
      >
        <div className="flex flex-shrink-0 items-center justify-between gap-3 border-0 border-b border-solid border-gray-200 bg-white px-4 py-3 text-gray-900">
          <div className="flex min-w-0 items-center gap-3">
            <IconTile name="target" className="h-10 w-10" />
            <div className="min-w-0">
              <h2 id={titleId} className="m-0 truncate text-base font-bold leading-6">{dt('title')}</h2>
              <p id={descId} className="m-0 truncate text-xs font-semibold text-gray-500">{title}</p>
            </div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            {!isFs && (
              <button
                type="button"
                onClick={toggleExpand}
                aria-pressed={expanded}
                aria-label={dt(expanded ? 'collapse' : 'expand')}
                title={dt(expanded ? 'collapse' : 'expand')}
                className={`${BTN_ICON} hidden h-11 w-11 sm:inline-flex`}
              >
                <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                  {expanded
                    ? <path d="M40 22H26V8M26 22L40 8M8 26h14v14M22 26L8 40" />
                    : <path d="M28 8h12v12M40 8L26 22M20 40H8V28M8 40l14-14" />}
                </svg>
              </button>
            )}
            {canFs && (
              <button
                type="button"
                onClick={toggleFs}
                aria-pressed={isFs}
                aria-label={dt(isFs ? 'exitFullscreen' : 'fullscreen')}
                title={dt(isFs ? 'exitFullscreen' : 'fullscreen')}
                className={`${BTN_ICON} h-11 w-11`}
              >
                <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                  {isFs
                    ? <path d="M16 6v10H6M32 6v10h10M16 42V32H6M32 42V32h10" />
                    : <path d="M6 16V6h10M42 16V6H32M6 32v10h10M42 32v10H32" />}
                </svg>
              </button>
            )}
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={dt('close')}
              title={dt('close')}
              className={`${BTN_ICON} h-11 w-11`}
            >
              <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
                {ILLO.close}
              </svg>
            </button>
          </div>
        </div>

        <div className="relative min-h-[220px] flex-1 border-0 border-b border-solid border-gray-200 bg-gray-100">
          {coords ? (
            <RouteMap dest={coords} me={me} route={route} activeStep={focus ? focus.pt : null} target={target} dt={dt} hud={hud} />
          ) : fallbackUrl ? (
            <MapFrame url={fallbackUrl} title={`${dt('shopPlace')}: ${title}`} loadingLabel={dt('mapLoading')} />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <IconTile name="pin" className="h-16 w-16" />
              <p className="m-0 max-w-xs text-sm font-semibold">{dt('noLocation')}</p>
            </div>
          )}
        </div>

        {(coords || fallbackUrl) && (
          <div data-lenis-prevent="" className={`flex ${full ? 'max-h-[38%]' : 'max-h-[48%]'} flex-shrink-0 flex-col gap-3 overflow-y-auto overscroll-contain bg-white p-4`}>
            {coords && (
              <div role="group" aria-label={dt('travelMode')} className="flex gap-2">
                {modeBtn('drive', 'car', dt('byCar'))}
                {modeBtn('walk', 'walk', dt('onFoot'))}
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="m-0 text-xs font-medium text-gray-500" role="status" aria-live="polite">{statusText}</p>
              {coords && (me ? (
                <button type="button" onClick={clearLocation} className={`${BTN_SECONDARY} min-h-11 flex-shrink-0 px-4 text-xs`}>
                  {dt('clearLocation')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={locate}
                  disabled={geoState === 'loading'}
                  aria-busy={geoState === 'loading'}
                  className={`${MODAL_BTN} min-h-11 flex-shrink-0 px-4 text-xs`}
                >
                  <Illo name="target" className="h-6 w-6" />
                  {geoState === 'loading' ? dt('locating') : dt('useMyLocation')}
                </button>
              ))}
            </div>

            {coords && (
              <button
                type="button"
                onClick={navigating ? stopNav : startNav}
                aria-pressed={navigating}
                className={`${MODAL_BTN} w-full`}
              >
                <Illo name={mode === 'drive' ? 'car' : 'walk'} className="h-6 w-6" />
                <span className="truncate">{navigating ? dt('stopNav') : dt(mode === 'drive' ? 'startDriving' : 'startWalking')}</span>
              </button>
            )}

            {route && (
              <>
                <div className="flex flex-wrap items-center gap-2" dir="ltr">
                  <span className="rounded-lg border border-solid border-gray-200 bg-gray-100 px-3 py-1.5 text-xs font-bold tabular-nums text-gray-900">{formatDist(route.distance, dt)}</span>
                  <span className="rounded-lg border border-solid border-gray-200 bg-gray-100 px-3 py-1.5 text-xs font-bold tabular-nums text-gray-900">{formatDur(route.duration, dt)}</span>
                </div>

                <div>
                  <h3 className="m-0 mb-2 text-xs font-bold text-gray-500">{dt('stepsTitle')}</h3>
                  <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
                    {steps.map((s, i) => (
                      <li key={`${i}-${s.lat}-${s.lng}`}>
                        <button
                          type="button"
                          onClick={() => setFocus({ pt: { lat: s.lat, lng: s.lng }, n: Date.now() })}
                          aria-current={i === idx ? 'step' : undefined}
                          className={`${FONT} ${FOCUS} flex w-full cursor-pointer items-center gap-3 rounded-xl border border-solid p-2 text-start text-sm text-gray-900 ${i === idx ? 'border-gray-300 bg-gray-100' : 'border-gray-200 bg-white'} ${HOVER_OK}:hover:bg-gray-50`}
                        >
                          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-gray-200 text-xs font-bold tabular-nums text-gray-900">{i + 1}</span>
                          <span className="min-w-0 flex-1 font-medium">{stepText(lang, s, title)}</span>
                          {s.type !== 'arrive' && s.distance > 0 && (
                            <span dir="ltr" className="flex-shrink-0 text-xs font-semibold tabular-nums text-gray-500">{formatDist(s.distance, dt)}</span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export const ShopCard = memo(({
  shop, actions, onOpen: onOpenProp, onDetails: onDetailsProp, t, language, eager = false, index = 0, orders, repairs, statsLoading,
}) => {
  const handlers = actions || {};
  const onOpen = [handlers.onOpen, onOpenProp].find((fn) => typeof fn === 'function');
  const onDetails = [handlers.onDetails, onDetailsProp].find((fn) => typeof fn === 'function');
  const cardRef = useRef(null);
  const sid = safeId(shop.id);
  const role = getShopRole(shop);
  const service = useMemo(() => rolesOf(role).map((r) => SERVICE_TEXT[r][language] || SERVICE_TEXT[r].en).join(' / '), [role, language]);
  const address = addressLine(shop);
  const tel = phoneHref(shop.phone);
  const title = String(shop.name || t('unnamedShop')).slice(0, 120);
  const rating = Math.min(5, Number(shop.rating));
  const hasRating = Number.isFinite(rating) && rating > 0;
  const reviews = useMemo(() => shopFallback(shop).reviews, [shop]);
  const [mediaRef, logo, onLogoError, onLogoLoad] = useShopLogo(shop, eager);
  const [mapMount, setMapMount] = useState(null);
  const [mapLang, setMapLang] = useState('en');
  const [compassRef, spinCompass, resetCompass] = useIconSpin(35);

  useReveal(cardRef, Math.min(index % 6, 5) * 0.04);

  const open = useCallback(() => { if (sid) onOpen?.(sid); }, [onOpen, sid]);
  const details = useCallback((e) => { e.stopPropagation(); onDetails?.(shop); }, [onDetails, shop]);
  const directions = useCallback((e) => {
    e.stopPropagation();
    const host = cardRef.current?.closest('.ct') || document.body;
    const raw = String(language || host.getAttribute('lang') || document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
    setMapLang(DIR_TEXT[raw] ? raw : 'en');
    setMapMount(host);
  }, [language]);
  const closeMap = useCallback(() => setMapMount(null), []);
  const stop = useCallback((e) => e.stopPropagation(), []);
  const onKey = useCallback((e) => { if (e.key === 'Enter' && e.target === e.currentTarget && sid) onOpen?.(sid); }, [onOpen, sid]);

  return (
    <>
      <article
        ref={cardRef} onClick={open} onKeyDown={onKey} tabIndex={0} aria-label={title}
        className={`${CARD} ${FOCUS} group flex h-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl transition-[border-color,transform] duration-200 motion-reduce:transition-none ${HOVER_OK}:hover:-translate-y-0.5 ${HOVER_OK}:hover:border-[color:var(--bd)]`}
      >
        <div className="flex-shrink-0 p-2 pb-0">
          <div ref={mediaRef} className={`relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[color:var(--imgbg)] [contain:layout_paint]`}>
            <ShopImage src={logo} name={shop.name} role={role} eager={eager} onError={onLogoError} onLoad={onLogoLoad} />
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3 sm:p-4">
          <p className="m-0 truncate text-sm font-semibold text-[color:var(--good)]">{service}</p>

          <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
            <h3 className="m-0 flex min-w-0 flex-1 basis-24 items-center gap-1.5 text-base font-semibold leading-6 tracking-[-0.01em] rtl:tracking-normal">
              <span className="line-clamp-1 min-w-0">{title}</span>
              {shop.verified && (
                <span className="inline-flex flex-shrink-0">
                  <Illo name="shield" className="h-6 w-6" />
                  <span className="sr-only">{t('verified')}</span>
                </span>
              )}
            </h3>
            {hasRating && (
              <span className="flex flex-shrink-0 items-center gap-1 text-xs font-semibold" dir="ltr">
                <Illo name="star" className="h-5 w-5" />
                <span className="tabular-nums">{rating.toFixed(1)}</span>
                {reviews > 0 && <span className="font-medium tabular-nums text-[color:var(--mut)]">({reviews})</span>}
              </span>
            )}
          </div>

          <p className={`m-0 flex min-w-0 items-center gap-1.5 text-xs font-medium ${address ? 'text-[color:var(--mut)]' : 'text-[color:var(--warn)]'}`}>
            <IconTile name="pin" className="h-7 w-7" />
            <span className="line-clamp-1">{address || t('noAddress')}</span>
          </p>

          {tel && (
            <a href={tel} onClick={stop} rel="noopener noreferrer" className={`relative flex min-h-6 min-w-0 items-center gap-1.5 rounded text-xs font-medium outline-none transition-colors duration-300 motion-reduce:transition-none ${HOVER_OK}:hover:text-[color:var(--good)] ${FOCUS}`}>
              <IconTile name="phone" className="h-7 w-7" />
              <span className="truncate" dir="ltr">{String(shop.phone).slice(0, 32)}</span>
            </a>
          )}

          <ShopStats orders={orders} repairs={repairs} loading={statsLoading} language={language} t={t} />

          <div className="mt-auto flex items-center gap-2 pt-1.5">
            <button type="button" onClick={details} className={`${BTN_PRIMARY} min-h-11 flex-1 px-3 text-xs`}>
              <span className="truncate capitalize">{t('details')}</span>
            </button>
            <button
              type="button"
              onClick={directions}
              onPointerEnter={spinCompass}
              onPointerLeave={resetCompass}
              onFocus={spinCompass}
              onBlur={resetCompass}
              aria-haspopup="dialog"
              aria-label={t('getDirections')}
              title={t('getDirections')}
              className={`${BTN_SECONDARY} h-11 w-11 flex-shrink-0 !px-0`}
            >
              <span ref={compassRef} className="inline-flex will-change-transform">
                <Illo name="compass" className="h-7 w-7" />
              </span>
            </button>
          </div>
        </div>
      </article>

      {mapMount && createPortal(
        <DirectionsModal shop={shop} title={title} lang={mapLang} onClose={closeMap} />,
        mapMount,
      )}
    </>
  );
});

export const ShopBadge = memo(({ shop }) => {
  const [ref, logo, onError, onLoad] = useShopLogo(shop);
  const id = safeId(shop.id);
  if (!id) return null;
  const name = String(shop.name || '').slice(0, 120);
  const initial = (name.trim().charAt(0) || '?').toUpperCase();
  return (
    <Link
      ref={ref}
      to={`/shops/${id}`}
      aria-label={name}
      className={`group flex min-w-0 flex-col items-center gap-2 text-center outline-none ${FONT} ${FOCUS}`}
    >
      <span className={`grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border border-solid ${GRAY_LINE} bg-white ${PRESS} ${HOVER_OK}:group-hover:-translate-y-0.5 ${HOVER_OK}:group-hover:border-[color:var(--bd)] sm:h-20 sm:w-20`}>
        {logo ? (
          <img
            key={logo} src={logo} alt="" width={96} height={96} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false}
            onError={onError} onLoad={onLoad} className="h-full w-full bg-white object-contain object-center p-1.5"
          />
        ) : (
          <span aria-hidden="true" className="text-2xl font-semibold text-emerald-700">{initial}</span>
        )}
      </span>
      <span className="line-clamp-1 w-full text-xs font-medium text-[color:var(--txt)]">{name}</span>
    </Link>
  );
});

export default ShopCard;