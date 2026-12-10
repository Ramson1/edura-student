"use client";

import Link from "next/link";
import { useState } from "react";
import {
  RiLoader4Line,
  RiInboxLine,
  RiArrowRightLine,
} from "react-icons/ri";
import { initials } from "../utils/studentData";

export function StudentAvatar({ name, photo, size = "md", className = "" }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`sp-avatar sp-avatar--${size} ${className}`.trim()}>
      {photo && !failed ? (
        <img
          src={photo}
          alt={`${name || "Student"} portrait`}
          onError={() => setFailed(true)}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function PageHeader({ icon: Icon, title, subtitle, actions }) {
  return (
    <header className="sp-page-head">
      <div className="sp-page-head-main">
        {Icon ? (
          <span className="sp-page-icon">
            <Icon />
          </span>
        ) : null}
        <div>
          <h1 className="sp-page-title">{title}</h1>
          {subtitle ? <p className="sp-page-sub">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="sp-page-actions">{actions}</div> : null}
    </header>
  );
}

export function LoadingBlock({ label = "Loading…" }) {
  return (
    <div className="sp-loading">
      <RiLoader4Line className="sp-spin" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = RiInboxLine, title, text, action, actionHref }) {
  return (
    <div className="sp-empty">
      <span className="sp-empty-icon">
        <Icon />
      </span>
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {action && actionHref ? (
        <Link className="sp-btn soft" href={actionHref}>
          {action} <RiArrowRightLine />
        </Link>
      ) : null}
    </div>
  );
}

export function StatCard({ icon: Icon, tone = "brand", value, label, hint }) {
  return (
    <div className={`sp-stat sp-stat--${tone}`}>
      <span className="sp-stat-icon">
        {Icon ? <Icon /> : null}
      </span>
      <div className="sp-stat-body">
        <div className="sp-stat-value">{value}</div>
        <div className="sp-stat-label">{label}</div>
        {hint ? <div className="sp-stat-hint">{hint}</div> : null}
      </div>
    </div>
  );
}

export function Pill({ tone = "neutral", children }) {
  return <span className={`sp-pill sp-pill--${tone}`}>{children}</span>;
}

export function SectionHead({ title, subtitle, action, actionHref, actionLabel }) {
  return (
    <div className="sp-section-head">
      <div>
        <h2 className="sp-section-title">{title}</h2>
        {subtitle ? <p className="sp-section-sub">{subtitle}</p> : null}
      </div>
      {action && actionHref ? (
        <Link className="sp-link" href={actionHref}>
          {actionLabel || action} <RiArrowRightLine />
        </Link>
      ) : null}
    </div>
  );
}
