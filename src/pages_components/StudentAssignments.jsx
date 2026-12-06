"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentAssignments() {
  const { supabase, student } = useSupabase();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;

    supabase
      .from("student_assignments")
      .select("*")
      .order("due_date", { ascending: true })
      .then(({ data }) => {
        setAssignments(data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [supabase]);

  if (loading) return <p>Loading assignments...</p>;

  return (
    <div className="assignments-container">
      <h2>Assignments</h2>
      {loading ? <p>Loading...</p> : (
        assignments.map((assign, i) => (
          <div key={i} className="assignment">
            <h3>{assign.title}</h3>
            <p>Due: {new Date(assign.due_date).toLocaleDateString()}</p>
            <p>{assign.description}</p>
          </div>
        ))
      )}
    </div>
  );
}