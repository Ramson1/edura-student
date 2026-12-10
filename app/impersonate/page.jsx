"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RiArrowLeftLine, RiLoader4Line, RiShieldCheckLine } from "react-icons/ri";
import {
  startStudentSession,
  fetchStudentScope,
  clearStudentSession,
  isPortalBlocked,
} from "../../src/utils/studentScope.js";

// Impersonation landing — opened in a NEW TAB by the admin "Sign in" button on
// the Full Student page. The student portal has no Supabase Auth: the admin
// server puts the student id + result access token in the URL hash
// (#i=<id>&t=<token>), which never reaches a server or the referrer. We store
// that lightweight session, re-validate it against edura_student, then hand
// off to the normal portal.
export default function ImpersonatePage() {
  const router = useRouter();
  const [status, setStatus] = useState("working"); // working | failed
  const [message, setMessage] = useState("Opening the student portal…");
  const ranOnce = useRef(false);

  useEffect(() => {
    if (ranOnce.current) return; // guard StrictMode double-invoke
    ranOnce.current = true;

    const fail = (msg) => {
      setMessage(msg || "Could not open this student session.");
      setStatus("failed");
    };

    const run = async () => {
      const hash = window.location.hash || "";
      const idMatch = hash.match(/[#&]i=([^&]+)/);
      const tokenMatch = hash.match(/[#&]t=([^&]+)/);
      const id = idMatch ? decodeURIComponent(idMatch[1]) : "";
      const token = tokenMatch ? decodeURIComponent(tokenMatch[1]) : "";

      // Scrub the capability from the address bar immediately.
      try {
        window.history.replaceState(null, "", window.location.pathname);
      } catch {
        /* ignore */
      }

      if (!id || !token) {
        fail("No sign-in details were provided. Please use the button in the admin dashboard.");
        return;
      }

      try {
        startStudentSession({ id, token });
        const student = await fetchStudentScope({ id, token });
        if (!student || isPortalBlocked(student)) {
          clearStudentSession();
          fail(
            "This student's portal access is no longer valid. Ask the office to issue an access token."
          );
          return;
        }

        try {
          window.sessionStorage.setItem("edura_impersonating", "1");
        } catch {
          /* ignore */
        }

        setMessage(`Opening ${student.name}'s portal…`);
        router.replace("/home");
      } catch (error) {
        clearStudentSession();
        fail(error?.message || "Could not complete the sign-in.");
      }
    };

    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="sp-boot">
      <div className="sp-boot-card">
        <div className="sp-brand">
          <img className="sp-brand-logo" src="/logo.jpg" alt="EDURA logo" />
          <div className="sp-brand-text">
            <span className="sp-brand-name">EDURA</span>
            <span className="sp-brand-school">Student Portal · Administrator preview</span>
          </div>
        </div>

        {status === "working" ? (
          <>
            <h1 className="sp-page-title">Preparing the preview</h1>
            <p className="sp-page-sub">{message}</p>
            <div className="sp-loading" style={{ padding: "12px 0" }}>
              <RiLoader4Line className="sp-spin" style={{ fontSize: "1.8rem" }} />
            </div>
          </>
        ) : (
          <>
            <h1 className="sp-page-title">Preview could not open</h1>
            <p className="sp-page-sub">{message}</p>
            <button
              type="button"
              className="sp-btn primary"
              onClick={() => router.replace("/login")}
            >
              <RiArrowLeftLine /> Back to sign in
            </button>
          </>
        )}

        <div className="sp-note">
          <RiShieldCheckLine style={{ verticalAlign: "-2px", marginRight: 6 }} />
          Administrator preview sessions are temporary. Sign out of the student tab when
          you are done.
        </div>
      </div>
    </div>
  );
}
