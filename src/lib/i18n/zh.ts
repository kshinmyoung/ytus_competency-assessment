/** 中文词典。键名依照 ko.ts。 */
import type ko from "./ko";

const zh: Record<keyof typeof ko, string> = {
  "common.loading": "加载中...",
  "common.language": "语言",
  "common.close": "关闭",
  "common.menu": "菜单",

  "nav.home": "首页",
  "nav.diagnosis": "能力诊断",
  "nav.courses": "课程",
  "nav.roadmap": "课程路线图",
  "nav.extracurricular": "非课程活动",
  "nav.aiGuide": "AI 职业指南",
  "nav.reservation": "预约申请",
  "nav.survey": "问卷调查",
  "nav.mypage": "我的页面",
  "nav.admin": "管理员",
  "nav.logout": "退出登录",
  // 中文没有与韩语 '님' 对应的敬称后缀。
  "nav.nameSuffix": "",

  "login.subtitle": "岭南神学大学能力管理系统",
  "login.studentId": "学号",
  "login.studentIdPlaceholder": "例如：22406004",
  "login.password": "密码",
  "login.submit": "登录",
  "login.submitting": "正在登录...",
  "login.errorEmpty": "请输入学号和密码。",
  "login.errorInvalid": "学号或密码不正确。",
  "login.errorGeneric": "登录时发生错误，请稍后再试。",
  "login.changePassword": "修改密码",
  "login.toHome": "返回首页",
  "login.verse": "你的话是我脚前的灯，是我路上的光",
};

export default zh;
