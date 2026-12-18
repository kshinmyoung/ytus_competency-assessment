## 비교과 영상 LMS 작업 규칙

설계서: `docs/video-lms-spec.md` — 작업 전 반드시 읽는다.

### 데이터 구조
- 영상 프로그램은 `extracurricular` 테이블의 `delivery_type='video'` 레코드다. 별도 프로그램 테이블 금지.
- 유학생용 테이블을 새로 만들지 않는다. `students.student_type` 으로 분기한다.
- `student_extracurricular.status` 는 `신청` / `완료` 만 사용한다. `참여중` 을 도입하지 않는다.
- `students.role` 은 8개 값을 그대로 쓴다: student, professor, staff, admin, career_center, counseling_center, ctl, international_center. 새 role 을 만들지 않는다.
  - `international_center`(국제교류원)는 유학생 업무 부서라 나중에 추가했다. 유학생은 세 학과에 내국인과 섞여 있어 학과로는 가를 수 없고 `student_type` 으로 가른다.
  - role 값은 DB 의 `students_role_check` CHECK 제약으로도 묶여 있다. 역할을 추가할 때 이 제약을 같이 고치지 않으면 등록이 `violates check constraint "students_role_check"` 로 거부된다. 코드·화면만 고치고 끝내지 않는다.
  - 코드와 RLS 는 `department_head`(학과장)·`mentor_professor`(멘토교수)도 다루지만 CHECK 제약에는 없다. 그래서 두 역할은 지금 부여할 수 없다 — 쓰려면 제약부터 고쳐야 한다.

### 보안
- `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDFLARE_*` 는 Route Handler 안에서만 사용한다. `NEXT_PUBLIC_` 접두사 금지.
- `student_id` 는 항상 서버 세션에서 가져온다. 요청 body 값을 신뢰하지 않는다.
- `video_progress` / `video_watch_batches` / `extracurricular_completions` 에 브라우저에서 직접 접근 금지. `/api/lms/*` 경유.
- 센터 role(career_center, counseling_center, ctl)은 역량진단 결과와 학생 개인정보에 접근할 수 없다.
  - 예외: `ctl` 은 역량진단 도구를 운영하는 부서라 진단 문항과 문항별 응답(`/admin/assessment`, `/admin/assessment/results`)까지 본다. 연락처는 내려보내지 않는다.
  - 예외: `career_center` 는 **소명진단만** 본다. 진로가이드가 소명 70점 미만 학생을 이 센터로 보내므로 그 근거까지 연다. RLS(`diagnosis_type = 'calling'`)·라우트(`calling_diagnosis` 외 403)·화면(선택지 하나) 세 겹으로 막혀 있다. 하나만 고치지 않는다.
  - 상담센터는 그대로 막는다.
- 설문은 센터마다 **자기 센터가 낸 것만** 응답을 보고 고친다(`public.app_center_org()` 가 역할을 `org_name` 으로 바꾼다). 관리자·직원은 전부. 설문·문항 자체를 읽는 정책은 학생이 응답해야 하므로 열려 있다 — 그래서 화면 목록은 `/admin/survey` 에서 따로 거른다.
- `diagnosis_results` 는 본인 행 + 교직원만 읽는다. `professor` 를 정책에서 빼면 `/professor` 의 진단 현황이 조용히 빈다.
- `international_center` 는 유학생 현황(`/admin/international`) 한 화면만 본다. 연락처는 내려보내지 않고, 역량진단은 응시 여부만 준다 — 점수와 답변은 주지 않는다. 자료는 `/api/admin/international` 가 service role 로 합쳐 준다. RLS 정책을 넓히지 않았으니 브라우저에서 직접 읽으려 하면 조용히 0건이 내려온다.
- `assessment_responses` 의 RLS 는 '본인 또는 admin' 이다. admin 이 아닌 역할에게 보여 줄 때는 브라우저에서 직접 읽지 말고 `/api/admin/assessment/responses` 를 쓴다. 직접 읽으면 오류 없이 0건이 내려온다.
- `students` 는 본인 행과 교직원 역할만 읽는다(`students_read_own` / `students_read_staff`). 학생 계정으로는 자기 행 하나만 보인다. 역할 조건은 `public.app_role()` 로 쓴다 — 정책 안에서 `students` 를 다시 조회하면 재귀가 돈다.
- `students` 의 컬럼 권한은 `authenticated` 에게 일부만 열려 있다. 권한 없는 컬럼을 `select` 나 **조건**에 쓰면 질의 전체가 403 이 된다(`password` 등). 새 컬럼을 화면에서 쓰려면 `grant select (컬럼)` 을 함께 넣는다.

### 로직
- 진도율을 클라이언트에서 계산하지 않는다. `lms_record_watch_batch` RPC만 사용한다.
- 영상 `duration_sec` 은 Cloudflare API에서 조회한다. 수기 입력 금지.
- 마일리지는 `student_type='domestic'` 인 경우에만 지급한다. 유학생에게는 어떤 경로로도 지급하지 않는다.
  - 판정은 `src/lib/extracurricular.ts` 의 `isMileageEligible` / `canEarnMileage` 만 쓴다. 지급 경로가 여럿인데(역량진단 4종 · 설문 · 센터 상담 예약 · 비교과 · 영상 이수) 각자 자기 자리에서 insert 하다가 비교과·영상만 유학생을 막고 나머지는 다 주고 있었다. 새 지급 경로도 여기를 거친다.
  - DB 쪽 `lms_finalize_completion` 에도 같은 조건(`v_type = 'domestic' and v_role = 'student'`)이 들어 있다. 한쪽만 고치지 않는다.
- 마일리지는 UPDATE/DELETE 하지 않는다. 취소는 음수 상계 레코드를 추가한다.
- 이수 기준 변경 시 기존 `extracurricular_completions` 는 건드리지 않는다.

### 작업 방식
- 한 단계씩 진행하고, 끝나면 멈춰서 확인을 받는다.
- 기존 파일의 코딩 스타일과 데이터 fetch 패턴을 따른다. 새 패턴을 도입하지 않는다.
- 마이그레이션은 Supabase MCP 의 `apply_migration` 을 사용한다.