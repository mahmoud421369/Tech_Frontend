import React, {
  useState, useCallback, useEffect, useMemo, useRef, memo,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiUser, FiArrowLeft, FiAlertTriangle, FiChevronDown, FiLock, FiMail, FiPhone, FiClock, FiRefreshCw, FiEye, FiEyeOff,
} from 'react-icons/fi';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../../common/api/api';
import logo from '../../common/images/tech-restore-logo.webp';
import { EXTRAS_CSS, Toaster, toast } from '../user/UiExtras';
import { LogoDropzone, LOGO_CSS, getLogoT } from '../shop/LogoKit';
import AuthBackdrop from './AuthBackdrop';
import AuthToggles, { useAuthTheme } from './AuthToggles';
import enTranslations from '../../locales/en/translation.json';
import arTranslations from '../../locales/ar/translation.json';
import frTranslations from '../../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../../common/utils/useAppLanguage';

const LENIS_KEY = '__trLenis';
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';
const REDUCED_Q = '(prefers-reduced-motion: reduce)';

const AUTH_CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.lg{--dx:1;--nb:#e5e7eb;--nbh:#d5d8de;--nba:#c4c8d0;--nbt:#052e1e;--pg:#f4f5f7;--sf:#ffffff;--sf2:#f3f4f6;--tx:#052e1e;--mu:rgba(5,46,30,.74);--ln:#e5e7eb;--bd:#e5e7eb;--shd:#e5e7eb;--acc:#059669;--ring:#047857;--good:#047857;--hi:rgba(255,255,255,.8);--scrim:rgba(0,0,0,.6);--err:#be123c;--card:var(--sf);--soft:var(--sf2);--txt:var(--tx);--mut:var(--mu);--line:var(--ln);--ink:var(--bd);--sh:var(--shd);--field:var(--sf2);--icon:var(--acc);--page:var(--pg);background:var(--pg);color:var(--tx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.lg[dir=rtl]{--dx:-1}
.lg-dark{--nb:#2a3b32;--nbh:#35493e;--nba:#415a4c;--nbt:#f2fbf6;--pg:#0a120e;--sf:#111d17;--sf2:#1a2b22;--tx:#f2fbf6;--mu:rgba(242,251,246,.72);--ln:#26372e;--bd:#3a4d42;--shd:#0c1f17;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--hi:rgba(255,255,255,.08);--scrim:rgba(0,0,0,.72);--err:#fb7185;color-scheme:dark}
.lg[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.lg[lang=ar] *{letter-spacing:0!important}
.lg[lang=ar] :is(h1,h2,h3){line-height:1.45}
.lg :is(h1,h2,h3){text-wrap:balance}
.lg :is(p,dd){text-wrap:pretty}
.lg a,.lg button{text-decoration:none}
.lg button,.lg input,.lg select{font-family:inherit}
.lg select option{background:var(--sf);color:var(--tx)}
.lg input:-webkit-autofill{-webkit-text-fill-color:var(--tx);box-shadow:0 0 0 1000px var(--sf2) inset;caret-color:var(--tx)}
@keyframes lgFade{from{opacity:0}to{opacity:1}}
.lg-fade{animation:lgFade .15s ease-out both}
@keyframes lgPop{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
.lg-pop{animation:lgPop .16s cubic-bezier(.2,.8,.2,1) both;transform-origin:top}
@keyframes lgShake{0%,100%{transform:none}25%{transform:translateX(-5px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}
.lg-shake{animation:lgShake .28s ease-in-out}
@keyframes lgErr{0%{opacity:0;transform:translateX(-6px)}30%{opacity:1;transform:translateX(5px)}55%{transform:translateX(-3px)}80%{transform:translateX(2px)}100%{opacity:1;transform:none}}
.lg-err{animation:lgErr .3s ease-out both}
@media (prefers-reduced-motion:reduce){.lg-fade,.lg-pop,.lg-shake,.lg-err{animation:none!important}}
`;

const injectOnce = (key, css) => {
  if (typeof document === 'undefined' || document.querySelector(`style[data-${key}]`)) return;
  const tag = document.createElement('style');
  tag.setAttribute(`data-${key}`, '');
  tag.textContent = css;
  document.head.appendChild(tag);
};

injectOnce('signup-styles', `${EXTRAS_CSS}\n${AUTH_CSS}`);
injectOnce('logo-styles', LOGO_CSS);

if (typeof document !== 'undefined' && !document.querySelector('link[data-auth-font]')) {
  const pre1 = document.createElement('link');
  pre1.rel = 'preconnect';
  pre1.href = 'https://fonts.googleapis.com';
  const pre2 = document.createElement('link');
  pre2.rel = 'preconnect';
  pre2.href = 'https://fonts.gstatic.com';
  pre2.crossOrigin = 'anonymous';
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = FONT_URL;
  font.media = 'print';
  font.referrerPolicy = 'no-referrer';
  font.setAttribute('data-auth-font', '');
  font.onload = () => { font.media = 'all'; font.onload = null; };
  document.head.append(pre1, pre2, font);
}

const HOVER_OK = '[@media(hover:hover)]';
const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const PRESS = 'transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.98] motion-reduce:transition-none';
const BTN = `inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-2xl border border-solid font-bold no-underline ${PRESS} ${FOCUS} disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50`;
const PRIMARY = `${BTN} border-[#39ff88] bg-[#39ff88] text-[#052e1e] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const PRIMARY_PILL = PRIMARY.replace('rounded-2xl', 'rounded-full');
const FIELD = 'flex h-14 items-center gap-2 rounded-2xl border border-solid bg-[color:var(--sf2)] text-[color:var(--tx)] ps-4 transition-[border-color,opacity,transform,box-shadow] duration-200 motion-reduce:transition-none focus-within:-translate-y-px focus-within:shadow-[0_8px_20px_-10px_var(--acc)] focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[color:var(--ring)]';
const OTP_BOX = `h-11 min-w-0 max-w-[2.75rem] flex-1 rounded-xl border border-solid bg-[color:var(--sf2)] px-0 text-center text-lg font-bold text-[color:var(--tx)] outline-none transition-transform duration-150 focus:-translate-y-0.5 motion-reduce:transition-none sm:h-12 ${FOCUS}`;
const LINK = `inline-flex min-h-9 cursor-pointer items-center gap-1 rounded font-bold text-[color:var(--tx)] no-underline transition-colors duration-150 disabled:opacity-50 motion-reduce:transition-none ${HOVER_OK}:hover:text-[color:var(--acc)] ${FOCUS}`;

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_Q).matches;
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

const NS = { en: enTranslations.signup, ar: arTranslations.signup, fr: frTranslations.signup };

const EXTRA = {
  en: {
    tryAgainIn: 'Try again in {{s}}s',
    lockedBanner: 'Too many attempts. Please wait {{s}} seconds.',
    otpLockedBanner: 'Too many wrong codes. Please wait {{s}} seconds.',
    resendCode: 'Resend code',
    resendIn: 'Resend in {{s}}s',
    resendFailed: 'Could not resend the code. Please try again.',
    errNameInvalid: 'Use letters only, between 2 and 50 characters',
    errPasswordCommon: 'This password is too common. Choose a stronger one',
    errPasswordEmail: 'Password must not contain your email name',
    errEmailTooLong: 'Email address is too long',
    logoInvalid: 'Logo must be a real PNG, JPG or WebP image up to 2 MB',
    strengthWeak: 'Weak',
    strengthFair: 'Fair',
    strengthGood: 'Good',
    strengthStrong: 'Strong',
    tooManyRequests: 'Too many requests. Please wait a moment and try again.',
    network: 'Network error. Check your connection and try again.',
    errInvalidChars: 'Remove unsupported characters and try again',
  },
  ar: {
    tryAgainIn: 'أعد المحاولة بعد {{s}} ث',
    lockedBanner: 'محاولات كثيرة. يرجى الانتظار {{s}} ثانية.',
    otpLockedBanner: 'رموز خاطئة كثيرة. يرجى الانتظار {{s}} ثانية.',
    resendCode: 'إعادة إرسال الرمز',
    resendIn: 'إعادة الإرسال بعد {{s}} ث',
    resendFailed: 'تعذر إعادة إرسال الرمز. حاول مرة أخرى.',
    errNameInvalid: 'استخدم حروفاً فقط، من 2 إلى 50 حرفاً',
    errPasswordCommon: 'كلمة المرور شائعة جداً. اختر كلمة أقوى',
    errPasswordEmail: 'يجب ألا تحتوي كلمة المرور على اسم بريدك',
    errEmailTooLong: 'البريد الإلكتروني طويل جداً',
    logoInvalid: 'يجب أن يكون الشعار صورة PNG أو JPG أو WebP حقيقية حتى 2 ميجابايت',
    strengthWeak: 'ضعيفة',
    strengthFair: 'مقبولة',
    strengthGood: 'جيدة',
    strengthStrong: 'قوية',
    tooManyRequests: 'طلبات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.',
    network: 'خطأ في الشبكة. تحقق من اتصالك وحاول مرة أخرى.',
    errInvalidChars: 'أزل الأحرف غير المدعومة وحاول مرة أخرى',
  },
  fr: {
    tryAgainIn: 'Réessayez dans {{s}} s',
    lockedBanner: 'Trop de tentatives. Patientez {{s}} secondes.',
    otpLockedBanner: 'Trop de codes erronés. Patientez {{s}} secondes.',
    resendCode: 'Renvoyer le code',
    resendIn: 'Renvoyer dans {{s}} s',
    resendFailed: "Impossible de renvoyer le code. Réessayez.",
    errNameInvalid: 'Lettres uniquement, entre 2 et 50 caractères',
    errPasswordCommon: 'Ce mot de passe est trop courant. Choisissez-en un plus fort',
    errPasswordEmail: "Le mot de passe ne doit pas contenir le nom de votre e-mail",
    errEmailTooLong: "L'adresse e-mail est trop longue",
    logoInvalid: "Le logo doit être une vraie image PNG, JPG ou WebP de 2 Mo maximum",
    strengthWeak: 'Faible',
    strengthFair: 'Moyen',
    strengthGood: 'Bon',
    strengthStrong: 'Fort',
    tooManyRequests: 'Trop de requêtes. Patientez un instant puis réessayez.',
    network: 'Erreur réseau. Vérifiez votre connexion et réessayez.',
    errInvalidChars: 'Supprimez les caractères non pris en charge et réessayez',
  },
};

const T_CACHE = {};
const getT = (language) => (T_CACHE[language] ||= (key, vars) => {
  let s = NS[language]?.[key] || EXTRA[language]?.[key] || NS.en?.[key] || EXTRA.en[key] || key;
  if (vars) for (const k in vars) s = s.split(`{{${k}}}`).join(String(vars[k]));
  return s;
});

const SIGNUP_LABEL = { en: 'Sign up', ar: 'إنشاء حساب', fr: "S'inscrire" };
const SUCCESS_DELAY_MS = 1500;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\p{M}][\p{L}\p{M}\s'’.-]{1,49}$/u;
const PHONE_REGEX = /^\+?\d{10,15}$/;
const NAME_FIELDS = new Set(['first_name', 'last_name', 'name', 'firstName', 'lastName']);
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const OTP_LEN = 6;
const EMPTY_OTP = Array(OTP_LEN).fill('');
const MAX_SERVER_MSG = 200;
const MAX_EMAIL_LENGTH = 254;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const MARKUP_CHARS = /[<>]/g;
const UNSAFE_TEXT = /[<>`\\]/g;
const PASSWORD_BAD = /[\u0000-\u001F\u007F]/;
const MIN_FILL_MS = 800;
const REGISTER_MAX = 5;
const REGISTER_LOCK_MS = 60_000;
const OTP_MAX = 5;
const OTP_LOCK_MS = 30_000;
const RESEND_MAX = 3;
const RESEND_LOCK_MS = 120_000;
const RESEND_COOLDOWN_S = 60;
const THROTTLE_WINDOW_MS = 10 * 60 * 1000;
const MAX_LOCK_MS = 5 * 60 * 1000;
const COMMON_PASSWORDS = new Set([
  'password1!', 'password123!', 'qwerty123!', 'admin123!', 'welcome1!', 'passw0rd!', 'abcd1234!', 'letmein1!', 'pass@123', 'p@ssw0rd', 'p@ssword1', 'iloveyou1!',
]);

export const SHOP_TYPES = ['REPAIRER', 'SELLER', 'BOTH'];

const MULTIPART_CONFIG = {
  headers: { 'Content-Type': 'multipart/form-data' },
  transformRequest: [(data) => data],
  timeout: 120_000,
};
const JSON_CONFIG = { timeout: 30_000 };

const encoder = new TextEncoder();
const byteLength = (s) => encoder.encode(s || '').length;

export const passwordStrengthError = (v, t) => {
  if (/\s/.test(v)) return t('errNoSpaces');
  if (!/[a-z]/.test(v)) return t('errLower');
  if (!/[A-Z]/.test(v)) return t('errUpper');
  if (!/\d/.test(v)) return t('errNumber');
  if (!/[^A-Za-z0-9]/.test(v)) return t('errSymbol');
  return '';
};

export const strengthOf = (v) => (v
  ? [v.length >= MIN_PASSWORD_LENGTH, /[a-z]/.test(v) && /[A-Z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v)].filter(Boolean).length
  : 0);

const emailError = (v, t) => {
  const s = String(v || '').trim();
  if (!s) return t('errEmailRequired');
  if (s.length > MAX_EMAIL_LENGTH) return t('errEmailTooLong');
  if (!EMAIL_REGEX.test(s) || s.includes('..') || s.split('@')[0].length > 64 || /[<>"'`\\]/.test(s)) return t('errEmailInvalid');
  return '';
};

const validators = {
  email: emailError,
  phone: (v, t) => {
    const s = String(v || '').trim();
    if (!s) return t('errPhoneRequired');
    return PHONE_REGEX.test(s.replace(/[\s\-().]/g, '')) ? '' : t('errPhoneInvalid');
  },
  shopType: (v, t) => (SHOP_TYPES.includes(v) ? '' : t('errRequired')),
  password: (v, t, ctx = {}) => {
    if (!v) return t('errPasswordRequired');
    if (v.length < MIN_PASSWORD_LENGTH) return t('errPasswordMin', { min: MIN_PASSWORD_LENGTH });
    if (byteLength(v) > MAX_PASSWORD_BYTES) return t('errPasswordMax', { max: MAX_PASSWORD_BYTES });
    if (PASSWORD_BAD.test(v)) return t('errInvalidChars');
    const strength = passwordStrengthError(v, t);
    if (strength) return strength;
    if (COMMON_PASSWORDS.has(v.toLowerCase())) return t('errPasswordCommon');
    const local = String(ctx.email || '').split('@')[0].toLowerCase();
    if (local.length >= 4 && v.toLowerCase().includes(local)) return t('errPasswordEmail');
    return '';
  },
};

export const validateField = (name, value = '', t, ctx = {}) => {
  if (validators[name]) return validators[name](value, t, ctx);
  const s = String(value).trim();
  if (!s) return t('errRequired');
  if (NAME_FIELDS.has(name) && !NAME_REGEX.test(s)) return t('errNameInvalid');
  return '';
};

const MAX_LENGTH = { email: 254, phone: 20, password: 128, description: 500 };
const maxLengthOf = (name) => MAX_LENGTH[name] || 100;

export const cleanValue = (name, v) => {
  const s = String(v ?? '');
  if (name === 'password') return s;
  const base = s.normalize('NFKC').replace(CONTROL_CHARS, '').replace(UNSAFE_TEXT, '').trim();
  if (name === 'email') return base.replace(/[\s"']/g, '').toLowerCase().slice(0, MAX_LENGTH.email);
  if (name === 'phone') return base.replace(/[^\d+]/g, '').slice(0, MAX_LENGTH.phone);
  return base.replace(/\s+/g, ' ').replace(/^[=+\-@\t\r]+/, '').slice(0, maxLengthOf(name));
};

export const liveClean = (name, v) => {
  const s = String(v ?? '');
  if (name === 'password') return s.replace(CONTROL_CHARS, '').slice(0, MAX_LENGTH.password);
  const base = s.replace(CONTROL_CHARS, '').replace(UNSAFE_TEXT, '');
  if (name === 'email') return base.replace(/[\s"']/g, '').slice(0, MAX_LENGTH.email);
  if (name === 'phone') return base.replace(/[^\d+\s\-().]/g, '').slice(0, MAX_LENGTH.phone);
  return base.slice(0, maxLengthOf(name));
};

const isCanceled = (err) => err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError';

const safeMessage = (err, fallback) => {
  const m = err?.response?.data?.message;
  if (typeof m !== 'string') return fallback;
  const cleaned = m.replace(CONTROL_CHARS, '').replace(MARKUP_CHARS, '').trim();
  return cleaned.length > 0 && cleaned.length <= MAX_SERVER_MSG ? cleaned : fallback;
};

const retryAfterMs = (err) => {
  const raw = Number(err?.response?.headers?.['retry-after']);
  return Number.isFinite(raw) && raw > 0 ? Math.min(raw * 1000, MAX_LOCK_MS) : REGISTER_LOCK_MS;
};

const readHead = (file) => new Promise((resolve) => {
  try {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = () => resolve(null);
    reader.readAsArrayBuffer(file.slice(0, 12));
  } catch {
    resolve(null);
  }
});

export const sniffImage = async (file) => {
  const b = await readHead(file);
  if (!b || b.length < 12) return false;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const webp = b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return png || jpg || webp;
};

const readThrottle = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    if (v && typeof v === 'object') {
      return { count: Number(v.count) || 0, until: Number(v.until) || 0, level: Number(v.level) || 0, start: Number(v.start) || 0 };
    }
  } catch { }
  return { count: 0, until: 0, level: 0, start: 0 };
};
const writeThrottle = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { } };
const clearThrottle = (key) => { try { localStorage.removeItem(key); } catch { } };

const useThrottle = (key, max, lockMs) => {
  const [until, setUntil] = useState(() => readThrottle(key).until);
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((readThrottle(key).until - Date.now()) / 1000)));

  useEffect(() => {
    if (until <= Date.now()) { setSeconds(0); return undefined; }
    let id;
    const tick = () => {
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setSeconds(s);
      if (s === 0) {
        clearInterval(id);
        writeThrottle(key, { ...readThrottle(key), until: 0 });
      }
    };
    id = setInterval(tick, 1000);
    tick();
    return () => clearInterval(id);
  }, [until, key]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== key && e.key !== null) return;
      setUntil(readThrottle(key).until);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  const isLocked = useCallback(() => readThrottle(key).until > Date.now(), [key]);

  const lockFor = useCallback((ms) => {
    const u = Date.now() + Math.min(ms, MAX_LOCK_MS);
    writeThrottle(key, { ...readThrottle(key), count: 0, until: u });
    setUntil(u);
  }, [key]);

  const fail = useCallback(() => {
    const now = Date.now();
    const cur = readThrottle(key);
    const fresh = now - cur.start > THROTTLE_WINDOW_MS;
    const count = (fresh ? 0 : cur.count) + 1;
    const start = fresh ? now : cur.start;
    const level = fresh ? 0 : cur.level;
    if (count >= max) {
      const u = now + Math.min(lockMs * 2 ** level, MAX_LOCK_MS);
      writeThrottle(key, { count: 0, until: u, level: level + 1, start });
      setUntil(u);
    } else {
      writeThrottle(key, { count, until: 0, level, start });
    }
  }, [key, max, lockMs]);

  const reset = useCallback(() => clearThrottle(key), [key]);

  return { seconds, locked: seconds > 0, isLocked, lockFor, fail, reset };
};

export const f = (name, label, icon, placeholder = label, extra = {}) => ({ name, label, icon, placeholder, ...extra });
export const NAME_F = (ac) => f('name', 'fullName', FiUser, 'fullName', { autoComplete: ac });
export const EMAIL_F = f('email', 'email', FiMail, 'phEmail', { type: 'email', autoComplete: 'email', autoCapitalize: 'none', spellCheck: false });
export const PHONE_F = f('phone', 'phone', FiPhone, 'phone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' });

const ILLO = {
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  check: (
    <>
      <circle cx="24" cy="24" r="17" fill="#39ff88" />
      <path d="M16 24.5l6 6 11-12.5" strokeWidth="3.2" />
    </>
  ),
};

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--txt)" stroke="none" opacity=".1" />
    {ILLO[name] || ILLO.shield}
  </svg>
));

const IconTile = memo(({ name, className = 'h-10 w-10' }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center ${className}`}>
    <Illo name={name} className="h-full w-full" />
  </span>
));

const Spinner = () => <span aria-hidden="true" className="inline-block h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />;

const Pane = memo(({ className = '', children }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (prefersReduced() || !ref.current) return undefined;
    const tween = gsap.fromTo(
      ref.current,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out', clearProps: 'opacity,transform' },
    );
    return () => tween.kill();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
});

const InlineError = memo(({ message }) => (
  <div role="alert" className="lg-err flex items-start gap-2 text-[color:var(--err)]">
    <FiAlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 flex-shrink-0" />
    <p className="min-w-0 break-words text-sm font-bold leading-snug">{message}</p>
  </div>
));

const LockMeter = memo(({ seconds, text }) => {
  const spanRef = useRef(seconds);
  if (seconds > spanRef.current) spanRef.current = seconds;
  return (
    <div role="status" aria-live="polite" className="lg-pop space-y-2">
      <p className="flex items-center gap-2 text-sm font-bold text-[color:var(--err)]">
        <FiClock aria-hidden="true" className="h-4 w-4 flex-shrink-0" />
        <span className="min-w-0">{text}</span>
      </p>
      <div aria-hidden="true" className="h-2.5 w-full overflow-hidden rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)]">
        <div
          className="h-full origin-left rounded-full bg-[color:var(--err)] transition-transform duration-1000 ease-linear rtl:origin-right motion-reduce:transition-none"
          style={{ transform: `scaleX(${Math.min(1, seconds / Math.max(1, spanRef.current))})` }}
        />
      </div>
    </div>
  );
});

const StrengthMeter = memo(({ score, t }) => {
  const labels = ['', t('strengthWeak'), t('strengthFair'), t('strengthGood'), t('strengthStrong')];
  return (
    <div className="space-y-1.5">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`h-2 flex-1 origin-left rounded-full border border-solid border-[color:var(--ln)] transition-[background-color,transform] duration-300 motion-reduce:transition-none ${score >= i ? 'scale-x-100 bg-[#39ff88]' : 'scale-x-95 bg-[color:var(--sf2)]'}`}
          />
        ))}
      </div>
      <p role="status" aria-live="polite" className="text-xs font-bold text-[color:var(--mu)]">{labels[score]}</p>
    </div>
  );
});

const AuthInput = memo(({ id, label, icon: Icon, error, trailing, flush = false, ...rest }) => (
  <div data-rise className="w-full space-y-1.5">
    {label && <label htmlFor={id} className="block text-sm font-bold">{label}</label>}
    <div
      className={`${FIELD} ${flush ? 'overflow-hidden pe-0' : trailing ? 'pe-2' : 'pe-4'} ${rest.disabled ? 'opacity-60' : ''} ${
        error ? 'lg-shake border-[color:var(--err)]' : 'border-[color:var(--bd)]'
      }`}
    >
      <input
        id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
        className="h-full min-w-0 flex-1 bg-transparent text-base font-bold outline-none placeholder:font-medium placeholder:text-[color:var(--mu)]"
        {...rest}
      />
      {trailing}
    </div>
    {error && (
      <p id={`${id}-err`} className="lg-err flex items-center gap-1 text-xs font-bold text-[color:var(--err)]">
        <FiAlertTriangle aria-hidden="true" className="h-3 w-3 flex-shrink-0" /><span className="min-w-0 break-words">{error}</span>
      </p>
    )}
  </div>
));

const SelectField = memo(({ id, label, icon: Icon, error, children, ...rest }) => (
  <div data-rise className="w-full space-y-1.5">
    <label htmlFor={id} className="block text-sm font-bold">{label}</label>
    <div
      className={`${FIELD} relative pe-4 ${rest.disabled ? 'opacity-60' : ''} ${
        error ? 'lg-shake border-[color:var(--err)]' : 'border-[color:var(--bd)]'
      }`}
    >
      <select
        id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
        className="h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pe-6 text-base font-bold outline-none" {...rest}
      >
        {children}
      </select>
      <FiChevronDown aria-hidden="true" className="pointer-events-none absolute end-4 h-4 w-4" />
    </div>
    {error && (
      <p id={`${id}-err`} role="alert" className="lg-err flex items-center gap-1 text-xs font-bold text-[color:var(--err)]">
        <FiAlertTriangle aria-hidden="true" className="h-3 w-3 flex-shrink-0" /><span className="min-w-0 break-words">{error}</span>
      </p>
    )}
  </div>
));

const ShowToggle = memo(({ shown, onToggle, t }) => (
  <button
    type="button" onClick={onToggle} aria-label={shown ? t('hidePassword') : t('showPassword')} aria-pressed={shown}
    className={`flex h-full w-14 flex-shrink-0 cursor-pointer items-center justify-center border-s border-solid border-[color:var(--bd)] text-[color:var(--acc)] transition-colors duration-150 motion-reduce:transition-none ${HOVER_OK}:hover:bg-[color:var(--sf)] ${FOCUS}`}
  >
    {shown ? <FiEyeOff aria-hidden="true" className="h-5 w-5" /> : <FiEye aria-hidden="true" className="h-5 w-5" />}
  </button>
));

const OTPStep = memo(({ email, onSuccess, onBack, t }) => {
  const [otp, setOtp] = useState(EMPTY_OTP);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(RESEND_COOLDOWN_S);
  const inputsRef = useRef([]);
  const busyRef = useRef(false);
  const abortRef = useRef(null);
  const otpThrottle = useThrottle('signupOtpThrottle', OTP_MAX, OTP_LOCK_MS);
  const resendThrottle = useThrottle('signupResendThrottle', RESEND_MAX, RESEND_LOCK_MS);

  const otpCode = useMemo(() => otp.join(''), [otp]);
  const locked = otpThrottle.locked;

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const id = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [countdown]);

  const change = useCallback((i, v) => {
    if (!/^\d*$/.test(v)) return;
    setOtp((prev) => { const n = [...prev]; n[i] = v.slice(-1); return n; });
    setError('');
    if (v && i < OTP_LEN - 1) inputsRef.current[i + 1]?.focus();
  }, []);

  const keyDown = useCallback((i, e) => {
    if (e.key === 'Backspace' && !e.currentTarget.value && i > 0) inputsRef.current[i - 1]?.focus();
  }, []);

  const paste = useCallback((e) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LEN);
    if (!digits) return;
    e.preventDefault();
    const n = [...EMPTY_OTP];
    digits.split('').forEach((c, i) => { n[i] = c; });
    setOtp(n);
    setError('');
    inputsRef.current[Math.min(digits.length, OTP_LEN - 1)]?.focus();
  }, []);

  const verify = useCallback(async () => {
    if (busyRef.current || otpThrottle.isLocked()) return;
    if (!/^\d{6}$/.test(otpCode)) { setError(t('otpIncomplete')); return; }
    busyRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    let ok = false;
    try {
      await api.post('/api/auth/verify-email', { email, optCode: otpCode }, { signal: controller.signal, timeout: 30_000 });
      ok = true;
      otpThrottle.reset();
      setDone(true);
      toast({ icon: 'success', title: t('verifiedTitle'), text: t('verifiedText'), timer: 2500 });
      onSuccess();
    } catch (err) {
      if (!isCanceled(err)) {
        if (err?.response?.status === 429) otpThrottle.lockFor(retryAfterMs(err));
        else otpThrottle.fail();
        setError(err?.response ? safeMessage(err, t('otpInvalid')) : t('network'));
        setOtp(EMPTY_OTP);
        inputsRef.current[0]?.focus();
      }
    } finally {
      if (!ok) { busyRef.current = false; setLoading(false); }
    }
  }, [otpCode, email, onSuccess, t, otpThrottle]);

  const resend = useCallback(async () => {
    if (countdown > 0 || busyRef.current || resendThrottle.isLocked()) return;
    busyRef.current = true;
    setLoading(true);
    resendThrottle.fail();
    try {
      abortRef.current?.abort();
      abortRef.current = new AbortController();
      await api.get('/api/auth/get-code', { params: { email }, signal: abortRef.current.signal, timeout: 30_000 });
      setCountdown(RESEND_COOLDOWN_S);
      setOtp(EMPTY_OTP);
      setError('');
      inputsRef.current[0]?.focus();
    } catch (err) {
      if (!isCanceled(err)) {
        if (err?.response?.status === 429) resendThrottle.lockFor(retryAfterMs(err));
        setError(t('resendFailed'));
      }
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }, [countdown, email, resendThrottle, t]);

  if (done) {
    return (
      <div role="status" className="lg-pop space-y-4 py-2 text-center">
        <IconTile name="check" className="mx-auto h-20 w-20" />
        <div>
          <p className="text-lg font-bold">{t('verifiedTitle')}</p>
          <p className="mt-1 text-sm font-medium text-[color:var(--mu)]">{t('verifiedText')}</p>
        </div>
      </div>
    );
  }

  const resendBlocked = countdown > 0 || loading || resendThrottle.locked;

  return (
    <div className="lg-pop w-full space-y-4">
      <div className="space-y-3 text-center">
        <IconTile name="shield" className="mx-auto h-16 w-16" />
        <div>
          <h2 className="text-lg font-bold sm:text-xl">{t('otpTitle')}</h2>
          <p className="mx-auto mt-2 max-w-full break-words text-sm font-medium text-[color:var(--mu)]">
            {t('otpSent')} <b className="break-all text-[color:var(--acc)]" dir="ltr">{email}</b>
          </p>
        </div>
      </div>

      <div className="flex w-full justify-center gap-1.5 sm:gap-2" dir="ltr" onPaste={paste}>
        {otp.map((d, i) => (
          <input
            key={i} ref={(el) => { inputsRef.current[i] = el; }} type="text" inputMode="numeric" pattern="[0-9]*"
            autoComplete="one-time-code" maxLength={1} value={d} aria-label={t('digit', { n: i + 1 })}
            aria-invalid={!!error} autoFocus={i === 0} disabled={locked || loading}
            onChange={(e) => change(i, e.target.value)} onKeyDown={(e) => keyDown(i, e)}
            className={`${OTP_BOX} ${error ? 'lg-shake border-[color:var(--err)]' : 'border-[color:var(--bd)]'}`}
          />
        ))}
      </div>

      {error && !locked && <InlineError message={error} />}
      {locked && <LockMeter seconds={otpThrottle.seconds} text={t('otpLockedBanner', { s: otpThrottle.seconds })} />}

      <button
        type="button" onClick={verify} disabled={loading || locked || otpCode.length !== OTP_LEN}
        className={`${PRIMARY} min-h-14 w-full justify-center px-4 py-3 text-base`}
      >
        {loading ? <><Spinner /> {t('verifying')}</> : t('verify')}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} disabled={loading} className={`${LINK} text-sm`}>
          <FiArrowLeft aria-hidden="true" className="h-3.5 w-3.5 rtl:rotate-180" /> {t('back')}
        </button>
        <button type="button" onClick={resend} disabled={resendBlocked} className={`${LINK} text-sm`}>
          <FiRefreshCw aria-hidden="true" className={`h-3.5 w-3.5 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`} />
          {countdown > 0 ? t('resendIn', { s: countdown }) : t('resendCode')}
        </button>
      </div>
    </div>
  );
});

const SignupForm = memo(({
  cfg, values, errors, touched, onChange, onBlur, onSubmit, loading, locked, secondsLeft, honeyRef,
  showPw, onTogglePw, t, language, logoFile, onLogoChange,
}) => {
  const errOf = (n) => (touched[n] ? errors[n] || '' : '');
  const pwToggle = useMemo(() => <ShowToggle shown={showPw} onToggle={onTogglePw} t={t} />, [showPw, onTogglePw, t]);
  const score = useMemo(() => strengthOf(values.password), [values.password]);

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="on" className="relative w-full space-y-4" aria-busy={loading}>
      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
        {cfg.fields.map(({ name, label, icon, placeholder, type = 'text', autoComplete, options, ...extra }) => {
          const id = `${cfg.role}-${name}`;
          const error = errOf(name);
          if (type === 'select') {
            return (
              <SelectField
                key={name} id={id} name={name} label={t(label)} icon={icon} error={error}
                value={values[name]} disabled={loading} onChange={onChange} onBlur={onBlur}
              >
                <option value="">{t(placeholder)}</option>
                {options.map((o) => <option key={o.value} value={o.value}>{t(o.labelKey)}</option>)}
              </SelectField>
            );
          }
          return (
            <AuthInput
              key={name} id={id} name={name} label={t(label)} icon={icon} type={type}
              value={values[name]} placeholder={t(placeholder)} autoComplete={autoComplete} disabled={loading}
              maxLength={maxLengthOf(name)} dir={type === 'email' || type === 'tel' ? 'ltr' : undefined}
              onChange={onChange} onBlur={onBlur} error={error} {...extra}
            />
          );
        })}
      </div>

      {cfg.withLogo && (
        <div data-rise className="w-full space-y-1.5">
          <label htmlFor="shop-logo" className="block text-sm font-bold">{getLogoT(language).label}</label>
          <LogoDropzone id="shop-logo" file={logoFile} onChange={onLogoChange} disabled={loading} language={language} />
        </div>
      )}

      <div className="w-full space-y-2.5">
        <AuthInput
          id={`${cfg.role}-password`} name="password" label={t('passwordLabel')} icon={FiLock} flush
          type={showPw ? 'text' : 'password'} value={values.password} placeholder={t('passwordPlaceholder')} autoComplete="new-password"
          maxLength={maxLengthOf('password')} disabled={loading}
          onChange={onChange} onBlur={onBlur} error={errOf('password')} trailing={pwToggle}
        />
        {values.password && <StrengthMeter score={score} t={t} />}
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0" style={{ insetInlineStart: '-9999px' }}>
        <label>
          Website
          <input ref={honeyRef} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      {errors.general && !locked && <InlineError message={errors.general} />}

      <button data-rise type="submit" disabled={loading || locked} className={`${PRIMARY} min-h-14 w-full justify-center px-4 py-3 text-base`}>
        {loading ? <><Spinner /> {t('creating')}</> : locked ? t('tryAgainIn', { s: secondsLeft }) : (SIGNUP_LABEL[language] || SIGNUP_LABEL.en)}
      </button>

      {locked && <LockMeter seconds={secondsLeft} text={t('lockedBanner', { s: secondsLeft })} />}
    </form>
  );
});

export const SignupPage = memo(({ config, darkMode: darkProp = false, toggleDarkMode }) => {
  const language = useAppLanguage();
  const { darkMode, toggle: handleTheme } = useAuthTheme(darkProp, toggleDarkMode);
  const t = getT(language);
  const navigate = useNavigate();
  useLenis();

  const names = useMemo(() => [...config.fields.map((x) => x.name), 'password'], [config]);
  const [values, setValues] = useState(() => Object.fromEntries(names.map((n) => [n, ''])));
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const busyRef = useRef(false);
  const abortRef = useRef(null);
  const leaveTimer = useRef();
  const rootRef = useRef(null);
  const honeyRef = useRef(null);
  const mountedAt = useRef(Date.now());
  const throttle = useThrottle('signupThrottle', REGISTER_MAX, REGISTER_LOCK_MS);

  useEffect(() => { document.title = t('pageTitle'); }, [t]);
  useEffect(() => () => { abortRef.current?.abort(); clearTimeout(leaveTimer.current); }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-bg]', { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: 1.4, ease: 'power2.out', clearProps: 'opacity,transform' });
      gsap.from('[data-hero]', { opacity: 0, y: 18, duration: 0.5, ease: 'power3.out', delay: 0.05, clearProps: 'opacity,transform' });
      gsap.from('[data-rise]', { opacity: 0, y: 12, duration: 0.4, ease: 'power3.out', stagger: 0.05, delay: 0.2, clearProps: 'opacity,transform' });
    }, root);
    return () => ctx.revert();
  }, []);

  const handleChange = useCallback((e) => {
    const { name } = e.target;
    const value = liveClean(name, e.target.value);
    setValues((p) => ({ ...p, [name]: value }));
    setErrors((p) => ({ ...p, [name]: validateField(name, value, t), general: '' }));
  }, [t]);

  const handleBlur = useCallback((e) => {
    const { name, value } = e.target;
    setTouched((p) => ({ ...p, [name]: true }));
    setErrors((p) => ({ ...p, [name]: validateField(name, value, t) }));
  }, [t]);

  const handleLogo = useCallback(async (file) => {
    if (!file) { setLogoFile(null); return; }
    const okMeta = LOGO_TYPES.includes(file.type) && file.size > 0 && file.size <= LOGO_MAX_BYTES;
    const okBytes = okMeta && await sniffImage(file);
    if (!okBytes) {
      toast({ icon: 'error', title: t('registerFailedTitle'), text: t('logoInvalid'), timer: 3500 });
      return;
    }
    setLogoFile(file);
  }, [t]);

  const register = useCallback(async (payload, email) => {
    if (busyRef.current) return;
    busyRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const reqConfig = payload instanceof FormData
        ? { ...MULTIPART_CONFIG, signal: controller.signal }
        : { ...JSON_CONFIG, signal: controller.signal };
      const res = await api.post(config.endpoint, payload, reqConfig);
      if (res?.data?.logoWarning) {
        const lt = getLogoT(language);
        toast({ icon: 'warning', title: lt.warnTitle, text: lt.warn, timer: 5000 });
      }
      setValues((p) => ({ ...p, password: '' }));
      setShowPw(false);
      setPendingEmail(email);
      setOtpStep(true);
    } catch (err) {
      if (isCanceled(err)) return;
      const status = err?.response?.status;
      if (status === 429) {
        throttle.lockFor(retryAfterMs(err));
        setErrors((p) => ({ ...p, general: t('tooManyRequests') }));
        toast({ icon: 'error', title: t('registerFailedTitle'), text: t('tooManyRequests'), timer: 3500 });
      } else if (status === 409) {
        const msg = safeMessage(err, t('emailExists'));
        setErrors((p) => ({ ...p, email: msg, general: '' }));
        setTouched((p) => ({ ...p, email: true }));
        toast({ icon: 'error', title: t('emailExistsTitle'), text: msg, timer: 3500 });
      } else {
        const msg = err?.response ? safeMessage(err, t('registerFailed')) : t('network');
        setErrors((p) => ({ ...p, general: msg }));
        toast({ icon: 'error', title: t('registerFailedTitle'), text: msg, timer: 3500 });
      }
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }, [config.endpoint, t, language, throttle]);

  const handleSubmit = useCallback((e) => {
    e.preventDefault();
    if (busyRef.current || throttle.isLocked()) return;
    const cleaned = Object.fromEntries(names.map((n) => [n, cleanValue(n, values[n])]));
    const errs = {};
    names.forEach((n) => { const m = validateField(n, cleaned[n], t, cleaned); if (m) errs[n] = m; });
    setTouched(Object.fromEntries(names.map((n) => [n, true])));
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (honeyRef.current?.value || Date.now() - mountedAt.current < MIN_FILL_MS) {
      setErrors({ general: t('registerFailed') });
      return;
    }
    throttle.fail();
    register(config.toPayload ? config.toPayload(cleaned, logoFile) : cleaned, cleaned.email);
  }, [names, values, logoFile, register, t, config, throttle]);

  const togglePw = useCallback(() => setShowPw((p) => !p), []);

  const handleOtpSuccess = useCallback(() => {
    clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => navigate('/login'), SUCCESS_DELAY_MS);
  }, [navigate]);

  const handleOtpBack = useCallback(() => { setOtpStep(false); setPendingEmail(''); }, []);

  return (
    <div
      ref={rootRef}
      dir={languageDirection(language)} lang={language}
      className={`lg ${darkMode ? 'lg-dark' : ''} relative min-h-screen min-h-[100dvh] [overflow-x:clip]`}
    >
      <Toaster darkMode={darkMode} />
      <AuthBackdrop darkMode={darkMode} />

      <header className="absolute inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Tech Restore" className={`flex-shrink-0 rounded-md ${FOCUS}`}>
            <img src={logo} alt="Tech Restore" className="h-8 w-auto sm:h-10" width={120} height={36} decoding="async" fetchPriority="high" />
          </Link>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <AuthToggles language={language} darkMode={darkMode} onToggleTheme={handleTheme} />
            <span className="hidden truncate text-sm font-semibold text-[color:var(--mu)] md:block">{t('haveAccount')}</span>
            <Link to="/login" className={`${PRIMARY_PILL} flex-shrink-0 justify-center px-5 py-2 text-xs sm:px-6 sm:text-sm`}>{t('signIn')}</Link>
          </div>
        </div>
      </header>

      <main
        aria-busy={loading}
        className="relative z-10 mx-auto flex min-h-screen min-h-[100dvh] w-full max-w-7xl items-center justify-center px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[calc(6rem+env(safe-area-inset-top))] sm:px-6 lg:px-10"
      >
        <div data-hero className="ab-glass w-full max-w-[40rem] rounded-[2rem] border border-solid border-[color:var(--ln)] p-6 sm:p-10">
          <h1 data-rise className="break-words text-3xl font-extrabold leading-tight tracking-[-0.02em] rtl:tracking-normal sm:text-4xl">
            {t('titleBefore')}{' '}<span className="text-[color:var(--acc)]">{t('titleAccent')}</span>
          </h1>
          <p data-rise className="mt-3 text-base font-medium leading-relaxed text-[color:var(--mu)] sm:text-lg">{t('subtitle')}</p>

          <Pane key={otpStep ? 'otp' : 'form'} className="mt-7 space-y-5">
            {otpStep ? (
              <OTPStep email={pendingEmail} onSuccess={handleOtpSuccess} onBack={handleOtpBack} t={t} />
            ) : (
              <>
                <SignupForm
                  cfg={config} values={values} errors={errors} touched={touched}
                  onChange={handleChange} onBlur={handleBlur} onSubmit={handleSubmit} loading={loading}
                  locked={throttle.locked} secondsLeft={throttle.seconds} honeyRef={honeyRef}
                  showPw={showPw} onTogglePw={togglePw} t={t}
                  language={language} logoFile={logoFile} onLogoChange={handleLogo}
                />
                <p data-rise className="text-center text-sm font-semibold text-[color:var(--mu)]">
                  {t('haveAccount')} <Link to="/login" className={`${LINK} text-[color:var(--acc)]`}>{t('loginHere')}</Link>
                </p>
              </>
            )}
          </Pane>
        </div>
      </main>
    </div>
  );
});