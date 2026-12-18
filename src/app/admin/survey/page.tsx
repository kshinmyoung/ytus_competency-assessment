"use client";

import { Download, Edit3, Eye, Filter, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase, waitForStudentId } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/fetch-all";
import AdminLayout from "@/components/AdminLayout";

type Survey = { id: number; title: string; description: string | null; org_type: string; org_name: string; is_active: boolean; start_date: string | null; end_date: string | null };
type Question = { id: number; survey_id: number; question_text: string; question_type: string; options: any; question_order: number; is_required: boolean };
type Response = { id: number; survey_id: number; student_id: string; answers: Record<number, any>; submitted_at: string };

const ORG_TYPES = [
  { type: "department", orgs: ["교무처", "기획처", "사무처", "학생실천처", "도서관"] },
  { type: "center", orgs: ["교수학습지원센터", "취창업진로지원센터", "학생생활상담센터"] },
];
const LIKERT = ["", "전혀 그렇지 않다", "그렇지 않다", "보통이다", "그렇다", "매우 그렇다"];

/**
 * 센터 역할은 자기 센터가 낸 설문만 본다. DB 의 app_center_org() 와 같은 짝이다.
 *
 * 진짜 차단은 RLS 가 한다(응답 열람·설문 수정·삭제). 다만 설문 문항 자체는 학생이
 * 응답하려면 읽어야 해서 열려 있으므로, 화면에서 거르지 않으면 남의 센터 설문 제목이
 * 목록에 그대로 뜬다 — 눌러도 응답이 0건이라 고장처럼 보인다.
 * 관리자·직원은 여기 없으므로 전부 본다.
 */
const CENTER_ORG: Record<string, string> = {
  ctl: "교수학습지원센터",
  career_center: "취창업진로지원센터",
  counseling_center: "학생생활상담센터",
};

/** 담당자가 찾는 말(객관식/주관식)로 먼저 적는다 */
const QUESTION_TYPE_LABELS: Record<string, string> = {
  likert: "객관식 · 5점 척도",
  choice: "객관식 · 선택형",
  text: "주관식 · 서술형",
};

export default function AdminSurveyPage() {
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [filterOrg, setFilterOrg] = useState("all");
  /**
   * 내 센터의 org_name. undefined 는 아직 역할을 못 읽은 상태다 — 그동안 목록을 비워 두어
   * 센터 직원에게 남의 센터 설문이 한순간 보이지 않게 한다. null 은 관리자·직원(전부).
   */
  const [myCenterOrg, setMyCenterOrg] = useState<string | null | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ title: "", description: "", org_type: "department", org_name: "교무처", start_date: "", end_date: "", is_active: true });
  const [saving, setSaving] = useState(false);

  // 문항 관리
  const [showQuestions, setShowQuestions] = useState<Survey | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [qForm, setQForm] = useState({ question_text: "", question_type: "likert", options: "", question_order: 0, is_required: true });
  const [editingQId, setEditingQId] = useState<number | null>(null);
  const [qError, setQError] = useState("");

  // 응답 조회
  const [showResponses, setShowResponses] = useState<Survey | null>(null);
  const [responses, setResponses] = useState<Response[]>([]);
  const [respQuestions, setRespQuestions] = useState<Question[]>([]);
  const [nameMap, setNameMap] = useState<Record<string, string>>({});

  const load = async () => {
    const [sRes, studRows] = await Promise.all([
      supabase.from("surveys").select("*").order("created_at", { ascending: false }),
      // 재학생이 1,000명을 넘는다. 한 번만 읽으면 뒤쪽 학생 이름이 빈칸이 된다.
      fetchAllRows<{ student_id: string; name: string | null }>((from, to) =>
        supabase.from("students").select("student_id, name").order("student_id").range(from, to)),
    ]);
    setSurveys((sRes.data ?? []) as Survey[]);
    const m: Record<string, string> = {};
    studRows.forEach((s) => { m[s.student_id] = s.name ?? ""; });
    setNameMap(m);
  };
  useEffect(() => { load(); }, []);

  // 내 역할을 읽어 센터면 그 센터 이름을 잡아 둔다
  useEffect(() => {
    (async () => {
      const sid = await waitForStudentId();
      if (!sid?.trim()) { setMyCenterOrg(null); return; }
      const { data } = await supabase.from("students").select("role").eq("student_id", sid.trim()).maybeSingle();
      setMyCenterOrg(CENTER_ORG[(data?.role ?? "").trim().toLowerCase()] ?? null);
    })();
  }, []);

  /** 센터면 자기 센터 설문만. 역할을 읽기 전에는 아무것도 보여 주지 않는다. */
  const visible = useMemo(() => {
    if (myCenterOrg === undefined) return [];
    if (myCenterOrg === null) return surveys;
    return surveys.filter((s) => s.org_name === myCenterOrg);
  }, [surveys, myCenterOrg]);

  const filtered = useMemo(() => {
    if (filterOrg === "all") return visible;
    return visible.filter((s) => s.org_name === filterOrg);
  }, [visible, filterOrg]);

  /** 새 설문의 기본값. 센터는 자기 센터로 고정한다 — 다른 이름으로 만들면 RLS 가 거절한다. */
  const blankForm = () => (myCenterOrg
    ? { title: "", description: "", org_type: "center", org_name: myCenterOrg, start_date: "", end_date: "", is_active: true }
    : { title: "", description: "", org_type: "department", org_name: "교무처", start_date: "", end_date: "", is_active: true });

  // 설문 CRUD
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    const payload = { title: form.title.trim(), description: form.description.trim() || null, org_type: form.org_type, org_name: form.org_name, start_date: form.start_date || null, end_date: form.end_date || null, is_active: form.is_active };
    if (editingId) { await supabase.from("surveys").update(payload).eq("id", editingId); }
    else { await supabase.from("surveys").insert(payload); }
    setSaving(false); setShowForm(false); setEditingId(null); await load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("설문과 모든 응답을 삭제하시겠습니까?")) return;
    // 응답은 여기서 지우지 않는다. survey_responses 에는 DELETE 정책이 없어
    // 직접 지우면 오류 없이 0건만 처리되고 지워진 것처럼 보인다.
    // survey_id FK 가 ON DELETE CASCADE 라 아래 설문 삭제로 응답까지 함께 지워진다.
    await supabase.from("survey_questions").delete().eq("survey_id", id);
    await supabase.from("surveys").delete().eq("id", id);
    await load();
  };

  // 문항 관리
  const openQuestions = async (s: Survey) => {
    setShowQuestions(s);
    const { data } = await supabase.from("survey_questions").select("*").eq("survey_id", s.id).order("question_order");
    setQuestions((data ?? []) as Question[]);
    setQForm({ question_text: "", question_type: "likert", options: "", question_order: (data ?? []).length + 1, is_required: true });
    setEditingQId(null);
    setQError("");
  };

  const handleSaveQ = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showQuestions || !qForm.question_text.trim()) return;
    setQError("");

    // 선택형인데 선택지가 없으면 학생 화면에 고를 것이 없는 문항이 만들어진다
    const options = qForm.options.split(",").map((o: string) => o.trim()).filter(Boolean);
    if (qForm.question_type === "choice" && options.length < 2) {
      setQError("선택형 문항은 선택지를 2개 이상 쉼표로 구분해 입력해 주세요.");
      return;
    }

    const payload = {
      survey_id: showQuestions.id, question_text: qForm.question_text.trim(), question_type: qForm.question_type,
      options: qForm.question_type === "choice" ? options : null,
      question_order: qForm.question_order, is_required: qForm.is_required,
    };
    // 저장 실패를 삼키면 담당자는 문항이 안 생긴 이유를 알 수 없다
    const { error } = editingQId
      ? await supabase.from("survey_questions").update(payload).eq("id", editingQId)
      : await supabase.from("survey_questions").insert(payload);
    if (error) { setQError(error.message); return; }

    await openQuestions(showQuestions);
  };

  /** 기존 문항을 폼으로 불러온다. 오타 하나 때문에 지웠다 다시 만들지 않도록. */
  const handleEditQ = (q: Question) => {
    setEditingQId(q.id);
    setQError("");
    setQForm({
      question_text: q.question_text,
      question_type: q.question_type,
      options: Array.isArray(q.options) ? (q.options as string[]).join(", ") : "",
      question_order: q.question_order,
      is_required: q.is_required,
    });
  };

  const handleDeleteQ = async (id: number) => {
    if (!showQuestions) return;
    if (!confirm("이 문항을 삭제할까요? 이미 받은 응답에서도 보이지 않게 됩니다.")) return;
    const { error } = await supabase.from("survey_questions").delete().eq("id", id);
    if (error) { setQError(error.message); return; }
    if (editingQId === id) setEditingQId(null);
    await openQuestions(showQuestions);
  };

  // 응답 조회
  const openResponses = async (s: Survey) => {
    setShowResponses(s);
    const [rRes, qRes] = await Promise.all([
      supabase.from("survey_responses").select("*").eq("survey_id", s.id).order("submitted_at", { ascending: false }),
      supabase.from("survey_questions").select("*").eq("survey_id", s.id).order("question_order"),
    ]);
    setResponses((rRes.data ?? []) as Response[]);
    setRespQuestions((qRes.data ?? []) as Question[]);
  };

  const downloadResponses = () => {
    if (!showResponses) return;
    let csv = "학번,이름,제출일," + respQuestions.map((q) => `"${q.question_text}"`).join(",") + "\n";
    responses.forEach((r) => {
      const row = [r.student_id, nameMap[r.student_id] ?? "", r.submitted_at];
      respQuestions.forEach((q) => {
        const val = r.answers[q.id];
        if (q.question_type === "likert") row.push(val ? `${val}(${LIKERT[val] ?? ""})` : "");
        else row.push(`"${(val ?? "").toString().replace(/"/g, '""')}"`);
      });
      csv += row.join(",") + "\n";
    });
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `survey_${showResponses.id}_responses.csv`; a.click();
  };

  return (
    <AdminLayout>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-lg font-bold text-ys-ink">설문조사 관리</h2>
        <button type="button" onClick={() => { setEditingId(null); setForm(blankForm()); setShowForm(true); }}
          className="flex items-center gap-1.5 rounded-lg bg-ys-blue px-4 py-2 text-sm font-medium text-white hover:bg-ys-blue/90">
          <Plus className="h-4 w-4" /> 설문 추가
        </button>
      </div>

      {/* 필터 — 센터는 자기 센터 하나뿐이라 고를 게 없다. 센터 이름만 적어 둔다 */}
      {myCenterOrg ? (
        <p className="mb-4 text-xs text-ys-ink-soft">{myCenterOrg}에서 낸 설문만 표시합니다.</p>
      ) : (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Filter className="h-4 w-4 text-ys-ink-soft/70" />
          <button type="button" onClick={() => setFilterOrg("all")} className={`rounded-full px-3 py-1 text-xs ${filterOrg === "all" ? "bg-slate-800 text-white" : "border border-slate-300 bg-white text-ys-ink-soft"}`}>전체</button>
          {ORG_TYPES.flatMap((g) => g.orgs).map((name) => (
            <button key={name} type="button" onClick={() => setFilterOrg(name)} className={`rounded-full px-3 py-1 text-xs ${filterOrg === name ? "bg-slate-800 text-white" : "border border-slate-300 bg-white text-ys-ink-soft"}`}>{name}</button>
          ))}
        </div>
      )}

      {/* 설문 목록 */}
      <div className="space-y-3">
        {filtered.length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center"><p className="text-sm text-ys-ink-soft">설문이 없습니다.</p></div> :
          filtered.map((s) => (
            <div key={s.id} className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${!s.is_active ? "opacity-50" : ""}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${s.org_type === "department" ? "bg-ys-blue/10 text-ys-blue" : "bg-ys-gold/15 text-[#8A6212]"}`}>{s.org_name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${s.is_active ? "bg-ys-gold/15 text-[#8A6212]" : "bg-slate-100 text-ys-ink-soft/70"}`}>{s.is_active ? "진행중" : "마감"}</span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-ys-ink">{s.title}</h3>
                  {s.description && <p className="mt-0.5 text-xs text-ys-ink-soft">{s.description}</p>}
                  {s.end_date && <p className="mt-0.5 text-[10px] text-ys-ink-soft/70">마감: {s.end_date}</p>}
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => openQuestions(s)} className="rounded p-1.5 text-ys-ink-soft/70 hover:bg-slate-100 hover:text-ys-ink-soft" title="문항 관리"><Edit3 className="h-4 w-4" /></button>
                  <button type="button" onClick={() => openResponses(s)} className="rounded p-1.5 text-ys-blue hover:bg-ys-blue/10 hover:text-ys-blue" title="응답 조회"><Eye className="h-4 w-4" /></button>
                  <button type="button" onClick={() => handleDelete(s.id)} className="rounded p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600" title="삭제"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))
        }
      </div>

      {/* 설문 추가/수정 모달 */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-ys-ink">{editingId ? "설문 수정" : "설문 추가"}</h3>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div><label className="block text-sm font-medium text-ys-ink">제목 *</label><input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
              <div><label className="block text-sm font-medium text-ys-ink">설명</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-ys-ink">소속 구분</label>
                  <select value={form.org_type} disabled={!!myCenterOrg} onChange={(e) => { setForm({ ...form, org_type: e.target.value, org_name: ORG_TYPES.find((g) => g.type === e.target.value)?.orgs[0] ?? "" }); }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-ys-ink-soft">
                    <option value="department">부처</option><option value="center">센터</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-ys-ink">소속</label>
                  <select value={form.org_name} disabled={!!myCenterOrg} onChange={(e) => setForm({ ...form, org_name: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-ys-ink-soft">
                    {(ORG_TYPES.find((g) => g.type === form.org_type)?.orgs ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
                <div><label className="block text-sm font-medium text-ys-ink">시작일</label><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
                <div><label className="block text-sm font-medium text-ys-ink">마감일</label><input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
              </div>
              <label className="flex items-center gap-2 text-sm text-ys-ink"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="rounded" /> 활성</label>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 rounded-lg border border-slate-300 py-2 text-sm font-medium text-ys-ink hover:bg-ys-paper">취소</button>
                <button type="submit" disabled={saving} className="flex-1 rounded-lg bg-ys-blue py-2 text-sm font-medium text-white hover:bg-ys-blue/90 disabled:opacity-50">{saving ? "저장 중..." : "저장"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 문항 관리 모달 */}
      {showQuestions && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowQuestions(null)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-ys-ink">{showQuestions.title} - 문항 관리</h3>
            <p className="mt-1 text-xs text-ys-ink-soft">{questions.length}개 문항</p>

            {/* 문항 목록 */}
            <div className="mt-4 space-y-2">
              {questions.map((q) => (
                <div key={q.id} className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 ${editingQId === q.id ? "border-ys-blue bg-ys-blue/5" : "border-slate-200"}`}>
                  <div className="min-w-0">
                    <p className="text-sm text-ys-ink">{q.question_order}. {q.question_text}{q.is_required && <span className="ml-1 text-red-500">*</span>}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] text-ys-ink-soft">
                        {QUESTION_TYPE_LABELS[q.question_type] ?? q.question_type}
                      </span>
                      {q.question_type === "choice" && Array.isArray(q.options) && (
                        <span className="text-[10px] text-ys-ink-soft/70">{(q.options as string[]).join(" / ")}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => handleEditQ(q)} className="text-ys-ink-soft hover:text-ys-blue" title="문항 수정">
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => handleDeleteQ(q.id)} className="text-red-400 hover:text-red-600" title="문항 삭제">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* 문항 추가 */}
            <form onSubmit={handleSaveQ} className="mt-4 rounded-lg border border-ys-blue/30 bg-ys-blue/10 p-4">
              <p className="mb-2 text-xs font-semibold text-ys-blue">{editingQId ? "문항 수정" : "문항 추가"}</p>
              <div className="space-y-3">
                <input type="text" value={qForm.question_text} onChange={(e) => setQForm({ ...qForm, question_text: e.target.value })} placeholder="문항 내용" required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <div className="grid grid-cols-3 gap-2">
                  <select value={qForm.question_type} onChange={(e) => setQForm({ ...qForm, question_type: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    <option value="likert">객관식 · 5점 척도</option>
                    <option value="choice">객관식 · 선택형</option>
                    <option value="text">주관식 · 서술형</option>
                  </select>
                  <input type="number" value={qForm.question_order} onChange={(e) => setQForm({ ...qForm, question_order: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="순서" />
                  <label className="flex items-center gap-1 text-xs text-ys-ink"><input type="checkbox" checked={qForm.is_required} onChange={(e) => setQForm({ ...qForm, is_required: e.target.checked })} className="rounded" /> 필수</label>
                </div>
                {qForm.question_type === "choice" && (
                  <input type="text" value={qForm.options} onChange={(e) => setQForm({ ...qForm, options: e.target.value })} placeholder="선택지 (쉼표 구분: 예, 아니오, 모르겠다)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                )}
                {qForm.question_type === "text" && (
                  <p className="text-[11px] text-ys-ink-soft/70">학생 화면에 자유 입력칸이 나옵니다. 선택지는 필요 없습니다.</p>
                )}
                {qError && <p className="text-xs text-red-600">{qError}</p>}
                <div className="flex gap-2">
                  <button type="submit" className="flex-1 rounded-lg bg-ys-blue py-2 text-sm font-medium text-white hover:bg-ys-blue/90">
                    {editingQId ? "문항 수정" : "문항 추가"}
                  </button>
                  {editingQId && (
                    <button
                      type="button"
                      onClick={() => { setEditingQId(null); setQError(""); setQForm({ question_text: "", question_type: "likert", options: "", question_order: questions.length + 1, is_required: true }); }}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ys-ink-soft hover:bg-ys-paper"
                    >
                      취소
                    </button>
                  )}
                </div>
              </div>
            </form>
            <button type="button" onClick={() => setShowQuestions(null)} className="mt-4 w-full rounded-lg border border-slate-300 py-2 text-sm font-medium text-ys-ink hover:bg-ys-paper">닫기</button>
          </div>
        </div>
      )}

      {/* 응답 조회 모달 */}
      {showResponses && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowResponses(null)}>
          <div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-ys-ink">{showResponses.title} - 응답 ({responses.length}건)</h3>
              </div>
              <button type="button" onClick={downloadResponses} className="flex items-center gap-1.5 rounded-lg bg-ys-blue px-4 py-2 text-sm font-medium text-white hover:bg-ys-blue/90">
                <Download className="h-4 w-4" /> CSV 다운로드
              </button>
            </div>

            {responses.length === 0 ? (
              <p className="mt-6 text-center text-sm text-ys-ink-soft">응답이 없습니다.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-ys-paper">
                    <tr>
                      <th className="px-3 py-2 text-left text-[10px] font-semibold text-ys-ink-soft">학번</th>
                      <th className="px-3 py-2 text-left text-[10px] font-semibold text-ys-ink-soft">이름</th>
                      {respQuestions.map((q) => <th key={q.id} className="px-3 py-2 text-left text-[10px] font-semibold text-ys-ink-soft max-w-[150px] truncate">{q.question_order}. {q.question_text}</th>)}
                      <th className="px-3 py-2 text-left text-[10px] font-semibold text-ys-ink-soft">제출일</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {responses.map((r) => (
                      <tr key={r.id} className="hover:bg-ys-paper">
                        <td className="px-3 py-2 text-xs text-ys-ink">{r.student_id}</td>
                        <td className="px-3 py-2 text-xs text-ys-ink-soft">{nameMap[r.student_id] ?? "-"}</td>
                        {respQuestions.map((q) => {
                          const val = r.answers[q.id];
                          return <td key={q.id} className="px-3 py-2 text-xs text-ys-ink max-w-[150px] truncate">
                            {q.question_type === "likert" ? (val ? `${val}점` : "-") : (val ?? "-")}
                          </td>;
                        })}
                        <td className="px-3 py-2 text-[10px] text-ys-ink-soft/70">{new Date(r.submitted_at).toLocaleDateString("ko-KR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <button type="button" onClick={() => setShowResponses(null)} className="mt-4 w-full rounded-lg border border-slate-300 py-2 text-sm font-medium text-ys-ink hover:bg-ys-paper">닫기</button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
