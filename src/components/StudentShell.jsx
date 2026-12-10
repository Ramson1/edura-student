"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  RiDashboardLine,
  RiMegaphoneLine,
  RiFileTextLine,
  RiCalendarCheckLine,
  RiDraftLine,
  RiBookOpenLine,
  RiBarChart2Line,
  RiWallet3Line,
  RiMessage2Line,
  RiUser3Line,
  RiMenuLine,
  RiMenuFoldLine,
  RiMenuUnfoldLine,
  RiCloseLine,
  RiSunLine,
  RiMoonLine,
  RiLogoutBoxRLine,
  RiArrowLeftLine,
  RiGraduationCapLine,
} from "react-icons/ri";

import { StudentScopeProvider, useStudentScope } from "../utils/studentScope";
import {
  formatClass,
  shortName,
  studentPhotoUrl,
} from "../utils/studentData";
import { StudentAvatar } from "./StudentUI";
import { toggleTheme, useTheme } from "../utils/theme";

const NAV_ITEMS = [
  { href: "/home", label: "Dashboard", icon: RiDashboardLine },
  { href: "/payments", label: "Fees & Payments", icon: RiWallet3Line, needPayments: true },
  { href: "/announcements", label: "Announcements", icon: RiMegaphoneLine },
  { href: "/assignments", label: "Assignments", icon: RiFileTextLine },
  { href: "/attendance", label: "Attendance", icon: RiCalendarCheckLine },
  { href: "/lesson_plans", label: "Lesson Plans", icon: RiDraftLine },
  { href: "/notes", label: "E-Notes", icon: RiBookOpenLine },
  { href: "/results", label: "Results", icon: RiBarChart2Line },
  { href: "/chat", label: "Messages", icon: RiMessage2Line },
  { href: "/profile", label: "Profile", icon: RiUser3Line },
];

const MOBILE_ITEMS = [
  { href: "/home", label: "Home", icon: RiDashboardLine },
  { href: "/assignments", label: "Tasks", icon: RiFileTextLine },
  { href: "/results", label: "Results", icon: RiBarChart2Line },
  { href: "/chat", label: "Chat", icon: RiMessage2Line },
];

function BrandMark({ settings, compact = false }) {
  const schoolName = String(settings?.schoolname || "").trim();
  const subtitle = schoolName && !/^edura$/i.test(schoolName) ? schoolName : "Student Portal";
  return (
    <div className={`sp-brand ${compact ? "sp-brand--compact" : ""}`}>
      <img className="sp-brand-logo" src="/logo.jpg" alt="EDURA logo" />
      <div className="sp-brand-text">
        <span className="sp-brand-name">EDURA</span>
        <span className="sp-brand-school">{subtitle}</span>
      </div>
    </div>
  );
}

function ShellFrame({ children }) {
  const {
    student,
    settings,
    loading,
    error,
    isImpersonating,
    exitPreview,
    signOut,
  } = useStudentScope();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCollapsed(window.localStorage.getItem("edura_student_sidebar_collapsed") === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const onToggleTheme = () => toggleTheme();

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("edura_student_sidebar_collapsed", next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  if (loading) {
    return (
      <div className="sp-boot">
        <div className="sp-boot-logo">
          <img src="/logo.jpg" alt="" />
          <span className="sp-spin-ring" />
        </div>
        <p>Opening your student portal…</p>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="sp-boot">
        <div className="sp-boot-card">
          <BrandMark settings={settings} />
          <h1 className="sp-page-title">Session expired</h1>
          <p className="sp-page-sub">
            {error || "Please sign in with your full name and access token to continue."}
          </p>
          <Link className="sp-btn primary" href="/login">
            <RiArrowLeftLine /> Go to sign in
          </Link>
        </div>
      </div>
    );
  }

  const displayName = student?.name || "Student";
  const className = formatClass(student?.class);
  const photo = studentPhotoUrl(student?.passport);
  const sessionLabel = [settings?.session, settings?.term].filter(Boolean).join(" · ");

  return (
    <div
      className={
        "sp-shell" +
        (drawerOpen ? " sp-drawer-open" : "") +
        (collapsed ? " sp-sidebar-collapsed" : "")
      }
    >
      <ToastContainer position="top-center" />

      {/* ---------- desktop / drawer sidebar ---------- */}
      <aside className="sp-sidebar" aria-label="Student navigation">
        <div className="sp-sidebar-top">
          <BrandMark settings={settings} />
          <div className="sp-sidebar-top-actions">
            <button
              type="button"
              className="sp-icon-btn sp-sidebar-toggle"
              onClick={toggleSidebar}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
            >
              {collapsed ? <RiMenuUnfoldLine /> : <RiMenuFoldLine />}
            </button>
            <button
              type="button"
              className="sp-icon-btn sp-drawer-close"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
            >
              <RiCloseLine />
            </button>
          </div>
        </div>

        {sessionLabel ? (
          <div className="sp-session-chip">
            <RiGraduationCapLine />
            <span>{sessionLabel}</span>
          </div>
        ) : null}

        <nav className="sp-nav">
          {NAV_ITEMS.filter((item) => !item.needPayments || settings?.parentPaymentsEnabled).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={"sp-nav-link" + (active ? " active" : "")}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                onClick={() => setDrawerOpen(false)}
              >
                <span className="sp-nav-icon">
                  <Icon />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sp-sidebar-foot">
          <div className="sp-user">
            <div className="sp-user-text">
              <span className="sp-user-name">{displayName}</span>
              <span className="sp-user-class">{className}</span>
            </div>
          </div>
          <div className="sp-side-foot-actions">
            <button
              type="button"
              className="sp-icon-btn"
              onClick={onToggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label="Toggle dark mode"
            >
              {theme === "dark" ? <RiSunLine /> : <RiMoonLine />}
            </button>
            <button type="button" className="sp-signout" onClick={signOut} title="Sign out">
              <RiLogoutBoxRLine /> <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      <button
        type="button"
        className="sp-drawer-backdrop"
        aria-label="Close menu"
        onClick={() => setDrawerOpen(false)}
      />

      {/* ---------- body ---------- */}
      <div className="sp-body">
        <header className="sp-topbar">
          <button
            type="button"
            className="sp-icon-btn sp-menu-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
          >
            <RiMenuLine />
          </button>

          <div className="sp-topbar-title">
            <span className="sp-topbar-kicker">Welcome back</span>
            <strong>{shortName(displayName)}</strong>
          </div>

          <div className="sp-topbar-actions">
            <span className="sp-topbar-class">{className}</span>
            <button
              type="button"
              className="sp-icon-btn sp-theme-mobile"
              onClick={onToggleTheme}
              aria-label="Toggle dark mode"
            >
              {theme === "dark" ? <RiSunLine /> : <RiMoonLine />}
            </button>
            <Link className="sp-avatar-link" href="/profile" aria-label="Open profile" onClick={() => setDrawerOpen(false)}>
              <StudentAvatar name={displayName} photo={photo} size="sm" />
            </Link>
          </div>
        </header>

        {isImpersonating ? (
          <div className="sp-preview-banner">
            <span>
              <b>Administrator preview</b> — you are viewing this portal as {displayName}.
            </span>
            <button type="button" className="sp-btn sm ghost" onClick={exitPreview}>
              Exit preview
            </button>
          </div>
        ) : null}

        <main className="sp-main">{children}</main>
      </div>

      {/* ---------- mobile bottom navigation ---------- */}
      <nav className="sp-bottomnav" aria-label="Mobile navigation">
        {MOBILE_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={"sp-bottom-item" + (active ? " active" : "")}
              aria-current={active ? "page" : undefined}
              onClick={() => setDrawerOpen(false)}
            >
              <Icon />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={"sp-bottom-item" + (drawerOpen ? " active" : "")}
          onClick={() => setDrawerOpen(true)}
        >
          <RiMenuLine />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}

export default function StudentShell({ children }) {
  return (
    <StudentScopeProvider>
      <ShellFrame>{children}</ShellFrame>
    </StudentScopeProvider>
  );
}
