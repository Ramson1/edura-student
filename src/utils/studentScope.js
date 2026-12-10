"use client";

// ---------------------------------------------------------------------------
// Student portal session layer.
//
// The student portal has NO Supabase Auth: a student signs in with their FULL
// NAME + RESULT ACCESS TOKEN. The pair is validated against edura_student and
// kept as a lightweight localStorage session ({ id, token }). Every portal load
// re-validates that pair, so revoking/changing the token ends the session.
// ---------------------------------------------------------------------------

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { supabase } from "./supabaseClient";
import { fetchSchoolSettings } from "./studentData";

export const STUDENT_SESSION_KEY = "edura_student_session";
const LEGACY_SESSION_KEYS = ["student_session"];

// Student rows returned to the portal. Never include auth ids/user ids here.
const STUDENT_COLUMNS = [
  "id",
  "name",
  "class",
  "sex",
  "parentcontact",
  "passport",
  "portal_status",
  "email",
  "address",
  "admission_number",
  "token",
  "passport_frame",
].join(", ");

export function normalizeName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const normalizeStatus = (value) => String(value || "").trim().toLowerCase();

export const isPortalBlocked = (student) =>
  ["suspended", "blocked", "disabled"].includes(normalizeStatus(student?.portal_status));

// ---------------------------------------------------------------------------
// Session storage
// ---------------------------------------------------------------------------

export function getStoredSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STUDENT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const id = parsed?.id != null && String(parsed.id).trim();
    const token = parsed?.token != null && String(parsed.token).trim();
    if (!id || !token) return null;
    return { id: String(id), token: String(token) };
  } catch {
    return null;
  }
}

// Accepts startStudentSession({ id, token }) or startStudentSession(id, token).
export function startStudentSession(sessionOrId, maybeToken) {
  if (typeof window === "undefined") return null;
  const isObject = sessionOrId && typeof sessionOrId === "object";
  const id = isObject ? sessionOrId.id : sessionOrId;
  const token = isObject ? sessionOrId.token : maybeToken;
  if (id == null || token == null || String(id).trim() === "" || String(token).trim() === "") {
    throw new Error("A student id and access token are required.");
  }
  const session = { id: String(id).trim(), token: String(token).trim() };
  window.localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(session));
  LEGACY_SESSION_KEYS.forEach((key) => window.localStorage.removeItem(key));
  return session;
}

export function clearStudentSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STUDENT_SESSION_KEY);
  LEGACY_SESSION_KEYS.forEach((key) => window.localStorage.removeItem(key));
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

// Re-validate a stored session against edura_student. Returns the student row
// or null; never throws, so a network miss simply ends the session safely.
export async function fetchStudentScope(session = getStoredSession()) {
  if (!session?.id || !session?.token) return null;
  try {
    const { data, error } = await supabase
      .from("edura_student")
      .select(STUDENT_COLUMNS)
      .eq("id", session.id)
      .eq("token", session.token)
      .maybeSingle();
    if (error) {
      console.error("Student session validation failed:", error.message);
      return null;
    }
    if (!data || isPortalBlocked(data)) return null;
    return data;
  } catch (error) {
    console.error("Student session validation crashed:", error?.message || error);
    return null;
  }
}

// Login check: full name (case/space insensitive) + access token.
export async function verifyStudentLogin(fullName, token) {
  const name = normalizeName(fullName);
  const cleanToken = String(token || "").trim();

  if (!name || !cleanToken) {
    return { student: null, error: "Enter your full name and access token." };
  }

  try {
    // Token is the unique capability; fetch candidates then compare the name
    // in JS so capitalisation / double spaces never block a legitimate pupil.
    const { data, error } = await supabase
      .from("edura_student")
      .select(STUDENT_COLUMNS)
      .eq("token", cleanToken)
      .limit(20);

    if (error) throw error;

    const student = (data || []).find((row) => normalizeName(row.name) === name);
    if (!student) {
      return { student: null, error: "Full name or access token is incorrect." };
    }
    if (isPortalBlocked(student)) {
      return {
        student: null,
        error: "This portal account has been suspended. Please contact the school office.",
      };
    }
    return { student, error: null };
  } catch (error) {
    console.error("Student login failed:", error?.message || error);
    return {
      student: null,
      error: "We could not verify your details right now. Please try again.",
    };
  }
}

// ---------------------------------------------------------------------------
// React context / provider
// ---------------------------------------------------------------------------

const StudentScopeContext = createContext(null);

export function StudentScopeProvider({ children }) {
  const router = useRouter();
  const [student, setStudent] = useState(null);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isImpersonating, setIsImpersonating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const session = getStoredSession();
    if (!session) {
      setStudent(null);
      setLoading(false);
      return;
    }

    const [scope, school] = await Promise.all([
      fetchStudentScope(session),
      fetchSchoolSettings().catch(() => ({})),
    ]);

    if (!scope) {
      clearStudentSession();
      setStudent(null);
      setError("Your portal session is no longer valid. Please sign in again.");
      setLoading(false);
      return;
    }

    setStudent(scope);
    setSettings(school || {});
    setLoading(false);
  }, []);

  useEffect(() => {
    // Reading the stored session necessarily hydrates state from the browser
    // (localStorage), which is unavailable during SSR.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  // Administrator preview flag is per-tab and only drives the banner.
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsImpersonating(window.sessionStorage.getItem("edura_impersonating") === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const signOut = useCallback(() => {
    clearStudentSession();
    try {
      window.sessionStorage.removeItem("edura_impersonating");
    } catch {
      /* ignore */
    }
    setStudent(null);
    setIsImpersonating(false);
    router.replace("/login");
  }, [router]);

  const exitPreview = useCallback(() => {
    signOut();
  }, [signOut]);

  const value = useMemo(
    () => ({
      student,
      settings,
      loading,
      error,
      isImpersonating,
      refresh: load,
      signOut,
      exitPreview,
      startStudentSession,
      fetchStudentScope,
      clearStudentSession,
    }),
    [student, settings, loading, error, isImpersonating, load, signOut, exitPreview]
  );

  return (
    <StudentScopeContext.Provider value={value}>
      {children}
    </StudentScopeContext.Provider>
  );
}

export function useStudentScope() {
  const context = useContext(StudentScopeContext);
  if (!context) {
    throw new Error("useStudentScope must be used inside <StudentScopeProvider>.");
  }
  return context;
}
