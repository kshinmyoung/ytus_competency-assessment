"use client";

/**
 * 유학생 현황 (관리자 · 국제교류원)
 *
 * 유학생만 모아 본다. 명단은 students 에, 비교과 이수는 student_extracurricular 에,
 * 진단 응시는 assessment_responses 에 흩어져 있고 뒤쪽 둘은 브라우저에서 읽히지 않는다.
 * /api/admin/international 이 역할을 확인하고 service role 로 읽어 합쳐 준다.
 *
 * 연락처는 받지도 않는다. 진단은 응시 여부만 — 점수와 답변은 내려오지 않는다.
 */

import { Download, GraduationCap, Globe, Search, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import AdminLayout from "@/components/AdminLayout";

type DiagType = { key: string; label: string; sort_order: number };
type Row = {
  studentId: string;
  name: string | null;
  department: string | null;
  gradeYear: number | null;
  admissionYear: number | null;
  applied: number;
  videoDone: number;
  offlineDone: number;
  diagnosisTaken: string[];
};
type Payload = {
  departments: { id: number; name: string }[];
  diagnosisTypes: DiagType[];
  students: Row[];
};

/** 표 안에 다섯 진단 이름을 그대로 쓰면 줄이 넘친다. 짧은 이름을 따로 둔다. */
const SHORT_LABELS: Record<string, string> = {
  Competency_Learners: "사후",
  core_diagnosis: "핵심",
  learning_diagnosis: "학습",
  calling_diagnosis: "소명",
  major_competency_diagnosis: "전공",
};

const csv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

function download(name: string, rows: string[]) {
  // 엑셀은 BOM 이 없으면 한글을 깨뜨린다
  const blob = new Blob(["﻿" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function AdminInternationalPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [deptFilter, setDeptFilter] = useState("all");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [diagFilter, setDiagFilter] = useState<"all" | "taken" | "none">("all");
  const [searchText, setSearchText] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      // 토큰을 받는 await 가 먼저 와야 effect 안에서 상태를 동시에 바꾸지 않는다
      const { data: { session } } = await supabase.auth.getSession();
      if (!alive) return;
      try {
        const res = await fetch("/api/admin/international", {
          headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
        });
        const body = await res.json();
        if (!alive) return;
        if (!res.ok) throw new Error(body?.error ?? "불러오지 못했습니다.");
        setData(body as Payload);
        setError("");
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "알 수 없는 오류");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const grades = useMemo(() => {
    const set = new Set<number>();
    (data?.students ?? []).forEach((s) => { if (s.gradeYear) set.add(s.gradeYear); });
    return [...set].sort((a, b) => a - b);
  }, [data]);

  const rows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return (data?.students ?? []).filter((s) => {
      if (deptFilter !== "all" && (s.department ?? "") !== deptFilter) return false;
      if (gradeFilter !== "all" && String(s.gradeYear ?? "") !== gradeFilter) return false;
      if (diagFilter === "taken" && s.diagnosisTaken.length === 0) return false;
      if (diagFilter === "none" && s.diagnosisTaken.length > 0) return false;
      if (q && !`${s.studentId} ${s.name ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, deptFilter, gradeFilter, diagFilter, searchText]);

  const stat = useMemo(() => ({
    total: rows.length,
    joined: rows.filter((s) => s.applied > 0).length,
    done: rows.filter((s) => s.videoDone + s.offlineDone > 0).length,
    diagnosed: rows.filter((s) => s.diagnosisTaken.length > 0).length,
  }), [rows]);

  const typeLabel = (key: string) =>
    data?.diagnosisTypes.find((t) => t.key === key)?.label ?? key;

  const downloadCsv = () => {
    if (!data) return;
    const header = ["학번", "이름", "학과", "학년", "입학년도", "비교과 신청", "영상 이수", "대면 이수", "응시 진단"];
    const body = rows.map((s) => [
      csv(s.studentId), csv(s.name ?? ""), csv(s.department ?? ""),
      csv(s.gradeYear ?? ""), csv(s.admissionYear ?? ""),
      csv(s.applied), csv(s.videoDone), csv(s.offlineDone),
      // 진단 이름을 그대로 적는다. 짧은 이름은 화면용이다.
      csv(s.diagnosisTaken.map(typeLabel).join(", ")),
    ].join(","));
    const stamp = new Date().toISOString().slice(0, 10);
    download(`유학생_현황_${stamp}.csv`, [header.map(csv).join(","), ...body]);
  };

  return (
    <AdminLayout>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ys-ink">
            <Globe className="h-6 w-6 text-ys-blue" />
            유학생 현황
          </h1>
          <p className="mt-1 text-sm text-ys-ink-soft">
            재학 중인 유학생의 비교과·영상 이수와 역량진단 응시 여부입니다. 연락처는 표시되지 않습니다.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadCsv}
          disabled={!data || rows.length === 0}
          className="flex items-center gap-1.5 rounded-lg bg-ys-blue px-3.5 py-2 text-sm font-medium text-white transition hover:bg-ys-blue/90 disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          CSV 내보내기
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-ys-ink-soft">불러오는 중...</p>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "유학생", value: stat.total, suffix: "명", icon: Globe },
              { label: "비교과 참여", value: stat.joined, suffix: "명", icon: Trophy },
              { label: "이수자", value: stat.done, suffix: "명", icon: GraduationCap },
              { label: "진단 응시", value: stat.diagnosed, suffix: "명", icon: Search },
            ].map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-ys-ink-soft">
                    <Icon className="h-3.5 w-3.5" />
                    {c.label}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-ys-ink">
                    {c.value.toLocaleString()}
                    <span className="ml-0.5 text-sm font-medium text-ys-ink-soft">{c.suffix}</span>
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ys-ink-soft" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="학번 또는 이름"
                className="rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-sm"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="all">전체 학과</option>
              {/* 유학생이 한 명이라도 있는 학과만 둔다 */}
              {[...new Set((data?.students ?? []).map((s) => s.department).filter(Boolean) as string[])]
                .sort((a, b) => a.localeCompare(b, "ko"))
                .map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="all">전체 학년</option>
              {grades.map((g) => <option key={g} value={String(g)}>{g}학년</option>)}
            </select>
            <select
              value={diagFilter}
              onChange={(e) => setDiagFilter(e.target.value as typeof diagFilter)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="all">진단 전체</option>
              <option value="taken">응시자만</option>
              <option value="none">미응시자만</option>
            </select>
            <span className="text-sm text-ys-ink-soft">{rows.length.toLocaleString()}명</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-slate-200 bg-ys-paper">
                <tr className="text-left text-xs font-medium text-ys-ink-soft">
                  <th className="px-4 py-3">학번</th>
                  <th className="px-4 py-3">이름</th>
                  <th className="px-4 py-3">학과</th>
                  <th className="px-4 py-3">학년</th>
                  <th className="px-4 py-3">입학년도</th>
                  <th className="px-4 py-3">비교과 신청</th>
                  <th className="px-4 py-3">이수</th>
                  <th className="px-4 py-3">역량진단</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((s) => (
                  <tr key={s.studentId} className="text-sm text-ys-ink">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{s.studentId}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium">{s.name ?? "-"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ys-ink-soft">{s.department ?? "-"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ys-ink-soft">{s.gradeYear ? `${s.gradeYear}학년` : "-"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ys-ink-soft">{s.admissionYear ?? "-"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ys-ink-soft">
                      {s.applied > 0 ? `${s.applied}건` : "-"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ys-ink-soft">
                      {s.videoDone + s.offlineDone === 0 ? "-" : (
                        <span className="flex gap-1.5">
                          {s.videoDone > 0 && (
                            <span className="rounded-full bg-ys-blue/10 px-2 py-0.5 text-xs font-medium text-ys-blue">
                              영상 {s.videoDone}
                            </span>
                          )}
                          {s.offlineDone > 0 && (
                            <span className="rounded-full bg-ys-gold/15 px-2 py-0.5 text-xs font-medium text-[#8A6212]">
                              대면 {s.offlineDone}
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {s.diagnosisTaken.length === 0 ? (
                        <span className="text-xs text-ys-ink-soft">미진단</span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {s.diagnosisTaken.map((k) => (
                            <span
                              key={k}
                              title={typeLabel(k)}
                              className="rounded-full bg-ys-blue/10 px-2 py-0.5 text-xs font-medium text-ys-blue"
                            >
                              {SHORT_LABELS[k] ?? typeLabel(k)}
                            </span>
                          ))}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-sm text-ys-ink-soft">
                      조건에 맞는 유학생이 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
