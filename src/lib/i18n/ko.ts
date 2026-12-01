/**
 * 한국어 사전 — 기준 사전.
 *
 * 다른 언어 사전은 이 파일의 키를 그대로 채운다. 키가 빠지면 타입 검사에서 걸린다.
 * 새 문구를 넣을 때는 여기에 먼저 넣고 en/vi/zh 를 채운다.
 */
const ko = {
  // 공통
  "common.loading": "불러오는 중...",
  "common.language": "언어",
  "common.close": "닫기",
  "common.menu": "메뉴",

  // 상단 메뉴
  "nav.home": "홈",
  "nav.diagnosis": "역량진단",
  "nav.courses": "교과목",
  "nav.roadmap": "교과목 로드맵",
  "nav.extracurricular": "비교과",
  "nav.aiGuide": "AI진로가이드",
  "nav.reservation": "예약/신청",
  "nav.survey": "설문조사",
  "nav.mypage": "마이페이지",
  "nav.admin": "관리자",
  "nav.logout": "로그아웃",
  /** 이름 뒤에 붙는 높임 — 한국어에만 쓰고 다른 언어는 빈 값이다 */
  "nav.nameSuffix": "님",

  // 로그인
  "login.subtitle": "영남신학대학교 역량관리시스템",
  "login.studentId": "학번",
  "login.studentIdPlaceholder": "예: 22406004",
  "login.password": "비밀번호",
  "login.submit": "로그인",
  "login.submitting": "로그인 중...",
  "login.errorEmpty": "학번과 비밀번호를 모두 입력해 주세요.",
  "login.errorInvalid": "학번 또는 비밀번호가 올바르지 않습니다.",
  "login.errorGeneric": "로그인 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
  "login.changePassword": "비밀번호 변경",
  "login.toHome": "홈으로",
  "login.verse": "주의 말씀은 내 발에 등이요 내 길에 빛이니이다",
} as const;

export default ko;
