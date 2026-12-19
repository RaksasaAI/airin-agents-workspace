import {
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { LocaleContext } from "@/context/locale-context-shared";
import {
  type MessageKey,
  type MessageVars,
  setCurrentLocale,
  translate,
} from "@/lib/i18n";
import {
  type AppLocale,
  applyDocumentLocale,
  getInitialLocale,
  persistLocale,
} from "@/lib/locale";

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>(getInitialLocale);

  // `t()` outside components reads this. Set during render so the children
  // below already see the new language.
  setCurrentLocale(locale);

  useEffect(() => {
    applyDocumentLocale(locale);
    persistLocale(locale);
  }, [locale]);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: MessageVars) => translate(locale, key, vars),
    [locale]
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );

  return (
    <LocaleContext.Provider value={value}>
      {/* A new language remounts the app, so text from `t()` updates too.
          Query data lives outside the tree and is kept. */}
      <Fragment key={locale}>{children}</Fragment>
    </LocaleContext.Provider>
  );
}
