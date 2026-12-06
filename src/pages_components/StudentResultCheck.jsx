"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentResultCheck() {
  const { supabase, student } = useSupabase();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;

    supabase
      .from("student_results")
      .select("*")
      .order("exam_date", { ascending: false })
      .then(({ data }) => {
        setResults(data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [supabase]);

  if (loading) return <p>Loading results...</p>;

  return (
    <div className="results-container">
      <h2>Results</h2>
      {loading ? <p>Loading...</p> : (
        results.map((result, i) => (
          <div key={i} className="result">
            <h3>{result.exam_title}</h3>
            <p>Score: {result.score}</p>
            <p>Date: {new Date(result.exam_date).toLocaleDateString()}</p>
          </div>
        ))
      )}
    </div>
  );
}