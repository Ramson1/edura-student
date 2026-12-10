"use client";

import { useEffect, useMemo, useState } from "react";
import {
  RiBookOpenLine,
  RiSearchLine,
  RiAttachment2,
  RiDownloadLine,
  RiTimeLine,
  RiUserStarLine,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import {
  fetchNotes,
  formatDate,
  resolveAttachmentUrl,
} from "../utils/studentData";
import { PageHeader, LoadingBlock, EmptyState, Pill } from "../components/StudentUI";

export default function StudentNotes() {
  const { student, settings } = useStudentScope();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("all");

  useEffect(() => {
    let alive = true;
    if (!student) return () => { alive = false; };

    (async () => {
      try {
        setLoading(true);
        const data = await fetchNotes(student);
        if (alive) setRows(data);
      } catch (err) {
        console.error(err);
        if (alive) setError("Notes could not be loaded. Please try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const subjects = useMemo(
    () => Array.from(new Set(rows.map((row) => row.subject).filter(Boolean))).sort(),
    [rows]
  );

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (subject !== "all" && row.subject !== subject) return false;
      if (!search) return true;
      return `${row.title || ""} ${row.subject || ""} ${row.content || ""}`
        .toLowerCase()
        .includes(search);
    });
  }, [rows, query, subject]);

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiBookOpenLine}
        title="E-Notes"
        subtitle={`Class notes and study material${settings?.term ? ` for ${settings.term}` : ""}.`}
      />

      <div className="sp-toolbar">
        <div className="sp-search">
          <RiSearchLine />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search notes…"
            aria-label="Search notes"
          />
        </div>
        {subjects.length > 1 ? (
          <select
            className="sp-select"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            aria-label="Filter notes by subject"
          >
            <option value="all">All subjects</option>
            {subjects.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {loading ? (
        <LoadingBlock label="Loading notes…" />
      ) : error ? (
        <div className="sp-note">{error}</div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={RiBookOpenLine}
          title={rows.length ? "No matching notes" : "No notes yet"}
          text={
            rows.length
              ? "Try another subject or search word."
              : "When teachers upload class notes for your class, they will appear here."
          }
        />
      ) : (
        <div className="sp-grid sp-grid-2">
          {visible.map((note) => {
            const fileUrl = resolveAttachmentUrl(note.file_url);
            return (
              <article key={note.id} className="sp-card">
                <div className="sp-feed-head" style={{ marginBottom: 8 }}>
                  <h2 className="sp-feed-title">{note.title || "Untitled note"}</h2>
                  <Pill tone="brand">{note.subject || "General"}</Pill>
                </div>

                {note.content ? (
                  <p className="sp-feed-text" style={{ marginBottom: 12 }}>
                    {note.content}
                  </p>
                ) : null}

                <div className="sp-feed-meta">
                  <RiTimeLine /> {formatDate(note.created_at)}
                  {note.term ? <span>· {note.term}</span> : null}
                </div>

                {fileUrl ? (
                  <div className="sp-feed-actions" style={{ marginTop: 12 }}>
                    <a
                      className="sp-btn soft sm"
                      href={fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <RiDownloadLine /> Open note file
                    </a>
                  </div>
                ) : note.file_url ? (
                  <div className="sp-feed-meta" style={{ marginTop: 10 }}>
                    <RiAttachment2 /> {note.file_url}
                  </div>
                ) : null}

                <div className="sp-feed-meta" style={{ marginTop: 12 }}>
                  <RiUserStarLine />
                  <span>{note.uploaded_by || "Class teacher"}</span>
                  {note.academic_session ? <span>· {note.academic_session}</span> : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
