"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentNotes() {
  const { supabase, student } = useSupabase();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;

    supabase
      .from("student_notes")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setNotes(data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [supabase]);

  if (loading) return <p>Loading notes...</p>;

  return (
    <div className="notes-container">
      <h2>Notes</h2>
      {loading ? <p>Loading...</p> : (
        notes.map((note, i) => (
          <div key={i} className="note">
            <h3>{note.title}</h3>
            <p>{note.content}</p>
            <small>{new Date(note.created_at).toLocaleDateString()}</small>
          </div>
        ))
      )}
    </div>
  );
}