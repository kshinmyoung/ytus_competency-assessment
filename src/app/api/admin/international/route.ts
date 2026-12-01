/**
 * 유학생 현황 (서버 전용, SUPABASE_SERVICE_ROLE_KEY 사용)
 *
 * GET /api/admin/international
 *
 * 국제교류원은 유학생만 본다. 필요한 자료가 세 표에 흩어져 있고 셋 다 브라우저에서는 못 읽는다 —
 *   assessment_responses 의 RLS 는 '본인 또는 admin' 이라 오류도 없이 0건이 내려오고,
 *   student_extracurricular 의 교직원 읽기 정책에는 international_center 가 없다.
 * 정책을 넓히는 대신 역할 확인을 서버에서 하고 service role 로 읽어 합쳐 내려 준다.
 * 응답 데이터 화면(/api/admin/assessment/responses)과 같은 방식이다.
 *
 * 연락처(phone·email)는 내려보내지 않는다. 다른 센터 역할과 같은 기준이다.
 * 진단은 '응시했는지' 만 준다. 점수와 답변은 내려보내지 않는다.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 유학생 명단을 볼 수 있는 역할. 국제교류원은 유학생 업무 부서다. */
const ALLOWED_ROLES = ["admin", "international_center"];

/** PostgREST 는 한 번에 1000행까지만 준다. */
const PAGE = 1000;

/** `.in()` 에 넣는 학번 묶음 크기. 유학생이 400명을 넘어 URL 이 길어진다. */
const CHUNK = 200;

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY 등 서버 환경 변수가 필요합니다.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function assertAllowed(request: Request): Promise<{ admin: SupabaseClient } | NextResponse> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.json({ error: "환경 변수 오류" }, { status: 500 });

  const anon = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user }, error } = await anon.auth.getUser(token);
  if (error || !user?.email) return NextResponse.json({ error: "유효하지 않은 세션입니다." }, { status: 401 });

  const studentId = user.email.replace(/@temp\.com$/i, "").trim();
  const admin = getAdminClient();
  const { data: row } = await admin.from("students").select("role").eq("student_id", studentId).maybeSingle();
  const role = (row?.role ?? "").trim().toLowerCase();
  if (!ALLOWED_ROLES.includes(role)) {
    return NextResponse.json({ error: "유학생 명단을 볼 수 있는 권한이 없습니다." }, { status: 403 });
  }
  return { admin };
}

/** 학번 묶음으로 나눠 받는다. 한 번에 다 넣으면 URL 이 길어져 끊긴다. */
async function fetchByIds<T>(
  admin: SupabaseClient,
  table: string,
  columns: string,
  ids: string[],
): Promise<T[]> {
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const slice = ids.slice(i, i + CHUNK);
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await admin.from(table).select(columns)
        .in("student_id", slice).range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...((data ?? []) as T[]));
      if (!data || data.length < PAGE) break;
    }
  }
  return rows;
}

type StudentRow = {
  student_id: string; name: string | null; department_id: number | null;
  grade_year: number | null; admission_year: number | null;
};

export async function GET(request: Request) {
  try {
    const gate = await assertAllowed(request);
    if (gate instanceof NextResponse) return gate;
    const { admin } = gate;

    // 1) 유학생 명단. 보관 계정(학번이 다른 사람에게 넘어가 숨겨 둔 행)은 뺀다.
    const people: StudentRow[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await admin.from("students")
        .select("student_id, name, department_id, grade_year, admission_year")
        .eq("role", "student").eq("student_type", "international")
        .is("archived_at", null).order("student_id").range(from, from + PAGE - 1);
      if (error) throw error;
      people.push(...((data ?? []) as StudentRow[]));
      if (!data || data.length < PAGE) break;
    }
    const ids = people.map((p) => p.student_id);

    const [deptRes, typeRes, progRes, questionRes] = await Promise.all([
      admin.from("departments").select("id, name"),
      admin.from("diagnosis_types").select("key, label, sort_order").eq("is_active", true).order("sort_order"),
      admin.from("extracurricular").select("id, name, delivery_type"),
      admin.from("assessment_questions").select("id, competency_type"),
    ]);

    const deptName = new Map(((deptRes.data ?? []) as { id: number; name: string }[]).map((d) => [d.id, d.name]));
    const diagnosisTypes = (typeRes.data ?? []) as { key: string; label: string; sort_order: number }[];
    const programs = new Map(((progRes.data ?? []) as { id: number; name: string; delivery_type: string }[])
      .map((p) => [p.id, p]));
    // 문항 → 진단 유형. 어느 진단을 응시했는지는 문항을 거쳐야 알 수 있다.
    const questionType = new Map(((questionRes.data ?? []) as { id: number; competency_type: string }[])
      .map((q) => [q.id, q.competency_type]));

    if (ids.length === 0) {
      return NextResponse.json({ departments: [], diagnosisTypes, students: [] });
    }

    const [applications, responses] = await Promise.all([
      fetchByIds<{ student_id: string; extracurricular_id: number; status: string }>(
        admin, "student_extracurricular", "student_id, extracurricular_id, status", ids),
      fetchByIds<{ student_id: string; question_id: number }>(
        admin, "assessment_responses", "student_id, question_id", ids),
    ]);

    type Tally = { applied: number; videoDone: number; offlineDone: number; taken: Set<string> };
    const tally = new Map<string, Tally>(
      ids.map((id) => [id, { applied: 0, videoDone: 0, offlineDone: 0, taken: new Set<string>() }]),
    );

    applications.forEach((a) => {
      const t = tally.get(a.student_id);
      if (!t) return;
      t.applied += 1;
      if (a.status !== "완료") return;
      // delivery_type 이 'video' 면 영상, 나머지(offline·hybrid)는 대면으로 센다
      if (programs.get(a.extracurricular_id)?.delivery_type === "video") t.videoDone += 1;
      else t.offlineDone += 1;
    });

    responses.forEach((r) => {
      const t = tally.get(r.student_id);
      const key = questionType.get(r.question_id);
      if (t && key) t.taken.add(key);
    });

    const order = new Map(diagnosisTypes.map((t, i) => [t.key, i]));

    return NextResponse.json({
      departments: [...deptName.entries()].map(([id, name]) => ({ id, name })),
      diagnosisTypes,
      students: people.map((p) => {
        const t = tally.get(p.student_id)!;
        return {
          studentId: p.student_id,
          name: p.name,
          department: p.department_id ? deptName.get(p.department_id) ?? null : null,
          gradeYear: p.grade_year,
          admissionYear: p.admission_year,
          applied: t.applied,
          videoDone: t.videoDone,
          offlineDone: t.offlineDone,
          // 진단 유형 순서대로 정렬해 둔다. 화면에서 다시 정렬하지 않게.
          diagnosisTaken: [...t.taken].sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99)),
        };
      }),
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "알 수 없는 오류" }, { status: 500 });
  }
}
