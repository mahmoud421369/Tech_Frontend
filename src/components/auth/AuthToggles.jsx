import React, { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LuLanguages, LuSun, LuMoon } from 'react-icons/lu';
import { gsap } from 'gsap';
import { languageDirection } from '../../common/utils/useAppLanguage';

const LANGS = [['en', 'English'], ['ar', 'العربية']];
const LANG_NAMES = Object.fromEntries(LANGS);
const LANG_LABEL = { en: 'Switch language', ar: 'تبديل اللغة' };
const THEME_LABEL = { en: 'Toggle theme', ar: 'تبديل المظهر' };

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const CHIP = `inline-flex h-10 min-w-10 flex-none cursor-pointer select-none items-center justify-center gap-1.5 rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] px-2.5 text-sm font-bold leading-5 text-[color:var(--tx)] outline-none transition-[background-color,transform] duration-150 ease-out active:scale-95 motion-reduce:transition-none [@media(hover:hover)]:hover:bg-[color:var(--sf2)] ${FOCUS}`;

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const applyLanguage = (lang) => {
  try { window.localStorage.setItem('appLanguage', lang); } catch { }
  document.documentElement.lang = lang;
  document.documentElement.dir = languageDirection(lang);
  window.dispatchEvent(new Event('appLanguageChanged'));
};


const THEME_KEY = 'authDarkOverride';
const readTheme = () => {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return v === 'true' ? true : v === 'false' ? false : null;
  } catch { return null; }
};
const writeTheme = (v) => { try { window.localStorage.setItem(THEME_KEY, String(v)); } catch { } };

export const useAuthTheme = (darkProp, toggleDarkMode) => {
  const controlled = typeof toggleDarkMode === 'function';
  const [dark, setDark] = useState(() => (controlled ? !!darkProp : (readTheme() ?? !!darkProp)));

  useEffect(() => {
    if (controlled) setDark(!!darkProp);
  }, [controlled, darkProp]);

  const toggle = useCallback(() => {
    if (controlled) { toggleDarkMode(); return; }
    setDark((v) => { const n = !v; writeTheme(n); return n; });
  }, [controlled, toggleDarkMode]);

  return { darkMode: dark, toggle };
};

const ThemeGlyph = memo(({ darkMode }) => {
  const ref = useRef(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    if (!ref.current || prefersReduced()) return undefined;
    const tween = gsap.fromTo(
      ref.current,
      { rotate: -70, scale: 0.6, autoAlpha: 0 },
      { rotate: 0, scale: 1, autoAlpha: 1, duration: 0.2, ease: 'back.out(2.4)', force3D: true, clearProps: 'transform,opacity,visibility' },
    );
    return () => { tween.kill(); };
  }, [darkMode]);
  const Glyph = darkMode ? LuMoon : LuSun;
  return <span ref={ref} className="inline-flex flex-none will-change-transform"><Glyph aria-hidden="true" size={20} /></span>;
});

const AuthToggles = memo(({ language, darkMode, onToggleTheme }) => {
  const index = Math.max(0, LANGS.findIndex(([v]) => v === language));
  const next = LANGS[(index + 1) % LANGS.length][0];
  const switchLang = useCallback(() => applyLanguage(next), [next]);
  const label = LANG_LABEL[language] || LANG_LABEL.en;
  const themeLabel = THEME_LABEL[language] || THEME_LABEL.en;

  return (
    <div className="flex flex-none items-center gap-2">
      <button
        type="button"
        onClick={switchLang}
        lang={next}
        aria-label={`${label}: ${LANG_NAMES[next]}`}
        title={LANG_NAMES[next]}
        className={CHIP}
      >
        <LuLanguages aria-hidden="true" size={18} />
        <span className="hidden sm:inline">{LANG_NAMES[next]}</span>
      </button>
      {(
        <button
          type="button"
          role="switch"
          aria-checked={!!darkMode}
          aria-label={themeLabel}
          title={themeLabel}
          onClick={onToggleTheme}
          className={CHIP}
        >
          <ThemeGlyph darkMode={!!darkMode} />
        </button>
      )}
    </div>
  );
});

export default AuthToggles;