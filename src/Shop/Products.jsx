import React, {
  useState, useEffect, useCallback, useMemo, useRef, useDeferredValue, memo, Suspense, lazy,
} from 'react';
import {
  FiPackage, FiPlus, FiSearch, FiFilter, FiEdit3, FiTrash2, FiRefreshCw, FiCheckCircle,
  FiTag, FiX, FiLayers, FiAlertCircle, FiImage, FiChevronLeft, FiChevronRight, FiChevronUp,
  FiChevronDown, FiCheck, FiBox,
} from 'react-icons/fi';
import api from '../common/api/api';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  SEARCH_MAX, fmt, num, formatPrice, tpl, renderTpl,
  getCollator, sanitizeSearch, isSafeId, errText, upper, confirmDialog, useDarkMode, useEscape,
  useShopLocale,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';
import {
  CONDITIONS, EMPTY_PRODUCT, STOCK_MAX, resolveImageSrc, useResolvedImage, useResolvedLogo, rawShopLogoOf,
  validateProduct, buildFormData, validateImageFile,
} from '../common/utils/productutils';

ensureShopAssets();

const ProductModal = lazy(() => import('../components/user/ProductModal'));

const PG_CSS = `
.pg{--pg-bg:#f9fafb;--pg-card:#ffffff;--pg-ink:#04261a;--pg-muted:#4b6b5c;--pg-line:#04261a;--pg-shadow:#04261a;--pg-gray:#e8ebe9;--pg-dot:#04261a;--pg-accent:#10b981;--pg-btn:#059669;--pg-on:#ffffff;background:var(--pg-bg);color:var(--pg-ink)}
.dark .pg{--pg-bg:#141414;--pg-card:#2a2a2a;--pg-ink:#ffffff;--pg-muted:#a3a3a3;--pg-line:#000000;--pg-shadow:#000000;--pg-gray:#1e1e1e;--pg-dot:#3f3f3f;--pg-accent:#39ff88;--pg-btn:#39ff88;--pg-on:#022c22}
.pg[dir="rtl"] *{letter-spacing:0!important}
.pg-gray{background:var(--pg-gray)}
.pg-muted{color:var(--pg-muted)}
.pg-line{border-color:var(--pg-line)}
.pg-dot{border:2px dotted var(--pg-dot)}
.pg-card{background:var(--pg-card);border:2px solid var(--pg-line);box-shadow:3px 3px 0 var(--pg-shadow)}
.pg-lift{transition:transform .15s ease,box-shadow .15s ease}
.pg-lift:hover{transform:translate(-1px,-1px);box-shadow:4px 4px 0 var(--pg-shadow)}
.pg-chip{display:inline-flex;align-items:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);padding:1px 8px;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;line-height:1.6;white-space:nowrap}
.pg-tile{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--pg-line);background:var(--pg-accent);color:#04261a}
.pg-thumb{display:inline-flex;align-items:center;justify-content:center;flex:none;overflow:hidden;border:2px solid var(--pg-line);background:#ffffff}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:2px 2px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a,.pg-btn[aria-pressed="true"],.pg-btn[aria-selected="true"],.pg-btn[aria-current="page"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn-danger:hover:not(:disabled){background:#ef4444;color:#fff}
.pg-btn:focus-visible,.pg-sort:focus-visible,.pg-link:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-field{background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-field:focus,.pg-field:focus-within{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-field::placeholder{color:var(--pg-muted);opacity:.8}
.pg-th{background:var(--pg-gray);border-bottom:2px solid var(--pg-line);padding:12px;text-align:start;font-size:11px;font-weight:800;text-transform:uppercase;white-space:nowrap}
.pg-td{border-top:2px dotted var(--pg-dot)}
tbody tr:first-child .pg-td{border-top:0}
.pg-tr{transition:background-color .12s ease;content-visibility:auto;contain-intrinsic-size:auto 76px}
.pg-tr:hover{background:var(--pg-gray)}
.pg-zoom{cursor:zoom-in;display:inline-flex;flex:none}
.pg-zoom:disabled{cursor:default}
.pg-zoom:hover:not(:disabled) img{transform:scale(1.06)}
.pg-zoom img{transition:transform .15s ease}
.pg-scroll{scrollbar-width:thin;scrollbar-color:var(--pg-accent) transparent}
.pg-scroll::-webkit-scrollbar{width:6px;height:6px}
.pg-scroll::-webkit-scrollbar-track{background:transparent}
.pg-scroll::-webkit-scrollbar-thumb{background:var(--pg-accent);border:1px solid var(--pg-line)}
.pg-spin{border:4px solid var(--pg-accent);border-top-color:transparent;border-radius:50%;animation:pgSpin .8s linear infinite}
@keyframes pgSpin{to{transform:rotate(360deg)}}
@keyframes pgFade{from{opacity:0}to{opacity:1}}
@keyframes pgIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.pg-fade{animation:pgFade .2s ease-out both}
.pg-in{animation:pgIn .15s ease-out both}
@media (prefers-reduced-motion:reduce){.pg-btn,.pg-lift,.pg-tr,.pg-zoom img{transition:none}.pg-fade,.pg-in,.pg-spin{animation:none}}
`;
const STYLE_EL = <style>{PG_CSS + EXTRAS_CSS}</style>;

const TONES = { sky: '#22d3ee', am: '#facc15', ro: '#fb7185', vi: '#a3e635', te: '#2dd4bf', em: '#34d399' };
const ROW_OPTIONS = [5, 10, 25, 50];

const DEFAULT_DISCOUNT_TYPE = 'PERCENTAGE';
const MAX_GALLERY = 8;
const EMPTY_LIST = [];
const IMAGES_FIELD = 'images';
const IMAGES_ACCEPT = 'image/jpeg,image/png,image/webp';
const IMAGE_MB = 5;
const SKELETON_COLS = [0, 1, 2, 3, 4];
const MAX_PRECONNECT = 3;
const INVENTORY_PATH = '/api/shop/inventory/search';
const ROW_KEYS = ['content', 'items', 'data', 'products', 'inventory', 'results', 'rows'];

const rowsOf = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return EMPTY_LIST;
  for (const k of ROW_KEYS) {
    const v = raw[k];
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object' && Array.isArray(v.content)) return v.content;
  }
  return EMPTY_LIST;
};

const isDeletedFlag = (v) => v === true || String(v).toLowerCase() === 'true';

const fromInventory = (i) => ({
  ...i,
  id: i.id ?? i.productId ?? i._id,
  name: i.name ?? i.productName ?? i.title ?? '',
  stockQuantity: i.stock ?? i.stockQuantity ?? i.quantity,
  categoryName: i.categoryName ?? (typeof i.category === 'string' ? i.category : i.category?.name) ?? '',
  categoryId: i.categoryId ?? (i.category && typeof i.category === 'object' ? i.category.id : undefined),
});

const FLOAT_BASE = 'pg-muted pointer-events-none absolute start-3 z-[1] max-w-[calc(100%-1.5rem)] -translate-y-1/2 truncate px-1 font-bold transition-all duration-150 motion-reduce:transition-none';
const FLOAT_REST = 'top-1/2 text-sm group-focus-within:top-0 group-focus-within:text-[10px] group-focus-within:uppercase group-focus-within:bg-[var(--pg-card)] group-focus-within:text-[color:var(--pg-accent)]';
const FLOAT_UP = 'top-0 text-[10px] uppercase bg-[var(--pg-card)] group-focus-within:text-[color:var(--pg-accent)]';

const NEW_PRODUCT = {
  ...EMPTY_PRODUCT,
  images: [],
  imageUrl: '',
  specifications: '',
  discountType: DEFAULT_DISCOUNT_TYPE,
  discountValue: '',
};

const specsToText = (v) => (Array.isArray(v) ? v.filter(Boolean).join(', ') : v == null ? '' : String(v));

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
  if (!s) return '';
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch {}
  }
  s = s.replace(/(https?:)\/+(?=[^/])/i, '$1//');
  const at = s.search(/https?:\/\//i);
  if (at > 0) s = s.slice(at);
  else if (s.startsWith('//')) s = `https:${s}`;
  return s;
};

const COVER_KEYS = [
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
];
const LIST_KEYS = ['images', 'imageUrls', 'gallery', 'photos', 'pictures', 'imagePaths'];
const IMAGE_KEY = /(image|img|photo|picture|thumb|cover)/i;
const SKIP_KEY = /(count|size|width|height|type|alt|ratio|index|enabled|has|logo)/i;

const firstFromList = (list) => {
  if (!Array.isArray(list)) return '';
  for (const item of list) {
    const v = cleanImage(item);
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
  for (const k of Object.keys(p)) {
    if (!IMAGE_KEY.test(k) || SKIP_KEY.test(k)) continue;
    const raw = p[k];
    const v = Array.isArray(raw) ? firstFromList(raw) : cleanImage(raw);
    if (v) return v;
  }
  return '';
};

const galleryOf = (p, cover) => {
  const source = [p?.images, p?.imageUrls, p?.gallery, p?.photos, p?.pictures].find(Array.isArray) || EMPTY_LIST;
  const seen = new Set(cover ? [cover] : []);
  const out = [];
  for (const item of source) {
    const v = cleanImage(item);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
      if (out.length >= MAX_GALLERY) break;
    }
  }
  return out;
};

const toProductFormData = (data) => {
  const fd = buildFormData(data);
  if (!(fd instanceof FormData)) return fd;
  fd.set('specifications', specsToText(data.specifications));
  fd.delete('discountType');
  fd.delete('discountValue');
  if (parseFloat(data.discountValue) > 0) {
    fd.set('discountType', data.discountType || DEFAULT_DISCOUNT_TYPE);
    fd.set('discountValue', String(data.discountValue));
  }
  return fd;
};

const pageList = (page, total) => {
  const keep = new Set([1, total, page - 1, page, page + 1]);
  const nums = [...keep].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push(`gap-${n}`);
    out.push(n);
  });
  return out;
};

const useLockScroll = () => {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
};

const originsOf = (srcs) => {
  const out = new Set();
  for (const s of srcs) {
    if (out.size >= MAX_PRECONNECT) break;
    if (typeof s !== 'string' || !/^https?:\/\//i.test(s)) continue;
    try {
      const o = new URL(s).origin;
      if (o !== window.location.origin) out.add(o);
    } catch {}
  }
  return [...out];
};

const usePreconnect = (srcs) => {
  const key = useMemo(() => originsOf(srcs).join('|'), [srcs]);
  useEffect(() => {
    if (!key) return undefined;
    const links = key.split('|').map((href) => {
      const link = document.createElement('link');
      link.rel = 'preconnect';
      link.href = href;
      document.head.appendChild(link);
      return link;
    });
    return () => links.forEach((l) => l.remove());
  }, [key]);
};

const Tile = memo(({ icon: Icon, tone = 'em', className = 'h-9 w-9', size = 16 }) => (
  <span className={`pg-tile ${className}`} style={{ background: TONES[tone] || TONES.em }}>
    <Icon size={size} aria-hidden="true" />
  </span>
));

const Empty = memo(({ title, subtitle }) => (
  <div className="flex flex-col items-center text-center gap-3">
    <span className="pg-tile h-16 w-16"><FiBox size={28} aria-hidden="true" /></span>
    <p className="text-base font-extrabold uppercase">{title}</p>
    <p className="pg-muted text-xs font-semibold max-w-xs">{subtitle}</p>
  </div>
));

const StatCard = memo(({ label, value, description, icon, tone }) => (
  <div className="pg-card pg-lift p-4 sm:p-5 flex items-center gap-3 min-w-0">
    <Tile icon={icon} tone={tone} className="h-11 w-11" size={20} />
    <div className="min-w-0">
      <p className="pg-muted text-[11px] font-bold uppercase truncate">{label}</p>
      <p className="text-2xl font-extrabold tracking-tight leading-tight tabular-nums truncate">{value}</p>
      <p className="pg-muted text-xs font-semibold truncate">{description}</p>
    </div>
  </div>
));

const RowsSelect = memo(({ value, onChange, label, formatNumber }) => {
  const options = ROW_OPTIONS.includes(value) ? ROW_OPTIONS : [...ROW_OPTIONS, value].sort((a, b) => a - b);
  const text = label || '{n}';
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={tpl(text, { n: '' }).trim()}
      className="pg-field h-10 px-3 text-sm font-bold cursor-pointer"
    >
      {options.map((n) => <option key={n} value={n}>{tpl(text, { n: formatNumber(n) })}</option>)}
    </select>
  );
});

const SortTh = memo(({ label, active, dir, onClick }) => (
  <th scope="col" className="pg-th" aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <button type="button" onClick={onClick} className="pg-sort inline-flex items-center gap-1 font-extrabold uppercase">
      {label}
      {active && dir === 'asc' ? <FiChevronUp size={13} aria-hidden="true" /> : <FiChevronDown size={13} aria-hidden="true" className={active ? '' : 'opacity-30'} />}
    </button>
  </th>
));

const Pagination = memo(({ page, total, onChange, labels, formatNumber }) => {
  const pages = useMemo(() => pageList(page, total), [page, total]);
  return (
    <nav aria-label={labels.paginationAria || 'Pagination'} className="flex items-center gap-1.5 flex-wrap justify-center">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={labels.prev || 'Previous'} className="pg-btn h-8 w-8">
        <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" />
      </button>
      {pages.map((p) => (typeof p === 'string'
        ? <span key={p} className="pg-muted px-1 text-xs font-bold" aria-hidden="true">…</span>
        : (
          <button key={p} type="button" onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined} className="pg-btn h-8 min-w-[32px] px-2 text-xs tabular-nums">
            {formatNumber(p)}
          </button>
        )))}
      <button type="button" disabled={page >= total} onClick={() => onChange(page + 1)} aria-label={labels.next || 'Next'} className="pg-btn h-8 w-8">
        <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
      </button>
    </nav>
  );
});

const Overlay = memo(({ onClose, children }) => {
  useLockScroll();
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      {children}
    </div>
  );
});

const FilterPanel = memo(({ title, note, groups, onReset, onClose, labels }) => {
  useEscape(onClose);
  useLockScroll();
  return (
    <div className="fixed inset-0 z-[1000] flex justify-end">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <aside role="dialog" aria-modal="true" aria-label={title} className="pg-card pg-in relative w-full max-w-xs h-full flex flex-col !shadow-none border-y-0 border-e-0">
        <div className="pg-gray pg-line px-5 py-4 border-b-2 flex items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold uppercase">{title}</h3>
          <button type="button" onClick={onClose} aria-label={labels.close || 'Close'} className="pg-btn h-8 w-8"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div className="flex-1 overflow-y-auto pg-scroll p-5 space-y-5">
          {note && <p className="pg-muted text-xs font-semibold">{note}</p>}
          {groups.map(([groupTitle, options, value, setter]) => (
            <fieldset key={groupTitle} className="space-y-2">
              <legend className="mb-2 text-[11px] font-extrabold uppercase">{groupTitle}</legend>
              {options.map((o) => (
                <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => setter(o.value)} className="pg-btn w-full justify-between px-3 h-10 text-xs uppercase">
                  {o.label}
                  {value === o.value && <FiCheck size={14} aria-hidden="true" />}
                </button>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="pg-line p-4 border-t-2 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onReset} className="pg-btn h-10 text-xs uppercase">{labels.reset || 'Reset'}</button>
          <button type="button" onClick={onClose} className="pg-btn pg-btn-a h-10 text-xs uppercase">{labels.apply || 'Apply'}</button>
        </div>
      </aside>
    </div>
  );
});

const LOW_STOCK = 5;
const TABS = ['all', ...CONDITIONS];
const UPLOAD_CONFIG = { timeout: 120_000 };

const uploadErrText = (err, u) => {
  const status = err?.response?.status;
  if (status === 413) return u.tooLarge;
  if (status === 415) return u.unsupported;
  if (err?.code === 'ECONNABORTED') return u.timeout;
  return errText(err);
};

const COND_DOT = { NEW: 'bg-emerald-500', USED: 'bg-amber-400', REFURBISHED: 'bg-blue-500' };
const STOCK_FILTER_KEYS = ['all', 'in', 'low', 'out'];
const SORT_KEYS = ['name', 'highest_price', 'lowest_price', 'highest_stock', 'lowest_stock'];

const stockMeta = (n, s) => {
  if (n <= 0) return { label: s.out, dot: 'bg-red-500' };
  if (n <= LOW_STOCK) return { label: s.low, dot: 'bg-amber-400' };
  return { label: s.in, dot: 'bg-emerald-500' };
};

const normalize = (p) => {
  const price = num(p.price);
  const apiFinal = num(p.finalPrice);
  return {
    ...p,
    condition: upper(p.condition),
    stock: Math.max(0, num(p.stock ?? p.stockQuantity)),
    price,
    finalPrice: apiFinal > 0 && apiFinal < price ? apiFinal : price,
    discountType: p.discountType || null,
    discountValue: num(p.discountValue),
    specifications: Array.isArray(p.specifications)
      ? p.specifications.filter(Boolean)
      : typeof p.specifications === 'string'
        ? p.specifications.split(/[\n,،]/).map((s) => s.trim()).filter(Boolean)
        : [],
    image: pickCover(p),
    shopLogo: rawShopLogoOf(p),
  };
};

const ProductThumb = memo(({ raw, alt = '', className = 'w-12 h-12', iconSize = 18 }) => {
  const { src, failed, onError } = useResolvedImage(raw);

  useEffect(() => {
    if (failed && raw && process.env.NODE_ENV !== 'production') console.warn('[Products] image failed to load:', raw);
  }, [failed, raw]);

  if (!src || failed) {
    return (
      <span className={`pg-tile ${className}`}>
        <FiImage size={iconSize} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className={`pg-thumb ${className}`}>
      <img
        key={src}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onError={onError}
        className="h-full w-full object-contain"
      />
    </span>
  );
});

const ShopLogo = memo(({ raw, alt = '', className = 'w-14 h-14', iconSize = 22 }) => {
  const { src, failed, onError, onLoad } = useResolvedLogo(raw);

  if (!src || failed) {
    return (
      <span className={`pg-tile ${className}`}>
        <FiPackage size={iconSize} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className={`pg-thumb ${className}`}>
      <img
        key={src}
        src={src}
        alt={alt}
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onLoad={onLoad}
        onError={onError}
        className="h-full w-full object-contain"
      />
    </span>
  );
});

const ImagePreview = memo(({ product, closeLabel, onClose }) => {
  useEscape(onClose);
  const { src, failed, onError } = useResolvedImage(product.image);
  const [loaded, setLoaded] = useState(false);
  const onLoad = useCallback(() => setLoaded(true), []);
  const imgRef = useCallback((el) => {
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, []);
  const title = product.name || '';

  useEffect(() => { setLoaded(false); }, [src]);

  return (
    <Overlay onClose={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="pg-card pg-in relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-5 py-3">
          <h3 className="min-w-0 truncate text-sm font-extrabold uppercase">{title || '—'}</h3>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="pg-btn h-8 w-8 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div className="relative flex min-h-[220px] flex-1 items-center justify-center overflow-auto bg-white p-3">
          {src && !failed ? (
            <img
              key={src}
              ref={imgRef}
              src={src}
              alt={title}
              decoding="async"
              draggable={false}
              referrerPolicy="no-referrer"
              onLoad={onLoad}
              onError={onError}
              className={`max-h-[72vh] max-w-full object-contain transition-opacity duration-200 motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
            />
          ) : (
            <span className="pg-tile h-20 w-20"><FiImage size={36} aria-hidden="true" /></span>
          )}
          {src && !failed && !loaded && <div className="pg-spin absolute h-8 w-8" aria-hidden="true" />}
        </div>
      </div>
    </Overlay>
  );
});

const Pill = memo(({ dot, children }) => (
  <span className="pg-chip">
    <span className={`pg-line w-2 h-2 border ${dot}`} />
    {children}
  </span>
));

const ProductRow = memo(({ product, busy, loc, onEdit, onDelete, onStock, onPreview, onImages }) => {
  const { L, fm, language } = loc;
  const t = L.products;
  const nf = fm.number;
  const sm = stockMeta(product.stock, t.stock);
  const hasImage = !!product.image;
  const discounted = product.finalPrice < product.price;
  const previewLabel = t.previewAria || t.imagePreview || 'Preview image';
  const imagesLabel = IMAGES_TEXT[language === 'ar' ? 'ar' : 'en'].addImages;
  return (
    <tr className="pg-tr">
      <td className="pg-td px-3 py-2.5">
        <div className="flex items-center gap-3 min-w-[220px]">
          <button
            type="button"
            disabled={!hasImage}
            onClick={() => onPreview(product)}
            aria-label={hasImage ? previewLabel : undefined}
            title={hasImage ? previewLabel : undefined}
            className="pg-zoom pg-link"
          >
            <ProductThumb raw={product.image} alt="" className="w-14 h-14" iconSize={20} />
          </button>
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase truncate max-w-[240px]">{product.name || '—'}</p>
            <p className="pg-muted text-[10px] font-semibold truncate max-w-[240px]">{product.categoryName || t.uncategorized}</p>
          </div>
        </div>
      </td>
      <td className="pg-td px-3 py-2.5 whitespace-nowrap">
        <Pill dot={COND_DOT[product.condition] || 'bg-gray-400'}>{t.conditions[product.condition] || product.condition || '—'}</Pill>
      </td>
      <td className="pg-td px-3 py-2.5 whitespace-nowrap">
        <div className="flex flex-col gap-0.5">
          <span className="font-extrabold text-[13px] tabular-nums">{formatPrice(product.finalPrice, L.table.price, nf)}</span>
          {discounted && (
            <span className="pg-muted text-[10px] font-semibold tabular-nums line-through">{formatPrice(product.price, L.table.price, nf)}</span>
          )}
        </div>
      </td>
      <td className="pg-td px-3 py-2.5 whitespace-nowrap">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-extrabold tabular-nums ${product.stock > 0 ? '' : 'text-red-500'}`}>{nf.format(product.stock)}</span>
          <Pill dot={sm.dot}>{sm.label}</Pill>
        </div>
      </td>
      <td className="pg-td px-3 py-2.5 whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={busy} onClick={() => onStock(product)} className="pg-btn px-2.5 h-8 text-[11px] uppercase"><FiLayers size={12} aria-hidden="true" /> {t.stockBtn}</button>
          <button type="button" disabled={busy} title={imagesLabel} aria-label={imagesLabel} onClick={() => onImages(product)} className="pg-btn h-8 w-8"><FiImage size={14} aria-hidden="true" /></button>
          <button type="button" disabled={busy} title={t.editAria} aria-label={t.editAria} onClick={() => onEdit(product)} className="pg-btn h-8 w-8"><FiEdit3 size={14} aria-hidden="true" /></button>
          <button type="button" disabled={busy} title={t.deleteAria} aria-label={t.deleteAria} onClick={() => onDelete(product)} className="pg-btn pg-btn-danger h-8 w-8"><FiTrash2 size={14} aria-hidden="true" /></button>
        </div>
      </td>
    </tr>
  );
});

const StockModal = memo(({ product, busy, loc, onClose, onSubmit }) => {
  useEscape(onClose);
  const t = loc.L.products.stockModal;
  const nf = loc.fm.number;
  const [value, setValue] = useState(String(product.stock));
  const [error, setError] = useState('');

  const change = useCallback((e) => {
    setValue(e.target.value.replace(/\D/g, '').slice(0, 7));
    setError('');
  }, []);

  const submit = useCallback((e) => {
    e.preventDefault();
    if (busy) return;
    const n = Number(value);
    if (value === '' || !Number.isInteger(n) || n < 0 || n > STOCK_MAX) { setError(tpl(t.invalid, { n: nf.format(STOCK_MAX) })); return; }
    onSubmit(n);
  }, [busy, value, t.invalid, nf, onSubmit]);

  return (
    <Overlay onClose={onClose}>
      <form onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-label={t.title} className="pg-card pg-in relative w-full max-w-sm overflow-hidden">
        <div className="pg-gray pg-line px-5 py-4 border-b-2 flex items-center gap-3">
          <ProductThumb raw={product.image} alt="" className="w-10 h-10" iconSize={16} />
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold uppercase">{t.title}</h3>
            <p className="pg-muted mt-1 text-[11px] font-semibold truncate">{product.name} · {tpl(t.current, { n: nf.format(product.stock) })}</p>
          </div>
        </div>
        <div className="px-5 pb-2 pt-6">
          <div className="group relative">
            <input
              id="stock-new"
              type="text"
              inputMode="numeric"
              dir="ltr"
              autoFocus
              autoComplete="off"
              maxLength={7}
              value={value}
              aria-invalid={!!error}
              onChange={change}
              className={`pg-field w-full h-12 text-lg font-extrabold text-center tabular-nums ${error ? '!border-red-500' : ''}`}
            />
            <label htmlFor="stock-new" className={`${FLOAT_BASE} ${value !== '' ? FLOAT_UP : FLOAT_REST}`}>{t.newQty}</label>
          </div>
          {error && <p role="alert" className="mt-2 text-[11px] font-bold text-red-500">{error}</p>}
        </div>
        <div className="px-5 pb-5 pt-3 flex gap-2.5">
          <button type="button" onClick={onClose} className="pg-btn flex-1 h-10 text-xs uppercase">{t.cancel}</button>
          <button type="submit" disabled={busy} className="pg-btn pg-btn-a flex-1 h-10 text-xs uppercase">{t.update}</button>
        </div>
      </form>
    </Overlay>
  );
});

const IMAGES_TEXT = {
  ar: {
    addImages: 'إضافة صور',
    title: 'إضافة صور للمنتج',
    current: 'الصور الحالية',
    none: 'لا توجد صور إضافية بعد',
    loading: 'جارٍ تحميل الصور…',
    newImages: 'صور جديدة',
    choose: 'اختيار صور',
    drop: 'اسحب الصور هنا أو اختر ملفات',
    hint: 'JPG أو PNG أو WEBP — حتى {mb} ميجابايت للصورة',
    count: '{n} / {max} صور',
    remove: 'إزالة',
    imageN: 'صورة {n}',
    max: 'الحد الأقصى {n} صور للمنتج',
    upload: 'رفع الصور',
    uploading: 'جارٍ الرفع…',
    cancel: 'إلغاء',
    close: 'إغلاق',
    success: 'تمت إضافة الصور',
    fail: 'تعذر رفع الصور',
  },
  en: {
    addImages: 'Add images',
    title: 'Add product images',
    current: 'Current images',
    none: 'No extra images yet',
    loading: 'Loading images…',
    newImages: 'New images',
    choose: 'Choose images',
    drop: 'Drag images here or choose files',
    hint: 'JPG, PNG or WEBP — up to {mb} MB each',
    count: '{n} / {max} images',
    remove: 'Remove',
    imageN: 'Image {n}',
    max: 'A product can have up to {n} images',
    upload: 'Upload images',
    uploading: 'Uploading…',
    cancel: 'Cancel',
    close: 'Close',
    success: 'Images added',
    fail: 'Could not upload images',
  },
};

const fileSig = (f) => `${f.name}|${f.size}|${f.lastModified}`;

const PendingThumb = memo(({ file, index, label, removeLabel, disabled, onRemove }) => {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const remove = useCallback(() => onRemove(file), [onRemove, file]);
  return (
    <li className="pg-card !shadow-none flex flex-col overflow-hidden">
      <div className="relative aspect-square w-full overflow-hidden bg-white">
        {src && <img src={src} alt={label} decoding="async" draggable={false} className="h-full w-full object-contain" />}
      </div>
      <button type="button" onClick={remove} disabled={disabled} aria-label={`${removeLabel} ${index + 1}`} title={removeLabel} className="pg-btn pg-btn-danger !border-0 !border-t-2 !shadow-none h-7">
        <FiTrash2 size={13} aria-hidden="true" />
      </button>
    </li>
  );
});

const ImagesModal = memo(({ product, loc, onClose, onUploaded }) => {
  const T = IMAGES_TEXT[loc.language === 'ar' ? 'ar' : 'en'];
  const uploadText = loc.L.products.upload || {};
  const [existing, setExisting] = useState(EMPTY_LIST);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [files, setFiles] = useState(EMPTY_LIST);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  const filesRef = useRef(files);
  const uploadingRef = useRef(false);
  filesRef.current = files;

  const close = useCallback(() => { if (!uploadingRef.current) onClose(); }, [onClose]);
  useEscape(close);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await api.get(`/api/products/${encodeURIComponent(product.id)}`, { signal: controller.signal });
        if (!controller.signal.aborted) setExisting(galleryOf(res.data, product.image));
      } catch {}
      if (!controller.signal.aborted) setLoadingExisting(false);
    })();
    return () => controller.abort();
  }, [product.id, product.image]);

  const room = MAX_GALLERY - existing.length - files.length;
  const maxText = tpl(T.max, { n: MAX_GALLERY });

  const addFiles = useCallback(async (list) => {
    const incoming = Array.from(list || []);
    if (!incoming.length) return;
    const space = MAX_GALLERY - existing.length - filesRef.current.length;
    if (space <= 0) { setError(maxText); return; }
    const known = new Set(filesRef.current.map(fileSig));
    const fresh = [];
    for (const f of incoming) {
      const sig = fileSig(f);
      if (!known.has(sig)) { known.add(sig); fresh.push(f); }
    }
    const picked = fresh.slice(0, space);
    const problems = await Promise.all(picked.map((f) => validateImageFile(f)));
    let firstProblem = '';
    const valid = [];
    picked.forEach((f, i) => {
      if (problems[i]) { if (!firstProblem) firstProblem = problems[i]; } else valid.push(f);
    });
    if (!firstProblem && fresh.length > space) firstProblem = maxText;
    setError(firstProblem);
    if (!valid.length) return;
    const left = MAX_GALLERY - existing.length - filesRef.current.length;
    if (left <= 0) return;
    setFiles([...filesRef.current, ...valid.slice(0, left)]);
  }, [existing.length, maxText]);

  const removeFile = useCallback((file) => {
    setError('');
    setFiles((prev) => prev.filter((f) => f !== file));
  }, []);

  const browse = useCallback(() => fileRef.current?.click(), []);
  const onPick = useCallback((e) => { addFiles(e.target.files); e.target.value = ''; }, [addFiles]);
  const onDragOver = useCallback((e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    setDragging(true);
  }, []);
  const onDragLeave = useCallback(() => setDragging(false), []);
  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    if (!uploadingRef.current) addFiles(e.dataTransfer?.files);
  }, [addFiles]);

  const submit = useCallback(async (e) => {
    e.preventDefault();
    if (uploadingRef.current || !filesRef.current.length) return;
    if (!isSafeId(product.id)) return;
    uploadingRef.current = true;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      for (const f of filesRef.current) fd.append(IMAGES_FIELD, f, f.name);
      await api.post(`/api/shops/products/${encodeURIComponent(product.id)}/images`, fd, UPLOAD_CONFIG);
      toast({ icon: 'success', title: T.success });
      uploadingRef.current = false;
      onUploaded();
      onClose();
    } catch (err) {
      uploadingRef.current = false;
      setUploading(false);
      setError(uploadErrText(err, uploadText));
      toast({ icon: 'error', title: T.fail, text: uploadErrText(err, uploadText) });
    }
  }, [product.id, T, uploadText, onUploaded, onClose]);

  return (
    <Overlay onClose={close}>
      <form onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-label={T.title} className="pg-card pg-in relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <ProductThumb raw={product.image} alt="" className="w-10 h-10" iconSize={16} />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold uppercase">{T.title}</h3>
              <p className="pg-muted mt-1 truncate text-[11px] font-semibold">{product.name}</p>
            </div>
          </div>
          <button type="button" onClick={close} disabled={uploading} aria-label={T.close} className="pg-btn h-8 w-8 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>

        <div className="pg-scroll space-y-5 overflow-y-auto px-5 py-4">
          <section aria-label={T.current}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="text-[11px] font-extrabold uppercase">{T.current}</h4>
              <span className="pg-muted text-[10px] font-bold" dir="ltr">{tpl(T.count, { n: existing.length + files.length, max: MAX_GALLERY })}</span>
            </div>
            {loadingExisting
              ? <p className="pg-muted text-[11px] font-bold" role="status">{T.loading}</p>
              : existing.length === 0
                ? <p className="pg-muted text-[11px] font-bold">{T.none}</p>
                : (
                  <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                    {existing.map((src, i) => (
                      <li key={src} className="pg-card !shadow-none aspect-square overflow-hidden">
                        <ProductThumb raw={src} alt={tpl(T.imageN, { n: i + 1 })} className="h-full w-full !border-0" iconSize={18} />
                      </li>
                    ))}
                  </ul>
                )}
          </section>

          <section aria-label={T.newImages}>
            <h4 className="mb-2 text-[11px] font-extrabold uppercase">{T.newImages}</h4>
            <div
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              className={`pg-gray p-3 ${dragging ? 'ring-2 ring-[var(--pg-accent)]' : ''} ${error ? '!border-red-500' : ''} pg-dot`}
            >
              {files.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-4 text-center">
                  <FiImage size={24} aria-hidden="true" />
                  <p className="pg-muted text-[11px] font-bold">{T.drop}</p>
                  <button type="button" onClick={browse} disabled={uploading || room <= 0} className="pg-btn h-8 px-3 text-[11px] uppercase">
                    <FiPlus size={12} aria-hidden="true" /> {T.choose}
                  </button>
                </div>
              ) : (
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {files.map((f, i) => (
                    <PendingThumb key={fileSig(f)} file={f} index={i} label={tpl(T.imageN, { n: existing.length + i + 1 })} removeLabel={T.remove} disabled={uploading} onRemove={removeFile} />
                  ))}
                  {room > 0 && (
                    <li className="flex">
                      <button type="button" onClick={browse} disabled={uploading} aria-label={T.choose} className="pg-btn w-full flex-col gap-1 text-[10px] uppercase">
                        <FiPlus size={18} aria-hidden="true" />
                        <span>{T.choose}</span>
                      </button>
                    </li>
                  )}
                </ul>
              )}
              <input ref={fileRef} type="file" accept={IMAGES_ACCEPT} multiple className="hidden" onChange={onPick} />
            </div>
            <p className="pg-muted mt-1.5 text-[10px] font-semibold">{tpl(T.hint, { mb: IMAGE_MB })}</p>
            {error && <p role="alert" className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-red-500"><FiAlertCircle size={12} aria-hidden="true" /> {error}</p>}
          </section>
        </div>

        <div className="pg-gray pg-line flex flex-shrink-0 gap-2.5 border-t-2 px-5 py-4">
          <button type="button" onClick={close} disabled={uploading} className="pg-btn flex-1 h-10 text-xs uppercase">{T.cancel}</button>
          <button type="submit" disabled={uploading || files.length === 0} className="pg-btn pg-btn-a flex-1 h-10 text-xs uppercase">
            {uploading ? T.uploading : T.upload}
          </button>
        </div>
      </form>
    </Overlay>
  );
});

const ModalFallback = memo(({ label }) => (
  <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4" role="status" aria-label={label}>
    <div className="absolute inset-0 bg-black/60" />
    <div className="pg-spin relative w-10 h-10" />
  </div>
));

const Products = () => {
  const darkMode = useDarkMode();
  const loc = useShopLocale();
  const { language, L, fm, dir, font } = loc;
  const t = L.products;
  const tt = L.table;
  const nf = fm.number;

  const rowLoc = useMemo(() => ({ L, fm, language }), [L, fm, language]);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [conditionFilter, setConditionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [showFilterPanel, setShowFilterPanel] = useState(false);

  const [newProduct, setNewProduct] = useState(NEW_PRODUCT);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stockId, setStockId] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [imagesId, setImagesId] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());

  const productsRef = useRef(products);
  const inflight = useRef(new Set());
  const savingRef = useRef(false);
  const abortRef = useRef(null);
  const categoriesAbortRef = useRef(null);
  const editAbortRef = useRef(null);
  const tRef = useRef(t);
  const ttRef = useRef(tt);
  useEffect(() => { productsRef.current = products; }, [products]);
  useEffect(() => { tRef.current = t; ttRef.current = tt; }, [t, tt]);
  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);

  const term = useDeferredValue(search).trim().toLowerCase();

  const fetchProducts = useCallback(async ({ silent = false } = {}) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (!silent) setLoading(true);
    try {
      const [res, inv] = await Promise.all([
        api.get('/api/shops/products', { params: { page: 0, size: 500 }, signal: controller.signal }),
        api.get(INVENTORY_PATH, { params: { query: '', page: 0, size: 500 }, signal: controller.signal }).catch(() => null),
      ]);
      const main = rowsOf(res.data).map(normalize);
      const known = new Set(main.map((p) => String(p.id)));
      const extra = inv
        ? rowsOf(inv.data)
          .filter((i) => i && typeof i === 'object' && (i.id ?? i.productId ?? i._id) != null && !isDeletedFlag(i.deleted))
          .map(fromInventory)
          .filter((i) => !known.has(String(i.id)))
          .map(normalize)
        : EMPTY_LIST;
      if (!controller.signal.aborted) { setProducts([...main, ...extra]); setLastUpdated(new Date()); }
    } catch (err) {
      if (!controller.signal.aborted && !silent) toast({ icon: 'error', title: tRef.current.toasts.loadFail, text: errText(err) });
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    categoriesAbortRef.current?.abort();
    const controller = new AbortController();
    categoriesAbortRef.current = controller;
    try {
      const res = await api.get('/api/categories', { signal: controller.signal });
      if (!controller.signal.aborted) setCategories(Array.isArray(res.data) ? res.data : res.data?.content || []);
    } catch {}
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    return () => {
      abortRef.current?.abort();
      categoriesAbortRef.current?.abort();
      editAbortRef.current?.abort();
    };
  }, [fetchProducts, fetchCategories]);

  const setBusy = useCallback(() => setBusyIds(new Set(inflight.current)), []);

  const addProduct = useCallback(async () => {
    if (savingRef.current) return;
    const x = tRef.current;
    const problem = validateProduct(newProduct, categories);
    if (problem) { toast({ icon: 'error', title: x.toasts.invalidData, text: problem }); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      await api.post('/api/shops/products/v2', toProductFormData(newProduct), UPLOAD_CONFIG);
      toast({ icon: 'success', title: x.toasts.added });
      setShowAddModal(false);
      setNewProduct(NEW_PRODUCT);
      fetchProducts({ silent: true });
    } catch (err) {
      toast({ icon: 'error', title: x.toasts.addFail, text: uploadErrText(err, x.upload) });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [newProduct, categories, fetchProducts]);

  const updateProduct = useCallback(async () => {
    if (savingRef.current || !editingProduct) return;
    const x = tRef.current;
    const id = editingProduct.id;
    if (!isSafeId(id)) { toast({ icon: 'error', title: x.toasts.invalidId }); return; }
    const problem = validateProduct(editingProduct, categories);
    if (problem) { toast({ icon: 'error', title: x.toasts.invalidData, text: problem }); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      await api.put(`/api/shops/products/${encodeURIComponent(id)}`, toProductFormData(editingProduct), UPLOAD_CONFIG);
      toast({ icon: 'success', title: x.toasts.updated });
      setEditingProduct(null);
      fetchProducts({ silent: true });
    } catch (err) {
      toast({ icon: 'error', title: x.toasts.updateFail, text: uploadErrText(err, x.upload) });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [editingProduct, categories, fetchProducts]);

  const updateStock = useCallback(async (id, next) => {
    if (!isSafeId(id) || inflight.current.has(id)) return;
    const x = tRef.current;
    const old = productsRef.current.find((p) => p.id === id)?.stock;
    inflight.current.add(id);
    setBusy();
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: next } : p)));
    setStockId(null);
    try {
      await api.patch(`/api/shops/products/${encodeURIComponent(id)}/stock`, { newStock: next });
      toast({ icon: 'success', title: x.toasts.stockUpdated });
    } catch (err) {
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: old ?? p.stock } : p)));
      toast({ icon: 'error', title: x.toasts.stockFail, text: errText(err) });
    } finally {
      inflight.current.delete(id);
      setBusy();
    }
  }, [setBusy]);

  const deleteProduct = useCallback(async (product) => {
    const { id } = product;
    if (!isSafeId(id) || inflight.current.has(id)) return;
    const x = tRef.current;
    let isConfirmed = false;
    try {
      ({ isConfirmed } = await confirmDialog({
        title: x.confirmDelete.title,
        text: x.confirmDelete.text,
        icon: 'warning',
        confirmButtonText: x.confirmDelete.yes,
        cancelButtonText: ttRef.current.cancel,
        confirmButtonColor: '#ef4444',
      }));
    } catch {
      toast({ icon: 'error', title: x.toasts.confirmFail, text: x.toasts.confirmFailText });
      return;
    }
    if (!isConfirmed) return;

    inflight.current.add(id);
    setBusy();
    setProducts((prev) => prev.filter((p) => p.id !== id));
    try {
      await api.delete(`/api/shops/products/${encodeURIComponent(id)}`);
      toast({ icon: 'success', title: x.toasts.deleted });
    } catch (err) {
      setProducts((prev) => (prev.some((p) => p.id === id) ? prev : [product, ...prev]));
      toast({ icon: 'error', title: x.toasts.deleteFail, text: errText(err) });
    } finally {
      inflight.current.delete(id);
      setBusy();
    }
  }, [setBusy]);

  const index = useMemo(() => products.map((p) => ({
    p,
    text: [p.name, p.categoryName, p.description, ...p.specifications].filter(Boolean).join(' ').toLowerCase(),
  })), [products]);

  const counts = useMemo(() => {
    const c = { all: products.length, inStock: 0 };
    for (const p of products) { c[p.condition] = (c[p.condition] || 0) + 1; if (p.stock > 0) c.inStock += 1; }
    return c;
  }, [products]);

  const shopLogo = useMemo(() => {
    for (const p of products) if (p.shopLogo) return p.shopLogo;
    return '';
  }, [products]);

  const filtered = useMemo(() => {
    const collator = getCollator(L.locale);
    const list = index.filter(({ p, text }) => (
      (conditionFilter === 'all' || p.condition === conditionFilter)
      && (categoryFilter === 'all' || String(p.categoryId) === categoryFilter)
      && (stockFilter === 'all'
        || (stockFilter === 'in' && p.stock > 0)
        || (stockFilter === 'low' && p.stock > 0 && p.stock <= LOW_STOCK)
        || (stockFilter === 'out' && p.stock <= 0))
      && (!term || text.includes(term))
    )).map((e) => e.p);
    list.sort((a, b) => {
      if (sortBy === 'highest_price') return b.finalPrice - a.finalPrice;
      if (sortBy === 'lowest_price') return a.finalPrice - b.finalPrice;
      if (sortBy === 'highest_stock') return b.stock - a.stock;
      if (sortBy === 'lowest_stock') return a.stock - b.stock;
      return collator.compare(String(a.name || ''), String(b.name || ''));
    });
    return list;
  }, [index, conditionFilter, categoryFilter, stockFilter, term, sortBy, L.locale]);

  useEffect(() => { setCurrentPage(1); }, [conditionFilter, categoryFilter, stockFilter, term, sortBy, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page, rowsPerPage]);
  const detailTried = useRef(new Set());
  useEffect(() => {
    const missing = paginated
      .filter((p) => !p.image && isSafeId(p.id) && !detailTried.current.has(String(p.id)))
      .slice(0, 12);
    if (!missing.length) return undefined;
    const controller = new AbortController();
    const found = new Map();
    let next = 0;
    const worker = async () => {
      while (next < missing.length && !controller.signal.aborted) {
        const p = missing[next];
        next += 1;
        const key = String(p.id);
        detailTried.current.add(key);
        try {
          const res = await api.get(`/api/products/${encodeURIComponent(p.id)}`, { signal: controller.signal });
          const cover = pickCover(res.data);
          if (cover) found.set(p.id, cover);
        } catch {
          if (controller.signal.aborted) detailTried.current.delete(key);
        }
      }
    };
    (async () => {
      await Promise.all([worker(), worker(), worker()]);
      if (!controller.signal.aborted && found.size) {
        setProducts((prev) => prev.map((p) => (!p.image && found.has(p.id) ? { ...p, image: found.get(p.id) } : p)));
      }
    })();
    return () => controller.abort();
  }, [paginated]);

  const skeletonRows = useMemo(() => Array.from({ length: Math.min(rowsPerPage, 8) }, (_, i) => i), [rowsPerPage]);

  const pageSrcs = useMemo(() => paginated.map((p) => resolveImageSrc(p.image)), [paginated]);
  usePreconnect(pageSrcs);

  const statCards = useMemo(() => [
    { label: t.stats.total.label, value: nf.format(counts.all), description: t.stats.total.desc, icon: FiPackage, tone: 'sky' },
    { label: t.stats.inStock.label, value: nf.format(counts.inStock), description: t.stats.inStock.desc, icon: FiCheckCircle, tone: 'em' },
    { label: t.stats.fresh.label, value: nf.format(counts.NEW || 0), description: t.stats.fresh.desc, icon: FiTag, tone: 'vi' },
    { label: t.stats.used.label, value: nf.format((counts.USED || 0) + (counts.REFURBISHED || 0)), description: t.stats.used.desc, icon: FiRefreshCw, tone: 'am' },
  ], [counts, t, nf]);

  const categoryOptions = useMemo(() => [
    { value: 'all', label: t.allCategories },
    ...categories.map((c) => ({ value: String(c.id), label: String(c.name ?? '').slice(0, 40) })),
  ], [categories, t]);

  const sortOptions = useMemo(() => SORT_KEYS.map((k) => ({ value: k, label: t.sort[k] })), [t]);
  const stockOptions = useMemo(
    () => STOCK_FILTER_KEYS.map((k) => ({ value: k, label: tpl(t.stockFilters[k], { n: nf.format(LOW_STOCK) }) })),
    [t, nf],
  );

  const filterGroups = useMemo(() => [
    [t.groups.sort, sortOptions, sortBy, setSortBy],
    [t.groups.stock, stockOptions, stockFilter, setStockFilter],
    ...(categories.length ? [[t.groups.category, categoryOptions, categoryFilter, setCategoryFilter]] : []),
  ], [t, sortOptions, stockOptions, sortBy, stockFilter, categoryFilter, categories.length, categoryOptions]);

  const stockProduct = useMemo(() => (stockId == null ? null : products.find((p) => p.id === stockId) || null), [products, stockId]);
  const imagesProduct = useMemo(() => (imagesId == null ? null : products.find((p) => p.id === imagesId) || null), [products, imagesId]);
  const previewProduct = useMemo(() => (previewId == null ? null : products.find((p) => p.id === previewId) || null), [products, previewId]);

  const handleEdit = useCallback(async (p) => {
    editAbortRef.current?.abort();
    const controller = new AbortController();
    editAbortRef.current = controller;
    let images = EMPTY_LIST;
    if (isSafeId(p.id)) {
      try {
        const res = await api.get(`/api/products/${encodeURIComponent(p.id)}`, { signal: controller.signal });
        images = galleryOf(res.data, p.image);
      } catch {}
    }
    if (controller.signal.aborted) return;
    setEditingProduct({
      id: p.id,
      name: p.name || '',
      description: p.description || '',
      price: String(p.price ?? ''),
      categoryId: p.categoryId != null ? String(p.categoryId) : '',
      stockQuantity: String(p.stock ?? ''),
      condition: p.condition || 'NEW',
      image: p.image || null,
      imageUrl: '',
      images,
      specifications: specsToText(p.specifications),
      discountType: p.discountType || DEFAULT_DISCOUNT_TYPE,
      discountValue: p.discountValue > 0 ? String(p.discountValue) : '',
    });
  }, []);
  const handleStock = useCallback((p) => setStockId(p.id), []);
  const handlePreview = useCallback((p) => setPreviewId(p.id), []);
  const handleImages = useCallback((p) => setImagesId(p.id), []);
  const closeImages = useCallback(() => setImagesId(null), []);
  const refreshSilently = useCallback(() => fetchProducts({ silent: true }), [fetchProducts]);
  const handleAddChange = useCallback((f, v) => setNewProduct((prev) => ({ ...prev, [f]: v })), []);
  const handleEditChange = useCallback((f, v) => setEditingProduct((prev) => (prev ? { ...prev, [f]: v } : prev)), []);
  const openAdd = useCallback(() => setShowAddModal(true), []);
  const closeAdd = useCallback(() => { if (!savingRef.current) { setShowAddModal(false); setNewProduct(NEW_PRODUCT); } }, []);
  const closeEdit = useCallback(() => {
    if (savingRef.current) return;
    editAbortRef.current?.abort();
    setEditingProduct(null);
  }, []);
  const closeStock = useCallback(() => setStockId(null), []);
  const closePreview = useCallback(() => setPreviewId(null), []);
  const openFilter = useCallback(() => setShowFilterPanel(true), []);
  const closeFilter = useCallback(() => setShowFilterPanel(false), []);
  const resetFilters = useCallback(() => { setStockFilter('all'); setCategoryFilter('all'); setSortBy('name'); }, []);
  const refresh = useCallback(() => fetchProducts(), [fetchProducts]);
  const clearSearch = useCallback(() => setSearch(''), []);
  const handleSearch = useCallback((e) => setSearch(sanitizeSearch(e.target.value)), []);
  const submitStock = useCallback((n) => { if (stockId != null) updateStock(stockId, n); }, [updateStock, stockId]);
  const togglePriceSort = useCallback(() => setSortBy((s) => (s === 'highest_price' ? 'lowest_price' : 'highest_price')), []);
  const toggleStockSort = useCallback(() => setSortBy((s) => (s === 'highest_stock' ? 'lowest_stock' : 'highest_stock')), []);

  const activeFilterCount = (stockFilter !== 'all') + (categoryFilter !== 'all') + (sortBy !== 'name');
  const from = filtered.length ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, filtered.length);

  return (
    <div dir={dir} lang={language} style={font} className="pg min-h-screen py-6 lg:ps-52 mt-16 text-start overflow-x-hidden">
      {STYLE_EL}
      <Toaster darkMode={darkMode} />

      <div key={language} className="pg-fade max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <header className="flex min-w-0 items-center gap-4 px-0.5">
            {shopLogo && <ShopLogo raw={shopLogo} alt="" className="h-16 w-16" iconSize={24} />}
            <div className="min-w-0">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.15]">{t.title[0]}{t.title[1]}</h1>
              <p className="pg-muted mt-2 text-sm font-medium">{t.subtitle}</p>
            </div>
          </header>
          <div className="flex flex-wrap items-center gap-2.5">
            {lastUpdated && <p className="pg-muted hidden sm:block text-[11px] font-bold">{tpl(tt.lastUpdated, { t: fmt(fm.time, lastUpdated) })}</p>}
            <button type="button" onClick={refresh} aria-label={tt.refresh} title={tt.refresh} className="pg-btn h-10 px-3 text-xs uppercase">
              <FiRefreshCw size={14} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" /> {tt.refresh}
            </button>
            <button type="button" onClick={openAdd} className="pg-btn pg-btn-a h-10 px-3 text-xs uppercase">
              <FiPlus size={14} aria-hidden="true" /> {t.add}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
          {statCards.map((s) => <StatCard key={s.label} {...s} />)}
        </div>

        <section className="pg-card overflow-hidden">
          <div className="pg-line p-3 sm:p-4 flex flex-wrap items-center gap-2.5 border-b-2">
            <div className="pg-field flex h-10 min-w-[220px] flex-1 items-center gap-2 px-3">
              <FiSearch size={16} className="flex-shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={search}
                maxLength={SEARCH_MAX}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                aria-label={t.searchAria}
                placeholder={t.searchPlaceholder}
                onChange={handleSearch}
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:font-medium placeholder:opacity-60 [&::-webkit-search-cancel-button]:hidden"
              />
              {search && (
                <button type="button" aria-label={t.clearSearch} onClick={clearSearch} className="pg-link flex-shrink-0"><FiX size={14} aria-hidden="true" /></button>
              )}
            </div>
            <RowsSelect value={rowsPerPage} onChange={setRowsPerPage} label={tt.rows} formatNumber={nf.format} />
            <button type="button" onClick={openFilter} className="pg-btn relative h-10 px-3 text-xs uppercase">
              <FiFilter size={14} aria-hidden="true" /> {tt.filter}
              {activeFilterCount > 0 && (
                <span className="pg-line absolute -top-2 -end-2 w-5 h-5 border-2 bg-[var(--pg-btn)] text-[var(--pg-on)] text-[10px] font-extrabold grid place-items-center">{nf.format(activeFilterCount)}</span>
              )}
            </button>
          </div>

          <div role="tablist" aria-label={t.conditionsAria} className="pg-line pg-scroll flex gap-2 overflow-x-auto px-3 sm:px-4 py-3 border-b-2">
            {TABS.map((s) => (
              <button key={s} type="button" role="tab" aria-selected={conditionFilter === s} onClick={() => setConditionFilter(s)} className="pg-btn flex-shrink-0 h-9 px-3 text-xs uppercase">
                {t.conditions[s] || s}
                <span className="tabular-nums opacity-80">{nf.format(counts[s] || 0)}</span>
              </button>
            ))}
          </div>

          <div className="overflow-auto max-h-[68vh] pg-scroll" aria-busy={loading}>
            <table className="w-full min-w-[880px] text-start border-separate border-spacing-0">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th scope="col" className="pg-th">{t.columns.product}</th>
                  <th scope="col" className="pg-th">{t.columns.condition}</th>
                  <SortTh label={t.columns.price} active={sortBy.endsWith('_price')} dir={sortBy === 'lowest_price' ? 'asc' : 'desc'} onClick={togglePriceSort} />
                  <SortTh label={t.columns.stock} active={sortBy.endsWith('_stock')} dir={sortBy === 'lowest_stock' ? 'asc' : 'desc'} onClick={toggleStockSort} />
                  <th scope="col" className="pg-th">{t.columns.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading && products.length === 0 ? (
                  skeletonRows.map((i) => (
                    <tr key={i} className="animate-pulse motion-reduce:animate-none">
                      {SKELETON_COLS.map((j) => <td key={j} className="pg-td px-3 py-4"><div className="pg-gray h-3.5 w-full" /></td>)}
                    </tr>
                  ))
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-14">
                      <Empty title={term ? t.empty.noResults : t.empty.none} subtitle={term ? t.empty.noResultsSub : t.empty.noneSub} />
                    </td>
                  </tr>
                ) : (
                  paginated.map((p) => (
                    <ProductRow
                      key={p.id}
                      product={p}
                      busy={busyIds.has(p.id)}
                      loc={rowLoc}
                      onEdit={handleEdit}
                      onDelete={deleteProduct}
                      onStock={handleStock}
                      onPreview={handlePreview}
                      onImages={handleImages}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filtered.length > 0 && (
            <div className="pg-gray pg-line px-4 py-3 border-t-2 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="pg-muted text-xs font-bold">
                {renderTpl(t.showing, {
                  range: <b className="tabular-nums">{nf.format(from)}–{nf.format(to)}</b>,
                  total: <b className="tabular-nums">{nf.format(filtered.length)}</b>,
                })}
              </p>
              {totalPages > 1 && <Pagination page={page} total={totalPages} onChange={setCurrentPage} labels={tt} formatNumber={nf.format} />}
            </div>
          )}
        </section>

        <p className="pg-muted flex items-center gap-1.5 text-[11px] font-bold">
          <FiAlertCircle size={12} aria-hidden="true" /> {t.lowNote}
        </p>
      </div>

      <Suspense fallback={<ModalFallback label={tt.loadingAria} />}>
        {showAddModal && (
          <ProductModal mode="add" data={newProduct} categories={categories} busy={saving} onChange={handleAddChange} onSubmit={addProduct} onClose={closeAdd} />
        )}
        {editingProduct && (
          <ProductModal mode="edit" data={editingProduct} categories={categories} busy={saving} onChange={handleEditChange} onSubmit={updateProduct} onClose={closeEdit} />
        )}
      </Suspense>

      {showFilterPanel && (
        <FilterPanel title={t.filterTitle} note={t.filterNote} groups={filterGroups} labels={tt} onReset={resetFilters} onClose={closeFilter} />
      )}

      {stockProduct && (
        <StockModal key={stockProduct.id} product={stockProduct} busy={busyIds.has(stockProduct.id)} loc={rowLoc} onClose={closeStock} onSubmit={submitStock} />
      )}

      {previewProduct && (
        <ImagePreview key={previewProduct.id} product={previewProduct} closeLabel={tt.close || 'Close'} onClose={closePreview} />
      )}

      {imagesProduct && (
        <ImagesModal key={imagesProduct.id} product={imagesProduct} loc={rowLoc} onClose={closeImages} onUploaded={refreshSilently} />
      )}
    </div>
  );
};

export default memo(Products);