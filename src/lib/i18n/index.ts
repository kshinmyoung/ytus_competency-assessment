/**
 * 다국어 사전과 번역 함수.
 *
 * 화면에서는 `const t = useT()` 로 받아 `t("nav.home")` 처럼 쓴다.
 * 사전에 없는 키는 키 자체를 돌려주므로 화면이 비지 않는다 — 번역을 빠뜨렸을 때
 * 빈 칸이 아니라 키가 보이는 쪽이 찾기 쉽다.
 */
import { DEFAULT_LOCALE, type Dictionary, type Locale } from "./types";
import ko from "./ko";
import en from "./en";
import vi from "./vi";
import zh from "./zh";

export { LOCALES, LOCALE_CODES, DEFAULT_LOCALE, isLocale } from "./types";
export type { Locale, Dictionary } from "./types";

const DICTIONARIES: Record<Locale, Dictionary> = { ko, en, vi, zh };

/** 치환은 {name} 형태만 쓴다. */
export function translate(
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const dict = DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
  // 번역이 비어 있으면 한국어로 떨어진다. 빈 문자열을 일부러 쓴 키('nav.nameSuffix')도
  // 있으므로 '키가 없는 것' 과 '빈 값인 것' 을 구분한다.
  const raw = key in dict ? dict[key] : DICTIONARIES[DEFAULT_LOCALE][key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name) => String(vars[name] ?? m));
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}
