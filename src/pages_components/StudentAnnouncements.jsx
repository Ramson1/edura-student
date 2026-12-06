"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentAnnouncements() {
  const { supabase, student } = useSupabase();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;

    supabase
      .from("student_announcements")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setAnnouncements(data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [supabase]);

  if (loading) return <p>Loading announcements...</p>;

  return (
    <div className="announcements-container">
      <h2>Announcements</h2>
      {loading ? <p>Loading...</p> : (
        announcements.map((ann, i) => (
          <div key={i} className="announcement">
            <h3>{ann.title}</h3>
            <p>{ann.content}</p>
            <small>{new Date(ann.created_at).toLocaleDateString()}</small>
          </div>
        ))
      )}
    </div>
  );
}