"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentLessonPlans() {
  const { supabase, student } = useSupabase();
  const [lessonPlans, setLessonPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;

    supabase
      .from("student_lesson_plans")
      .select("*")
      .order("date", { ascending: true })
      .then(({ data }) => {
        setLessonPlans(data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [supabase]);

  if (loading) return <p>Loading lesson plans...</p>;

  return (
    <div className="lesson-plans-container">
      <h2>Lesson Plans</h2>
      {loading ? <p>Loading...</p> : (
        lessonPlans.map((plan, i) => (
          <div key={i} className="lesson-plan">
            <h3>{plan.title}</h3>
            <p>Date: {new Date(plan.date).toLocaleDateString()}</p>
            <p>{plan.content}</p>
          </div>
        ))
      )}
    </div>
  );
}