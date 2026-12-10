"use client";

import { useEffect, useMemo, useState } from "react";
import {
  RiDraftLine,
  RiSearchLine,
  RiCalendarLine,
  RiUserStarLine,
  RiBookOpenLine,
  RiCheckboxCircleLine,
  RiListCheck,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import { fetchLessonPlans, formatDate } from "../utils/studentData";
import { PageHeader, LoadingBlock, EmptyState, Pill } from "../components/StudentUI";

const HIDDEN_STATUSES = new Set(["rejected"]);

export default function StudentLessonPlans() {
  const { student, settings } = useStudentScope();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let alive = true;
    if (!student) return () => { alive = false; };

    (async () => {
      try {
        setLoading(true);
        const data = await fetchLessonPlans(student);
        if (alive) {
          setRows(
            data.filter(
              (row) => !HIDDEN_STATUSES.has(String(row.review_status || "").toLowerCase())
            )
          );
        }
      } catch (err) {
        console.error(err);
        if (alive) setError("Lesson plans could not be loaded. Please try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return rows;
    return rows.filter((row) =>
      [
        row.subject,
        row.topic,
        row.sub_topic,
        row.content,
        row.objectives,
        row.teacher_name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search)
    );
  }, [rows, query]);

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiDraftLine}
        title="Lesson Plans"
        subtitle={`What your class is covering${settings?.term ? ` in ${settings.term}` : ""}.`}
      />

      <div className="sp-toolbar">
        <div className="sp-search">
          <RiSearchLine />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by subject, topic or teacher…"
            aria-label="Search lesson plans"
          />
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading lesson plans…" />
      ) : error ? (
        <div className="sp-note">{error}</div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={RiDraftLine}
          title={rows.length ? "No matching lesson plans" : "No lesson plans yet"}
          text={
            rows.length
              ? "Try a different subject or topic."
              : "Once your teachers publish plans for your class, the topics will show here."
          }
        />
      ) : (
        <div className="sp-grid sp-grid-2">
          {visible.map((plan) => {
            const steps = Array.isArray(plan.steps) ? plan.steps : [];
            return (
              <article key={plan.id} className="sp-card">
                <div className="sp-feed-head" style={{ marginBottom: 6 }}>
                  <div>
                    <h2 className="sp-feed-title">
                      {plan.topic || plan.sub_topic || "Lesson plan"}
                    </h2>
                    {plan.sub_topic && plan.topic ? (
                      <p className="sp-small sp-muted" style={{ margin: "3px 0 0" }}>
                        {plan.sub_topic}
                      </p>
                    ) : null}
                  </div>
                  <Pill tone="brand">{plan.subject || "General"}</Pill>
                </div>

                <div className="sp-feed-meta" style={{ marginBottom: 12 }}>
                  {plan.week ? <span>Week {plan.week}</span> : null}
                  {plan.lesson_no ? <span>· {plan.lesson_no}</span> : null}
                  <span>
                    <RiCalendarLine style={{ verticalAlign: "-2px", margin: "0 3px" }} />
                    {formatDate(plan.lesson_date || plan.updated_at || plan.created_at)}
                  </span>
                  {plan.duration ? <span>· {plan.duration}</span> : null}
                </div>

                {plan.objectives ? (
                  <div className="sp-plan-block">
                    <h4>
                      <RiCheckboxCircleLine /> Learning objectives
                    </h4>
                    <p>{plan.objectives}</p>
                  </div>
                ) : null}

                {plan.content ? (
                  <div className="sp-plan-block">
                    <h4>
                      <RiBookOpenLine /> Lesson content
                    </h4>
                    <p>{plan.content}</p>
                  </div>
                ) : null}

                {plan.activities ? (
                  <div className="sp-plan-block">
                    <h4>
                      <RiListCheck /> Activities
                    </h4>
                    <p>{plan.activities}</p>
                  </div>
                ) : null}

                {steps.length ? (
                  <div className="sp-plan-block">
                    <h4>
                      <RiListCheck /> Lesson steps
                    </h4>
                    <ol className="sp-plan-steps">
                      {steps.map((step, index) => (
                        <li key={`${plan.id}-step-${index}`}>
                          <strong>{step.step || `Step ${index + 1}`}</strong>
                          {step.time ? <span className="sp-small sp-muted"> · {step.time}</span> : null}
                          {step.teacher ? <div className="sp-small">Teacher: {step.teacher}</div> : null}
                          {step.student ? <div className="sp-small sp-muted">Student: {step.student}</div> : null}
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}

                {plan.resources ? (
                  <div className="sp-plan-block">
                    <h4>
                      <RiBookOpenLine /> Resources
                    </h4>
                    <p>{plan.resources}</p>
                  </div>
                ) : null}

                <div className="sp-feed-meta" style={{ marginTop: 12 }}>
                  <RiUserStarLine />
                  <span>{plan.teacher_name || plan.submitted_by || "Class teacher"}</span>
                  {plan.review_status ? (
                    <Pill tone={String(plan.review_status).toLowerCase() === "approved" ? "green" : "neutral"}>
                      {plan.review_status}
                    </Pill>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
