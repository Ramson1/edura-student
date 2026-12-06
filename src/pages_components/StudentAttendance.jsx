"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentAttendance() {
  const { supabase, student } = useSupabase();
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;

    supabase
      .from("student_attendance")
      .select("*")
      .order("date", { ascending: true })
      .then(({ data }) => {
        setAttendance(data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [supabase]);

  if (loading) return <p>Loading attendance...</p>;

  return (
    <div className="attendance-container">
      <h2>Attendance</h2>
      {loading ? <p>Loading...</p> : (
        attendance.map((att, i) => (
          <div key={i} className="attendance-entry">
            <p>{new Date(att.date).toLocaleDateString()}: {att.status}</p>
          </div>
        ))
      )}
    </div>
  );
}