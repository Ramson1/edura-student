"use client";

// Parent-facing fee schedule + payment history helpers.
// The school keeps its fee sheet in edura_classfees (one row of class columns)
// and optional next-term amounts in edura_class_specific_fees.

import { supabase } from "./supabaseClient";
import { canonClass } from "./studentData";

const CLASS_KEY = {
  creche: "creche",
  prenursery1: "prenursery1",
  prenursery2: "prenursery2",
  nursery1: "nursery1",
  nursery2: "nursery2",
  nursery3: "nursery2",
  year1: "year1",
  year2: "year2",
  year3: "year3",
  year4: "year4",
  year5: "year5",
  year6: "year6",
  year7: "year7",
  year8: "year8",
  year9: "year9",
  year10: "year9",
  year11: "year9",
  year12: "year9",
};

const FIXED_FEES = [
  ["tuitionFee", "Tuition Fee"],
  ["tuitionfee", "Tuition Fee"],
  ["clubFee", "Club Fee"],
  ["clubfee", "Club Fee"],
  ["learningResources", "Learning Resources"],
  ["learningresources", "Learning Resources"],
  ["lessonFee", "Lesson Fee"],
  ["lessonfee", "Lesson Fee"],
  ["afterSchoolCare", "After School Care"],
  ["afterschoolcare", "After School Care"],
  ["busFee", "Bus Fee"],
  ["busfee", "Bus Fee"],
  ["excursionfees", "Excursion Fees"],
  ["admissionForm", "Admission Form"],
  ["admissionform", "Admission Form"],
  ["partyfee", "Party Fee"],
];

const FEE_ALIASES = {
  school: ["school fee", "school fees", "tuition", "tuition fee", "tuition fees"],
  tuition: ["tuition", "tuition fee", "tuition fees"],
  club: ["club"],
  uniform: ["uniform"],
  textbook: ["textbook", "text book"],
  exercise: ["exercise", "exercise book"],
  bus: ["bus"],
  care: ["after school", "after-school", "care"],
  lesson: ["lesson fee", "lesson"],
  resources: ["learning resources", "resources"],
  excursion: ["excursion"],
  admission: ["admission form", "admission"],
  party: ["party"],
  nextterm: ["next term", "next-term"],
};

const norm = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function normalizePersonName(value) {
  return String(value || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function amountOf(value) {
  const number = Number(String(value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function firstValue(row, keys) {
  for (const key of keys) {
    const value = row?.[key];
    if (value != null && String(value).trim() !== "") return value;
  }
  return "";
}

function classKeyFor(value) {
  const canonical = canonClass(value).toLowerCase().replace(/[^a-z0-9]/g, "");
  return CLASS_KEY[canonical] || "";
}

function uniformKeyFor(value) {
  const canonical = canonClass(value).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (canonical === "prenursery1") return "prenursery1uniform";
  if (canonical === "prenursery2") return "prenursery2uniform";
  if (canonical.startsWith("nursery")) return "nurseryuniform";
  return "yearuniform";
}

function textbookKeyFor(value) {
  const canonical = canonClass(value).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (canonical === "prenursery1") return "prenursery1textbook";
  if (canonical === "prenursery2") return "prenursery2textbook";
  if (canonical === "nursery1") return "nursery1textbook";
  if (canonical.startsWith("nursery")) return "nursery2textbook";
  return `${classKeyFor(value)}textbook`;
}

function exerciseKeyFor(value) {
  const canonical = canonClass(value).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (canonical === "prenursery1") return "prenursery1exercisebook";
  if (canonical === "prenursery2") return "prenursery2exercisebook";
  if (canonical.startsWith("nursery")) return "nurseryexercisebook";
  if (canonical === "year6") return "year6exercisebook";
  if (canonical === "year7") return "year7exercisebook";
  if (canonical === "year8") return "year8exercisebook";
  if (canonical === "year9" || canonical === "year10" || canonical === "year11" || canonical === "year12") return "year9exercisebook";
  return "yearexercisebook";
}

export async function fetchFeeTables() {
  const [feesRes, nextRes] = await Promise.all([
    supabase.from("edura_classfees").select("*"),
    supabase.from("edura_class_specific_fees").select("*"),
  ]);
  if (feesRes.error) throw feesRes.error;
  if (nextRes.error) throw nextRes.error;
  return {
    classFees: feesRes.data || [],
    nextTermFees: nextRes.data || [],
  };
}

export function buildFeeSchedule(student, classFees = [], nextTermFees = []) {
  const className = canonClass(student?.class);
  const classKey = classKeyFor(className);
  const row =
    classFees.find((entry) => classKey && amountOf(entry?.[classKey]) > 0) ||
    classFees.find((entry) => canonClass(entry?.classname) === className) ||
    classFees[0] ||
    {};

  const items = [];
  const seen = new Set();
  const add = (id, label, amount) => {
    const value = amountOf(amount);
    if (!value || seen.has(id)) return;
    seen.add(id);
    items.push({ id, label, amount: value });
  };

  // The main school fee is usually stored in the class column, with `amount`
  // kept as a legacy fallback on single-row fee sheets.
  const mainFee = amountOf(row?.[classKey]) ||
    (canonClass(row?.classname) === className ? amountOf(row.amount) : 0) ||
    (classFees.length === 1 ? amountOf(row.amount) : 0);
  const tuition = amountOf(firstValue(row, ["tuitionFee", "tuitionfee"]));
  if (mainFee && (!tuition || Math.abs(mainFee - tuition) > 0.01)) add("school", "School Fees", mainFee);
  if (tuition) add("tuition", "Tuition Fee", tuition);

  for (const [key, label] of FIXED_FEES) {
    const value = amountOf(row?.[key]);
    if (!value) continue;
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    add(id, label, value);
  }

  const uniformKey = uniformKeyFor(className);
  const textbookKey = textbookKeyFor(className);
  const exerciseKey = exerciseKeyFor(className);
  add("uniform", "Uniform", firstValue(row, [uniformKey]));
  add("textbook", "Textbook", firstValue(row, [textbookKey]));
  add("exercise", "Exercise Book", firstValue(row, [exerciseKey]));

  const nextRow = nextTermFees.find((entry) => canonClass(entry?.class_name) === className);
  if (nextRow) add("nextterm", "Next Term Fees", nextRow.next_term_fees);

  return items;
}

export function paymentSession(payment) {
  if (payment?.session) return String(payment.session).trim();
  const text = `${payment?.description || ""} ${payment?.paymentdescription || ""}`;
  const match = text.match(/\b(20\d{2}\/20\d{2})\b/);
  return match ? match[1] : "";
}

export function paymentMatchesFee(payment, fee) {
  const haystack = norm(`${payment?.description || ""} ${payment?.paymentdescription || ""}`);
  if (!haystack) return false;
  const aliases = FEE_ALIASES[fee.id] || [];
  const label = norm(fee.label);
  return (
    (label && haystack.includes(label)) ||
    aliases.some((alias) => haystack.includes(alias))
  );
}

export async function fetchStudentPayments(student) {
  if (!student?.id) return [];
  const order = { ascending: false };
  const admission = String(student.admission_number || "").trim();
  const [byId, byUserId, byAdmission, byAdmissionUser, byName] = await Promise.all([
    supabase.from("edura_paymentsinfo").select("*").eq("studentid", String(student.id)).order("date", order).limit(500),
    supabase.from("edura_paymentsinfo").select("*").eq("user_id", String(student.id)).order("date", order).limit(500),
    admission
      ? supabase.from("edura_paymentsinfo").select("*").eq("studentid", admission).order("date", order).limit(500)
      : Promise.resolve({ data: [], error: null }),
    admission
      ? supabase.from("edura_paymentsinfo").select("*").eq("user_id", admission).order("date", order).limit(500)
      : Promise.resolve({ data: [], error: null }),
    supabase.from("edura_paymentsinfo").select("*").ilike("name", student.name).order("date", order).limit(500),
  ]);
  for (const result of [byId, byUserId, byAdmission, byAdmissionUser, byName]) {
    if (result.error) throw result.error;
  }

  const className = canonClass(student.class);
  const studentName = normalizePersonName(student.name);
  const merged = new Map();
  for (const row of [
    ...(byId.data || []),
    ...(byUserId.data || []),
    ...(byAdmission.data || []),
    ...(byAdmissionUser.data || []),
    ...(byName.data || []),
  ]) {
    if (row.id != null) merged.set(String(row.id), row);
  }
  const rows = [...merged.values()].filter((row) => {
    if (row.studentid && (String(row.studentid) === String(student.id) || (admission && String(row.studentid) === admission))) return true;
    if (row.user_id && (String(row.user_id) === String(student.id) || (admission && String(row.user_id) === admission))) return true;
    return normalizePersonName(row.name) === studentName && canonClass(row.class) === className;
  });
  return rows.map((row) => ({
    ...row,
    __kind: "payment",
    __session: paymentSession(row),
    __date: row.date || row.created_at || "",
  }));
}

export async function fetchPaymentRequests(student) {
  if (!student?.id) return [];
  const { data, error } = await supabase
    .from("edura_payment_requests")
    .select("*")
    .eq("student_id", String(student.id))
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data || []).map((row) => ({
    ...row,
    __kind: "request",
    __session: row.session || paymentSession(row),
    __date: row.created_at || "",
  }));
}

export function matchesPaymentFilters(row, filters) {
  if (filters.session && filters.session !== "all") {
    if (row.__session !== filters.session) return false;
  }
  if (filters.term && filters.term !== "all") {
    const term = String(row.currentterm || row.term || "").trim();
    if (term !== filters.term) return false;
  }
  const date = String(row.__date || "").slice(0, 10);
  if (filters.from && (!date || date < filters.from)) return false;
  if (filters.to && (!date || date > filters.to)) return false;
  if (filters.query) {
    const haystack = `${row.description || ""} ${row.paymentdescription || ""} ${row.reference || ""} ${row.status || ""}`.toLowerCase();
    if (!haystack.includes(filters.query.toLowerCase())) return false;
  }
  return true;
}

export function money(value) {
  return `₦${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function shortDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
}
