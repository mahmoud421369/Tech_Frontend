import React, {
  memo, useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo,
} from 'react';
import { Link } from 'react-router-dom';
import {
  FiPlus, FiCheck, FiAlertCircle, FiChevronLeft, FiChevronRight,
} from 'react-icons/fi';
import { RiStarFill } from 'react-icons/ri';
import { useQuery } from '@tanstack/react-query';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../../common/api/api';
import { resolveImageSrc, useResolvedImage } from '../../common/utils/productutils';
import { warmImages } from '../../common/utils/imageCache';
import { money } from './Device3D';

export const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;
export const EMPTY_LIST = Object.freeze([]);
export const CLEAR_PROPS = 'transform,opacity,visibility';
export const DS = { ease: 'power3.out', dur: 0.28, stagger: 0.06 };
export const COUNT_FORMAT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

const CARD_GALLERY_MAX = 6;
const SWIPE_MIN = 40;
const CARD_IMG_SIZE = 480;
const IMAGES_STALE = 5 * 60 * 1000;
const LOW_STOCK_LIMIT = 5;
const COND_KEYS = { NEW: 'condNew', USED: 'condUsed', REFURBISHED: 'condRefurb', REFURB: 'condRefurb', RENEWED: 'condRefurb' };

export const validId = (v) => (typeof v === 'string' || typeof v === 'number') && ID_RE.test(String(v));
export const routeId = (v) => (validId(v) ? encodeURIComponent(String(v)) : null);

export const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenisInstance = null;
let lenisRefs = 0;
let lenisTick = null;

export const acquireLenis = () => {
  if (typeof window === 'undefined' || prefersReduced()) return () => {};
  if (!lenisInstance) {
    lenisInstance = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
      smoothWheel: true,
      autoRaf: false,
    });
    lenisTick = (time) => { lenisInstance?.raf(time * 1000); };
    gsap.ticker.add(lenisTick);
    gsap.ticker.lagSmoothing(0);
  }
  lenisRefs += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lenisRefs -= 1;
    if (lenisRefs <= 0 && lenisInstance) {
      gsap.ticker.remove(lenisTick);
      lenisInstance.destroy();
      lenisInstance = null;
      lenisTick = null;
      lenisRefs = 0;
    }
  };
};

export const useLenis = () => {
  useEffect(() => acquireLenis(), []);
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

const COVER_KEYS = [
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
];
const LIST_KEYS = ['images', 'imageUrls', 'gallery', 'photos', 'pictures', 'imagePaths'];

const firstFromList = (list) => {
  if (!Array.isArray(list)) return '';
  const max = Math.min(list.length, 6);
  for (let i = 0; i < max; i += 1) {
    const v = cleanImage(list[i]);
    if (v) return v;
  }
  return '';
};

export const pickCover = (p) => {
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

const galleryOf = (p, max = CARD_GALLERY_MAX) => {
  if (!p || typeof p !== 'object') return EMPTY_LIST;
  const cover = pickCover(p);
  const source = [p.images, p.imageUrls, p.gallery, p.photos, p.pictures].find(Array.isArray) || EMPTY_LIST;
  const seen = new Set(cover ? [cover] : []);
  const out = cover ? [cover] : [];
  const cap = Math.min(source.length, 24);
  for (let i = 0; i < cap && out.length < max; i += 1) {
    const v = cleanImage(source[i]);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
};

const homeImagesKey = (id) => ['homeProductImages', String(id)];

const fetchProductImages = async (id, signal) => {
  try {
    const { data } = await api.get(`/api/products/${encodeURIComponent(String(id))}`, { signal });
    return galleryOf(data || {});
  } catch {
    return EMPTY_LIST;
  }
};

const makeObserveOnce = (options) => {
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
    }, options);
    callbacks.set(el, cb);
    io.observe(el);
    return () => { io.unobserve(el); callbacks.delete(el); };
  };
};

export const observeOnce = makeObserveOnce({ rootMargin: '200px' });
export const observeNear = makeObserveOnce({ rootMargin: '600px 0px' });

export const useInView = (observe) => {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return undefined;
    return observe(ref.current, () => setSeen(true));
  }, [seen, observe]);
  return [ref, seen];
};

export const T = {
  micro: 'text-[11px] leading-4 font-medium tracking-[0.01em] rtl:tracking-normal',
  caption: 'text-xs leading-[1.125rem] font-semibold',
  body: 'text-sm leading-[1.375rem] font-medium',
  strong: 'text-sm leading-5 font-semibold',
  title: 'text-base leading-6 font-bold tracking-[-0.01em] rtl:tracking-normal',
  h2: 'text-lg leading-7 font-bold tracking-[-0.01em] rtl:tracking-normal sm:text-xl sm:leading-7',
  price: 'text-sm leading-5 font-bold sm:text-base sm:leading-6',
};

export const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const SH3 = '[box-shadow:calc(var(--dx)*3px)_3px_0_0_var(--shd)]';
const EASE = 'ease-[cubic-bezier(.22,1,.36,1)]';
const GRAY_LINE = 'border-[color:var(--line)]';

const FLAT_BASE = `ct-solid border border-solid ${GRAY_LINE} bg-[color:var(--card)] text-[color:var(--txt)] transition-[transform,border-color,background-color] duration-300 ${EASE} motion-reduce:transition-none`;
const FLAT_HOVER = '[@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:border-[color:var(--bd)]';
export const flatCard = (radius, hover = true) => `${radius} ${FLAT_BASE} ${hover ? FLAT_HOVER : ''}`;

export const PANEL = 'rounded-xl border-2 border-solid border-[color:var(--soft)] bg-[color:var(--soft)]';

const BTN_CORE = `inline-flex select-none items-center justify-center gap-2 rounded-xl border-2 border-solid px-4 text-sm font-bold leading-5 outline-none transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ${EASE} active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none motion-reduce:transition-none ${FOCUS}`;
export const BTN = `${BTN_CORE} ${SH3} active:[box-shadow:none] [@media(hover:hover)]:hover:-translate-y-0.5`;
export const BTN_FLAT = `${BTN_CORE} [@media(hover:hover)]:hover:-translate-y-px`;
export const BTN_PRIMARY = 'border-[#39ff88] bg-[#39ff88] text-[#052e1e] active:border-[#22e676] active:bg-[#22e676] [@media(hover:hover)]:hover:border-[#7dffb0] [@media(hover:hover)]:hover:bg-[#7dffb0]';
export const BTN_NEUTRAL = 'border-[color:var(--nb)] bg-[color:var(--nb)] text-[color:var(--nbt)] active:border-[color:var(--nba)] active:bg-[color:var(--nba)] [@media(hover:hover)]:hover:border-[color:var(--nbh)] [@media(hover:hover)]:hover:bg-[color:var(--nbh)]';
export const btnCls = (primary, compact = false, flat = false) => `${flat ? BTN_FLAT : BTN} ${primary ? BTN_PRIMARY : BTN_NEUTRAL} ${compact ? 'min-h-9 !px-3 !text-xs' : 'min-h-11'}`;

const CART_BTN = `${BTN_CORE} ${BTN_PRIMARY} [@media(hover:hover)]:hover:-translate-y-px min-h-10 w-full`;

export const Sk = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-xl bg-[color:var(--bone-a)] bg-[linear-gradient(100deg,var(--bone-a)_30%,var(--bone-b)_50%,var(--bone-a)_70%)] bg-[length:220%_100%] [animation:ctShimmer_1.1s_linear_infinite] motion-reduce:[animation:none] ${className}`}
  />
);

const ROUND_BTN = `absolute z-10 grid place-items-center rounded-full border border-solid border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)] transition-[transform,background-color,border-color,opacity] duration-300 ${EASE} active:scale-90 disabled:opacity-50 motion-reduce:transition-none [@media(hover:hover)]:hover:border-[color:var(--bd)] [@media(hover:hover)]:hover:bg-[color:var(--soft)] ${FOCUS}`;
const ARROW = `${ROUND_BTN} top-1/2 hidden h-8 w-8 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 [@media(hover:hover)]:grid [@media(hover:hover)]:group-hover:opacity-100`;

const ImageUnavailable = memo(({ label }) => (
  <div role="img" aria-label={label} className="ct-in absolute inset-0 bg-transparent">
    <svg viewBox="0 0 200 200" className="h-full w-full p-4" aria-hidden="true" focusable="false" fill="none">
      <circle cx="100" cy="102" r="76" fill="var(--soft)" />
      <circle cx="100" cy="102" r="56" fill="var(--hover)" opacity="0.7" />
      <g transform="rotate(-9 100 100)">
        <rect x="58" y="42" width="84" height="122" rx="16" fill="var(--hover)" stroke="var(--line)" strokeWidth="2" />
      </g>
      <rect x="64" y="34" width="76" height="128" rx="16" fill="var(--card)" stroke="var(--bd)" strokeWidth="2.5" />
      <rect x="71" y="46" width="62" height="92" rx="9" fill="var(--soft)" />
      <rect x="88" y="39" width="28" height="4" rx="2" fill="var(--bd)" />
      <circle cx="116" cy="66" r="7" fill="#39ff88" />
      <path d="M71 124 L90 98 L103 114 L114 100 L133 124 V129 Q133 138 124 138 H80 Q71 138 71 129 Z" fill="var(--acc)" opacity="0.9" />
      <path d="M71 124 L90 98 L103 114 L114 100 L133 124 V129 Q133 138 124 138 H80 Q71 138 71 129 Z" stroke="var(--good)" strokeWidth="2" strokeLinejoin="round" fill="none" />
      <rect x="82" y="146" width="40" height="5" rx="2.5" fill="var(--line)" />
      <g fill="#39ff88">
        <path d="M156 62 L159 71 L168 74 L159 77 L156 86 L153 77 L144 74 L153 71 Z" />
        <path d="M42 120 L44 126 L50 128 L44 130 L42 136 L40 130 L34 128 L40 126 Z" opacity="0.8" />
      </g>
      <circle cx="46" cy="70" r="3.5" fill="var(--bd)" />
      <circle cx="160" cy="138" r="4.5" fill="var(--line)" />
    </svg>
  </div>
));

const ProductImage = memo(({ raw, alt, label, eager = false, grayscale = false }) => {
  const { src: resolved, failed, onError } = useResolvedImage(raw);
  const src = useMemo(() => safeImgSrc(resolved || ''), [resolved]);
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const handleLoad = useCallback(() => setLoaded(true), []);
  useEffect(() => {
    setLoaded(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src]);
  if (!src || failed) return <ImageUnavailable label={label} />;
  return (
    <>
      {!loaded && <Sk className="absolute inset-0 !rounded-none" />}
      <img
        key={src}
        ref={imgRef}
        src={src}
        alt={alt}
        width={CARD_IMG_SIZE}
        height={CARD_IMG_SIZE}
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'low'}
        onLoad={handleLoad}
        onError={onError}
        className={`absolute inset-0 h-full w-full select-none bg-transparent object-contain object-center p-2 ct-blend transition-[opacity,transform] duration-500 ${EASE} motion-reduce:transition-none [@media(hover:hover)]:group-hover:scale-105 ${loaded ? 'opacity-100' : 'opacity-0'} ${grayscale ? 'grayscale' : ''}`}
      />
    </>
  );
});

const CardDots = memo(({ count, active, lifted, onSelect, t }) => (
  <div className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center ${lifted ? 'bottom-9' : 'bottom-2'}`}>
    <div role="group" className="pointer-events-auto flex items-center rounded-full bg-black/40 px-1">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-label={t('imageOf', { i: i + 1, n: count })}
          aria-current={i === active ? 'true' : undefined}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') onSelect(i); }}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSelect(i); }}
          onKeyDown={(e) => e.stopPropagation()}
          className={`flex h-6 cursor-pointer items-center px-[3px] outline-none ${FOCUS}`}
        >
          <span className={`block h-2 rounded-full border border-solid transition-[width,background-color,border-color] duration-300 ${EASE} motion-reduce:transition-none ${i === active ? 'w-5 border-[#39ff88] bg-[#39ff88]' : 'w-2 border-white/90 bg-white/90'}`} />
        </button>
      ))}
    </div>
  </div>
));

export const ProductCardSkeleton = memo(() => (
  <div aria-hidden="true" className={`${flatCard('rounded-2xl', false)} flex h-full flex-col overflow-hidden`}>
    <div className="p-2 pb-0">
      <Sk className="aspect-square w-full !rounded-2xl" />
    </div>
    <div className="flex flex-col gap-2.5 p-3 sm:p-3.5">
      <Sk className="h-3 w-1/3" />
      <Sk className="h-3.5 w-full" />
      <Sk className="h-3.5 w-3/4" />
      <Sk className="h-5 w-1/2" />
      <Sk className="h-10 w-full" />
    </div>
  </div>
));

export const ProductCard = memo(({ product, t, isRTL = false, onAddToCart, priority = false }) => {
  const [cardRef, near] = useInView(observeOnce);
  const [warm, setWarm] = useState(false);
  const [active, setActive] = useState(0);
  const [btn, setBtn] = useState('idle');
  const timer = useRef();
  const mounted = useRef(true);
  const busy = useRef(false);
  const touch = useRef(null);
  const swiped = useRef(false);
  const slideRef = useRef(null);
  const firstSlide = useRef(true);
  const dirRef = useRef(1);
  const checkRef = useRef(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; clearTimeout(timer.current); };
  }, []);

  const { data: fetched, isLoading: detailLoading } = useQuery({
    queryKey: homeImagesKey(product.id),
    queryFn: ({ signal }) => fetchProductImages(product.id, signal),
    enabled: validId(product.id) && ((near && product._images.length === 0) || (warm && product._images.length < 2)),
    staleTime: IMAGES_STALE,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const gallery = fetched && fetched.length > product._images.length ? fetched : product._images;
  const count = gallery.length;
  const idx = Math.min(active, Math.max(0, count - 1));
  const raw = gallery[idx] || '';
  const multi = count > 1;

  useLayoutEffect(() => {
    if (firstSlide.current) { firstSlide.current = false; return undefined; }
    const el = slideRef.current;
    if (!el || prefersReduced()) return undefined;
    const shift = dirRef.current * (isRTL ? -1 : 1) * 10;
    const tween = gsap.fromTo(
      el,
      { autoAlpha: 0.2, xPercent: shift },
      { autoAlpha: 1, xPercent: 0, duration: DS.dur, ease: DS.ease, clearProps: CLEAR_PROPS, overwrite: 'auto' },
    );
    return () => { tween.kill(); };
  }, [idx, isRTL]);

  useLayoutEffect(() => {
    if (btn !== 'added' || prefersReduced()) return undefined;
    const el = checkRef.current;
    if (!el) return undefined;
    const tween = gsap.fromTo(
      el,
      { scale: 0.4, rotate: -20, autoAlpha: 0 },
      { scale: 1, rotate: 0, autoAlpha: 1, duration: 0.34, ease: 'back.out(2.4)', clearProps: CLEAR_PROPS },
    );
    return () => { tween.kill(); };
  }, [btn]);

  const warmList = useMemo(
    () => (warm && count > 1 ? gallery.slice(1).map((g) => safeImgSrc(String(resolveImageSrc(g) || ''))).filter(Boolean) : EMPTY_LIST),
    [warm, gallery, count],
  );
  useEffect(() => {
    if (!warmList.length) return undefined;
    return warmImages(warmList);
  }, [warmList]);

  const id = routeId(product.id);
  const name = product.name || t('product');
  const condKey = COND_KEYS[product._cond];
  const condLabel = condKey ? t(condKey) : '';
  const out = typeof product.stock === 'number' && product.stock <= 0;
  const low = typeof product.stock === 'number' && product.stock > 0 && product.stock <= LOW_STOCK_LIMIT;
  const hasDiscount = product.saving > 0;
  const percent = Math.round(product.discount);
  const hasRating = product.rating > 0;

  const metaItems = [];
  if (product.categoryName) metaItems.push(['cat', product.categoryName, 'font-bold text-[color:var(--good)]']);
  if (condLabel) metaItems.push(['cond', condLabel, 'font-semibold text-[color:var(--txt)]']);
  if (product.shopName) metaItems.push(['shop', product.shopName, '']);

  const arm = useCallback(() => setWarm(true), []);
  const go = useCallback((d) => {
    if (count > 1) {
      dirRef.current = d;
      setActive((idx + d + count) % count);
    }
  }, [idx, count]);
  const goBack = useCallback(() => go(-1), [go]);
  const goForward = useCallback(() => go(1), [go]);
  const select = useCallback((i) => {
    dirRef.current = i >= idx ? 1 : -1;
    setActive(i);
  }, [idx]);

  const onTouchStart = useCallback((e) => {
    const p = e.touches[0];
    touch.current = { x: p.clientX, y: p.clientY };
    swiped.current = false;
    setWarm(true);
  }, []);

  const onTouchEnd = useCallback((e) => {
    const start = touch.current;
    touch.current = null;
    if (!start || count < 2) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - start.x;
    const dy = p.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      go((dx < 0) !== isRTL ? 1 : -1);
    }
  }, [count, go, isRTL]);

  const onKeyDown = useCallback((e) => {
    if (count < 2) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(isRTL ? -1 : 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(isRTL ? 1 : -1); }
  }, [count, go, isRTL]);

  const handleLink = useCallback((e) => {
    if (swiped.current) {
      e.preventDefault();
      swiped.current = false;
    }
  }, []);

  const handleCart = useCallback(async () => {
    if (out || busy.current) return;
    busy.current = true;
    setBtn('adding');
    let ok = false;
    try {
      ok = await onAddToCart(product);
    } catch {
      ok = false;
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

  const carouselProps = multi ? { role: 'group', 'aria-roledescription': 'carousel', 'aria-label': name } : undefined;

  return (
    <article ref={cardRef} aria-label={name} className={`${flatCard('rounded-2xl')} group relative flex h-full min-w-0 flex-col overflow-hidden`}>
      <div className="flex-shrink-0 p-2 pb-0">
        <div
          {...carouselProps}
          onPointerEnter={arm}
          onFocus={arm}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onKeyDown={onKeyDown}
          className={`relative z-[2] aspect-square w-full touch-pan-y overflow-hidden rounded-2xl bg-[color:var(--imgbg)] [contain:layout_paint]`}
        >
          <div ref={slideRef} className="absolute inset-0 will-change-transform">
            {!raw && detailLoading ? (
              <Sk className="absolute inset-0 !rounded-none" />
            ) : (
              <ProductImage
                key={raw || 'none'} raw={raw} alt={name} label={t('imageUnavailable')}
                eager={priority} grayscale={out}
              />
            )}
          </div>
          {id && (
            <Link
              to={`/device/${id}`}
              tabIndex={-1}
              aria-hidden="true"
              draggable={false}
              onClick={handleLink}
              className="absolute inset-0 z-[1]"
            />
          )}

          {multi && (
            <>
              <button type="button" onClick={goBack} aria-label={t('prevImage')} className={`${ARROW} start-2`}>
                <FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
              </button>
              <button type="button" onClick={goForward} aria-label={t('nextImage')} className={`${ARROW} end-2`}>
                <FiChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
              </button>
              <CardDots count={count} active={idx} lifted={out} onSelect={select} t={t} />
              <span className="sr-only" aria-live="polite">{t('imageOf', { i: idx + 1, n: count })}</span>
            </>
          )}

          {out && (
            <span className={`absolute inset-x-0 bottom-0 z-10 bg-black/75 py-1.5 text-center ${T.caption} text-white`}>
              {t('outOfStock')}
            </span>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:p-3.5">
        {metaItems.length > 0 && (
          <p className={`flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 ${T.micro} text-[color:var(--mut)]`}>
            {metaItems.map(([key, text, cls], i) => (
              <React.Fragment key={key}>
                {i > 0 && <span aria-hidden="true">•</span>}
                <span className={`line-clamp-1 min-w-0 ${cls}`}>{text}</span>
              </React.Fragment>
            ))}
          </p>
        )}

        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug" title={name}>
          {id ? (
            <Link to={`/device/${id}`} className={`rounded outline-none after:absolute after:inset-0 after:z-[1] ${FOCUS}`}>{name}</Link>
          ) : name}
        </h3>

        {hasRating ? (
          <p className={`flex items-center gap-1 ${T.caption}`}>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-white" dir="ltr">
              <span className="tabular-nums">{product.rating.toFixed(1)}</span>
              <RiStarFill className="h-3 w-3" aria-hidden="true" />
            </span>
            {product.reviews > 0 && <span dir="ltr" className="font-medium tabular-nums text-[color:var(--mut)]">({COUNT_FORMAT.format(product.reviews)})</span>}
          </p>
        ) : (
          <p className={`line-clamp-1 ${T.caption} font-medium text-[color:var(--mut)]`}>{product._snippet || t('noProductDescription')}</p>
        )}

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5" dir="ltr">
          <p className="text-lg font-extrabold leading-tight tabular-nums">
            <span className="sr-only">{hasDiscount ? `${t('discountedPrice')}: ` : ''}</span>{money(product.finalPrice)}
          </p>
          {hasDiscount && (
            <>
              <p className={`${T.caption} font-medium tabular-nums text-[color:var(--mut)] line-through`}>
                <span className="sr-only">{t('originalPrice')}: </span>{money(product.price)}
              </p>
              {percent >= 1 && <p className={`${T.caption} !font-bold tabular-nums text-[color:var(--sale)]`}>{percent}% {t('off')}</p>}
            </>
          )}
        </div>

        {hasDiscount && (
          <p className={`${T.caption} text-[color:var(--good)]`}>{t('youSave', { value: money(product.saving) })}</p>
        )}

        {low && (
          <p className={`flex items-center gap-1.5 ${T.caption} !font-bold text-[color:var(--warn)]`}>
            <FiAlertCircle className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
            <span>{t('onlyLeft', { count: product.stock })}</span>
          </p>
        )}

        <button
          type="button"
          onClick={handleCart}
          disabled={out}
          aria-busy={btn === 'adding'}
          aria-label={t('addToCart')}
          className={`${CART_BTN} relative z-[2] mt-auto`}
        >
          {btn === 'adding' ? (
            <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
          ) : btn === 'added' ? (
            <span ref={checkRef} aria-hidden="true" className="inline-flex"><FiCheck className="h-4 w-4" strokeWidth={3} /></span>
          ) : (
            <FiPlus aria-hidden="true" className="h-4 w-4" strokeWidth={3} />
          )}
          <span className="truncate">{t('addToCart')}</span>
        </button>
      </div>
    </article>
  );
});

export default ProductCard;