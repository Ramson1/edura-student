"use client";

// ---------------------------------------------------------------------------
// Read helpers for the student portal. Every query uses the public anon key
// (the portal has no Supabase Auth) and is scoped to the signed-in student's
// class / id / published result row.
// ---------------------------------------------------------------------------

import { supabase } from "./supabaseClient";

export const DEFAULT_SCHOOL_NAME = "EDURA International School";

// ---------------------------------------------------------------------------
// Formatting + class helpers (mirrors admin src/utils/classOptions.js)
// ---------------------------------------------------------------------------

const CLASS_LABELS = [
  "Creche",
  "PreNursery1",
  "PreNursery2",
  "Nursery 1",
  "Nursery 2",
  "Nursery 3",
  "Year 1",
  "Year 2",
  "Year 3",
  "Year 4",
  "Year 5",
  "Year 6",
];

const CLASS_BY_KEY = new Map(
  CLASS_LABELS.map((label) => [label.toLowerCase().replace(/[^a-z0-9]/g, ""), label])
);

export function canonClass(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  return CLASS_BY_KEY.get(raw.toLowerCase().replace(/[^a-z0-9]/g, "")) || raw;
}

export function formatClass(value) {
  return canonClass(value) || "—";
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

// Whole days from today until a YYYY-MM-DD date (negative when overdue).
export function daysUntil(dateValue) {
  if (!dateValue) return null;
  const date = new Date(`${String(dateValue).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - today.getTime()) / 86400000);
}

export const shortName = (name) => String(name || "").trim().split(/\s+/)[0] || "Student";

// ---------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------

const websiteBase = () => String(process.env.NEXT_PUBLIC_WEBSITE_URL || "").replace(/\/+$/, "");

export function resolveWebsiteAsset(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw) || raw.startsWith("data:")) return raw;
  if (raw.startsWith("/")) return `${websiteBase()}${raw}`;
  return raw;
}

// Notes / lesson attachments may be a full URL, a website path (/site/...) or
// a Supabase storage object key.
export function resolveAttachmentUrl(value, bucket = "edura_cbt") {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw) || raw.startsWith("data:")) return raw;
  if (raw.startsWith("/")) return `${websiteBase()}${raw}`;
  try {
    return supabase.storage.from(bucket).getPublicUrl(raw).data.publicUrl;
  } catch {
    return raw;
  }
}

// Student passports are stored as bare filenames in the public edura_passport
// bucket; tolerate legacy values that are already a full URL.
export function studentPhotoUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value) || value.startsWith("data:")) return value;
  if (value.startsWith("/")) return `${websiteBase()}${value}`;
  try {
    return supabase.storage.from("edura_passport").getPublicUrl(value).data.publicUrl;
  } catch {
    return "";
  }
}

export function initials(name) {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "S";
}

// ---------------------------------------------------------------------------
// Settings + announcements
// ---------------------------------------------------------------------------

const SETTINGS_COLUMNS =
  "schoolname, session, term, nextTermBegins, nextTermFees, use_class_specific_fees, contactContent, lockResult, resultLock, parent_payments_enabled, payment_bank_name, payment_account_name, payment_account_number, payment_instructions";
const SETTINGS_COLUMNS_LEGACY =
  "schoolname, session, term, nextTermBegins, contactContent, lockResult, resultLock";

export async function fetchSchoolSettings() {
  let result = await supabase
    .from("edura_settings")
    .select(SETTINGS_COLUMNS)
    .order("id", { ascending: true })
    .limit(1);

  if (result.error) {
    // Before 07_parent_payments.sql is applied, fall back to the legacy columns
    // rather than hiding the whole portal.
    result = await supabase
      .from("edura_settings")
      .select(SETTINGS_COLUMNS_LEGACY)
      .order("id", { ascending: true })
      .limit(1);
  }

  const { data, error } = result;
  if (error) {
    console.error("Could not load school settings:", error.message);
    return {};
  }

  const row = data?.[0] || {};
  return {
    schoolname: String(row.schoolname || DEFAULT_SCHOOL_NAME).trim() || DEFAULT_SCHOOL_NAME,
    session: row.session || "",
    term: row.term || "",
    nextTermBegins: row.nextTermBegins || "",
    nextTermFees: row.nextTermFees || 0,
    useClassSpecificFees: row.use_class_specific_fees !== false,
    contact:
      row.contactContent && typeof row.contactContent === "object" ? row.contactContent : {},
    lockResult: row.lockResult ?? null,
    resultLock: row.resultLock ?? null,
    parentPaymentsEnabled: row.parent_payments_enabled === true,
    paymentBankName: row.payment_bank_name || "",
    paymentAccountName: row.payment_account_name || "",
    paymentAccountNumber: row.payment_account_number || "",
    paymentInstructions: row.payment_instructions || "",
  };
}

const STUDENT_AUDIENCES = new Set(["all", "everyone", "students", "student", "pupils"]);

export async function fetchAnnouncements(student) {
  const { data, error } = await supabase
    .from("edura_announcements")
    .select("id, title, body, audience, pinned, created_by, created_at")
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw error;

  const studentClass = canonClass(student?.class);
  return (data || []).filter((row) => {
    const audience = String(row.audience || "").trim().toLowerCase();
    if (!audience || STUDENT_AUDIENCES.has(audience)) return true;
    if (studentClass && canonClass(audience) === studentClass) return true;
    return false;
  });
}

// ---------------------------------------------------------------------------
// Class-scoped collections (class labels are inconsistent in the database, so
// rows are fetched then compared through canonClass).
// ---------------------------------------------------------------------------

async function fetchClassCollection(table, student, orderColumn, { ascending = false, limit = 600, columns = "*" } = {}) {
  let query = supabase.from(table).select(columns).limit(limit);
  if (orderColumn) query = query.order(orderColumn, { ascending });
  const { data, error } = await query;
  if (error) throw error;
  const studentClass = canonClass(student?.class);
  if (!studentClass) return data || [];
  return (data || []).filter((row) => canonClass(row.class) === studentClass);
}

export async function fetchAssignments(student) {
  const assignments = await fetchClassCollection("edura_assignments", student, "due_date", {
    ascending: true,
    limit: 600,
  });

  const visible = assignments.filter((row) => {
    const cohort = Array.isArray(row.student_ids) ? row.student_ids : [];
    if (!cohort.length) return true;
    return cohort.map(String).includes(String(student?.id));
  });

  const ids = visible.map((row) => row.id).filter((id) => id != null);
  let submissions = [];
  if (ids.length) {
    const { data, error } = await supabase
      .from("edura_assignment_submissions")
      .select("*")
      .eq("student_id", student?.id)
      .in("assignment_id", ids);
    if (!error) submissions = data || [];
  }

  const byAssignment = new Map(
    submissions.map((submission) => [String(submission.assignment_id), submission])
  );
  return visible.map((row) => ({
    ...row,
    submission: byAssignment.get(String(row.id)) || null,
  }));
}

export async function fetchLessonPlans(student) {
  return fetchClassCollection("edura_lesson_plans", student, "updated_at", {
    ascending: false,
    limit: 500,
  });
}

export async function fetchNotes(student) {
  return fetchClassCollection("edura_notes", student, "created_at", {
    ascending: false,
    limit: 500,
  });
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

export function attendanceStatusOf(row) {
  const raw = String(row?.status || "").trim().toLowerCase();
  if (raw === "present") return "Present";
  if (raw === "late") return "Late";
  if (raw === "absent") return "Absent";
  if (raw === "excused") return "Excused";
  if (row?.check_in_time) return "Present";
  return "Absent";
}

export async function fetchAttendance(student) {
  let rows = [];

  if (student?.id != null) {
    const { data, error } = await supabase
      .from("edura_attendance")
      .select("*")
      .eq("student_id", student.id)
      .order("date", { ascending: false })
      .limit(500);
    if (error) throw error;
    rows = data || [];
  }

  // Legacy rows may have a null student_id but still carry the exact name.
  if (!rows.length && student?.name) {
    const { data, error } = await supabase
      .from("edura_attendance")
      .select("*")
      .eq("student_name", student.name)
      .order("date", { ascending: false })
      .limit(500);
    if (error) throw error;
    rows = data || [];
  }

  const studentClass = canonClass(student?.class);
  if (studentClass) {
    rows = rows.filter((row) => !row.class || canonClass(row.class) === studentClass);
  }
  return rows;
}

export function summarizeAttendance(rows) {
  const summary = { total: 0, present: 0, late: 0, absent: 0, excused: 0, rate: 0 };
  (rows || []).forEach((row) => {
    const status = attendanceStatusOf(row);
    summary.total += 1;
    if (status === "Present") summary.present += 1;
    else if (status === "Late") summary.late += 1;
    else if (status === "Excused") summary.excused += 1;
    else summary.absent += 1;
  });
  const attended = summary.present + summary.late;
  summary.rate = summary.total ? Math.round((attended / summary.total) * 100) : 0;
  return summary;
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export const RESULT_TERMS = [
  { id: 1, label: "1st Term", subjectsKey: "term1Subjects", overallKey: "overall1st" },
  { id: 2, label: "2nd Term", subjectsKey: "term2Subjects", overallKey: "overall2nd" },
  { id: 3, label: "3rd Term", subjectsKey: "term3Subjects", overallKey: "overall3rd" },
];

export const RESULT_TYPES = [
  { id: "general", label: "General Result" },
  { id: "midterm", label: "Midterm Result" },
];

export const termById = (id) => RESULT_TERMS.find((term) => String(term.id) === String(id)) || RESULT_TERMS[0];
export const typeLabel = (id) =>
  RESULT_TYPES.find((type) => type.id === id)?.label || "General Result";

function parsePublishState(value) {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  return typeof value === "object" ? value : {};
}

export function isResultPublished(result, termId, resultType) {
  if (!result) return false;
  const state = parsePublishState(result.publish_state);
  const key = `term${termId}_${resultType === "midterm" ? "midterm" : "general"}`;
  if (Object.prototype.hasOwnProperty.call(state, key)) {
    return state[key] === true;
  }
  // Legacy flags used before publish_state existed.
  return resultType === "midterm"
    ? !!result.uploadmidtermresult
    : !!result.uploadResult;
}

const hasValue = (value) => value !== null && value !== undefined && String(value).trim() !== "";

// Result subject payloads exist in two shapes in this database:
//   1. an array of { subjectName, test, project, examination, total, grade }
//   2. an object map { "English": 78, "Mathematics": 85 } (legacy/seed rows)
// Normalise both so every result page renders the same way.
function normalizeTermSubjects(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value !== "object") return [];
  return Object.entries(value)
    .filter(([subjectName]) => String(subjectName || "").trim())
    .map(([subjectName, raw]) => {
      if (raw && typeof raw === "object") return { subjectName, ...raw };
      const score = raw;
      return { subjectName, total: score, test: score, midtermScore: score };
    });
}

export function getTermRows(result, termId, resultType) {
  const term = termById(termId);
  const rows = normalizeTermSubjects(result?.[term.subjectsKey]);
  return rows.filter((row) => {
    if (!row) return false;
    if (resultType === "midterm") {
      return hasValue(row.midtermScore) || hasValue(row.test) || hasValue(row.total);
    }
    return (
      hasValue(row.test) ||
      hasValue(row.project) ||
      hasValue(row.examination) ||
      hasValue(row.total)
    );
  });
}

export function getTermOverall(result, termId) {
  const term = termById(termId);
  const overall = result?.[term.overallKey];
  return overall && typeof overall === "object" ? overall : {};
}

export function publishedTypesForTerm(result, termId) {
  return RESULT_TYPES.map((type) => type.id).filter((type) =>
    isResultPublished(result, termId, type)
  );
}

// Terms/types the student is allowed to see, newest term first.
export function publishedResultViews(result) {
  if (!result) return [];
  const views = [];
  RESULT_TERMS.forEach((term) => {
    publishedTypesForTerm(result, term.id).forEach((type) => {
      const rows = getTermRows(result, term.id, type);
      const overall = getTermOverall(result, term.id);
      if (rows.length || Object.keys(overall).length) {
        views.push({ ...term, type, rows, overall });
      }
    });
  });
  return views;
}

export function gradeForScore(score, max = 100) {
  const numeric = Number(score);
  if (!Number.isFinite(numeric)) return "—";
  const pct = max > 0 ? (numeric / max) * 100 : numeric;
  if (pct >= 75) return "A";
  if (pct >= 65) return "B";
  if (pct >= 55) return "C";
  if (pct >= 45) return "D";
  if (pct >= 40) return "E";
  return "F";
}

export function generalRowTotal(row) {
  if (hasValue(row?.total)) return Number(row.total);
  return (
    (Number(row?.test) || 0) +
    (Number(row?.project) || 0) +
    (Number(row?.examination) || 0)
  );
}

export function midtermScore(row) {
  const value = hasValue(row?.midtermScore)
    ? row.midtermScore
    : hasValue(row?.test)
      ? row.test
      : row?.total;
  return hasValue(value) ? Number(value) : 0;
}

// Legacy result rows may store 100-scale marks even when the term is flagged
// as a midterm (out of 30). Detect the scale from the values so the grade is
// never mislabelled as a fail.
export function resultScale(rows) {
  const finite = (rows || [])
    .map((row) => Number(midtermScore(row)))
    .filter((value) => Number.isFinite(value));
  if (!finite.length) return 30;
  return Math.max(...finite) > 30 ? 100 : 30;
}

export function overallSummary(termView) {
  const overall = termView?.overall || {};
  const rows = termView?.rows || [];
  const isMidterm = termView?.type === "midterm";
  const totalFromRows = rows.reduce((sum, row) => {
    return sum + (isMidterm ? midtermScore(row) : generalRowTotal(row));
  }, 0);
  const total = hasValue(overall.overallTotal) ? Number(overall.overallTotal) : totalFromRows;
  const scale = isMidterm ? resultScale(rows) : 100;
  const average = rows.length && scale
    ? Math.round((total / (rows.length * scale)) * 1000) / 10
    : 0;
  return {
    total,
    grade: overall.overallGrade || gradeForScore(average, 100),
    average,
    remark: overall.overallRemark || "",
    principalRemark: overall.overallPrincipalRemark || "",
    daysPresent: overall.daysPresent || "",
    daysAbsent: overall.daysAbsent || "",
    subjectCount: rows.length,
  };
}

// Latest live result row for this student; falls back to the archived history
// when a session rollover has archived the current one.
//
// edura_result.studentId is NOT the numeric edura_student.id in the live data:
// it stores the admission number (e.g. "EDURA-2026-0001"). The access token is
// the most reliable join key, so try that first and then admission number/id.
export async function fetchStudentResult(student) {
  if (!student) return { result: null, source: null };

  const norm = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  const targetName = norm(student.name);
  const targetAdmission = String(student.admission_number || "").trim();
  const matchesStudent = (row) => {
    if (!row) return false;
    if (targetName && norm(row.studentName) === targetName) return true;
    if (targetAdmission && String(row.studentId || "").trim() === targetAdmission) return true;
    return false;
  };

  const findLive = async (column, value) => {
    if (value == null || String(value).trim() === "") return null;
    const { data, error } = await supabase
      .from("edura_result")
      .select("*")
      .eq(column, String(value))
      .order("id", { ascending: false })
      .limit(10);
    if (error) throw error;
    return (data || []).find(matchesStudent) || (data || [])[0] || null;
  };

  if (student.token) {
    const row = await findLive("token", student.token);
    if (row) return { result: row, source: "live" };
  }
  if (targetAdmission) {
    const row = await findLive("studentId", targetAdmission);
    if (row) return { result: row, source: "live" };
  }
  if (student.id != null) {
    const row = await findLive("studentId", String(student.id));
    if (row) return { result: row, source: "live" };
  }
  if (student.name) {
    const row = await findLive("studentName", student.name);
    if (row) return { result: row, source: "live" };
  }

  const findArchived = async (column, value) => {
    if (value == null || String(value).trim() === "") return null;
    const { data, error } = await supabase
      .from("edura_result_history")
      .select("*")
      .eq(column, String(value))
      .order("archived_at", { ascending: false })
      .limit(10);
    if (error) throw error;
    return (data || []).find(matchesStudent) || (data || [])[0] || null;
  };

  if (student.token) {
    const row = await findArchived("token", student.token);
    if (row) return { result: row, source: "archived" };
  }
  if (targetAdmission) {
    const row = await findArchived("studentId", targetAdmission);
    if (row) return { result: row, source: "archived" };
  }
  if (student.name) {
    const row = await findArchived("studentName", student.name);
    if (row) return { result: row, source: "archived" };
  }

  return { result: null, source: null };
}

export function nextResultSelection(result, preferredTerm, preferredType) {
  const views = publishedResultViews(result);
  if (!views.length) return null;
  const exact = views.find(
    (view) => String(view.id) === String(preferredTerm) && view.type === preferredType
  );
  if (exact) return exact;
  const byTerm = views.find((view) => String(view.id) === String(preferredTerm));
  return byTerm || views[0];
}
