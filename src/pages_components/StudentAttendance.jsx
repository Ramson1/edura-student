"use client";

import { useEffect, useMemo, useState } from "react";
import {
  RiCalendarCheckLine,
  RiCheckboxCircleLine,
  RiCloseCircleLine,
  RiTimeLine,
  RiCalendarLine,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import {
  attendanceStatusOf,
  fetchAttendance,
  formatDate,
  formatTime,
  summarizeAttendance,
} from "../utils/studentData";
import { PageHeader, LoadingBlock, EmptyState, StatCard, Pill } from "../components/StudentUI";

const toneFor = (status) => {
  if (status === "Present") return "green";
  if (status === "Late") return "amber";
  if (status === "Excused") return "brand";
  return "red";
};

export default function StudentAttendance() {
  const { student, settings } = useStudentScope();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [term, setTerm] = useState("all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    let alive = true;
    if (!student) return () => { alive = false; };

    (async () => {
      try {
        setLoading(true);
        const data = await fetchAttendance(student);
        if (alive) setRows(data);
      } catch (err) {
        console.error(err);
        if (alive) setError("Attendance could not be loaded. Please try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const terms = useMemo(() => {
    const set = new Set(rows.map((row) => row.term).filter(Boolean));
    return Array.from(set);
  }, [rows]);

  const visible = useMemo(() => {
    return rows.filter((row) => {
      if (term !== "all" && row.term !== term) return false;
      if (status !== "all" && attendanceStatusOf(row) !== status) return false;
      return true;
    });
  }, [rows, term, status]);

  const summary = summarizeAttendance(rows);
  const filteredSummary = summarizeAttendance(visible);

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiCalendarCheckLine}
        title="Attendance"
        subtitle={`Sign-in and sign-out records${settings?.term ? ` · ${settings.term}` : ""}.`}
      />

      {loading ? (
        <LoadingBlock label="Loading attendance…" />
      ) : error ? (
        <div className="sp-note">{error}</div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={RiCalendarCheckLine}
          title="No attendance records yet"
          text="Once your teacher marks the class register, your daily attendance will appear here."
        />
      ) : (
        <>
          <section className="sp-attendance-top">
            <div className="sp-rate-card">
              <span className="label">Attendance rate</span>
              <span className="big">{summary.rate}%</span>
              <span className="label">
                {summary.present + summary.late} of {summary.total} school days
              </span>
              <div className="sp-rate-bar">
                <span style={{ width: `${summary.rate}%` }} />
              </div>
            </div>
            <StatCard
              icon={RiCheckboxCircleLine}
              tone="green"
              value={summary.present}
              label="Present"
              hint="Checked in on time"
            />
            <StatCard
              icon={RiTimeLine}
              tone="amber"
              value={summary.late}
              label="Late"
              hint="Marked late by the school"
            />
            <StatCard
              icon={RiCloseCircleLine}
              tone="red"
              value={summary.absent}
              label="Absent"
              hint="No check-in recorded"
            />
          </section>

          <div className="sp-toolbar">
            <div className="sp-tabs" role="tablist" aria-label="Attendance status filter">
              {[
                ["all", `All (${rows.length})`],
                ["Present", `Present (${summary.present})`],
                ["Late", `Late (${summary.late})`],
                ["Absent", `Absent (${summary.absent})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={"sp-tab" + (status === id ? " active" : "")}
                  onClick={() => setStatus(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            {terms.length > 1 ? (
              <select
                className="sp-select"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                aria-label="Filter by term"
              >
                <option value="all">All terms</option>
                {terms.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          {visible.length === 0 ? (
            <EmptyState
              icon={RiCalendarLine}
              title="No records match these filters"
              text="Switch back to All to see every attendance day."
            />
          ) : (
            <>
              <div className="sp-table-wrap">
                <table className="sp-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Check in</th>
                      <th>Check out</th>
                      <th>Method</th>
                      <th>Term</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row) => {
                      const status = attendanceStatusOf(row);
                      return (
                        <tr key={row.id}>
                          <td>{formatDate(row.date)}</td>
                          <td>
                            <Pill tone={toneFor(status)}>{status}</Pill>
                          </td>
                          <td>{formatTime(row.check_in_time)}</td>
                          <td>{formatTime(row.check_out_time)}</td>
                          <td>{row.method || row.sign_out_method || "—"}</td>
                          <td>{row.term || row.session || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="sp-small sp-muted">
                Showing {filteredSummary.total} record{filteredSummary.total === 1 ? "" : "s"}
                {term !== "all" ? ` for ${term}` : ""}. Attendance is recorded by the school.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
