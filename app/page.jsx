// EDURA student portal entry point.
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  fetchStudentScope,
  getStoredSession,
  clearStudentSession,
} from "../src/utils/studentScope.js";

// Root: send signed-in students to the dashboard, everyone else to /login.
// The stored session is re-validated first so a revoked token never lands on
// the portal's "session expired" screen.
export default function Home() {
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    const session = getStoredSession();
    if (!session) {
      router.replace("/login");
      return () => { alive = false; };
    }

    fetchStudentScope(session).then((student) => {
      if (!alive) return;
      if (student) {
        router.replace("/home");
      } else {
        clearStudentSession();
        router.replace("/login");
      }
    });
    return () => { alive = false; };
  }, [router]);

  return (
    <div className="sp-boot">
      <div className="sp-boot-logo">
        <img src="/logo.jpg" alt="" />
        <span className="sp-spin-ring" />
      </div>
      <p>Loading portal…</p>
    </div>
  );
}
