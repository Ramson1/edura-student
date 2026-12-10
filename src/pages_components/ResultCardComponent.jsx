"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  RiArrowLeftLine,
  RiPrinterLine,
  RiLock2Line,
  RiLoader4Line,
} from "react-icons/ri";

import {
  fetchStudentScope,
  getStoredSession,
} from "../utils/studentScope";
import {
  DEFAULT_SCHOOL_NAME,
  fetchSchoolSettings,
  fetchStudentResult,
  formatClass,
  formatDate,
  generalRowTotal,
  gradeForScore,
  initials,
  midtermScore,
  nextResultSelection,
  overallSummary,
  resultScale,
  studentPhotoUrl,
  typeLabel,
} from "../utils/studentData";

const termIdFrom = (value, fallback = 1) => {
  const match = String(value || "").match(/\d/);
  const id = match ? Number(match[0]) : fallback;
  return id >= 1 && id <= 3 ? id : fallback;
};

export default function ResultCardComponent({ selectedTerm, resultType }) {
  const [state, setState] = useState({
    loading: true,
    error: "",
    student: null,
    settings: {},
    view: null,
    source: null,
  });
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    let alive = true;

    (async () => {
      const session = getStoredSession();
      if (!session) {
        if (alive) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: "Please sign in to the student portal to view this result card.",
          }));
        }
        return;
      }

      try {
        const student = await fetchStudentScope(session);
        if (!student) {
          throw new Error("Your portal session has expired. Please sign in again.");
        }
        const [bundle, settings] = await Promise.all([
          fetchStudentResult(student),
          fetchSchoolSettings().catch(() => ({})),
        ]);
        const term = termIdFrom(selectedTerm, 1);
        const type = String(resultType || "").toLowerCase() === "midterm" ? "midterm" : "general";
        const view = nextResultSelection(bundle.result, term, type);

        if (!alive) return;
        setState({
          loading: false,
          error: "",
          student,
          settings: settings || {},
          view,
          source: bundle.source,
        });
      } catch (error) {
        console.error(error);
        if (alive) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: error?.message || "Could not load this result card.",
          }));
        }
      }
    })();

    return () => { alive = false; };
  }, [selectedTerm, resultType]);

  const summary = useMemo(() => (state.view ? overallSummary(state.view) : null), [state.view]);

  if (state.loading) {
    return (
      <div className="sp-boot">
        <div className="sp-boot-logo">
          <img src="/logo.jpg" alt="" />
        </div>
        <div className="sp-loading">
          <RiLoader4Line className="sp-spin" /> Preparing your result card…
        </div>
      </div>
    );
  }

  if (state.error || !state.student || !state.view) {
    return (
      <div className="sp-boot">
        <div className="sp-boot-card">
          <div className="sp-brand">
            <img className="sp-brand-logo" src="/logo.jpg" alt="EDURA logo" />
            <div className="sp-brand-text">
              <span className="sp-brand-name">EDURA</span>
              <span className="sp-brand-school">Student Portal</span>
            </div>
          </div>
          <span className="sp-result-locked-icon">
            <RiLock2Line />
          </span>
          <h1 className="sp-page-title">Result card unavailable</h1>
          <p className="sp-page-sub">
            {state.error ||
              "This result has not been published, or there is no result record for this student yet."}
          </p>
          <Link className="sp-btn primary" href="/results">
            <RiArrowLeftLine /> Back to results
          </Link>
          <Link className="sp-btn ghost" href="/login">
            Sign in again
          </Link>
        </div>
      </div>
    );
  }

  const { student, settings, view, source } = state;
  const configuredSchool = String(settings?.schoolname || "").trim();
  const schoolName =
    configuredSchool && !/^edura$/i.test(configuredSchool)
      ? configuredSchool
      : DEFAULT_SCHOOL_NAME;
  const photo = studentPhotoUrl(student.passport);
  const isMidterm = view.type === "midterm";
  const midtermOutOf = isMidterm ? resultScale(view.rows) : 30;

  return (
    <div className="sp-result-page">
      <div className="sp-result-toolbar">
        <Link className="sp-btn ghost" href="/results">
          <RiArrowLeftLine /> Back to results
        </Link>
        <div className="sp-row">
          {source === "archived" ? (
            <span className="sp-pill sp-pill--amber">Archived session</span>
          ) : null}
          <button type="button" className="sp-btn primary" onClick={() => window.print()}>
            <RiPrinterLine /> Print / save PDF
          </button>
        </div>
      </div>

      <article className="sp-result-sheet">
        <header className="sp-result-sheet-head">
          <img src="/logo.jpg" alt="" />
          <div>
            <h1>{schoolName}</h1>
            <p>
              {view.label} · {typeLabel(view.type)}
              {settings?.session ? ` · ${settings.session}` : ""}
            </p>
            <p>Student terminal report sheet</p>
          </div>
        </header>

        <section className="sp-result-student">
          <div className="sp-result-student-info">
            <span className="name">{student.name}</span>
            <span className="line">Class: {formatClass(student.class)}</span>
            <span className="line">
              Admission no: {student.admission_number || "—"}
              {student.sex ? ` · Sex: ${student.sex}` : ""}
            </span>
            <span className="line">
              Term: {view.label}
              {settings?.term && settings.term !== view.label ? ` · ${settings.term}` : ""}
            </span>
          </div>
          <div className="sp-result-student-photo">
            {photo && !photoFailed ? (
              <img
                src={photo}
                alt={`${student.name} portrait`}
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              initials(student.name)
            )}
          </div>
        </section>

        <table className="sp-result-table">
          <thead>
            {isMidterm ? (
              <tr>
                <th>Subject</th>
                <th className="num">Midterm score</th>
                <th>Grade</th>
                <th>Remark</th>
              </tr>
            ) : (
              <tr>
                <th>Subject</th>
                <th className="num">Test</th>
                <th className="num">Project</th>
                <th className="num">Exam</th>
                <th className="num">Total</th>
                <th>Grade</th>
                <th>Remark</th>
              </tr>
            )}
          </thead>
          <tbody>
            {view.rows.map((row, index) => {
              if (isMidterm) {
                const score = midtermScore(row);
                return (
                  <tr key={`${row.subjectName || "subject"}-${index}`}>
                    <td>{row.subjectName || "—"}</td>
                    <td className="num">{score}</td>
                    <td>{row.midtermGrade || gradeForScore(score, midtermOutOf)}</td>
                    <td>{row.remark || "—"}</td>
                  </tr>
                );
              }
              const total = generalRowTotal(row);
              return (
                <tr key={`${row.subjectName || "subject"}-${index}`}>
                  <td>{row.subjectName || "—"}</td>
                  <td className="num">{row.test ?? "—"}</td>
                  <td className="num">{row.project ?? "—"}</td>
                  <td className="num">{row.examination ?? "—"}</td>
                  <td className="num">{total}</td>
                  <td>{row.grade || gradeForScore(total, 100)}</td>
                  <td>{row.remark || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <section className="sp-result-summary-row">
          <div className="item">
            <span>Total score</span>
            <strong>{summary.total}</strong>
          </div>
          <div className="item">
            <span>Average</span>
            <strong>{summary.average}%</strong>
          </div>
          <div className="item">
            <span>Overall grade</span>
            <strong>{summary.grade || "—"}</strong>
          </div>
          <div className="item">
            <span>Subjects</span>
            <strong>{summary.subjectCount}</strong>
          </div>
        </section>

        <section className="sp-result-summary-row">
          <div className="item">
            <span>Days present</span>
            <strong>{summary.daysPresent || "—"}</strong>
          </div>
          <div className="item">
            <span>Days absent</span>
            <strong>{summary.daysAbsent || "—"}</strong>
          </div>
          <div className="item">
            <span>Next term begins</span>
            <strong style={{ fontSize: "0.82rem" }}>{settings?.nextTermBegins || "—"}</strong>
          </div>
          <div className="item">
            <span>Printed</span>
            <strong style={{ fontSize: "0.82rem" }}>{formatDate(new Date())}</strong>
          </div>
        </section>

        <section className="sp-result-remarks">
          <div className="box">
            <h4>Class teacher&apos;s remark</h4>
            <p>{summary.remark || "No remark recorded."}</p>
          </div>
          <div className="box">
            <h4>Principal&apos;s remark</h4>
            <p>{summary.principalRemark || "No remark recorded."}</p>
          </div>
        </section>

        <footer className="sp-result-signatures">
          <div>Class teacher&apos;s signature</div>
          <div>Principal&apos;s signature</div>
          <div>Date</div>
        </footer>
      </article>
    </div>
  );
}
