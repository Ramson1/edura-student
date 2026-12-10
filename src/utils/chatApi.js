"use client";

// ---------------------------------------------------------------------------
// Student <-> school chat data layer. Same Supabase tables as the admin and
// staff portals (edura_chat_conversations / edura_chat_messages). The student
// has no auth user, so identity travels with each call.
// ---------------------------------------------------------------------------

import { supabase } from "./supabaseClient";

// The live tables have no column defaults for ids/timestamps, so the client
// supplies them explicitly (same shape the admin dashboard sends, plus ids).
const newId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};

const nowISO = () => new Date().toISOString();

const pairKey = (studentId, schoolType, teacherStaffId) =>
  `${studentId}:${schoolType}:${teacherStaffId || ""}`;

export async function listConversations(studentId) {
  const { data, error } = await supabase
    .from("edura_chat_conversations")
    .select("*")
    .eq("student_id", String(studentId))
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data || [];
}

export async function openConversation(contact) {
  const key = pairKey(String(contact.studentId), contact.schoolType, contact.teacherStaffId);
  const { data: existing, error: findError } = await supabase
    .from("edura_chat_conversations")
    .select("*")
    .eq("pair_key", key)
    .maybeSingle();
  if (findError) throw findError;
  if (existing) return existing;

  const timestamp = nowISO();
  const { data, error } = await supabase
    .from("edura_chat_conversations")
    .insert({
      id: newId(),
      pair_key: key,
      student_id: String(contact.studentId),
      student_name: contact.studentName || "",
      student_class: contact.studentClass || "",
      school_type: contact.schoolType,
      teacher_staff_id: contact.teacherStaffId ? String(contact.teacherStaffId) : null,
      school_label: contact.schoolLabel || "School Admin/Office",
      created_at: timestamp,
      updated_at: timestamp,
    })
    .select()
    .single();

  if (error) {
    // A second tab may have created the same pair concurrently.
    const { data: again } = await supabase
      .from("edura_chat_conversations")
      .select("*")
      .eq("pair_key", key)
      .maybeSingle();
    if (again) return again;
    throw error;
  }
  return data;
}

export async function getMessages(conversationId) {
  const { data, error } = await supabase
    .from("edura_chat_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throw error;
  return data || [];
}

export async function sendMessage({ conversationId, me, body, replyToId }) {
  const text = String(body || "").trim();
  if (!text) throw new Error("Type a message first.");
  const timestamp = nowISO();
  const { data, error } = await supabase
    .from("edura_chat_messages")
    .insert({
      id: newId(),
      conversation_id: conversationId,
      sender_side: me.side,
      sender_key: me.key,
      sender_name: me.name,
      body: text,
      reply_to_id: replyToId || null,
      deleted: false,
      created_at: timestamp,
    })
    .select()
    .single();
  if (error) throw error;
  await supabase
    .from("edura_chat_conversations")
    .update({ updated_at: timestamp })
    .eq("id", conversationId);
  return data;
}

// People the student can start a thread with: the school office plus any
// teacher assigned to their class.
export async function findSchoolContacts(student) {
  const contacts = [
    {
      key: "admin",
      kind: "admin",
      title: "School Admin / Office",
      subtitle: "Fees, records and general enquiries",
      studentId: student.id,
      studentName: student.name,
      studentClass: student.class,
      schoolType: "admin",
      schoolLabel: "School Admin/Office",
    },
  ];

  const staffIds = new Set();
  try {
    const { data: assignments } = await supabase
      .from("edura_staff_assignments")
      .select("staff_id")
      .eq("assignment_type", "class_teacher")
      .ilike("class", String(student.class || "").replace(/[%_,]/g, ""))
      .limit(20);
    (assignments || []).forEach((row) => {
      if (row.staff_id) staffIds.add(String(row.staff_id));
    });
  } catch {
    /* table may be empty */
  }

  let teachers = [];
  if (staffIds.size) {
    const { data } = await supabase
      .from("edura_staff")
      .select("id, name, role, designation")
      .in("id", Array.from(staffIds));
    teachers = data || [];
  }

  if (!teachers.length) {
    try {
      const { data } = await supabase
        .from("edura_staff")
        .select("id, name, role, designation")
        .ilike("class_assigned", String(student.class || "").replace(/[%_,]/g, ""))
        .limit(10);
      teachers = data || [];
    } catch {
      /* ignore */
    }
  }

  const seen = new Set();
  teachers.forEach((teacher) => {
    const id = String(teacher.id);
    if (seen.has(id)) return;
    seen.add(id);
    contacts.push({
      key: `teacher:${id}`,
      kind: "teacher",
      title: teacher.name || "Class Teacher",
      subtitle: teacher.designation || teacher.role || "Class Teacher",
      studentId: student.id,
      studentName: student.name,
      studentClass: student.class,
      schoolType: "teacher",
      teacherStaffId: id,
      schoolLabel: teacher.name || "Class Teacher",
    });
  });

  return contacts;
}

export function peerForConversation(conversation) {
  if (conversation?.school_type === "teacher") {
    return {
      title: conversation.school_label || "Class Teacher",
      subtitle: "Class teacher",
    };
  }
  return {
    title: conversation?.school_label || "School Admin / Office",
    subtitle: "School office",
  };
}
