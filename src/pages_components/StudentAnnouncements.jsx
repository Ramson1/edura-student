"use client";

import { useEffect, useMemo, useState } from "react";
import {
  RiMegaphoneLine,
  RiSearchLine,
  RiTimeLine,
  RiPushpin2Line,
  RiUserStarLine,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import { fetchAnnouncements, formatDate } from "../utils/studentData";
import { PageHeader, LoadingBlock, EmptyState, Pill } from "../components/StudentUI";

export default function StudentAnnouncements() {
  const { student } = useStudentScope();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all"); // all | pinned

  useEffect(() => {
    let alive = true;
    if (!student) return () => { alive = false; };

    (async () => {
      try {
        setLoading(true);
        const data = await fetchAnnouncements(student);
        if (alive) setRows(data);
      } catch (err) {
        console.error(err);
        if (alive) setError("Announcements could not be loaded. Please try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "pinned" && !row.pinned) return false;
      if (!search) return true;
      return `${row.title || ""} ${row.body || ""} ${row.audience || ""}`
        .toLowerCase()
        .includes(search);
    });
  }, [rows, query, filter]);

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiMegaphoneLine}
        title="Announcements"
        subtitle="Notices from the school office and your teachers."
      />

      <div className="sp-toolbar">
        <div className="sp-search">
          <RiSearchLine />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search announcements…"
            aria-label="Search announcements"
          />
        </div>
        <div className="sp-tabs" role="tablist" aria-label="Announcement filters">
          <button
            type="button"
            className={"sp-tab" + (filter === "all" ? " active" : "")}
            onClick={() => setFilter("all")}
          >
            All ({rows.length})
          </button>
          <button
            type="button"
            className={"sp-tab" + (filter === "pinned" ? " active" : "")}
            onClick={() => setFilter("pinned")}
          >
            Pinned ({rows.filter((row) => row.pinned).length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading announcements…" />
      ) : error ? (
        <div className="sp-note">{error}</div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={RiMegaphoneLine}
          title={rows.length ? "No matching announcements" : "No announcements yet"}
          text={
            rows.length
              ? "Try a different search word or switch to All."
              : "When the school posts a notice for students, it will appear here."
          }
        />
      ) : (
        <div className="sp-grid sp-grid-2">
          {visible.map((item) => (
            <article
              key={item.id}
              className={"sp-card" + (item.pinned ? " sp-feed-item--pinned" : "")}
              style={item.pinned ? { borderColor: "color-mix(in srgb, var(--sp-gold) 48%, var(--sp-line))" } : undefined}
            >
              <div className="sp-feed-head" style={{ marginBottom: 8 }}>
                <h2 className="sp-feed-title" style={{ fontSize: "1.02rem" }}>
                  {item.title}
                </h2>
                {item.pinned ? (
                  <Pill tone="gold">
                    <RiPushpin2Line /> Pinned
                  </Pill>
                ) : null}
              </div>
              <p className="sp-feed-text">{item.body}</p>
              <div className="sp-feed-meta" style={{ marginTop: 12 }}>
                <RiTimeLine /> {formatDate(item.created_at)}
                {item.audience ? (
                  <Pill tone="brand">
                    {(() => {
                      const audience = String(item.audience).trim();
                      if (audience.toLowerCase() === "all") return "Everyone";
                      return audience.charAt(0).toUpperCase() + audience.slice(1);
                    })()}
                  </Pill>
                ) : null}
                {item.created_by ? (
                  <span>
                    <RiUserStarLine style={{ verticalAlign: "-2px", marginRight: 3 }} />
                    {item.created_by}
                  </span>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
