"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentHome() {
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
    <div className="home-container">
      <h2>Welcome, {student?.name}</h2>
      <div className="announcements">
        {announcements.map((ann, i) => (
          <div key={i} className="announcement">
            <h3>{ann.title}</h3>
            <p>{ann.content}</p>
            <small>{new Date(ann.created_at).toLocaleDateString()}</small>
          </div>
        ))}
      </div>
    </div>
  );
}