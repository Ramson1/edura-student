"use client";

import { useState } from "react";
import Link from "next/link";
import "bootstrap/dist/css/bootstrap.min.css";

import { useStudentScope } from "../utils/studentScope";
import { supabase } from "../utils/supabaseClient";

export default function StudentShell({ children }) {
  const { student, loading, clearStudentSession, startStudentSession } = useStudentScope();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!student) {
    return (
      <div className="auth-container">
        <h2>Student Portal</h2>
        <p>Please sign in to access the student portal.</p>
        <button onClick={() => startStudentSession(null)}>Sign In</button>
      </div>
    );
  }

  return (
    <div className="student-shell">
      <div className="sidebar" onClick={() => setSidebarOpen(false)}>
        <h2>EDURA Student</h2>
        <ul>
          <li>
            <Link href="/">Home</Link>
          </li>
          <li>
            <Link href="/announcements">Announcements</Link>
          </li>
          <li>
            <Link href="/assignments">Assignments</Link>
          </li>
          <li>
            <Link href="/attendance">Attendance</Link>
          </li>
          <li>
            <Link href="/lesson-plans">Lesson Plans</Link>
          </li>
          <li>
            <Link href="/results">Results</Link>
          </li>
          <li>
            <Link href="/notes">Notes</Link>
          </li>
          <li>
            <Link href="/profile">Profile</Link>
          </li>
        </ul>
      </div>

      <div className="main-content">
        {children}

        <div className="header">
          <span>Welcome, {student.name}</span>
          <button
            onClick={() => setSidebarOpen(true)}
            className="menu-button"
            aria-label="Open menu"
          >
            ☹
          </button>
          <button
            onClick={clearStudentSession}
            className="logout-button"
            aria-label="Sign out"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}