import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/api';

export const CONDITIONS = ['NEW', 'USED', 'REFURBISHED'];
export const CONDITION_LABELS = { NEW: 'جديد', USED: 'مستعمل', REFURBISHED: 'مجدّد', all: 'الكل' };

export const EMPTY_PRODUCT = {
  name: '', description: '', price: '', categoryId: '', stockQuantity: '', condition: 'NEW', image: null, imageUrl: '', images: [],
};

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PRICE_MAX = 10_000_000;
export const STOCK_MAX = 1_000_000;
export const MAX_GALLERY_IMAGES = 8;
export const IMAGE_URL_MAX = 500;
export const RESOLVE_URL_MAX = 2048;
export const GALLERY_FIELD = 'images';
export const KEEP_FIELD = 'keepImages';

export const UPLOADS_BASE = '';

export const SAFE_IMG_PROPS = Object.freeze({
  loading: 'lazy',
  decoding: 'async',
  referrerPolicy: 'no-referrer',
});

export const IMAGE_FALLBACK =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">' +
      '<rect width="600" height="600" fill="#f3f4f6"/>' +
      '<path d="M170 410l90-120 70 90 50-60 80 90H170z" fill="#d1d5db"/>' +
      '<circle cx="400" cy="220" r="34" fill="#d1d5db"/></svg>'
  );

export const onImageError = (e) => {
  const img = e.currentTarget;
  img.onerror = null;
  img.src = IMAGE_FALLBACK;
};

const IS_PROD = process.env.NODE_ENV === 'production';
const MEDIA_BASE = (process.env.REACT_APP_MEDIA_URL || '').trim().replace(/\/+$/, '');

const BASE_BUCKET = (() => {
  if (!MEDIA_BASE) return '';
  try {
    return new URL(MEDIA_BASE).pathname.split('/').filter(Boolean).pop()?.toLowerCase() || '';
  } catch {
    return '';
  }
})();

const LOGO_BASE = (process.env.REACT_APP_LOGO_URL || '').trim().replace(/\/+$/, '');
const LOGO_BUCKET = (process.env.REACT_APP_LOGO_BUCKET || '').trim().toLowerCase();
const LOGO_DIRS = ['shops', 'logos', 'shop-logos'];

const BUCKET_NAME = (process.env.REACT_APP_MEDIA_BUCKET || BASE_BUCKET || 'product-images').trim().toLowerCase();
const SHOPS_DIR = 'shops';

let cachedOrigin = null;
const serverOrigin = () => {
  if (cachedOrigin !== null) return cachedOrigin;
  if (UPLOADS_BASE) {
    cachedOrigin = UPLOADS_BASE.replace(/\/+$/, '');
    return cachedOrigin;
  }
  try {
    cachedOrigin = new URL(api.defaults?.baseURL || '', window.location.origin).origin;
  } catch {
    cachedOrigin = window.location.origin;
  }
  return cachedOrigin;
};

let trustedCache = null;
const trustedOrigins = () => {
  if (trustedCache) return trustedCache;
  const set = new Set();
  for (const base of [MEDIA_BASE, serverOrigin()]) {
    if (!base) continue;
    try {
      set.add(new URL(base, window.location.origin).origin);
    } catch {}
  }
  trustedCache = set;
  return set;
};

const BLOB_URL = /^blob:/i;
const DATA_IMAGE = /^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=]+$/i;
const HTTP_URL = /^https?:\/\//i;
const HTTP_ONLY = /^http:\/\//i;
const LOCAL_HOST = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i;
const ANY_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const UNSAFE_CHARS = /[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/;
const UNSAFE_KEY_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff\\]/;
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const RESERVED_NAME = /^(localhost|0\.0\.0\.0)$|\.(localhost|local|internal|lan|home|corp|intranet)$/i;
const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;
const SAFE_QUERY = /^\?[\w=&%.\-~]{0,200}$/;

const NO_SOURCES = Object.freeze([]);
const SRC_CACHE = new Map();
const SRC_CACHE_MAX = 800;

const upgradeScheme = (u) => {
  if (typeof window === 'undefined' || window.location.protocol !== 'https:') return u;
  if (!HTTP_ONLY.test(u) || LOCAL_HOST.test(u)) return u;
  return `https://${u.slice(7)}`;
};

const isPrivateIPv4 = (host) => {
  const m = IPV4.exec(host);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (m.slice(1).some((n) => Number(n) > 255)) return true;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
};

const isAllowedHost = (hostname) => {
  const host = hostname.toLowerCase();
  if (!host || host.length > 253) return false;
  if (!IS_PROD) return true;
  if (host.startsWith('[')) return false;
  if (!host.includes('.') || RESERVED_NAME.test(host) || isPrivateIPv4(host)) return false;
  if (/^\d+$/.test(host.replace(/\./g, '')) && !IPV4.test(host)) return false;
  if (/^0x/i.test(host)) return false;
  return true;
};

const parseRemoteImageUrl = (raw, max = IMAGE_URL_MAX) => {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().replace(/ /g, '%20');
  if (!s || s.length > max || UNSAFE_CHARS.test(s) || !HTTP_URL.test(s)) return null;
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (trustedOrigins().has(u.origin)) return u;
  if (!isAllowedHost(u.hostname)) return null;
  return u;
};

const normalizeRemoteUrl = (raw, max = IMAGE_URL_MAX) => {
  const u = parseRemoteImageUrl(raw, max);
  if (!u) return '';
  u.hash = '';
  return trustedOrigins().has(u.origin) ? u.href : upgradeScheme(u.href);
};

export const isDirectImageUrl = (value) => {
  const u = parseRemoteImageUrl(String(value ?? ''));
  if (!u) return false;
  return u.protocol === 'https:' || !IS_PROD || trustedOrigins().has(u.origin);
};

export const normalizeImageUrl = (value) => (isDirectImageUrl(value) ? normalizeRemoteUrl(String(value)) : '');

const stripBucket = (parts, bucket) => (
  bucket && parts.length > 1 && parts[0].toLowerCase() === bucket ? parts.slice(1) : parts
);

const relativeCandidates = (input) => {
  const cut = input.search(/[?#]/);
  const path = cut === -1 ? input : input.slice(0, cut);
  const rawQuery = cut !== -1 && input[cut] === '?' ? input.slice(cut).split('#')[0] : '';
  const query = SAFE_QUERY.test(rawQuery) ? rawQuery : '';

  const parts = path.split('/').filter((p) => p && p !== '.');
  if (!parts.length || parts.includes('..')) return NO_SOURCES;
  const enc = (list) => list.map(encodeURIComponent).join('/');
  const out = [];

  const lower = parts.map((p) => p.toLowerCase());
  const legacy = lower.includes('uploads');
  const key = stripBucket(stripBucket(parts, BUCKET_NAME), BASE_BUCKET);
  const variants = parts.length === 1 && !legacy ? [[SHOPS_DIR, ...key], key] : [key];
  const origin = serverOrigin();
  const pageOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  for (const k of variants) {
    if (MEDIA_BASE) out.push(`${MEDIA_BASE}/${enc(BASE_BUCKET || legacy ? k : [BUCKET_NAME, ...k])}${query}`);
    if (!legacy) {
      out.push(`${origin}/${enc([BUCKET_NAME, ...k])}${query}`);
      if (pageOrigin && pageOrigin !== origin) out.push(`${pageOrigin}/${enc([BUCKET_NAME, ...k])}${query}`);
    }
  }

  const at = lower.lastIndexOf('uploads');
  const rel = at >= 0 ? ['uploads', ...parts.slice(at + 1)] : ['uploads', ...parts];
  out.push(`${origin}/${enc(rel)}${query}`);

  return Object.freeze([...new Set(out)]);
};

const derivedFromUrl = (u, strict) => {
  if (u.search) return NO_SOURCES;
  let path;
  try {
    path = decodeURIComponent(u.pathname);
  } catch {
    return NO_SOURCES;
  }
  if (UNSAFE_KEY_CHARS.test(path)) return NO_SOURCES;
  if (strict) {
    const segs = path.toLowerCase().split('/');
    if (!segs.includes(BUCKET_NAME) && !segs.includes('uploads')) return NO_SOURCES;
  }
  return relativeCandidates(path);
};

const PLACEHOLDER_HOST = /(^|\.)loremflickr\.com$/i;

const placeholderFallbacks = (direct) => {
  let u;
  try {
    u = new URL(direct);
  } catch {
    return NO_SOURCES;
  }
  if (!PLACEHOLDER_HOST.test(u.hostname)) return NO_SOURCES;
  const seg = u.pathname.split('/').filter(Boolean);
  const size = (v) => Math.min(1200, Math.max(50, parseInt(v, 10) || 600));
  const seed = `${seg.slice(2).join('-')}-${u.searchParams.get('lock') || ''}`.replace(/[^a-z0-9-]/gi, '').slice(0, 60) || 'product';
  const retry = new URL(direct);
  retry.searchParams.set('_r', '1');
  return [retry.href, `https://picsum.photos/seed/${seed}/${size(seg[0])}/${size(seg[1])}`];
};

const buildSources = (s) => {
  if (HTTP_URL.test(s)) {
    const direct = normalizeRemoteUrl(s, RESOLVE_URL_MAX);
    let u = null;
    try {
      u = new URL(s);
    } catch {
      u = null;
    }
    const derived = u ? derivedFromUrl(u, !!direct) : NO_SOURCES;
    const fallbacks = direct ? placeholderFallbacks(direct) : NO_SOURCES;
    return Object.freeze([...new Set([direct, ...fallbacks, ...derived].filter(Boolean))]);
  }
  if (ANY_SCHEME.test(s) || s.startsWith('//') || UNSAFE_KEY_CHARS.test(s)) return NO_SOURCES;
  return relativeCandidates(s);
};

export const resolveImageSources = (raw) => {
  if (!raw || typeof raw !== 'string') return NO_SOURCES;
  const s = raw.trim().replace(/\\/g, '/');
  if (!s || s.length > RESOLVE_URL_MAX) return NO_SOURCES;
  if (BLOB_URL.test(s) || DATA_IMAGE.test(s)) return Object.freeze([s]);
  const hit = SRC_CACHE.get(s);
  if (hit !== undefined) return hit;
  const out = buildSources(s);
  if (out.length) {
    if (SRC_CACHE.size >= SRC_CACHE_MAX) SRC_CACHE.delete(SRC_CACHE.keys().next().value);
    SRC_CACHE.set(s, out);
  }
  return out;
};

export const resolveImageSrc = (raw) => resolveImageSources(raw)[0] || '';

const LOGO_OK = new Map();

const logoCandidates = (name) => {
  const enc = encodeURIComponent(name);
  const dirs = [...new Set([LOGO_BUCKET, ...LOGO_DIRS].filter(Boolean))];
  const origin = serverOrigin();
  const out = [];

  if (LOGO_BASE) out.push(`${LOGO_BASE}/${enc}`);

  if (MEDIA_BASE) {
    if (BASE_BUCKET) {
      for (const d of dirs) out.push(`${MEDIA_BASE}/${d}/${enc}`);
      out.push(`${MEDIA_BASE}/${enc}`);
      const root = MEDIA_BASE.slice(0, MEDIA_BASE.lastIndexOf('/'));
      if (root) for (const d of dirs) out.push(`${root}/${d}/${enc}`);
    } else {
      for (const d of dirs) out.push(`${MEDIA_BASE}/${BUCKET_NAME}/${d}/${enc}`);
      out.push(`${MEDIA_BASE}/${BUCKET_NAME}/${enc}`);
      for (const d of dirs) out.push(`${MEDIA_BASE}/${d}/${enc}`);
    }
  }

  for (const d of dirs) out.push(`${origin}/${BUCKET_NAME}/${d}/${enc}`);
  out.push(`${origin}/${BUCKET_NAME}/${enc}`);
  for (const d of dirs) out.push(`${origin}/uploads/${d}/${enc}`);
  out.push(`${origin}/uploads/${enc}`);

  return [...new Set(out)];
};

export const resolveLogoSources = (raw) => {
  if (!raw || typeof raw !== 'string') return NO_SOURCES;
  const s = raw.trim().replace(/\\/g, '/');
  if (!s || s.length > RESOLVE_URL_MAX) return NO_SOURCES;
  if (BLOB_URL.test(s) || DATA_IMAGE.test(s)) return Object.freeze([s]);
  const bare = !s.includes('/') && !ANY_SCHEME.test(s) && !UNSAFE_KEY_CHARS.test(s) && s !== '.' && s !== '..';
  const base = bare ? logoCandidates(s) : resolveImageSources(s);
  const hit = LOGO_OK.get(s);
  if (!hit || !base.includes(hit)) return Object.freeze([...base]);
  return Object.freeze([hit, ...base.filter((x) => x !== hit)]);
};

export const rememberLogoSource = (raw, src) => {
  if (typeof raw !== 'string' || !src) return;
  const s = raw.trim().replace(/\\/g, '/');
  if (!s || LOGO_OK.get(s) === src) return;
  if (LOGO_OK.size >= 100) LOGO_OK.delete(LOGO_OK.keys().next().value);
  LOGO_OK.set(s, src);
};

const useSourceCycle = (sources) => {
  const [state, setState] = useState({ sources, index: 0 });
  const index = state.sources === sources ? state.index : 0;

  const onError = useCallback(() => {
    setState((s) => ({ sources, index: (s.sources === sources ? s.index : 0) + 1 }));
  }, [sources]);

  return { src: sources[index] || '', failed: index >= sources.length, onError };
};

export const useResolvedImage = (raw) => {
  const sources = useMemo(() => resolveImageSources(raw), [raw]);
  return useSourceCycle(sources);
};

export const useResolvedLogo = (raw) => {
  const sources = useMemo(() => resolveLogoSources(raw), [raw]);
  const { src, failed, onError } = useSourceCycle(sources);
  const onLoad = useCallback(() => rememberLogoSource(raw, src), [raw, src]);
  return { src, failed, onError, onLoad };
};

export const useImagePreview = ({ file = null, url = '', existing = '' } = {}) => {
  const [debouncedUrl, setDebouncedUrl] = useState('');
  const [blobSrc, setBlobSrc] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedUrl(String(url || '')), 350);
    return () => clearTimeout(t);
  }, [url]);

  useEffect(() => {
    if (!(file instanceof File)) {
      setBlobSrc('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setBlobSrc(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return useMemo(
    () => blobSrc || normalizeImageUrl(debouncedUrl) || resolveImageSrc(existing) || '',
    [blobSrc, debouncedUrl, existing]
  );
};

export const rawImageOf = (p) => p?.imageUrl ?? p?.imagePath ?? p?.image ?? p?.imageName ?? p?.imageFileName ?? '';

export const rawLogoOf = (shop) => {
  for (const v of [shop?.logoUrl, shop?.logo, shop?.logoPath, shop?.logoName, shop?.logoFileName]) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
};

export const rawShopLogoOf = (p) => {
  const nested = rawLogoOf(p?.shop) || rawLogoOf(p?.seller);
  if (nested) return nested;
  for (const v of [p?.shopLogoUrl, p?.shopLogo, p?.shopLogoPath, p?.shopLogoName, p?.shopLogoFileName]) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
};

const startsWith = (bytes, sig, offset = 0) => sig.every((b, i) => bytes[offset + i] === b);

export const validateImageFile = async (file) => {
  if (!(file instanceof File)) return 'ملف الصورة غير صالح';
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'الصيغ المسموحة: JPG أو PNG أو WEBP';
  if (!IMAGE_EXT.test(file.name)) return 'امتداد الملف غير مدعوم';
  if (file.size === 0) return 'الملف فارغ';
  if (file.size > IMAGE_MAX_BYTES) return `حجم الصورة يجب ألا يتجاوز ${IMAGE_MAX_BYTES / 1024 / 1024} ميجابايت`;
  try {
    const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const jpeg = startsWith(b, [0xff, 0xd8, 0xff]);
    const png = startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webp = startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8);
    if (!(jpeg || png || webp)) return 'محتوى الملف ليس صورة صالحة';
  } catch {
    return 'تعذر قراءة الملف';
  }
  return null;
};

const validateGallery = (images) => {
  if (images == null) return null;
  if (!Array.isArray(images)) return 'قائمة الصور غير صالحة';
  if (images.length > MAX_GALLERY_IMAGES) return `الحد الأقصى ${MAX_GALLERY_IMAGES} صور إضافية`;
  for (const item of images) {
    if (item instanceof File) {
      if (!ALLOWED_IMAGE_TYPES.includes(item.type)) return 'الصيغ المسموحة: JPG أو PNG أو WEBP';
      if (!IMAGE_EXT.test(item.name)) return 'امتداد الملف غير مدعوم';
      if (item.size === 0) return 'الملف فارغ';
      if (item.size > IMAGE_MAX_BYTES) return 'حجم الصورة كبير جداً';
    }
  }
  return null;
};

export const validateProduct = (p, categories = []) => {
  const name = String(p.name ?? '').trim();
  const description = String(p.description ?? '').trim();
  const price = Number(p.price);
  const stock = Number(p.stockQuantity);
  const link = String(p.imageUrl ?? '').trim();
  const hasFile = p.image instanceof File;

  if (!name) return 'اسم المنتج مطلوب';
  if (name.length > 120) return 'اسم المنتج طويل جداً (الحد الأقصى ١٢٠ حرفاً)';
  if (!description) return 'وصف المنتج مطلوب';
  if (description.length > 2000) return 'الوصف طويل جداً (الحد الأقصى ٢٠٠٠ حرف)';
  if (p.price === '' || !Number.isFinite(price) || price <= 0 || price > PRICE_MAX) return 'أدخل سعراً صحيحاً أكبر من صفر';
  if (!p.categoryId) return 'يرجى اختيار فئة';
  if (categories.length && !categories.some((c) => String(c.id) === String(p.categoryId))) return 'الفئة المختارة غير صالحة';
  if (p.stockQuantity === '' || !Number.isInteger(stock) || stock < 0 || stock > STOCK_MAX) return 'أدخل كمية صحيحة (عدد صحيح من صفر فأكثر)';
  if (!CONDITIONS.includes(p.condition)) return 'حالة المنتج غير صالحة';

  if (!hasFile && link && !isDirectImageUrl(link)) {
    return IS_PROD
      ? 'رابط الصورة غير صالح (يجب أن يبدأ بـ https:// ويكون من موقع عام)'
      : 'رابط الصورة غير صالح (يجب أن يبدأ بـ http:// أو https://)';
  }
  if (!p.image && !link) return 'صورة المنتج مطلوبة (ارفع ملفاً أو ضع رابطاً)';
  if (hasFile) {
    if (!ALLOWED_IMAGE_TYPES.includes(p.image.type)) return 'الصيغ المسموحة: JPG أو PNG أو WEBP';
    if (!IMAGE_EXT.test(p.image.name)) return 'امتداد الملف غير مدعوم';
    if (p.image.size === 0) return 'الملف فارغ';
    if (p.image.size > IMAGE_MAX_BYTES) return 'حجم الصورة كبير جداً';
  }
  return validateGallery(p.images);
};

const keepValue = (item) => {
  const v = typeof item === 'string' ? item : item?.id ?? item?.url ?? item?.path ?? '';
  const s = String(v ?? '').trim();
  if (!s || s.length > RESOLVE_URL_MAX || UNSAFE_CHARS.test(s) || s.includes('..')) return '';
  return s;
};

export const buildFormData = (p) => {
  const fd = new FormData();
  fd.append('name', String(p.name).trim());
  fd.append('description', String(p.description).trim());
  fd.append('price', String(Math.round(Number(p.price) * 100) / 100));
  fd.append('categoryId', String(p.categoryId));
  fd.append('stockQuantity', String(parseInt(p.stockQuantity, 10)));
  fd.append('condition', p.condition);

  if (p.image instanceof File) {
    fd.append('image', p.image, p.image.name);
  } else {
    const link = normalizeImageUrl(p.imageUrl);
    if (link) fd.append('imageUrl', link);
  }

  const gallery = Array.isArray(p.images) ? p.images.slice(0, MAX_GALLERY_IMAGES) : [];
  const seen = new Set();
  for (const item of gallery) {
    if (item instanceof File) {
      fd.append(GALLERY_FIELD, item, item.name);
    } else {
      const v = keepValue(item);
      if (v && !seen.has(v)) {
        seen.add(v);
        fd.append(KEEP_FIELD, v);
      }
    }
  }
  return fd;
};