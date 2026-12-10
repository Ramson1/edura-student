"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  RiUser3Line,
  RiKey2Line,
  RiEyeLine,
  RiEyeOffLine,
  RiArrowRightLine,
  RiShieldCheckLine,
  RiBookOpenLine,
  RiBarChart2Line,
  RiSunLine,
  RiMoonLine,
  RiCustomerService2Line,
} from "react-icons/ri";

import {
  fetchStudentScope,
  getStoredSession,
  startStudentSession,
  verifyStudentLogin,
} from "../utils/studentScope";
import { toggleTheme, useTheme } from "../utils/theme";
import "../styles/Login.css";

const logo = "/logo.jpg";

export default function StudentLogin() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    let alive = true;
    const session = getStoredSession();
    if (!session) return () => { alive = false; };
    fetchStudentScope(session).then((student) => {
      if (!alive) return;
      if (student) {
        router.replace("/home");
      } else {
        // Stale/revoked token — clear it so the sign-in form is usable.
        try {
          window.localStorage.removeItem("edura_student_session");
        } catch {
          /* ignore */
        }
      }
    });
    return () => { alive = false; };
  }, [router]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!fullName.trim() || !token.trim()) {
      toast.warn("Enter your full name and access token.");
      return;
    }

    setSubmitting(true);
    try {
      const { student, error } = await verifyStudentLogin(fullName, token);
      if (!student) {
        toast.error(error || "Full name or access token is incorrect.");
        return;
      }

      startStudentSession({ id: student.id, token: student.token || token.trim() });
      toast.success(`Welcome, ${student.name.split(/\s+/)[0]}.`);
      router.replace("/home");
    } catch (err) {
      console.error(err);
      toast.error("Could not sign you in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stu-login-root">
      <ToastContainer position="top-center" />

      <button
        type="button"
        className="stu-login-theme"
        onClick={() => toggleTheme()}
        aria-label="Toggle dark mode"
        title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      >
        {theme === "dark" ? <RiSunLine /> : <RiMoonLine />}
      </button>

      <div className="stu-login-shell">
        <aside className="stu-login-showcase">
          <div className="stu-login-showcase-brand">
            <img src={logo} alt="EDURA logo" />
            <div>
              <span className="stu-login-eyebrow">EDURA International School</span>
              <h1>Student Portal</h1>
            </div>
          </div>

          <p className="stu-login-tagline">
            Your lessons, assignments, attendance and results — all in one place.
          </p>

          <ul className="stu-login-points">
            <li>
              <RiBarChart2Line />
              <span>Check published term results and print your report card.</span>
            </li>
            <li>
              <RiBookOpenLine />
              <span>Keep up with lesson plans, notes and assignments.</span>
            </li>
            <li>
              <RiShieldCheckLine />
              <span>Your full name and access token keep your records private.</span>
            </li>
          </ul>

          <div className="stu-login-help">
            <RiCustomerService2Line />
            <span>Need help? Contact the school office for your access token.</span>
          </div>
        </aside>

        <main className="stu-login-main">
          <form className="stu-login-card" onSubmit={onSubmit} noValidate>
            <div className="stu-login-head">
              <img src={logo} alt="" className="stu-login-logo" />
              <h2>Sign in</h2>
              <p>Use the full name on your school record and your result access token.</p>
            </div>

            <label className="stu-login-field">
              <span className="stu-login-label">Full name</span>
              <div className="stu-login-control">
                <RiUser3Line className="stu-login-ic" />
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Ada Okafor"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoFocus
                  required
                />
              </div>
            </label>

            <label className="stu-login-field">
              <span className="stu-login-label">Access token</span>
              <div className="stu-login-control">
                <RiKey2Line className="stu-login-ic" />
                <input
                  type={showToken ? "text" : "password"}
                  autoComplete="one-time-code"
                  placeholder="Your result access token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="stu-login-eye"
                  onClick={() => setShowToken((value) => !value)}
                  aria-label={showToken ? "Hide token" : "Show token"}
                  title={showToken ? "Hide token" : "Show token"}
                >
                  {showToken ? <RiEyeOffLine /> : <RiEyeLine />}
                </button>
              </div>
            </label>

            <button type="submit" className="stu-login-submit" disabled={submitting}>
              {submitting ? "Signing in…" : "Open my portal"}
              {!submitting && <RiArrowRightLine />}
            </button>

            <p className="stu-login-note">
              Students only. Your token is issued by the school office and is also used
              when checking results. Keep it private.
            </p>
          </form>
        </main>
      </div>
    </div>
  );
}
