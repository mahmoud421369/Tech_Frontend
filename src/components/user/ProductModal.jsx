import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, memo } from 'react';
import { createPortal } from 'react-dom';
import { FiX, FiPlus, FiEdit3, FiUploadCloud, FiTrash2, FiAlertCircle, FiChevronDown, FiCheck, FiStar } from 'react-icons/fi';
import {
  useEscape, useShopLocale, tpl, useLockScroll, useFocusTrap, useMedia, loadGsap, reducedMotion,
} from '../shop/TableKit';
import {
  CONDITIONS, CONDITION_LABELS, ALLOWED_IMAGE_TYPES, IMAGE_MAX_BYTES, MAX_GALLERY_IMAGES,
  MAX_SPEC_LINES, MAX_SPEC_LENGTH, DISCOUNT_TYPES, DEFAULT_DISCOUNT_TYPE, parseSpecs,
  useResolvedImage, validateImageFile, validateProduct,
} from '../../common/utils/productutils';

const TRANSLATIONS = {
  ar: {
    titleAdd: 'إضافة منتج جديد',
    titleEdit: 'تعديل المنتج',
    close: 'إغلاق',
    images: 'صور المنتج',
    imagesHint: 'JPG أو PNG أو WEBP — حتى {mb} ميجابايت للصورة، وحتى {max} صور. الصورة الأولى هي صورة الغلاف',
    imagesDrop: 'اسحب الصور هنا أو اختر ملفات',
    imageN: 'صورة {n}',
    imageCount: '{n} / {max} صور',
    addImages: 'إضافة صور',
    cover: 'الغلاف',
    makeCover: 'تعيين كغلاف',
    removeImage: 'إزالة',
    errMaxImages: 'الحد الأقصى {n} صور',
    errInvalidFile: 'ملف غير صالح. الأنواع المسموحة JPG وPNG وWEBP ضمن الحجم المسموح',
    name: 'اسم المنتج',
    description: 'الوصف',
    price: 'السعر (ج.م)',
    stock: 'الكمية في المخزون',
    category: 'الفئة',
    condition: 'حالة المنتج',
    conditions: {},
    optional: 'اختياري',
    specifications: 'المواصفات',
    specificationsHint: 'افصل بين كل مواصفة وأخرى بفاصلة — تظهر كل مواصفة في سطر مستقل',
    specCount: '{n} / {max} مواصفة',
    discount: 'الخصم',
    discountTypes: { PERCENTAGE: 'نسبة مئوية (%)', FIXED_AMOUNT: 'مبلغ ثابت (ج.م)' },
    discountValueLabel: 'قيمة الخصم',
    finalPrice: 'السعر بعد الخصم',
    currency: 'ج.م',
    errSpecsCount: 'عدد المواصفات كبير (الحد الأقصى {n})',
    errSpecLen: 'يجب ألا تتجاوز كل مواصفة {n} حرفاً',
    errPercent: 'نسبة الخصم يجب أن تكون أقل من 100',
    errFixed: 'مبلغ الخصم يجب أن يكون أقل من سعر المنتج',
    cancel: 'إلغاء',
    saving: 'جارٍ الحفظ…',
    save: 'حفظ التعديلات',
    add: 'إضافة المنتج',
  },
  en: {
    titleAdd: 'Add new product',
    titleEdit: 'Edit product',
    close: 'Close',
    images: 'Product images',
    imagesHint: 'JPG, PNG or WEBP — up to {mb} MB each, up to {max} images. The first image is the cover',
    imagesDrop: 'Drag images here or choose files',
    imageN: 'Image {n}',
    imageCount: '{n} / {max} images',
    addImages: 'Add images',
    cover: 'Cover',
    makeCover: 'Make cover',
    removeImage: 'Remove',
    errMaxImages: 'Maximum {n} images',
    errInvalidFile: 'Invalid file. Only JPG, PNG or WEBP within the allowed size',
    name: 'Product name',
    description: 'Description',
    price: 'Price (EGP)',
    stock: 'Stock quantity',
    category: 'Category',
    condition: 'Product condition',
    conditions: { NEW: 'New', USED: 'Used', REFURBISHED: 'Refurbished' },
    optional: 'Optional',
    specifications: 'Specifications',
    specificationsHint: 'Separate each specification with a comma — each one is shown on its own line',
    specCount: '{n} / {max} specifications',
    discount: 'Discount',
    discountTypes: { PERCENTAGE: 'Percentage (%)', FIXED_AMOUNT: 'Fixed amount (EGP)' },
    discountValueLabel: 'Discount value',
    finalPrice: 'Final price after discount',
    currency: 'EGP',
    errSpecsCount: 'Too many specifications (max {n})',
    errSpecLen: 'Each specification must be at most {n} characters',
    errPercent: 'Percentage discount must be less than 100',
    errFixed: 'Fixed discount must be less than the product price',
    cancel: 'Cancel',
    saving: 'Saving…',
    save: 'Save changes',
    add: 'Add product',
  },
};

const PM_CSS = `
.pm{--pm-card:#ffffff;--pm-ink:#04261a;--pm-muted:#47665a;--pm-line:#04261a;--pm-shadow:#04261a;--pm-gray:#e8ebe9;--pm-accent:#10b981;--pm-btn:#059669;--pm-on:#ffffff}
.dark .pm{--pm-card:#2a2a2a;--pm-ink:#ffffff;--pm-muted:#b0b0b0;--pm-line:#000000;--pm-shadow:#000000;--pm-gray:#1e1e1e;--pm-accent:#39ff88;--pm-btn:#39ff88;--pm-on:#022c22}
.pm[dir="rtl"] *,.pm [dir="rtl"] *{letter-spacing:0!important}
.pm-gray{background:var(--pm-gray)}
.pm-muted{color:var(--pm-muted)}
.pm-line{border-color:var(--pm-line)}
.pm-card{background:var(--pm-card);color:var(--pm-ink);border:2px solid var(--pm-line);box-shadow:3px 3px 0 var(--pm-shadow)}
.pm-tile{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--pm-line);color:#04261a}
.pm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pm-card);color:var(--pm-ink);border:2px solid var(--pm-line);box-shadow:2px 2px 0 var(--pm-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pm-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--pm-shadow)}
.pm-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pm-shadow)}
.pm-btn:disabled{opacity:.45;cursor:not-allowed}
.pm-btn-a{background:var(--pm-btn);color:var(--pm-on)}
.pm-btn:focus-visible{outline:3px solid var(--pm-accent);outline-offset:2px}
.pm-field{display:block;width:100%;background:var(--pm-card);color:var(--pm-ink);border:2px solid var(--pm-line);box-shadow:2px 2px 0 var(--pm-shadow)}
.pm-field:focus{outline:3px solid var(--pm-accent);outline-offset:2px}
.pm-field::placeholder{color:var(--pm-muted);opacity:.8}
.pm-drop{border:2px dashed var(--pm-line);background:var(--pm-gray);transition:background-color .12s ease}
.pm-drop-on{background:var(--pm-card)}
.pm-label{display:block;margin-bottom:6px;font-size:13px;font-weight:800;color:var(--pm-ink)}
.pm-ibtn{display:inline-flex;align-items:center;justify-content:center;flex:1;height:38px;background:transparent;color:var(--pm-ink);cursor:pointer;transition:background-color .12s ease}
.pm-ibtn:hover:not(:disabled){background:var(--pm-gray)}
.pm-ibtn:disabled{opacity:.4;cursor:not-allowed}
.pm-ibtn:focus-visible{outline:3px solid var(--pm-accent);outline-offset:-3px}
.pm-ibtn-danger{color:#dc2626}
.dark .pm-ibtn-danger{color:#fca5a5}
.pm-ibtn-danger:hover:not(:disabled){background:#ef4444;color:#fff}
.pm-badge{position:absolute;top:4px;inset-inline-start:4px;background:var(--pm-btn);color:var(--pm-on);border:2px solid var(--pm-line);padding:0 7px;font-size:11px;font-weight:800;line-height:1.6}
.pm-add{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:96px;border:2px dashed var(--pm-line);background:transparent;color:var(--pm-ink);font-size:12px;font-weight:800;cursor:pointer;transition:background-color .12s ease}
.pm-add:hover:not(:disabled){background:var(--pm-card)}
.pm-add:disabled{opacity:.45;cursor:not-allowed}
.pm-add:focus-visible{outline:3px solid var(--pm-accent);outline-offset:2px}
.pm-scroll{scrollbar-width:thin;scrollbar-color:var(--pm-accent) transparent}
.pm-scroll::-webkit-scrollbar{width:6px;height:6px}
.pm-scroll::-webkit-scrollbar-track{background:transparent}
.pm-scroll::-webkit-scrollbar-thumb{background:var(--pm-accent);border:1px solid var(--pm-line)}
@keyframes pmFade{from{opacity:0}to{opacity:1}}
@keyframes pmIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.pm-fade{animation:pmFade .2s ease-out both}
.pm-in{animation:pmIn .15s ease-out both}
@media (prefers-reduced-motion:reduce){.pm-btn,.pm-ibtn,.pm-add,.pm-drop{transition:none}.pm-fade,.pm-in{animation:none}}
`;
const STYLE_EL = <style>{PM_CSS}</style>;

const TONES = { am: '#facc15', em: '#34d399' };

const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
const stripUnsafe = (v) => String(v).replace(UNSAFE_CHARS, '');
const singleLine = (v) => stripUnsafe(v).replace(/[\r\n\t]+/g, ' ');
const multiLine = (v) => stripUnsafe(v);

const money = (v) => v.replace(/[^\d.]/g, '').replace(/(\..*?)\./g, '$1').slice(0, 10);
const digits = (v) => v.replace(/\D/g, '').slice(0, 7);
const discountMoney = (v) =>
  v.replace(/[^\d.]/g, '').replace(/(\..*?)\./g, '$1').replace(/^(\d*\.\d{0,2}).*$/, '$1').slice(0, 11);
const specsText = (v) => multiLine(v).replace(/،/g, ',');

const asText = (v) => (Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v));
const asDiscountText = (v) => (parseFloat(v) > 0 ? String(v) : '');

const computeFinalPrice = (priceRaw, type, valueRaw) => {
  const price = parseFloat(priceRaw);
  const value = parseFloat(valueRaw);
  if (!(price > 0) || !(value > 0)) return null;
  if (type === 'PERCENTAGE') return value < 100 ? price - (price * value) / 100 : null;
  return value < price ? price - value : null;
};

const validateExtras = (data, T) => {
  const specs = parseSpecs(data.specifications);
  if (specs.length > MAX_SPEC_LINES) return tpl(T.errSpecsCount, { n: MAX_SPEC_LINES });
  if (specs.some((s) => s.length > MAX_SPEC_LENGTH)) return tpl(T.errSpecLen, { n: MAX_SPEC_LENGTH });
  const value = parseFloat(data.discountValue);
  if (value > 0) {
    const type = DISCOUNT_TYPES.includes(data.discountType) ? data.discountType : DEFAULT_DISCOUNT_TYPE;
    if (type === 'PERCENTAGE' && value >= 100) return T.errPercent;
    if (type === 'FIXED_AMOUNT' && value >= parseFloat(data.price)) return T.errFixed;
  }
  return '';
};

const ACCEPT = ALLOWED_IMAGE_TYPES.join(',');
const MAX_MB = IMAGE_MAX_BYTES / 1024 / 1024;
const EMPTY_IMAGES = [];

const FILE_IDS = new WeakMap();
let fileSeq = 0;

const fileId = (file) => {
  let id = FILE_IDS.get(file);
  if (!id) {
    fileSeq += 1;
    id = `f${fileSeq}`;
    FILE_IDS.set(file, id);
  }
  return id;
};

const itemKey = (item) => (item instanceof File ? fileId(item) : `s:${item}`);

const fileSignature = (file) => `${file.name}|${file.size}|${file.lastModified}`;

const SAFE_PROTOCOLS = new Set(['https:', 'http:', 'blob:']);
const SAFE_DATA_IMAGE = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i;

const safeSrc = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  if (SAFE_DATA_IMAGE.test(raw)) return raw;
  try {
    const url = new URL(raw, window.location.href);
    return SAFE_PROTOCOLS.has(url.protocol) ? raw : '';
  } catch {
    return '';
  }
};

const precheckFile = (file) =>
  file instanceof File
  && ALLOWED_IMAGE_TYPES.includes(file.type)
  && file.size > 0
  && file.size <= IMAGE_MAX_BYTES;

const useImageSrc = (item) => {
  const isFile = item instanceof File;
  const [blob, setBlob] = useState('');
  useEffect(() => {
    if (!isFile) {
      setBlob('');
      return undefined;
    }
    const url = URL.createObjectURL(item);
    setBlob(url);
    return () => URL.revokeObjectURL(url);
  }, [item, isFile]);
  const resolved = useResolvedImage(isFile ? '' : item);
  const resolvedError = resolved.onError;
  const src = safeSrc(isFile ? blob : resolved.src);
  const onError = useCallback(() => {
    if (isFile) setBlob('');
    else resolvedError();
  }, [isFile, resolvedError]);
  return [src, onError];
};

const INPUT = 'pm-field h-11 px-3 text-base sm:text-sm font-semibold';
const NUM_INPUT = `${INPUT} text-right tabular-nums`;
const TEXTAREA = 'pm-field px-3 py-3 text-base sm:text-sm font-semibold resize-none';
const BTN_SMALL = 'pm-btn h-10 px-4 text-sm';
const BTN_FOOT = 'pm-btn flex-1 h-12 text-sm sm:h-11';
const BTN_FOOT_PRIMARY = 'pm-btn pm-btn-a flex-1 h-12 text-sm sm:h-11';

const FLOAT_BASE = 'pm-muted pointer-events-none absolute start-3 z-[1] max-w-[calc(100%-1.5rem)] -translate-y-1/2 truncate px-1 font-bold transition-all duration-150 motion-reduce:transition-none';
const FLOAT_REST = 'top-[22px] text-sm group-focus-within:top-0 group-focus-within:text-xs group-focus-within:bg-[var(--pm-card)] group-focus-within:text-[color:var(--pm-accent)]';
const FLOAT_UP = 'top-0 text-xs bg-[var(--pm-card)] group-focus-within:text-[color:var(--pm-accent)]';

const Tile = memo(({ icon: Icon, tone = 'em', className = 'h-9 w-9', size = 16 }) => (
  <span className={`pm-tile ${className}`} style={{ background: TONES[tone] || TONES.em }}>
    <Icon size={size} aria-hidden="true" />
  </span>
));

const Field = ({ label, htmlFor, tag, filled = false, footer = null, children }) => (
  <div>
    <div className="group relative">
      {children}
      <label htmlFor={htmlFor} className={`${FLOAT_BASE} ${filled ? FLOAT_UP : FLOAT_REST}`}>
        {tag ? `${label} (${tag})` : label}
      </label>
    </div>
    {footer}
  </div>
);

const OPTION_H = 44;
const MENU_MAX_H = 264;

const Dropdown = memo(({ id, value, options, dir, onChange }) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const selectedIndex = useMemo(() => options.findIndex((o) => o.value === value), [options, value]);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;
  const listId = `${id}-list`;

  const measure = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const want = Math.min(MENU_MAX_H, options.length * OPTION_H + 8);
    const up = below < want && above > below;
    setPos({
      left: r.left,
      width: r.width,
      top: up ? undefined : r.bottom + 4,
      bottom: up ? window.innerHeight - r.top + 4 : undefined,
      maxHeight: Math.max(120, Math.min(MENU_MAX_H, up ? above : below)),
    });
  }, [options.length]);

  const close = useCallback(() => setOpen(false), []);

  const openMenu = useCallback(() => {
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }, [selectedIndex]);

  const toggle = useCallback(() => {
    if (open) close();
    else openMenu();
  }, [open, close, openMenu]);

  const choose = useCallback((i) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
    btnRef.current?.focus({ preventScroll: true });
  }, [options, onChange]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    measure();
    const onScroll = (e) => { if (!menuRef.current?.contains(e.target)) measure(); };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', measure);
    };
  }, [open, measure]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (btnRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (!open || active < 0) return;
    menuRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active, pos]);

  const onKeyDown = (e) => {
    const last = options.length - 1;
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i >= last ? 0 : i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? last : i - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(last); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Tab') close();
  };

  return (
    <>
      <button
        ref={btnRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
        onClick={toggle}
        onKeyDown={onKeyDown}
        className={`${INPUT} !flex items-center justify-between gap-2 text-start`}
      >
        <span className="min-w-0 flex-1 truncate">{selected ? selected.label : ''}</span>
        <FiChevronDown size={18} aria-hidden="true" className={`flex-shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && pos && createPortal(
        <div className="pm" dir={dir}>
          <ul
            ref={menuRef}
            id={listId}
            role="listbox"
            aria-labelledby={id}
            data-lenis-prevent
            style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
            className="pm-card pm-scroll pm-in fixed z-[1100] overflow-y-auto py-1"
          >
            {options.length === 0 && <li className="pm-muted px-3 py-3 text-sm font-bold">—</li>}
            {options.map((o, i) => {
              const isSel = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={isSel}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(i)}
                  style={{ minHeight: OPTION_H }}
                  className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-start text-sm font-bold ${
                    isSel ? 'bg-[var(--pm-btn)] text-[var(--pm-on)]' : i === active ? 'bg-[var(--pm-gray)]' : ''
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {isSel && <FiCheck size={16} aria-hidden="true" className="flex-shrink-0" />}
                </li>
              );
            })}
          </ul>
        </div>,
        document.body,
      )}
    </>
  );
});

const Thumb = memo(({ item, id, index, T, canReorder, disabled, onRemove, onMakeCover }) => {
  const [src, fail] = useImageSrc(item);
  const remove = useCallback(() => onRemove(id), [onRemove, id]);
  const makeCover = useCallback(() => onMakeCover(id), [onMakeCover, id]);
  const showCover = canReorder && index > 0 && item instanceof File;

  return (
    <li className="pm-card !shadow-none flex flex-col overflow-hidden">
      <div className="pm-gray relative aspect-square w-full overflow-hidden">
        {src
          ? (
            <img
              src={src}
              alt={tpl(T.imageN, { n: index + 1 })}
              loading="lazy"
              decoding="async"
              draggable={false}
              referrerPolicy="no-referrer"
              onError={fail}
              className="h-full w-full object-cover"
            />
          )
          : (
            <span className="flex h-full w-full items-center justify-center">
              <FiUploadCloud size={22} aria-hidden="true" />
            </span>
          )}
        {index === 0 && <span className="pm-badge">{T.cover}</span>}
      </div>
      <div className="pm-line flex border-t-2">
        {showCover && (
          <button type="button" disabled={disabled} onClick={makeCover} className="pm-ibtn" aria-label={`${T.makeCover} — ${tpl(T.imageN, { n: index + 1 })}`} title={T.makeCover}>
            <FiStar size={16} aria-hidden="true" />
          </button>
        )}
        <button type="button" disabled={disabled} onClick={remove} className="pm-ibtn pm-ibtn-danger" aria-label={`${T.removeImage} — ${tpl(T.imageN, { n: index + 1 })}`} title={T.removeImage}>
          <FiTrash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
});

const ImagesPicker = memo(({ images, T, canReorder, disabled, onChange }) => {
  const [imgError, setImgError] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  const full = images.length >= MAX_GALLERY_IMAGES;

  const commit = useCallback((next) => onChange('images', next), [onChange]);

  const addFiles = useCallback(async (list) => {
    const files = Array.from(list || []).slice(0, MAX_GALLERY_IMAGES);
    if (files.length === 0) return;
    const room = MAX_GALLERY_IMAGES - imagesRef.current.length;
    if (room <= 0) {
      setImgError(tpl(T.errMaxImages, { n: MAX_GALLERY_IMAGES }));
      return;
    }
    const known = new Set(imagesRef.current.filter((it) => it instanceof File).map(fileSignature));
    const fresh = [];
    let firstProblem = '';
    for (const f of files) {
      if (!precheckFile(f)) {
        if (!firstProblem) firstProblem = T.errInvalidFile;
        continue;
      }
      const sig = fileSignature(f);
      if (!known.has(sig)) {
        known.add(sig);
        fresh.push(f);
      }
    }
    const picked = fresh.slice(0, room);
    const problems = await Promise.all(picked.map((f) => validateImageFile(f)));
    const valid = [];
    picked.forEach((f, i) => {
      if (problems[i]) {
        if (!firstProblem) firstProblem = problems[i];
      } else {
        valid.push(f);
      }
    });
    if (!firstProblem && fresh.length > room) firstProblem = tpl(T.errMaxImages, { n: MAX_GALLERY_IMAGES });
    setImgError(firstProblem);
    if (valid.length === 0) return;
    const current = imagesRef.current;
    const space = MAX_GALLERY_IMAGES - current.length;
    if (space <= 0) return;
    commit([...current, ...valid.slice(0, space)]);
  }, [T, commit]);

  const onDragOver = useCallback((e) => {
    if (disabled || !e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    setDragging(true);
  }, [disabled]);
  const onDragLeave = useCallback(() => setDragging(false), []);
  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) addFiles(e.dataTransfer?.files);
  }, [addFiles, disabled]);
  const browse = useCallback(() => fileRef.current?.click(), []);
  const onFile = useCallback((e) => {
    addFiles(e.target.files);
    e.target.value = '';
  }, [addFiles]);

  const removeItem = useCallback((id) => {
    const idx = imagesRef.current.findIndex((it) => itemKey(it) === id);
    if (idx < 0) return;
    setImgError('');
    commit(imagesRef.current.filter((_, i) => i !== idx));
  }, [commit]);

  const makeCover = useCallback((id) => {
    const list = imagesRef.current;
    const idx = list.findIndex((it) => itemKey(it) === id);
    if (idx <= 0) return;
    commit([list[idx], ...list.slice(0, idx), ...list.slice(idx + 1)]);
  }, [commit]);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="pm-label !mb-0">{T.images}</span>
        <span className="pm-muted text-xs font-bold" dir="ltr">{tpl(T.imageCount, { n: images.length, max: MAX_GALLERY_IMAGES })}</span>
      </div>
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`pm-drop p-3 ${dragging ? 'pm-drop-on' : ''} ${imgError ? '!border-red-500' : ''}`}
      >
        {images.length === 0
          ? (
            <div className="flex flex-col items-center gap-2.5 py-4 text-center">
              <FiUploadCloud size={28} aria-hidden="true" />
              <p className="pm-muted text-sm font-bold">{T.imagesDrop}</p>
              <button type="button" disabled={disabled} onClick={browse} className={BTN_SMALL}>
                <FiUploadCloud size={15} aria-hidden="true" /> {T.addImages}
              </button>
            </div>
          )
          : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {images.map((item, i) => {
                const id = itemKey(item);
                return (
                  <Thumb
                    key={id}
                    item={item}
                    id={id}
                    index={i}
                    T={T}
                    canReorder={canReorder}
                    disabled={disabled}
                    onRemove={removeItem}
                    onMakeCover={makeCover}
                  />
                );
              })}
              {!full && (
                <li className="flex">
                  <button type="button" disabled={disabled} onClick={browse} className="pm-add w-full" aria-label={T.addImages}>
                    <FiPlus size={20} aria-hidden="true" />
                    <span>{T.addImages}</span>
                  </button>
                </li>
              )}
            </ul>
          )}
        <input ref={fileRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={onFile} tabIndex={-1} />
      </div>
      <p className="pm-muted mt-1.5 text-xs font-medium">{tpl(T.imagesHint, { mb: MAX_MB, max: MAX_GALLERY_IMAGES })}</p>
      {imgError && <p role="alert" className="mt-1 text-sm font-bold text-red-600 dark:text-red-300">{imgError}</p>}
    </div>
  );
});

const SpecPreview = memo(({ value, T }) => {
  const lines = useMemo(() => parseSpecs(value), [value]);
  if (lines.length === 0) return null;
  const over = lines.length > MAX_SPEC_LINES;
  return (
    <div className="mt-2">
      <ul data-lenis-prevent className="pm-drop pm-scroll max-h-32 space-y-1 overflow-y-auto p-2.5 text-sm font-semibold">
        {lines.slice(0, MAX_SPEC_LINES).map((line, i) => (
          <li key={`${i}:${line}`} className="flex min-w-0 gap-1.5">
            <span aria-hidden="true" className="flex-shrink-0">•</span>
            <span className="min-w-0 flex-1 break-words">{line}</span>
          </li>
        ))}
      </ul>
      <p className={`mt-1 text-xs font-bold ${over ? 'text-red-600 dark:text-red-300' : 'pm-muted'}`}>
        {tpl(T.specCount, { n: lines.length, max: MAX_SPEC_LINES })}
      </p>
    </div>
  );
});

const FinalPriceNote = memo(({ amount, label, currency, locale }) => {
  const text = useMemo(
    () => (amount == null
      ? ''
      : new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)),
    [amount, locale],
  );
  if (!text) return null;
  return (
    <p aria-live="polite" className="pm-muted mt-2 text-sm font-bold">
      {label}: <span dir="ltr" className="text-[var(--pm-ink)]">{text} {currency}</span>
    </p>
  );
});

const ProductModal = ({ mode, data, categories, onChange, onSubmit, onClose, busy = false }) => {
  const { language, dir, font } = useShopLocale();
  const T = TRANSLATIONS[language === 'ar' ? 'ar' : 'en'];
  const wide = useMedia('(min-width: 640px)');
  const formRef = useRef(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const [error, setError] = useState('');

  const close = useCallback(() => { if (!busyRef.current) onClose(); }, [onClose]);
  useEscape(close);
  useLockScroll();
  useFocusTrap(formRef);

  useEffect(() => {
    const el = formRef.current;
    if (!el || reducedMotion()) return undefined;
    let tween;
    let dead = false;
    loadGsap().then((gsap) => {
      if (dead || !gsap) return;
      tween = gsap.fromTo(el, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power3.out', clearProps: 'transform,opacity' });
    });
    return () => { dead = true; tween?.kill(); };
  }, []);

  const isEdit = mode === 'edit';
  const title = isEdit ? T.titleEdit : T.titleAdd;

  const specsValue = asText(data.specifications);
  const descValue = asText(data.description);
  const discountValue = asDiscountText(data.discountValue);
  const discountType = DISCOUNT_TYPES.includes(data.discountType) ? data.discountType : DEFAULT_DISCOUNT_TYPE;

  const images = useMemo(
    () => (Array.isArray(data.images) ? data.images.slice(0, MAX_GALLERY_IMAGES) : EMPTY_IMAGES),
    [data.images],
  );
  const canReorder = useMemo(() => images.every((it) => it instanceof File), [images]);

  useEffect(() => {
    if (!data.discountType) onChange('discountType', DEFAULT_DISCOUNT_TYPE);
  }, []);

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: String(c.id), label: singleLine(c.name ?? '').slice(0, 60) })),
    [categories],
  );
  const conditionOptions = useMemo(
    () => CONDITIONS.map((c) => ({ value: c, label: T.conditions[c] || CONDITION_LABELS[c] || c })),
    [T],
  );
  const discountTypeOptions = useMemo(
    () => DISCOUNT_TYPES.map((t) => ({ value: t, label: T.discountTypes[t] })),
    [T],
  );

  const finalPrice = useMemo(
    () => computeFinalPrice(data.price, discountType, discountValue),
    [data.price, discountType, discountValue],
  );
  const numberLocale = language === 'ar' ? 'ar-EG' : 'en-US';

  const handleImagesChange = useCallback((field, value) => {
    setError('');
    onChange(field, value);
  }, [onChange]);

  const handlers = useMemo(() => {
    const mk = (field, sanitize) => (e) => {
      setError('');
      onChange(field, sanitize ? sanitize(e.target.value) : e.target.value);
    };
    return {
      name: mk('name', singleLine),
      description: mk('description', multiLine),
      price: mk('price', money),
      stock: mk('stockQuantity', digits),
      specifications: mk('specifications', specsText),
      discountValue: mk('discountValue', discountMoney),
      category: (v) => { setError(''); onChange('categoryId', v); },
      condition: (v) => { setError(''); onChange('condition', v); },
      discountType: (v) => { setError(''); onChange('discountType', v); },
    };
  }, [onChange]);

  const submit = (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const problem = validateProduct(data, categories) || validateExtras(data, T);
    if (problem) { setError(problem); return; }
    setError('');
    onSubmit();
  };

  return (
    <div className="pm fixed inset-0 z-[1000] flex items-end justify-center sm:items-center sm:p-4" dir={dir}>
      {STYLE_EL}
      <div className="pm-fade absolute inset-0 bg-black/60" onClick={close} aria-hidden="true" />
      <form
        ref={formRef}
        onSubmit={submit}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-busy={busy}
        tabIndex={-1}
        dir={dir}
        lang={language}
        style={font}
        className="pm-card relative flex max-h-[94dvh] w-full flex-col overflow-hidden border-b-0 text-start outline-none sm:max-h-[90vh] sm:max-w-xl sm:border-b-2"
      >
        <div className="pm-gray pm-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Tile icon={isEdit ? FiEdit3 : FiPlus} tone={isEdit ? 'am' : 'em'} className="h-10 w-10" size={18} />
            <h3 className="truncate text-base font-extrabold">{title}</h3>
          </div>
          <button type="button" onClick={close} disabled={busy} aria-label={T.close} className="pm-btn h-10 w-10 flex-shrink-0">
            <FiX size={17} aria-hidden="true" />
          </button>
        </div>

        <div data-lenis-prevent className="pm-scroll min-h-0 flex-1 space-y-6 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-5">
          <ImagesPicker images={images} T={T} canReorder={canReorder} disabled={busy} onChange={handleImagesChange} />

          <Field label={T.name} htmlFor="p-name" filled={asText(data.name).length > 0}>
            <input id="p-name" type="text" maxLength={120} autoComplete="off" data-autofocus={wide ? '' : undefined} value={asText(data.name)} onChange={handlers.name} className={INPUT} />
          </Field>

          <Field
            label={T.description}
            htmlFor="p-desc"
            filled={descValue.length > 0}
            footer={<p className="pm-muted mt-1 text-end text-xs font-bold tabular-nums" dir="ltr">{descValue.length} / 2000</p>}
          >
            <textarea id="p-desc" rows={3} maxLength={2000} value={descValue} onChange={handlers.description} className={TEXTAREA} />
          </Field>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-5">
            <Field label={T.price} htmlFor="p-price" filled={asText(data.price).length > 0}>
              <input
                id="p-price" type="text" inputMode="decimal" dir="ltr" autoComplete="off"
                value={asText(data.price)} onChange={handlers.price}
                className={NUM_INPUT}
              />
            </Field>
            <Field label={T.stock} htmlFor="p-stock" filled={asText(data.stockQuantity).length > 0}>
              <input
                id="p-stock" type="text" inputMode="numeric" dir="ltr" autoComplete="off"
                value={asText(data.stockQuantity)} onChange={handlers.stock}
                className={NUM_INPUT}
              />
            </Field>
            <Field label={T.category} htmlFor="p-cat" filled={!!data.categoryId}>
              <Dropdown
                id="p-cat"
                dir={dir}
                value={data.categoryId ? String(data.categoryId) : ''}
                options={categoryOptions}
                onChange={handlers.category}
              />
            </Field>
            <Field label={T.condition} htmlFor="p-cond" filled>
              <Dropdown
                id="p-cond"
                dir={dir}
                value={data.condition || CONDITIONS[0]}
                options={conditionOptions}
                onChange={handlers.condition}
              />
            </Field>
          </div>

          <Field
            label={T.specifications}
            htmlFor="p-specs"
            tag={T.optional}
            filled={specsValue.length > 0}
            footer={(
              <>
                <p className="pm-muted mt-1.5 text-xs font-medium">{T.specificationsHint}</p>
                <SpecPreview value={specsValue} T={T} />
              </>
            )}
          >
            <textarea
              id="p-specs" rows={3} maxLength={5000}
              value={specsValue} onChange={handlers.specifications}
              className={TEXTAREA}
            />
          </Field>

          <div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-5">
              <Field label={`${T.discount} (${T.optional})`} htmlFor="p-disc-type" filled>
                <Dropdown
                  id="p-disc-type"
                  dir={dir}
                  value={discountType}
                  options={discountTypeOptions}
                  onChange={handlers.discountType}
                />
              </Field>
              <Field label={T.discountValueLabel} htmlFor="p-disc-value" filled={discountValue.length > 0}>
                <input
                  id="p-disc-value" type="text" inputMode="decimal" dir="ltr" autoComplete="off"
                  value={discountValue} onChange={handlers.discountValue}
                  className={NUM_INPUT}
                />
              </Field>
            </div>
            <FinalPriceNote amount={finalPrice} label={T.finalPrice} currency={T.currency} locale={numberLocale} />
          </div>
        </div>

        <div className="pm-gray pm-line flex-shrink-0 space-y-3 border-t-2 px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-4">
          {error && (
            <p role="alert" className="pm-card !shadow-none !border-red-500 flex items-start gap-2 px-3 py-2.5 text-sm font-bold text-red-700 dark:text-red-300">
              <FiAlertCircle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" /> <span className="min-w-0 break-words">{error}</span>
            </p>
          )}
          <div className="flex gap-2.5">
            <button type="button" onClick={close} disabled={busy} className={BTN_FOOT}>{T.cancel}</button>
            <button type="submit" disabled={busy} className={BTN_FOOT_PRIMARY}>
              {busy ? T.saving : isEdit ? T.save : T.add}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default memo(ProductModal);