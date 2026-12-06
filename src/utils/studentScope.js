// Student scope utilities for EDURA Student Portal
// Provides student authentication and session management functions

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "./supabaseClient";

// Individual session management functions
export function clearStudentSession() {
  localStorage.removeItem("student_session");
  // Note: state management should use useStudentScope hook
}

export function startStudentSession(studentId, router) {
  router.push(`/student/${studentId}`);
}

export function fetchStudentScope(studentId) {
  return supabase.from("student_scope").select("*").eq("student_id", studentId).single();
}

// Hook that provides student session state
export function useStudentScope() {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        supabase
          .from("student_profiles")
          .select("*")
          .eq("student_id", user.id)
          .single()
          .then(({ data }) => {
            setStudent(data);
            setLoading(false);
          });
      } else {
        setLoading(false);
      }
    });
  }, [supabase]);

  return { student, loading, startStudentSession, fetchStudentScope, clearStudentSession };
}

// Utility to get stored session from localStorage
export function getStoredSession() {
  const stored = localStorage.getItem("edura_student_session");
  return stored ? JSON.parse(stored) : null;
}

export { useRouter };