/** Từ điển tiếng Việt. Các khóa theo ko.ts. */
import type ko from "./ko";

const vi: Record<keyof typeof ko, string> = {
  "common.loading": "Đang tải...",
  "common.language": "Ngôn ngữ",
  "common.close": "Đóng",
  "common.menu": "Menu",

  "nav.home": "Trang chủ",
  "nav.diagnosis": "Đánh giá năng lực",
  "nav.courses": "Môn học",
  "nav.roadmap": "Lộ trình môn học",
  "nav.extracurricular": "Ngoại khóa",
  "nav.aiGuide": "Hướng dẫn nghề nghiệp AI",
  "nav.reservation": "Đặt hẹn",
  "nav.survey": "Khảo sát",
  "nav.mypage": "Trang của tôi",
  "nav.admin": "Quản trị",
  "nav.logout": "Đăng xuất",
  // Tiếng Việt không có hậu tố kính ngữ như '님' trong tiếng Hàn.
  "nav.nameSuffix": "",

  "login.subtitle": "Hệ thống quản lý năng lực Đại học Thần học Youngnam",
  "login.studentId": "Mã sinh viên",
  "login.studentIdPlaceholder": "ví dụ: 22406004",
  "login.password": "Mật khẩu",
  "login.submit": "Đăng nhập",
  "login.submitting": "Đang đăng nhập...",
  "login.errorEmpty": "Vui lòng nhập cả mã sinh viên và mật khẩu.",
  "login.errorInvalid": "Mã sinh viên hoặc mật khẩu không đúng.",
  "login.errorGeneric": "Đã xảy ra lỗi khi đăng nhập. Vui lòng thử lại sau.",
  "login.changePassword": "Đổi mật khẩu",
  "login.toHome": "Về trang chủ",
  "login.verse": "Lời Chúa là đèn soi bước chân con, là ánh sáng trên đường con đi",
};

export default vi;
