import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/api';

export const CONDITIONS = ['NEW', 'USED', 'REFURBISHED'];
export const CONDITION_LABELS = { NEW: 'جديد', USED: 'مستعمل', REFURBISHED: 'مجدّد', all: 'الكل' };

export const DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED_AMOUNT'];
export const DEFAULT_DISCOUNT_TYPE = DISCOUNT_TYPES[0];

export const EMPTY_PRODUCT = {
  name: '',
  description: '',
  price: '',
  categoryId: '',
  stockQuantity: '',
  condition: 'NEW',
  images: [],
  specifications: '',
  discountType: DEFAULT_DISCOUNT_TYPE,
  discountValue: '',
};

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PRICE_MAX = 10_000_000;
export const STOCK_MAX = 1_000_000;
export const MAX_GALLERY_IMAGES = 8;
export const MAX_PRODUCT_IMAGES = MAX_GALLERY_IMAGES;
export const IMAGE_URL_MAX = 1000;
export const RESOLVE_URL_MAX = 2048;
export const GALLERY_FIELD = 'images';
export const MAX_SPEC_LINES = 50;
export const MAX_SPEC_LENGTH = 200;
export const NAME_MAX = 120;
export const DESCRIPTION_MAX = 2000;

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

export const parseSpecs = (raw) => {
  const text = Array.isArray(raw) ? raw.join(',') : raw == null ? '' : String(raw);
  if (!text) return [];
  const seen = new Set();
  const out = [];
  for (const part of text.split(/[,،\r\n]+/)) {
    const s = part.trim();
    if (s && !seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  return out;
};

export const specsToText = (raw) => parseSpecs(raw).join(', ');

const DEFAULT_MEDIA_URL = '';
const DEFAULT_BUCKET = 'product-images';

const RAW_MEDIA = (process.env.REACT_APP_MEDIA_URL ?? DEFAULT_MEDIA_URL).trim().replace(/\/+$/, '');

const MEDIA_URL = (() => {
  if (!RAW_MEDIA) return null;
  try {
    const u = typeof window !== 'undefined' ? new URL(RAW_MEDIA, window.location.origin) : new URL(RAW_MEDIA);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null;
  } catch {
    return null;
  }
})();

const PARSED_SEGS = MEDIA_URL ? MEDIA_URL.pathname.split('/').filter(Boolean) : [];
const BUCKET_NAME = (process.env.REACT_APP_MEDIA_BUCKET || PARSED_SEGS[0] || DEFAULT_BUCKET).trim().toLowerCase();
const MEDIA_SEGS = MEDIA_URL ? (PARSED_SEGS.length ? PARSED_SEGS : [BUCKET_NAME]) : [];
const MEDIA_BASE = MEDIA_URL ? `${MEDIA_URL.origin}/${MEDIA_SEGS.join('/')}` : '';
const BASE_BUCKET = MEDIA_SEGS.length ? MEDIA_SEGS[MEDIA_SEGS.length - 1].toLowerCase() : '';
const MEDIA_HOST = MEDIA_URL ? MEDIA_URL.hostname.toLowerCase() : '';

export const MEDIA_ORIGIN = MEDIA_URL ? MEDIA_URL.origin : '';

const LOGO_BASE = (process.env.REACT_APP_LOGO_URL || '').trim().replace(/\/+$/, '');
const LOGO_BUCKET = (process.env.REACT_APP_LOGO_BUCKET || '').trim().toLowerCase();
const LOGO_DIRS = ['shops', 'logos', 'shop-logos'];

const PREFIX_SEGS = new Set(
  [...MEDIA_SEGS.map((s) => s.toLowerCase()), BUCKET_NAME, BASE_BUCKET, DEFAULT_BUCKET].filter(Boolean)
);

let cachedOrigin = null;
const serverOrigin = () => {
  if (cachedOrigin !== null) return cachedOrigin;
  if (UPLOADS_BASE) {
    cachedOrigin = UPLOADS_BASE.replace(/\/+$/, '');
    return cachedOrigin;
  }
  const pageOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  try {
    cachedOrigin = pageOrigin
      ? new URL(api.defaults?.baseURL || '', pageOrigin).origin
      : new URL(api.defaults?.baseURL || '').origin;
  } catch {
    cachedOrigin = pageOrigin;
  }
  return cachedOrigin;
};

const BLOB_URL = /^blob:/i;
const DATA_IMAGE = /^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=]+$/i;
const HTTP_URL = /^https?:\/\//i;
const ANY_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const UNSAFE_CHARS = /[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/;
const UNSAFE_KEY_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff\\]/;
const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;
const PRIVATE_HOST = /^(localhost|\[::1?\]|\[f[cd][0-9a-f]{2}:|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i;
const INTERNAL_SUFFIX = /\.(local|internal|localhost|lan|intranet)$/i;

const NO_SOURCES = Object.freeze([]);
const SRC_CACHE = new Map();
const SRC_CACHE_MAX = 800;

const isOwnHost = (hostname) => {
  const h = hostname.toLowerCase();
  if (MEDIA_HOST && h === MEDIA_HOST) return true;
  if (typeof window !== 'undefined' && h === window.location.hostname.toLowerCase()) return true;
  try {
    return h === new URL(serverOrigin()).hostname.toLowerCase();
  } catch {
    return false;
  }
};

const isBlockedHost = (hostname) => {
  const h = hostname.toLowerCase();
  return (PRIVATE_HOST.test(h) || INTERNAL_SUFFIX.test(h)) && !isOwnHost(h);
};

const isMixedContent = (url) =>
  typeof window !== 'undefined' && window.location.protocol === 'https:' && /^http:\/\//i.test(url);

const parseRemoteImageUrl = (raw, max = IMAGE_URL_MAX) => {
  if (typeof raw !== 'string') return null;
  let s = raw.trim().replace(/^[<"'`]+|[>"'`]+$/g, '').trim();
  if (s.startsWith('//')) s = `https:${s}`;
  s = s.replace(/ /g, '%20');
  if (!s || s.length > max || UNSAFE_CHARS.test(s) || !HTTP_URL.test(s)) return null;
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (!u.hostname || u.hostname.length > 253) return null;
  if (isBlockedHost(u.hostname)) return null;
  if (u.protocol === 'http:' && ((MEDIA_HOST && u.hostname.toLowerCase() === MEDIA_HOST) || isMixedContent(u.href))) {
    u.protocol = 'https:';
  }
  return u;
};

const normalizeRemoteUrl = (raw, max = IMAGE_URL_MAX) => {
  const u = parseRemoteImageUrl(raw, max);
  if (!u) return '';
  u.hash = '';
  return u.href;
};

export const isDirectImageUrl = (value) => !!parseRemoteImageUrl(String(value ?? ''));

export const normalizeImageUrl = (value) => normalizeRemoteUrl(String(value ?? ''));

const secureOnly = (list) => list.filter((x) => !isMixedContent(x));

const relativeCandidates = (input) => {
  const cut = input.search(/[?#]/);
  const path = cut === -1 ? input : input.slice(0, cut);
  const parts = path.split('/').filter((p) => p && p !== '.');
  if (!parts.length || parts.includes('..')) return NO_SOURCES;
  const enc = (list) => list.map(encodeURIComponent).join('/');
  const lower = parts.map((p) => p.toLowerCase());
  const at = lower.lastIndexOf('uploads');
  const origin = serverOrigin();
  const out = [];

  if (at >= 0) {
    if (MEDIA_BASE) out.push(`${MEDIA_BASE}/${enc(parts)}`);
    out.push(`${origin}/${enc(['uploads', ...parts.slice(at + 1)])}`);
  } else {
    let key = parts;
    while (key.length > 1 && PREFIX_SEGS.has(key[0].toLowerCase())) key = key.slice(1);
    if (MEDIA_BASE) out.push(`${MEDIA_BASE}/${enc(key)}`);
    out.push(`${origin}/${enc([BUCKET_NAME, ...key])}`);
    out.push(`${origin}/${enc(['uploads', ...key])}`);
  }

  return Object.freeze([...new Set(secureOnly(out))]);
};

const buildSources = (s) => {
  if (HTTP_URL.test(s) || s.startsWith('//')) {
    const direct = normalizeRemoteUrl(s, RESOLVE_URL_MAX);
    return direct ? Object.freeze([direct]) : NO_SOURCES;
  }
  if (ANY_SCHEME.test(s) || UNSAFE_KEY_CHARS.test(s)) return NO_SOURCES;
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

  return [...new Set(secureOnly(out))];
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

  return useMemo(() => {
    if (blobSrc) return blobSrc;
    const typed = normalizeImageUrl(debouncedUrl);
    if (typed) return resolveImageSrc(typed) || '';
    return resolveImageSrc(existing) || '';
  }, [blobSrc, debouncedUrl, existing]);
};

export const rawImageOf = (p) => p?.imageUrl ?? p?.imagePath ?? p?.image ?? p?.imageName ?? p?.imageFileName ?? '';

export const imageListOf = (p) => {
  const out = [];
  const seen = new Set();
  const push = (v) => {
    const s = typeof v === 'string' ? v.trim() : '';
    if (s && s.length <= RESOLVE_URL_MAX && !seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  };
  if (Array.isArray(p?.images)) p.images.forEach(push);
  if (!out.length) push(rawImageOf(p));
  return out.slice(0, MAX_GALLERY_IMAGES);
};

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
    const matches = (jpeg && file.type === 'image/jpeg') || (png && file.type === 'image/png') || (webp && file.type === 'image/webp');
    if (!matches) return 'محتوى الملف ليس صورة صالحة';
  } catch {
    return 'تعذر قراءة الملف';
  }
  return null;
};

const validateImages = (images) => {
  if (!Array.isArray(images) || images.length === 0) return 'يجب إضافة صورة واحدة على الأقل';
  if (images.length > MAX_GALLERY_IMAGES) return `الحد الأقصى ${MAX_GALLERY_IMAGES} صور`;
  for (const item of images) {
    if (item instanceof File) {
      if (!ALLOWED_IMAGE_TYPES.includes(item.type)) return 'الصيغ المسموحة: JPG أو PNG أو WEBP';
      if (!IMAGE_EXT.test(item.name)) return 'امتداد الملف غير مدعوم';
      if (item.size === 0) return 'الملف فارغ';
      if (item.size > IMAGE_MAX_BYTES) return 'حجم الصورة كبير جداً';
    } else if (typeof item !== 'string' || !item.trim()) {
      return 'قائمة الصور غير صالحة';
    }
  }
  return null;
};

export const validateProduct = (p, categories = []) => {
  const name = String(p.name ?? '').trim();
  const description = String(p.description ?? '').trim();
  const price = Number(p.price);
  const stock = Number(p.stockQuantity);

  if (!name) return 'اسم المنتج مطلوب';
  if (name.length > NAME_MAX) return `اسم المنتج طويل جداً (الحد الأقصى ${NAME_MAX} حرفاً)`;
  if (!description) return 'وصف المنتج مطلوب';
  if (description.length > DESCRIPTION_MAX) return `الوصف طويل جداً (الحد الأقصى ${DESCRIPTION_MAX} حرف)`;
  if (p.price === '' || !Number.isFinite(price) || price <= 0 || price > PRICE_MAX) return 'أدخل سعراً صحيحاً أكبر من صفر';
  if (!p.categoryId) return 'يرجى اختيار فئة';
  if (categories.length && !categories.some((c) => String(c.id) === String(p.categoryId))) return 'الفئة المختارة غير صالحة';
  if (p.stockQuantity === '' || !Number.isInteger(stock) || stock < 0 || stock > STOCK_MAX) return 'أدخل كمية صحيحة (عدد صحيح من صفر فأكثر)';
  if (!CONDITIONS.includes(p.condition)) return 'حالة المنتج غير صالحة';
  return validateImages(p.images);
};

export const buildFormData = (p, { withFiles = true } = {}) => {
  const fd = new FormData();
  fd.append('name', String(p.name).trim());
  fd.append('description', String(p.description).trim());
  fd.append('price', String(Math.round(Number(p.price) * 100) / 100));
  fd.append('categoryId', String(p.categoryId));
  fd.append('stockQuantity', String(parseInt(p.stockQuantity, 10)));
  fd.append('condition', p.condition);

  const specs = specsToText(p.specifications);
  if (specs) fd.append('specifications', specs);

  if (parseFloat(p.discountValue) > 0) {
    fd.append('discountType', DISCOUNT_TYPES.includes(p.discountType) ? p.discountType : DEFAULT_DISCOUNT_TYPE);
    fd.append('discountValue', String(p.discountValue));
  }

  if (withFiles && Array.isArray(p.images)) {
    let count = 0;
    for (const item of p.images) {
      if (!(item instanceof File)) continue;
      if (count >= MAX_GALLERY_IMAGES) break;
      fd.append(GALLERY_FIELD, item, item.name);
      count += 1;
    }
  }
  return fd;
};