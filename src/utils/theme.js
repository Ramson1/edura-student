"use client";

import { useSyncExternalStore } from "react";

// Shared light/dark preference. The root layout sets data-theme before paint
// from the same key so the portal never flashes the wrong palette.
export const THEME_KEY = "jmis-theme";
const CHANGE_EVENT = "edura-theme-change";
const listeners = new Set();

function subscribe(callback) {
  listeners.add(callback);
  const onStorage = (event) => {
    if (event.key === THEME_KEY) callback();
  };
  const onLocal = () => callback();
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, onLocal);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, onLocal);
    }
  };
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function getEffectiveTheme() {
  if (typeof window === "undefined") return "light";
  try {
    const explicit = window.localStorage.getItem(THEME_KEY);
    if (explicit === "dark" || explicit === "light") return explicit;
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") return attr;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme) {
  if (typeof document === "undefined") return theme;
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  try {
    window.localStorage.setItem(THEME_KEY, next);
  } catch {
    /* ignore */
  }
  emit();
  return next;
}

export function toggleTheme() {
  return applyTheme(getEffectiveTheme() === "dark" ? "light" : "dark");
}

// SSR-safe subscription so the toggle icon follows the theme without a
// setState-in-effect.
export function useTheme() {
  return useSyncExternalStore(subscribe, getEffectiveTheme, () => "light");
}
