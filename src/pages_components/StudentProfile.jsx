"use client";

import { useState } from "react";
import {
  RiUser3Line,
  RiLogoutBoxRLine,
  RiEyeLine,
  RiEyeOffLine,
  RiShieldCheckLine,
  RiSchoolLine,
  RiMailLine,
  RiPhoneLine,
  RiMapPinLine,
  RiIdCardLine,
  RiCalendarLine,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import {
  formatClass,
  studentPhotoUrl,
} from "../utils/studentData";
import { PageHeader, Pill, StudentAvatar } from "../components/StudentUI";

export default function StudentProfile() {
  const { student, settings, signOut, isImpersonating } = useStudentScope();
  const [showToken, setShowToken] = useState(false);

  if (!student) return null;

  const photo = studentPhotoUrl(student.passport);
  const status = String(student.portal_status || "active").toLowerCase();
  const token = String(student.token || "");

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiUser3Line}
        title="My Profile"
        subtitle="Your school record and portal account details."
        actions={
          <button type="button" className="sp-btn ghost" onClick={signOut}>
            <RiLogoutBoxRLine /> Sign out
          </button>
        }
      />

      {isImpersonating ? (
        <div className="sp-note">
          <RiShieldCheckLine style={{ verticalAlign: "-2px", marginRight: 5 }} />
          You are viewing this profile as an administrator preview.
        </div>
      ) : null}

      <div className="sp-profile-grid">
        <aside className="sp-profile-card">
          <StudentAvatar name={student.name} photo={photo} size="lg" />
          <h2>{student.name}</h2>
          <p>{formatClass(student.class)}</p>
          <Pill tone={status === "active" ? "green" : status === "suspended" ? "amber" : "red"}>
            {status === "active" ? "Portal active" : `Portal ${status}`}
          </Pill>
          {settings?.session ? (
            <p className="sp-small sp-muted" style={{ marginTop: 8 }}>
              {settings.session}
              {settings.term ? ` · ${settings.term}` : ""}
            </p>
          ) : null}
          <button type="button" className="sp-btn soft block" style={{ marginTop: 14 }} onClick={signOut}>
            <RiLogoutBoxRLine /> Sign out of this device
          </button>
        </aside>

        <div className="sp-stack" style={{ gap: 16 }}>
          <section className="sp-card">
            <h2 className="sp-card-title">Student information</h2>
            <div className="sp-detail-list">
              <div className="sp-detail-row">
                <span className="sp-detail-label">
                  <RiIdCardLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  Admission number
                </span>
                <span className="sp-detail-value">{student.admission_number || "—"}</span>
              </div>
              <div className="sp-detail-row">
                <span className="sp-detail-label">
                  <RiSchoolLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  Class
                </span>
                <span className="sp-detail-value">{formatClass(student.class)}</span>
              </div>
              <div className="sp-detail-row">
                <span className="sp-detail-label">Sex</span>
                <span className="sp-detail-value">{student.sex || "—"}</span>
              </div>
              <div className="sp-detail-row">
                <span className="sp-detail-label">
                  <RiMailLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  Email
                </span>
                <span className="sp-detail-value">{student.email || "—"}</span>
              </div>
              <div className="sp-detail-row">
                <span className="sp-detail-label">
                  <RiPhoneLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  Parent / guardian contact
                </span>
                <span className="sp-detail-value">{student.parentcontact || "—"}</span>
              </div>
              <div className="sp-detail-row">
                <span className="sp-detail-label">
                  <RiMapPinLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  Address
                </span>
                <span className="sp-detail-value">{student.address || "—"}</span>
              </div>
            </div>
          </section>

          <section className="sp-card">
            <h2 className="sp-card-title">Portal access</h2>
            <div className="sp-detail-list">
              <div className="sp-detail-row">
                <span className="sp-detail-label">
                  <RiShieldCheckLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  Access token
                </span>
                <span className="sp-detail-value">
                  <span className="sp-token-row">
                    <span className="sp-token">
                      {showToken ? token || "—" : token ? `${"•".repeat(Math.min(token.length, 10))}${token.slice(-3)}` : "—"}
                    </span>
                    {token ? (
                      <button
                        type="button"
                        className="sp-btn ghost sm"
                        onClick={() => setShowToken((value) => !value)}
                      >
                        {showToken ? <RiEyeOffLine /> : <RiEyeLine />}
                        {showToken ? "Hide" : "Show"}
                      </button>
                    ) : null}
                  </span>
                </span>
              </div>
              <div className="sp-detail-row">
                <span className="sp-detail-label">
                  <RiCalendarLine style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  Current session
                </span>
                <span className="sp-detail-value">
                  {[settings?.session, settings?.term].filter(Boolean).join(" · ") || "—"}
                </span>
              </div>
              <div className="sp-detail-row">
                <span className="sp-detail-label">Next term begins</span>
                <span className="sp-detail-value">{settings?.nextTermBegins || "—"}</span>
              </div>
            </div>
            <div className="sp-note" style={{ marginTop: 12 }}>
              <RiShieldCheckLine style={{ verticalAlign: "-2px", marginRight: 5 }} />
              Keep your access token private. Anyone with your full name and token can
              open this portal. Contact the school office if you think it has been shared.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
