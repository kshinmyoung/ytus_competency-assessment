"use client";

/**
 * 언어 상태를 들고 있는 전역 공급자.
 *
 * 읽는 순서:
 *   1) localStorage — 첫 렌더에 바로 쓸 수 있어 한국어가 깜빡이지 않는다
 *   2) students.preferred_locale — 다른 기기에서 고른 언어를 따라온다 (저장값이 없을 때만)
 * 바꿀 때는 둘 다에 쓴다. 로그인 전에는 localStorage 만 쓴다.
 *
 * localStorage 는 React 밖의 상태라 useSyncExternalStore 로 읽는다.
 * effect 에서 읽어 setState 하면 첫 프레임이 한국어로 그려진 뒤 바뀌어,
 * 한국어를 못 읽는 학생에게 글자가 한 번 깜빡인다.
 *
 * preferred_locale 은 그동안 칸만 있고 아무도 읽지 않았다. 여기가 첫 사용처다.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { DEFAULT_LOCALE, isLocale, translate, type Locale } from "@/lib/i18n";
import { getCurrentStudentId, supabase } from "@/lib/supabase";

const STORAGE_KEY = "ys_locale";

/** localStorage 가 바뀐 것을 React 에 알리는 통로. 같은 탭에서는 storage 이벤트가 안 온다. */
const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((fn) => fn());
}
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}
function readStored(): Locale | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return isLocale(v) ? v : null;
  } catch {
    // 사생활 보호 모드에서는 접근 자체가 던진다
    return null;
  }
}
/** 서버 렌더와 하이드레이션 때는 저장값을 알 수 없다. */
function readServer(): Locale | null {
  return null;
}

type LocaleContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export default function LocaleProvider({ children }: { children: React.ReactNode }) {
  const stored = useSyncExternalStore(subscribe, readStored, readServer);
  /** 계정에 저장된 언어. 이 기기에 고른 값이 없을 때만 쓴다. */
  const [fromAccount, setFromAccount] = useState<Locale | null>(null);

  const locale: Locale = stored ?? fromAccount ?? DEFAULT_LOCALE;

  useEffect(() => {
    let alive = true;
    (async () => {
      const sid = await getCurrentStudentId();
      if (!alive || !sid?.trim()) return;
      const { data } = await supabase
        .from("students").select("preferred_locale").eq("student_id", sid.trim()).maybeSingle();
      if (!alive) return;
      const saved = data?.preferred_locale;
      if (isLocale(saved)) setFromAccount(saved);
    })();
    return () => { alive = false; };
  }, []);

  // 브라우저에도 알려 준다 — 글꼴 선택과 화면 읽기 프로그램이 이것을 본다
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 저장이 막혀 있으면 계정 쪽에만 남는다
    }
    emit();
    void (async () => {
      /**
       * students 의 UPDATE 는 admin 만 할 수 있다. 학생에게 자기 행 UPDATE 를 열면
       * RLS 가 컬럼을 가리지 못해 스스로 role 을 admin 으로 바꿀 수 있다.
       * 그래서 저장은 /api/me/profile 이 서버에서 한다.
       * 실패해도 화면은 이미 바뀌어 있다 — 다음 로그인에 기억되지 않을 뿐이다.
       */
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const res = await fetch("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ preferredLocale: next }),
      });
      if (res.ok) setFromAccount(next);
    })();
  }, []);

  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    setLocale,
    t: (key, vars) => translate(locale, key, vars),
  }), [locale, setLocale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

/** 공급자 밖에서도 터지지 않게 한국어로 떨어진다. */
export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (ctx) return ctx;
  return {
    locale: DEFAULT_LOCALE,
    setLocale: () => {},
    t: (key, vars) => translate(DEFAULT_LOCALE, key, vars),
  };
}

/** 문구만 필요할 때 */
export function useT() {
  return useLocale().t;
}
