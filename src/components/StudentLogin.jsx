"use client";

import { useState, useEffect } from "react";
import { supabase } from "../utils/supabaseClient";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  RiLockPasswordLine,
  RiMailLine,
  RiEyeLine,
  RiEyeOffLine,
  RiArrowRightLine,
  RiGoogleFill,
} from "react-icons/ri";
import "../styles/Login.css";

const logo = "/logo.jpg";

export default function StudentLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const go = (path) => { window.location.href = path; };

  // After sign-in, send students to the portal home.
  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        go("/");
      }
    });
    return () => { if (typeof authListener === "function") authListener(); };
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const mail = email.trim();
    if (!mail || !password) { toast.warn("Enter your email and password."); return; }
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
    setSubmitting(false);
    if (error) {
      toast.error(error.message || "Invalid email or password.");
      return;
    }
    // Success: the onAuthStateChange listener above redirects to /.
  };

  const onGoogle = async () => {
    if (submitting) return;
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/login` },
    });
    setSubmitting(false);
    if (error) toast.error(error.message || "Google sign-in failed.");
  };

  return (
    <div className="stu-login-root">
      <ToastContainer position="top-center" />

      {/* Form panel */}
      <main className="stu-login-main">
        <form className="stu-login-card" onSubmit={onSubmit} noValidate>
          <div className="stu-login-head">
            <img src={logo} alt="EDURA logo" className="stu-login-logo" />
            <h1>Student Portal</h1>
            <p>Sign in to continue to <b>EDURA</b></p>
          </div>

          <label className="stu-login-field">
            <span className="stu-login-label">Email address</span>
            <div className="stu-login-control">
              <RiMailLine className="stu-login-ic" />
              <input
                type="email"
                autoComplete="username"
                placeholder="you@school.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </label>

          <label className="stu-login-field">
            <span className="stu-login-label">Password</span>
            <div className="stu-login-control">
              <RiLockPasswordLine className="stu-login-ic" />
              <input
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="stu-login-eye"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                title={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? <RiEyeOffLine /> : <RiEyeLine />}
              </button>
            </div>
          </label>

          <button type="submit" className="stu-login-submit" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
            {!submitting && <RiArrowRightLine />}
          </button>

          <div className="stu-login-divider"><span>or</span></div>

          <button type="button" className="stu-login-google" onClick={onGoogle} disabled={submitting}>
            <RiGoogleFill /> Continue with Google
          </button>

          <p className="stu-login-note">
            Students only. If you do not have login details, please contact your school administrator.
          </p>
        </form>
      </main>
    </div>
  );
}
