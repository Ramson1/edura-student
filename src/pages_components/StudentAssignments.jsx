"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "react-bootstrap/Modal";
import { toast } from "react-toastify";
import {
  RiFileTextLine,
  RiSearchLine,
  RiTimeLine,
  RiAttachment2,
  RiCheckboxCircleLine,
  RiAlertLine,
  RiCalendarLine,
  RiEditLine,
  RiSendPlaneFill,
  RiUploadCloud2Line,
  RiCloseLine,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import {
  daysUntil,
  fetchAssignments,
  formatDate,
  formatDateTime,
  resolveAttachmentUrl,
} from "../utils/studentData";
import { PageHeader, LoadingBlock, EmptyState, Pill } from "../components/StudentUI";
import { supabase } from "../utils/supabaseClient";

const statusFor = (item) => {
  if (item.submission) return "submitted";
  return (daysUntil(item.due_date) ?? 0) < 0 ? "overdue" : "pending";
};

const dueText = (item) => {
  if (item.submission) return `Submitted ${formatDateTime(item.submission.submitted_at)}`;
  const days = daysUntil(item.due_date);
  if (days === null) return "No due date";
  if (days < 0) return `Overdue by ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"}`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
};

const statusTone = { pending: "brand", overdue: "red", submitted: "green" };
const statusLabel = { pending: "To do", overdue: "Overdue", submitted: "Submitted" };

export default function StudentAssignments() {
  const { student } = useStudentScope();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [submitFor, setSubmitFor] = useState(null);
  const [submitText, setSubmitText] = useState("");
  const [submitFile, setSubmitFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!student) return () => { alive = false; };

    (async () => {
      try {
        setLoading(true);
        const data = await fetchAssignments(student);
        if (alive) setRows(data);
      } catch (err) {
        console.error(err);
        if (alive) setError("Assignments could not be loaded. Please try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => {
    const base = { all: rows.length, pending: 0, overdue: 0, submitted: 0 };
    rows.forEach((item) => {
      base[statusFor(item)] += 1;
    });
    return base;
  }, [rows]);

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    const rank = { pending: 0, overdue: 1, submitted: 2 };
    return rows
      .filter((item) => {
        if (tab !== "all" && statusFor(item) !== tab) return false;
        if (!search) return true;
        return `${item.title || ""} ${item.subject || ""} ${item.instructions || ""}`
          .toLowerCase()
          .includes(search);
      })
      .sort((a, b) => {
        const byStatus = rank[statusFor(a)] - rank[statusFor(b)];
        if (byStatus) return byStatus;
        if (statusFor(a) === "submitted") {
          return new Date(b.submission?.submitted_at || 0) - new Date(a.submission?.submitted_at || 0);
        }
        return String(a.due_date || "9999").localeCompare(String(b.due_date || "9999"));
      });
  }, [rows, tab, query]);

  const openSubmit = (item) => {
    setSubmitFor(item);
    setSubmitText(item.submission?.submission_text || "");
    setSubmitFile(null);
  };

  const closeSubmit = () => {
    if (submitting) return;
    setSubmitFor(null);
    setSubmitText("");
    setSubmitFile(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!submitFor) return;
    const text = submitText.trim();
    const existing = submitFor.submission;
    if (!text && !submitFile && !existing?.file_url && !existing?.attachments?.length) {
      toast.warn("Write your answer or attach a file before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      let fileUrl = existing?.file_url || "";
      let attachments = Array.isArray(existing?.attachments) ? existing.attachments : [];
      if (submitFile) {
        const safeName = String(submitFile.name || "submission").replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `academics/assignment_submissions/${submitFor.id}/${student.id}-${Date.now()}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("edura_cbt")
          .upload(path, submitFile, { upsert: false });
        if (uploadError) throw uploadError;
        const { data: publicData } = supabase.storage.from("edura_cbt").getPublicUrl(path);
        fileUrl = publicData?.publicUrl || "";
        attachments = [{
          url: fileUrl,
          name: submitFile.name,
          size: submitFile.size,
          type: submitFile.type,
        }];
      }

      const payload = {
        assignment_id: submitFor.id,
        class: student.class,
        subject: submitFor.subject || "",
        student_id: student.id,
        student_name: student.name,
        submission_text: text,
        file_url: fileUrl || null,
        attachments,
        status: "submitted",
        submitted_at: existing?.submitted_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (existing?.id) {
        const { error: updateError } = await supabase
          .from("edura_assignment_submissions")
          .update(payload)
          .eq("id", existing.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("edura_assignment_submissions")
          .insert([payload]);
        if (insertError) throw insertError;
      }

      toast.success(existing ? "Submission updated." : "Assignment submitted.");
      setSubmitFor(null);
      setSubmitText("");
      setSubmitFile(null);
      const fresh = await fetchAssignments(student);
      setRows(fresh);
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Could not submit this assignment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiFileTextLine}
        title="Assignments"
        subtitle="Classwork, homework and projects set by your teachers."
      />

      <div className="sp-toolbar">
        <div className="sp-search">
          <RiSearchLine />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title or subject…"
            aria-label="Search assignments"
          />
        </div>
        <div className="sp-tabs" role="tablist" aria-label="Assignment filters">
          {[
            ["all", "All"],
            ["pending", "To do"],
            ["overdue", "Overdue"],
            ["submitted", "Submitted"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={"sp-tab" + (tab === id ? " active" : "")}
              onClick={() => setTab(id)}
            >
              {label} ({counts[id]})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading assignments…" />
      ) : error ? (
        <div className="sp-note">{error}</div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={tab === "overdue" ? RiAlertLine : tab === "submitted" ? RiCheckboxCircleLine : RiFileTextLine}
          title={
            rows.length === 0
              ? "No assignments yet"
              : tab === "overdue"
                ? "Nothing overdue"
                : tab === "submitted"
                  ? "Nothing submitted yet"
                  : "No matching assignments"
          }
          text={
            rows.length === 0
              ? "When a teacher sets classwork or homework for your class, it will appear here."
              : "Try another filter or search word."
          }
        />
      ) : (
        <div className="sp-grid sp-grid-2">
          {visible.map((item) => {
            const status = statusFor(item);
            const attachment = resolveAttachmentUrl(item.attachment_url);
            const submittedFile = resolveAttachmentUrl(item.submission?.file_url);
            return (
              <article key={item.id} className="sp-card">
                <div className="sp-feed-head" style={{ marginBottom: 8 }}>
                  <h2 className="sp-feed-title">{item.title}</h2>
                  <Pill tone={statusTone[status]}>{statusLabel[status]}</Pill>
                </div>

                <div className="sp-feed-meta" style={{ marginBottom: 10 }}>
                  <Pill tone="brand">{item.subject || "General"}</Pill>
                  {item.assignment_type ? <span>{item.assignment_type}</span> : null}
                  {item.term ? <span>· {item.term}</span> : null}
                </div>

                {item.instructions ? (
                  <p className="sp-feed-text" style={{ marginBottom: 12 }}>
                    {item.instructions}
                  </p>
                ) : null}

                <div className="sp-feed-meta">
                  <span>
                    <RiCalendarLine style={{ verticalAlign: "-2px", marginRight: 3 }} />
                    {formatDate(item.due_date)}
                  </span>
                  <span>·</span>
                  <span>{dueText(item)}</span>
                </div>

                {attachment || submittedFile || item.submission?.submission_text ? (
                  <div className="sp-divider" />
                ) : null}

                {attachment ? (
                  <div className="sp-feed-actions">
                    <a
                      className="sp-btn soft sm"
                      href={attachment}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <RiAttachment2 /> Open attachment
                    </a>
                  </div>
                ) : null}

                {item.submission ? (
                  <div className="sp-stack" style={{ marginTop: attachment ? 10 : 0 }}>
                    <div className="sp-feed-meta">
                      <RiCheckboxCircleLine style={{ color: "var(--sp-green)" }} />
                      <span>
                        Submitted {formatDateTime(item.submission.submitted_at)}
                        {item.submission.status ? ` · ${item.submission.status}` : ""}
                      </span>
                    </div>
                    {item.submission.submission_text ? (
                      <p className="sp-feed-text">{item.submission.submission_text}</p>
                    ) : null}
                    {submittedFile ? (
                      <a
                        className="sp-btn ghost sm"
                        href={submittedFile}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <RiAttachment2 /> View submitted file
                      </a>
                    ) : null}
                    {String(item.submission.status || "").toLowerCase() === "reviewed" ? (
                      <p className="sp-small sp-muted" style={{ margin: "8px 0 0" }}>
                        <RiCheckboxCircleLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                        Reviewed by your teacher.
                      </p>
                    ) : (
                      <div className="sp-feed-actions">
                        <button type="button" className="sp-btn soft sm" onClick={() => openSubmit(item)}>
                          <RiEditLine /> Update submission
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="sp-feed-actions" style={{ marginTop: 10 }}>
                    <button type="button" className="sp-btn soft sm" onClick={() => openSubmit(item)}>
                      <RiSendPlaneFill /> Submit work
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!loading && rows.length > 0 ? (
        <p className="sp-small sp-muted">
          <RiTimeLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
          Showing {visible.length} of {rows.length} assignments.
        </p>
      ) : null}

      <Modal show={!!submitFor} onHide={closeSubmit} centered size="lg">
        <form onSubmit={handleSubmit}>
          <Modal.Header closeButton>
            <Modal.Title style={{ fontSize: "1.05rem" }}>
              {submitFor?.submission ? "Update submission" : "Submit assignment"}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {submitFor ? (
              <>
                <div className="sp-submit-context">
                  <strong>{submitFor.title}</strong>
                  <span>{[submitFor.subject, submitFor.assignment_type, submitFor.term].filter(Boolean).join(" · ")}</span>
                  <span>Due {formatDate(submitFor.due_date)}</span>
                </div>
                <label className="sp-submit-field">
                  <span>Your answer</span>
                  <textarea
                    rows={7}
                    value={submitText}
                    onChange={(event) => setSubmitText(event.target.value)}
                    placeholder="Type your answer or describe the work you are submitting…"
                    disabled={submitting}
                  />
                </label>
                <label className="sp-submit-field">
                  <span>Attachment (optional)</span>
                  <span className="sp-submit-file">
                    <RiUploadCloud2Line />
                    <span>{submitFile ? submitFile.name : submitFor.submission?.file_url ? "Replace current file" : "Choose a PDF, image or document"}</span>
                    <input
                      type="file"
                      onChange={(event) => setSubmitFile(event.target.files?.[0] || null)}
                      disabled={submitting}
                    />
                  </span>
                </label>
                {submitFor.submission?.file_url ? (
                  <a className="sp-small" href={resolveAttachmentUrl(submitFor.submission.file_url)} target="_blank" rel="noopener noreferrer">
                    View current submitted file
                  </a>
                ) : null}
              </>
            ) : null}
          </Modal.Body>
          <Modal.Footer>
            <button type="button" className="sp-btn ghost" onClick={closeSubmit} disabled={submitting}>
              <RiCloseLine /> Cancel
            </button>
            <button type="submit" className="sp-btn primary" disabled={submitting}>
              {submitting ? "Submitting…" : <><RiSendPlaneFill /> {submitFor?.submission ? "Update submission" : "Submit assignment"}</>}
            </button>
          </Modal.Footer>
        </form>
      </Modal>
    </div>
  );
}
