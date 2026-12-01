"use client";

import {
  BookOpen,
  Calendar,
  Gauge,
  MessageSquareText,
  Home,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Signpost,
  Trophy,
  User,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentStudentId, supabase } from "@/lib/supabase";
import { useT } from "@/components/LocaleProvider";
import LanguageSwitcher from "@/components/LanguageSwitcher";

// 메뉴 이름은 사전 키로 둔다. 화면에서 t() 로 꺼낸다.
const studentNav = [
  { key: "nav.home", href: "/", icon: Home },
  { key: "nav.diagnosis", href: "/diagnosis", icon: Gauge },
  { key: "nav.courses", href: "/courses", icon: BookOpen },
  { key: "nav.roadmap", href: "/roadmap", icon: Map },
  { key: "nav.extracurricular", href: "/extracurricular", icon: Trophy },
  { key: "nav.aiGuide", href: "/ai-guide", icon: Signpost },
  { key: "nav.reservation", href: "/reservation", icon: Calendar },
  { key: "nav.survey", href: "/survey", icon: MessageSquareText },
  { key: "nav.mypage", href: "/mypage", icon: User },
];

const adminNav = [
  { key: "nav.admin", href: "/admin", icon: LayoutDashboard },
];

export default function Navigation() {
  const router = useRouter();
  const pathname = usePathname();
  const t = useT();
  const [isAdmin, setIsAdmin] = useState(false);
  const [userName, setUserName] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const [myRole, setMyRole] = useState("");

  useEffect(() => {
    (async () => {
      const studentId = await getCurrentStudentId();
      if (!studentId?.trim()) return;
      setIsLoggedIn(true);
      const { data } = await supabase
        .from("students")
        .select("name, role")
        .eq("student_id", studentId.trim())
        .maybeSingle();
      if (data) {
        setUserName(data.name ?? "");
        const role = (data.role ?? "").trim().toLowerCase();
        setMyRole(role);
        if (role === "admin") {
          setIsAdmin(true);
        }
      }
    })();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("student_id");
      sessionStorage.removeItem("student_name");
    }
    router.push("/login");
  };

  // 학생이 아닌 역할은 각자 전용 페이지 헤더를 사용하므로 Navigation 숨김
  if (!isLoggedIn) return null;
  if (["admin", "ctl", "career_center", "counseling_center", "international_center", "professor", "department_head", "staff"].includes(myRole)) return null;

  const navItems = [...studentNav, ...(isAdmin ? adminNav : [])];

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Image
            src="/logo.png"
            alt="YOUNG SHINY"
            width={212}
            height={40}
            className="h-8 w-auto"
          />
        </Link>

        {/* Desktop nav */}
        <div className="hidden items-center gap-0.5 xl:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                  isActive
                    ? "bg-ys-blue/10 text-ys-blue"
                    : "text-ys-ink-soft hover:bg-slate-100 hover:text-ys-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(item.key)}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>
          {userName && (
            <span className="hidden whitespace-nowrap text-[13px] text-ys-ink-soft sm:block">
              {userName}{t("nav.nameSuffix")}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-ys-navy px-4 py-2 text-[13px] font-medium text-white transition hover:bg-ys-navy-soft xl:flex"
          >
            <LogOut className="h-4 w-4" />
            {t("nav.logout")}
          </button>
          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="rounded-lg p-2 text-ys-ink-soft hover:bg-slate-100 xl:hidden"
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      {isOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 xl:hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-ys-blue/10 text-ys-blue"
                    : "text-ys-ink-soft hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(item.key)}
              </Link>
            );
          })}
          {/* 좁은 화면에서는 상단에 선택기를 둘 자리가 없어 메뉴 안에 넣는다 */}
          <div className="mt-3 sm:hidden">
            <LanguageSwitcher />
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 flex w-full items-center gap-2 rounded-lg bg-ys-navy px-3 py-2.5 text-sm font-medium text-white hover:bg-ys-navy-soft"
          >
            <LogOut className="h-4 w-4" />
            {t("nav.logout")}
          </button>
        </div>
      )}
    </nav>
  );
}
