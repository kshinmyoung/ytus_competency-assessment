"use client";

/**
 * 언어 선택기. 네 언어뿐이라 목록을 접어 두지 않고 그대로 펼친다 —
 * 한국어를 못 읽는 학생이 '언어' 라는 글자를 찾아 누를 필요가 없어야 한다.
 *
 * 각 언어 이름은 그 언어로 적는다(Tiếng Việt, 中文). 번역하지 않는다.
 */

import { Languages } from "lucide-react";
import { LOCALES } from "@/lib/i18n";
import { useLocale } from "@/components/LocaleProvider";

export default function LanguageSwitcher({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { locale, setLocale } = useLocale();
  const dark = tone === "dark";

  return (
    <div
      className={`flex items-center gap-1 rounded-full border px-1.5 py-1 ${
        dark ? "border-ys-navy-line bg-ys-navy-soft" : "border-slate-200 bg-white"
      }`}
    >
      <Languages className={`ml-0.5 h-3.5 w-3.5 ${dark ? "text-ys-mist" : "text-ys-ink-soft"}`} aria-hidden="true" />
      {LOCALES.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLocale(l.code)}
          aria-current={locale === l.code}
          lang={l.code}
          title={l.english}
          className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium transition ${
            locale === l.code
              ? dark ? "bg-ys-gold text-ys-navy" : "bg-ys-blue text-white"
              : dark ? "text-ys-mist hover:text-ys-gold" : "text-ys-ink-soft hover:bg-slate-100"
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
