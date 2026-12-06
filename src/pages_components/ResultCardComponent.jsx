"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";
import { useRouter } from "next/navigation";

export default function ResultCardComponent() {
  const { supabase } = useSupabase();
  const router = useRouter();
  const [passportData, setPassportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // Read from localStorage (as noted in the original comment)
    const stored = localStorage.getItem("edura_passport");
    if (stored) {
      setPassportData(JSON.parse(stored));
      setLoading(false);
    } else {
      // Try to fetch from supabase
      supabase.from("student_passports").select("*").single().then(({ data }) => {
        setPassportData(data);
        localStorage.setItem("edura_passport", JSON.stringify(data));
        setLoading(false);
      }).catch((e) => {
        setError(e.message);
        setLoading(false);
      });
    }
  }, [supabase]);

  if (loading) return <p>Loading result card...</p>;

  if (error) return <p className="error">Error: {error}</p>;

  if (!passportData) return <p>No result data found.</p>;

  return (
    <div className="resultcard-page">
      <h2>Result Card</h2>
      <div className="result-card">
        <h3>Student: {passportData.studentName}</h3>
        <p>Token: {passportData.token}</p>
        <p>Class: {passportData.class}</p>
        <p>Total Score: {passportData.totalScore}</p>
        <p>Grade: {passportData.grade}</p>
        <div>
          <h4>Subject Results</h4>
          <ul>
            {passportData.subjectResults.map((subject, i) => (
              <li key={i}>
                <strong>{subject.subject}</strong>: {subject.score}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}