"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  RiCalendarCheckLine,
  RiFileTextLine,
  RiBarChart2Line,
  RiMegaphoneLine,
  RiArrowRightLine,
  RiBookOpenLine,
  RiTimeLine,
  RiCheckboxCircleLine,
  RiAlertLine,
  RiUser3Line,
  RiWallet3Line,
  RiDashboardLine,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import {
  fetchAnnouncements,
  fetchAssignments,
  fetchAttendance,
  fetchStudentResult,
  summarizeAttendance,
  publishedResultViews,
  daysUntil,
  formatDate,
  formatClass,
  shortName,
  studentPhotoUrl,
  todayISO,
} from "../utils/studentData";
import {
  PageHeader,
  LoadingBlock,
  StatCard,
  EmptyState,
  SectionHead,
  Pill,
  StudentAvatar,
} from "../components/StudentUI";

const greetingFor = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const dueLabel = (dueDate, submission) => {
  if (submission) return { tone: "green", text: "Submitted" };
  const days = daysUntil(dueDate);
  if (days === null) return { tone: "neutral", text: "No due date" };
  if (days < 0) return { tone: "red", text: `Overdue by ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"}` };
  if (days === 0) return { tone: "amber", text: "Due today" };
  if (days === 1) return { tone: "amber", text: "Due tomorrow" };
  return { tone: "brand", text: `Due ${formatDate(dueDate)}` };
};

export default function StudentHome() {
  const { student, settings } = useStudentScope();
  const [loading, setLoading] = useState(true);
  const [announcements, setAnnouncements] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [resultViews, setResultViews] = useState([]);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    let alive = true;
    if (!student) return () => { alive = false; };

    (async () => {
      setLoading(true);
      const [annRes, assignmentRes, attendanceRes, resultRes] = await Promise.allSettled([
        fetchAnnouncements(student),
        fetchAssignments(student),
        fetchAttendance(student),
        fetchStudentResult(student),
      ]);
      if (!alive) return;

      if (annRes.status === "fulfilled") setAnnouncements(annRes.value || []);
      if (assignmentRes.status === "fulfilled") setAssignments(assignmentRes.value || []);
      if (attendanceRes.status === "fulfilled") setAttendance(attendanceRes.value || []);
      if (resultRes.status === "fulfilled") {
        setResultViews(publishedResultViews(resultRes.value?.result || null));
      }

      if ([annRes, assignmentRes, attendanceRes, resultRes].some((res) => res.status === "rejected")) {
        setWarning("Some portal data could not be loaded. Pull to refresh or try again shortly.");
      }
      setLoading(false);
    })();

    return () => { alive = false; };
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!student || loading) return <LoadingBlock label="Loading your dashboard…" />;

  const attendanceSummary = summarizeAttendance(attendance);
  const pending = assignments.filter((item) => {
    const days = daysUntil(item.due_date);
    return !item.submission && (days === null || days >= 0);
  });
  const overdue = assignments.filter((item) => !item.submission && (daysUntil(item.due_date) ?? 0) < 0);
  const upcoming = pending.slice(0, 4);
  const recentAnnouncements = announcements.slice(0, 3);

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiDashboardLine}
        title={`${greetingFor()}, ${shortName(student.name)}`}
        subtitle={`${formatClass(student.class)} · ${[settings?.session, settings?.term].filter(Boolean).join(" · ") || "Current session"}`}
        actions={
          <Link href="/results" className="sp-btn soft">
            <RiBarChart2Line /> My results
          </Link>
        }
      />

      <section className="sp-hero">
        <div className="sp-hero-copy">
          <span className="sp-hero-eyebrow">Student dashboard</span>
          <h1>Everything you need for the school day.</h1>
          <p>
            Check new assignments, keep an eye on attendance and open your published
            results — all from one place.
          </p>
          <div className="sp-hero-actions">
            <Link href="/assignments" className="sp-btn ghost">
              <RiFileTextLine /> View assignments
            </Link>
            <Link href="/notes" className="sp-btn ghost">
              <RiBookOpenLine /> Read class notes
            </Link>
          </div>
        </div>
        <div className="sp-hero-side">
          <StudentAvatar name={student.name} photo={studentPhotoUrl(student.passport)} size="lg" />
          <strong>{student.name}</strong>
          <span>{student.admission_number ? `Adm. ${student.admission_number}` : formatClass(student.class)}</span>
        </div>
      </section>

      {warning ? <div className="sp-note">{warning}</div> : null}

      <section className="sp-grid sp-grid-4">
        <StatCard
          icon={RiCalendarCheckLine}
          tone={attendanceSummary.rate >= 80 ? "green" : "amber"}
          value={`${attendanceSummary.rate}%`}
          label="Attendance rate"
          hint={`${attendanceSummary.present + attendanceSummary.late} of ${attendanceSummary.total} school days`}
        />
        <StatCard
          icon={RiFileTextLine}
          tone={overdue.length ? "red" : pending.length ? "amber" : "green"}
          value={pending.length + overdue.length}
          label="Assignments to do"
          hint={overdue.length ? `${overdue.length} overdue` : "You are up to date"}
        />
        <StatCard
          icon={RiBarChart2Line}
          tone="brand"
          value={resultViews.length}
          label="Published results"
          hint={resultViews.length ? "Ready to view" : "Not released yet"}
        />
        <StatCard
          icon={RiUser3Line}
          tone="gold"
          value={formatClass(student.class)}
          label="Your class"
          hint={settings?.term || "Current term"}
        />
      </section>

      <div className="sp-grid sp-grid-2">
        <section className="sp-card">
          <SectionHead
            title="Latest announcements"
            subtitle="Messages from the school office"
            action
            actionHref="/announcements"
            actionLabel="View all"
          />
          {recentAnnouncements.length === 0 ? (
            <EmptyState
              icon={RiMegaphoneLine}
              title="No announcements yet"
              text="New school announcements will show up here."
            />
          ) : (
            <div className="sp-feed">
              {recentAnnouncements.map((item) => (
                <article
                  key={item.id}
                  className={"sp-feed-item" + (item.pinned ? " sp-feed-item--pinned" : "")}
                >
                  <div className="sp-feed-head">
                    <h3 className="sp-feed-title">{item.title}</h3>
                    {item.pinned ? <Pill tone="gold">Pinned</Pill> : null}
                  </div>
                  <p className="sp-feed-text">
                    {String(item.body || "").slice(0, 220)}
                    {String(item.body || "").length > 220 ? "…" : ""}
                  </p>
                  <div className="sp-feed-meta">
                    <RiTimeLine /> {formatDate(item.created_at)}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="sp-card">
          <SectionHead
            title="Upcoming assignments"
            subtitle="Work that still needs your attention"
            action
            actionHref="/assignments"
            actionLabel="View all"
          />
          {upcoming.length === 0 ? (
            <EmptyState
              icon={overdue.length ? RiAlertLine : RiCheckboxCircleLine}
              title={overdue.length ? "You have overdue work" : "You are all caught up"}
              text={
                overdue.length
                  ? `${overdue.length} assignment${overdue.length === 1 ? "" : "s"} passed the due date. Open assignments to catch up.`
                  : "No pending assignments right now. Great work!"
              }
              action={overdue.length ? "Open assignments" : undefined}
              actionHref={overdue.length ? "/assignments" : undefined}
            />
          ) : (
            <div className="sp-feed">
              {upcoming.map((item) => {
                const due = dueLabel(item.due_date, item.submission);
                return (
                  <article key={item.id} className="sp-feed-item">
                    <div className="sp-feed-head">
                      <h3 className="sp-feed-title">{item.title}</h3>
                      <Pill tone={due.tone}>{due.text}</Pill>
                    </div>
                    <div className="sp-feed-meta">
                      <Pill tone="brand">{item.subject || "General"}</Pill>
                      {item.assignment_type ? <span>{item.assignment_type}</span> : null}
                      {item.due_date ? <span>· {formatDate(item.due_date)}</span> : null}
                    </div>
                    {item.instructions ? (
                      <p className="sp-feed-text">
                        {String(item.instructions).slice(0, 160)}
                        {String(item.instructions).length > 160 ? "…" : ""}
                      </p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="sp-card sp-card--soft">
        <SectionHead title="Quick links" subtitle="Jump straight to a portal page" />
        <div className="sp-grid sp-grid-4">
          {[
            { href: "/attendance", label: "Attendance", icon: RiCalendarCheckLine },
            { href: "/lesson_plans", label: "Lesson plans", icon: RiBookOpenLine },
            { href: "/results", label: "Results", icon: RiBarChart2Line },
            ...(settings?.parentPaymentsEnabled ? [{ href: "/payments", label: "Fees & payments", icon: RiWallet3Line }] : []),
            { href: "/chat", label: "Message the school", icon: RiMegaphoneLine },
          ].map((link) => {
            const Icon = link.icon;
            return (
              <Link key={link.href} href={link.href} className="sp-contact-btn">
                <span className="sp-contact-ic">
                  <Icon />
                </span>
                <span>
                  <b>{link.label}</b>
                  <small>Open page</small>
                </span>
                <RiArrowRightLine style={{ marginLeft: "auto", color: "var(--sp-link)" }} />
              </Link>
            );
          })}
        </div>
        <p className="sp-small sp-muted" style={{ marginTop: 12 }}>
          Today is {formatDate(todayISO())}. Keep your access token private — it is the
          key to your results.
        </p>
      </section>
    </div>
  );
}
