"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  RiBarChart2Line,
  RiPrinterLine,
  RiLock2Line,
  RiArrowRightLine,
  RiInformationLine,
  RiCheckboxCircleLine,
  RiCalendarCheckLine,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import {
  RESULT_TERMS,
  fetchStudentResult,
  formatDate,
  formatClass,
  generalRowTotal,
  gradeForScore,
  midtermScore,
  nextResultSelection,
  overallSummary,
  publishedResultViews,
  publishedTypesForTerm,
  resultScale,
  typeLabel,
} from "../utils/studentData";
import { PageHeader, LoadingBlock, Pill, EmptyState } from "../components/StudentUI";

const gradeTone = (grade) => {
  const value = String(grade || "").toUpperCase();
  if (["A", "B"].includes(value)) return "green";
  if (["C", "D"].includes(value)) return "amber";
  return "red";
};

export default function StudentResultCheck() {
  const { student, settings } = useStudentScope();
  const [bundle, setBundle] = useState({ result: null, source: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedTerm, setSelectedTerm] = useState(1);
  const [selectedType, setSelectedType] = useState("general");

  useEffect(() => {
    let alive = true;
    if (!student) return () => { alive = false; };

    (async () => {
      try {
        setLoading(true);
        const data = await fetchStudentResult(student);
        if (!alive) return;
        setBundle(data);
        const first = nextResultSelection(data.result, 1, "general");
        if (first) {
          setSelectedTerm(first.id);
          setSelectedType(first.type);
        }
      } catch (err) {
        console.error(err);
        if (alive) setError("Results could not be loaded. Please try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const views = useMemo(() => publishedResultViews(bundle.result), [bundle.result]);
  const availableTerms = useMemo(() => {
    const ids = new Set(views.map((view) => view.id));
    return RESULT_TERMS.filter((term) => ids.has(term.id));
  }, [views]);
  const typesForTerm = publishedTypesForTerm(bundle.result, selectedTerm);

  const view =
    views.find((item) => item.id === selectedTerm && item.type === selectedType) ||
    views.find((item) => item.id === selectedTerm) ||
    views[0];
  const midtermOutOf = view ? resultScale(view.rows) : 30;

  const chooseTerm = (termId) => {
    setSelectedTerm(termId);
    const types = publishedTypesForTerm(bundle.result, termId);
    if (!types.includes(selectedType)) setSelectedType(types[0] || "general");
  };

  if (!student || loading) return <LoadingBlock label="Loading your results…" />;

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiBarChart2Line}
        title="Results"
        subtitle={`${formatClass(student.class)} · ${settings?.session || "Current session"}`}
        actions={
          view ? (
            <Link
              className="sp-btn primary"
              href={`/resultcard?term=${view.id}&type=${view.type}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <RiPrinterLine /> Print result card
            </Link>
          ) : null
        }
      />

      {error ? <div className="sp-note">{error}</div> : null}

      {!bundle.result ? (
        <div className="sp-result-locked">
          <span className="sp-result-locked-icon">
            <RiLock2Line />
          </span>
          <h2>No result record yet</h2>
          <p>
            Your result will be available here after your teachers have recorded and
            published it for the term.
          </p>
          <Link className="sp-btn soft" href="/home">
            Back to dashboard <RiArrowRightLine />
          </Link>
        </div>
      ) : views.length === 0 ? (
        <div className="sp-result-locked">
          <span className="sp-result-locked-icon">
            <RiLock2Line />
          </span>
          <h2>Results are not released yet</h2>
          <p>
            Your result has been recorded but the school has not published it for this
            term. Please check again later or contact the school office.
          </p>
          <Link className="sp-btn soft" href="/home">
            Back to dashboard <RiArrowRightLine />
          </Link>
        </div>
      ) : (
        <>
          {bundle.source === "archived" ? (
            <div className="sp-note">
              <RiInformationLine style={{ verticalAlign: "-2px", marginRight: 5 }} />
              You are viewing an archived result from a previous session.
            </div>
          ) : null}

          <div className="sp-toolbar">
            <div className="sp-tabs" role="tablist" aria-label="Result term">
              {availableTerms.map((term) => (
                <button
                  key={term.id}
                  type="button"
                  className={"sp-tab" + (selectedTerm === term.id ? " active" : "")}
                  onClick={() => chooseTerm(term.id)}
                >
                  {term.label}
                </button>
              ))}
            </div>

            {typesForTerm.length > 1 ? (
              <div className="sp-tabs" role="tablist" aria-label="Result type">
                {typesForTerm.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={"sp-tab" + (selectedType === type ? " active" : "")}
                    onClick={() => setSelectedType(type)}
                  >
                    {typeLabel(type)}
                  </button>
                ))}
              </div>
            ) : (
              <Pill tone="brand">{typeLabel(view?.type || selectedType)}</Pill>
            )}
          </div>

          {view ? (
            <>
              <section className="sp-result-summary">
                <div className="sp-mini">
                  <span>Subjects</span>
                  <strong>{overallSummary(view).subjectCount}</strong>
                </div>
                <div className="sp-mini">
                  <span>Total score</span>
                  <strong>{overallSummary(view).total}</strong>
                </div>
                <div className="sp-mini">
                  <span>Average</span>
                  <strong>{overallSummary(view).average}%</strong>
                </div>
                <div className="sp-mini">
                  <span>Grade</span>
                  <strong>{overallSummary(view).grade || "—"}</strong>
                </div>
              </section>

              <div className="sp-table-wrap">
                <table className="sp-table">
                  <thead>
                    {view.type === "midterm" ? (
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
                      if (view.type === "midterm") {
                        const score = midtermScore(row);
                        const grade = row.midtermGrade || gradeForScore(score, midtermOutOf);
                        return (
                          <tr key={`${row.subjectName || "subject"}-${index}`}>
                            <td>{row.subjectName || "—"}</td>
                            <td className="num">{score}</td>
                            <td>
                              <Pill tone={gradeTone(grade)}>{grade}</Pill>
                            </td>
                            <td>{row.remark || "—"}</td>
                          </tr>
                        );
                      }
                      const total = generalRowTotal(row);
                      const grade = row.grade || gradeForScore(total, 100);
                      return (
                        <tr key={`${row.subjectName || "subject"}-${index}`}>
                          <td>{row.subjectName || "—"}</td>
                          <td className="num">{row.test ?? "—"}</td>
                          <td className="num">{row.project ?? "—"}</td>
                          <td className="num">{row.examination ?? "—"}</td>
                          <td className="num">{total}</td>
                          <td>
                            <Pill tone={gradeTone(grade)}>{grade}</Pill>
                          </td>
                          <td>{row.remark || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <section className="sp-result-remarks">
                <div className="sp-card">
                  <h4>Class teacher&apos;s remark</h4>
                  <p>{overallSummary(view).remark || "No remark recorded."}</p>
                </div>
                <div className="sp-card">
                  <h4>Principal&apos;s remark</h4>
                  <p>{overallSummary(view).principalRemark || "No remark recorded."}</p>
                </div>
              </section>

              <section className="sp-card sp-card--soft">
                <div className="sp-row" style={{ gap: 18 }}>
                  <span className="sp-small">
                    <RiCalendarCheckLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                    Days present: <b>{overallSummary(view).daysPresent || "—"}</b>
                  </span>
                  <span className="sp-small">
                    Days absent: <b>{overallSummary(view).daysAbsent || "—"}</b>
                  </span>
                  <span className="sp-small sp-muted">
                    Published result for {view.label} · {typeLabel(view.type)}
                  </span>
                </div>
              </section>
            </>
          ) : (
            <EmptyState
              icon={RiBarChart2Line}
              title="No published result for this term"
              text="Choose another term above."
            />
          )}
        </>
      )}

      {bundle.result ? (
        <p className="sp-small sp-muted">
          <RiCheckboxCircleLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
          Only results published by the school are shown. Last checked {formatDate(new Date())}.
        </p>
      ) : null}
    </div>
  );
}
