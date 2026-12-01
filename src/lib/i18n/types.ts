/**
 * 다국어 지원의 기준 — 지원 언어와 사전 타입.
 *
 * 왜 URL 에 언어를 넣지 않는가:
 * 이 앱은 40개 화면이 전부 "use client" 이고 로그인으로 막혀 있다.
 * app/[locale]/ 로 라우트를 다시 짜면 모든 경로를 건드려야 하고 얻는 것은 SEO 뿐인데,
 * 로그인 뒤 화면은 검색에 걸리지 않는다. 그래서 언어는 URL 이 아니라
 * students.preferred_locale 과 localStorage 에 둔다.
 *
 * 측정 도구 주의:
 * 역량진단 문항을 번역해 내보낼 때는 응답에 어떤 언어로 답했는지 반드시 남긴다
 * (assessment_responses.locale). 번역본 점수가 한국어 점수와 같은 것을 재는지는
 * 번역만으로 보장되지 않는다. 언어를 남겨 두지 않으면 나중에 확인할 방법이 없다.
 */

export const LOCALES = [
  { code: "ko", label: "한국어", english: "Korean" },
  { code: "en", label: "English", english: "English" },
  { code: "vi", label: "Tiếng Việt", english: "Vietnamese" },
  { code: "zh", label: "中文", english: "Chinese" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

export const DEFAULT_LOCALE: Locale = "ko";

export const LOCALE_CODES = LOCALES.map((l) => l.code) as readonly Locale[];

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALE_CODES as readonly string[]).includes(value);
}

/**
 * 사전은 평평한 점 표기 키를 쓴다 (nav.home, login.submit).
 * 한국어 사전이 기준이고, 나머지 언어는 같은 키를 채운다.
 */
export type Dictionary = Record<string, string>;
