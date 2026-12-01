/** English dictionary. Keys follow ko.ts. */
import type ko from "./ko";

const en: Record<keyof typeof ko, string> = {
  "common.loading": "Loading...",
  "common.language": "Language",
  "common.close": "Close",
  "common.menu": "Menu",

  "nav.home": "Home",
  "nav.diagnosis": "Competency Diagnosis",
  "nav.courses": "Courses",
  "nav.roadmap": "Course Roadmap",
  "nav.extracurricular": "Extracurricular",
  "nav.aiGuide": "AI Career Guide",
  "nav.reservation": "Reservations",
  "nav.survey": "Surveys",
  "nav.mypage": "My Page",
  "nav.admin": "Admin",
  "nav.logout": "Log out",
  // 한국어의 '님' 에 해당하는 것이 없다. 비워 둔다.
  "nav.nameSuffix": "",

  "login.subtitle": "Youngnam Theological University Competency Management System",
  "login.studentId": "Student ID",
  "login.studentIdPlaceholder": "e.g. 22406004",
  "login.password": "Password",
  "login.submit": "Log in",
  "login.submitting": "Logging in...",
  "login.errorEmpty": "Please enter both your student ID and password.",
  "login.errorInvalid": "Incorrect student ID or password.",
  "login.errorGeneric": "Something went wrong while logging in. Please try again shortly.",
  "login.changePassword": "Change password",
  "login.toHome": "Go to home",
  "login.verse": "Your word is a lamp to my feet and a light to my path",
};

export default en;
