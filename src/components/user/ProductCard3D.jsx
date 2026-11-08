import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import { FiShoppingCart, FiCheck, FiInfo, FiImage } from 'react-icons/fi';
import { motion } from 'framer-motion';

const CARD_STYLES = `
  @keyframes floatY { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
  @keyframes orbit { to { transform: rotate(360deg); } }
  @keyframes twinkle { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: .35; transform: scale(.8); } }
  .anim-float { animation: floatY 6s ease-in-out infinite; }
  .anim-orbit { animation: orbit 40s linear infinite; }
  .anim-twinkle { animation: twinkle 2.8s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) { .anim-float, .anim-orbit, .anim-twinkle { animation: none !important; } }
`;

const CONDITIONS = {
  NEW: { badge: 'bg-emerald-500', label: 'New' },
  USED: { badge: 'bg-amber-500', label: 'Used' },
  REFURBISHED: { badge: 'bg-sky-500', label: 'Refurbished' },
};

const safeImageUrl = (url) => {
  if (typeof url !== 'string') return '';
  const u = url.trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u) || (u.startsWith('/') && !u.startsWith('//')) || /^data:image\/(png|jpe?g|webp|gif|svg\+xml);/i.test(u)) return u;
  return '';
};

const money = (n) => `EGP ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const kindOf = (name = '') => {
  const k = String(name).toLowerCase();
  if (k.includes('laptop') || k.includes('notebook') || k.includes('computer')) return 'laptop';
  if (k.includes('phone') || k.includes('mobile')) return 'phone';
  if (k.includes('tablet') || k.includes('ipad')) return 'tablet';
  if (k.includes('audio') || k.includes('headphone') || k.includes('earbud')) return 'audio';
  if (k.includes('watch') || k.includes('wear')) return 'watch';
  if (k.includes('monitor') || k.includes('screen') || k.includes('tv') || k.includes('display')) return 'monitor';
  return 'box';
};

const Defs3D = memo(() => (
  <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
    <defs>
      {[['em', '#6EE7B7', '#047857'], ['fr', '#0F766E', '#022C22'], ['sd', '#064E3B', '#011A14'], ['sc', '#A7F3D0', '#059669'], ['lt', '#FFFFFF', '#BBF7D0']].map(([id, a, b]) => (
        <linearGradient key={id} id={`g3-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={a} /><stop offset="100%" stopColor={b} />
        </linearGradient>
      ))}
    </defs>
  </svg>
));

export const CardAssets = memo(() => (
  <>
    <style>{CARD_STYLES}</style>
    <Defs3D />
  </>
));

const Glyph3D = memo(({ name = '', className = 'w-10 h-10' }) => {
  const fr = 'url(#g3-fr)', sd = 'url(#g3-sd)', sc = 'url(#g3-sc)', lt = 'url(#g3-lt)', em = 'url(#g3-em)';
  const W = '#fff';
  let body;
  switch (kindOf(name)) {
    case 'laptop':
      body = (<>
        <rect x="14" y="12" width="42" height="29" rx="4" fill={sd} />
        <rect x="11" y="9" width="42" height="29" rx="4" fill={fr} />
        <rect x="14" y="12" width="36" height="23" rx="2" fill={sc} />
        <path d="M14 28V14a2 2 0 012-2h20z" fill={W} opacity="0.3" />
        <rect x="18" y="17" width="16" height="3" rx="1.5" fill={W} opacity="0.9" />
        <rect x="18" y="23" width="10" height="2.5" rx="1.2" fill={W} opacity="0.55" />
        <rect x="4" y="45" width="56" height="8" rx="4" fill={sd} />
        <rect x="4" y="41" width="56" height="8" rx="4" fill={lt} />
        <rect x="26" y="41" width="12" height="2.5" rx="1.2" fill="#6EE7B7" />
      </>); break;
    case 'phone':
      body = (<>
        <rect x="22" y="6" width="26" height="56" rx="7" fill={sd} />
        <rect x="18" y="2" width="26" height="56" rx="7" fill={fr} />
        <rect x="21" y="5.5" width="20" height="49" rx="4.5" fill={sc} />
        <path d="M21 32V10a4.5 4.5 0 014.5-4.5H34z" fill={W} opacity="0.3" />
        <rect x="24" y="12" width="14" height="3.5" rx="1.7" fill={W} opacity="0.9" />
        <rect x="24" y="19" width="9" height="2.5" rx="1.2" fill={W} opacity="0.55" />
        <rect x="24" y="40" width="14" height="10" rx="3" fill={W} opacity="0.3" />
      </>); break;
    case 'tablet':
      body = (<>
        <rect x="12" y="9" width="48" height="52" rx="8" fill={sd} />
        <rect x="8" y="5" width="48" height="52" rx="8" fill={fr} />
        <rect x="12" y="9" width="40" height="44" rx="4.5" fill={sc} />
        <path d="M12 36V13.5A4.5 4.5 0 0116.5 9H32z" fill={W} opacity="0.3" />
        <rect x="17" y="16" width="20" height="4" rx="2" fill={W} opacity="0.9" />
        <rect x="17" y="38" width="30" height="10" rx="3" fill={W} opacity="0.3" />
      </>); break;
    case 'audio':
      body = (<>
        <path d="M15 36v-5a17 17 0 0134 0v5" fill="none" stroke={sd} strokeWidth="7" strokeLinecap="round" transform="translate(2 3)" />
        <path d="M15 36v-5a17 17 0 0134 0v5" fill="none" stroke={em} strokeWidth="7" strokeLinecap="round" />
        <rect x="9" y="38" width="14" height="22" rx="6" fill={sd} />
        <rect x="45" y="38" width="14" height="22" rx="6" fill={sd} />
        <rect x="7" y="34" width="14" height="22" rx="6" fill={fr} />
        <rect x="43" y="34" width="14" height="22" rx="6" fill={fr} />
        <rect x="10" y="38" width="8" height="13" rx="4" fill={sc} />
        <rect x="46" y="38" width="8" height="13" rx="4" fill={sc} />
      </>); break;
    case 'watch':
      body = (<>
        <rect x="22" y="2" width="20" height="16" rx="4" fill={em} />
        <rect x="22" y="46" width="20" height="16" rx="4" fill={em} />
        <rect x="16" y="17" width="38" height="36" rx="11" fill={sd} />
        <rect x="13" y="14" width="38" height="36" rx="11" fill={fr} />
        <rect x="17" y="18" width="30" height="28" rx="8" fill={sc} />
        <path d="M17 34V26a8 8 0 018-8h10z" fill={W} opacity="0.3" />
        <path d="M32 24v8l5 3" stroke={W} strokeWidth="2.6" strokeLinecap="round" fill="none" />
      </>); break;
    case 'monitor':
      body = (<>
        <rect x="8" y="11" width="54" height="36" rx="5" fill={sd} />
        <rect x="5" y="8" width="54" height="36" rx="5" fill={fr} />
        <rect x="9" y="12" width="46" height="28" rx="2.5" fill={sc} />
        <path d="M9 32V14.5A2.5 2.5 0 0111.5 12H34z" fill={W} opacity="0.3" />
        <rect x="14" y="17" width="18" height="3.5" rx="1.7" fill={W} opacity="0.9" />
        <rect x="28" y="44" width="8" height="8" fill={em} />
        <rect x="17" y="52" width="30" height="6" rx="3" fill={lt} />
      </>); break;
    default:
      body = (<>
        <path d="M32 5l24 12-24 12L8 17z" fill={lt} />
        <path d="M8 17l24 12v29L8 46z" fill={em} />
        <path d="M56 17L32 29v29l24-12z" fill={fr} />
        <path d="M20 11l24 12" stroke="#6EE7B7" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
      </>);
  }
  return (
    <svg viewBox="0 0 64 64" className={`drop-shadow-[0_6px_5px_rgba(2,44,34,0.35)] ${className}`} aria-hidden="true">
      {body}
    </svg>
  );
});

const SPARK_PATH = 'M12 1c.9 5.6 3.4 9.1 11 11-7.6 1.9-10.1 5.4-11 11-.9-5.6-3.4-9.1-11-11 7.6-1.9 10.1-5.4 11-11z';

const DeviceArt = memo(({ name, categoryName, darkMode }) => (
  <div
    className={`relative isolate flex h-full w-full items-center justify-center overflow-hidden ${darkMode ? 'bg-gray-900' : 'bg-white'}`}
    role="img"
    aria-label={`${name || 'Product'} – image unavailable`}
  >
    <div
      aria-hidden="true"
      className={`absolute inset-0 ${darkMode
        ? 'bg-[radial-gradient(circle_at_18%_12%,rgba(16,185,129,0.28),transparent_48%),radial-gradient(circle_at_88%_90%,rgba(20,184,166,0.22),transparent_52%)]'
        : 'bg-[radial-gradient(circle_at_18%_12%,rgba(110,231,183,0.6),transparent_48%),radial-gradient(circle_at_88%_90%,rgba(94,234,212,0.45),transparent_52%)]'}`}
    />
    <div
      aria-hidden="true"
      className={`absolute inset-0 [background-size:16px_16px] [-webkit-mask-image:radial-gradient(circle,#000_25%,transparent_72%)] [mask-image:radial-gradient(circle,#000_25%,transparent_72%)] ${darkMode
        ? 'bg-[radial-gradient(rgba(255,255,255,0.16)_1px,transparent_1.5px)]'
        : 'bg-[radial-gradient(rgba(5,46,30,0.16)_1px,transparent_1.5px)]'}`}
    />

    <div aria-hidden="true" className="anim-orbit absolute h-[82%] w-[82%]">
      <div className={`absolute inset-0 rounded-full border border-dashed ${darkMode ? 'border-emerald-400/30' : 'border-emerald-500/30'}`} />
      <span className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.2)]" />
      <span className="absolute bottom-[14%] right-[6%] h-1.5 w-1.5 rounded-full bg-teal-400" />
    </div>

    <svg aria-hidden="true" viewBox="0 0 24 24" className="anim-twinkle absolute left-[14%] top-[16%] h-4 w-4 fill-emerald-400">
      <path d={SPARK_PATH} />
    </svg>
    <svg aria-hidden="true" viewBox="0 0 24 24" style={{ animationDelay: '-1.2s' }} className={`anim-twinkle absolute bottom-[24%] right-[13%] h-3 w-3 ${darkMode ? 'fill-teal-300' : 'fill-teal-500'}`}>
      <path d={SPARK_PATH} />
    </svg>

    <div aria-hidden="true" className="relative flex h-[56%] w-[56%] items-center justify-center">
      <div className={`absolute -bottom-[14%] h-[10%] w-[70%] rounded-full blur-md ${darkMode ? 'bg-black/50' : 'bg-emerald-900/25'}`} />
      <div
        className={`absolute inset-0 rounded-[30%] border ${darkMode
          ? 'border-white/10 bg-gradient-to-br from-white/10 to-white/[0.02] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_24px_40px_-18px_rgba(0,0,0,0.7)]'
          : 'border-white/80 bg-gradient-to-br from-white/90 to-emerald-50/60 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_24px_40px_-18px_rgba(5,150,105,0.5)]'}`}
      />
      <Glyph3D name={categoryName || name} className="anim-float relative h-[62%] w-[62%]" />
    </div>

    <div aria-hidden="true" className="absolute inset-x-0 bottom-2.5 flex justify-center">
      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold leading-none ${darkMode ? 'border-white/10 bg-white/5 text-gray-300' : 'border-emerald-900/10 bg-white/80 text-emerald-900/70'}`}>
        <FiImage className="h-3 w-3" />
        No image
      </span>
    </div>
  </div>
));

export const Btn3D = memo(({ tone = 'em', darkMode, className = '', children, ...rest }) => {
  const tones = {
    em: 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-white ring-1 ring-inset ring-white/30 shadow-[0_4px_0_0_#047857,0_10px_16px_-8px_rgba(5,150,105,0.6)] hover:from-emerald-300 hover:to-emerald-500 active:shadow-[0_1px_0_0_#047857]',
    soft: darkMode
      ? 'bg-gray-800 text-gray-200 border border-gray-700 shadow-[0_4px_0_0_#030712] hover:bg-gray-700 active:shadow-[0_1px_0_0_#030712]'
      : 'bg-white text-gray-700 border border-gray-200 shadow-[0_4px_0_0_#d1d5db] hover:bg-gray-50 active:shadow-[0_1px_0_0_#d1d5db]',
  };
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-bold transition-all duration-100 active:translate-y-[3px] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${tones[tone]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

export const ProductCard = memo(({ product, darkMode, onAddToCart, onDetails, index = 0, t }) => {
  const src = safeImageUrl(product.imageUrl);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(!src);
  const [cartAdded, setCartAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  useEffect(() => {
    setImgLoaded(false);
    setImgError(!src);
    if (!src) return undefined;
    const timer = setTimeout(() => setImgLoaded((ok) => { if (!ok) setImgError(true); return ok; }), 8000);
    return () => clearTimeout(timer);
  }, [src]);

  const price = Number(product.price) || 0;
  const discount = Math.min(Math.max(Number(product.discount) || 0, 0), 100);
  const hasDiscount = discount > 0;
  const finalPrice = hasDiscount ? Math.round(price * (1 - discount / 100) * 100) / 100 : price;
  const categoryName = product.categoryName || (typeof product.category === 'string' ? product.category : product.category?.name);
  const cond = CONDITIONS[String(product.condition || '').toUpperCase()] || { badge: 'bg-gray-500', label: product.condition || 'Unknown' };
  const outOfStock = product.stock != null && product.stock <= 0;
  const addLabel = t ? t('addToCart') : 'Add to cart';

  const go = useCallback(() => window.location.assign(`/device/${encodeURIComponent(product.id)}`), [product.id]);

  const handleCart = useCallback(async (e) => {
    e.stopPropagation();
    if (outOfStock || adding) return;
    setAdding(true);
    const ok = await onAddToCart(product);
    if (!mounted.current) return;
    setAdding(false);
    if (ok !== false) { setCartAdded(true); setTimeout(() => mounted.current && setCartAdded(false), 1400); }
  }, [onAddToCart, product, outOfStock, adding]);

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index, 8) * 0.025 }}
      onClick={go}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) go(); }}
      tabIndex={0}
      aria-label={product.name}
      className={`group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 ${
        darkMode ? 'border-gray-700 bg-gray-800 hover:shadow-lg hover:shadow-black/30' : 'border-gray-100 bg-white hover:shadow-lg hover:shadow-gray-200/70'
      }`}
    >
      <div className="absolute start-3 top-3 z-10 flex flex-col gap-1.5">
        <span className={`rounded-md px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-[0_2px_0_0_rgba(0,0,0,0.25)] ${cond.badge}`}>{cond.label}</span>
        {hasDiscount && <span className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-extrabold text-white shadow-[0_2px_0_0_#9f1239]">-{discount}%</span>}
      </div>

      <div className={`relative aspect-square w-full overflow-hidden ${darkMode ? 'bg-gray-700/40' : 'bg-gray-50'}`}>
        {imgError ? (
          <DeviceArt name={product.name} categoryName={categoryName} darkMode={darkMode} />
        ) : (
          <>
            {!imgLoaded && <div className={`absolute inset-0 animate-pulse ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`} />}
            <img
              src={src}
              alt={product.name || 'Product'}
              width={400}
              height={400}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              className={`h-full w-full object-contain p-4 transition-opacity duration-200 sm:p-5 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
            />
          </>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4">
        <span className={`text-[11px] font-bold uppercase tracking-wide ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>{categoryName || 'Uncategorized'}</span>
        <h3 className={`line-clamp-2 text-sm font-semibold leading-snug ${darkMode ? 'text-white' : 'text-gray-900'}`}>{product.name}</h3>
        <p className={`line-clamp-2 text-xs leading-relaxed ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{product.description || 'No description available.'}</p>

        <div className={`mt-auto flex items-center justify-between gap-2 border-t pt-3 ${darkMode ? 'border-gray-700' : 'border-gray-100'}`}>
          <div className="flex min-w-0 flex-col" dir="ltr">
            <span className={`truncate text-lg font-extrabold tabular-nums tracking-tight ${darkMode ? 'text-emerald-400' : 'text-emerald-700'}`}>{money(finalPrice)}</span>
            {hasDiscount && <span className={`text-xs tabular-nums line-through ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>{money(price)}</span>}
          </div>
          <div className="flex flex-shrink-0 gap-2">
            {onDetails && (
              <Btn3D tone="soft" darkMode={darkMode} onClick={(e) => { e.stopPropagation(); onDetails(product); }} aria-label="Details" className="h-10 w-10">
                <FiInfo className={`h-4 w-4 ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`} />
              </Btn3D>
            )}
            <Btn3D tone={cartAdded ? 'em' : 'soft'} darkMode={darkMode} onClick={handleCart} disabled={outOfStock || adding} aria-label={addLabel} className="h-10 w-10">
              {adding ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                : cartAdded ? <FiCheck className="h-4 w-4 drop-shadow-[0_2px_0_rgba(0,0,0,0.3)]" />
                : <FiShoppingCart className={`h-4 w-4 drop-shadow-[0_2px_0_rgba(0,0,0,0.2)] ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`} />}
            </Btn3D>
          </div>
        </div>
        {outOfStock && <p className="text-[11px] font-semibold text-rose-500">Out of stock</p>}
      </div>
    </motion.article>
  );
});