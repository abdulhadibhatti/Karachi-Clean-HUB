import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ComplaintStatus, UrgencyLevel, WasteCategory } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
  });
}

export const WASTE_CATEGORY_STYLES: Record<WasteCategory, { badge: string; dot: string; color: string }> = {
  Plastic: { badge: "bg-sky-50 text-sky-800 border-sky-200", dot: "bg-sky-500", color: "#0284c7" },
  Paper: { badge: "bg-amber-50 text-amber-800 border-amber-200", dot: "bg-amber-500", color: "#d97706" },
  Glass: { badge: "bg-cyan-50 text-cyan-800 border-cyan-200", dot: "bg-cyan-500", color: "#0891b2" },
  Metal: { badge: "bg-slate-100 text-slate-800 border-slate-300", dot: "bg-slate-600", color: "#475569" },
  Organic: { badge: "bg-emerald-50 text-emerald-800 border-emerald-200", dot: "bg-emerald-500", color: "#059669" },
  Household: { badge: "bg-violet-50 text-violet-800 border-violet-200", dot: "bg-violet-500", color: "#7c3aed" },
  "Mixed Waste": { badge: "bg-rose-50 text-rose-800 border-rose-200", dot: "bg-rose-500", color: "#e11d48" },
};

export const URGENCY_STYLES: Record<UrgencyLevel, string> = {
  Low: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Medium: "bg-amber-50 text-amber-800 border-amber-200",
  High: "bg-rose-50 text-rose-700 border-rose-200",
};

export const STATUS_STYLES: Record<ComplaintStatus, string> = {
  pending_review: "bg-amber-50 text-amber-800 border-amber-200",
  under_review: "bg-sky-50 text-sky-800 border-sky-200",
  scheduled: "bg-indigo-50 text-indigo-800 border-indigo-200",
  in_progress: "bg-cyan-50 text-cyan-800 border-cyan-200",
  resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rejected: "bg-slate-100 text-slate-600 border-slate-300",
};

export const RISK_STYLES: Record<"Low" | "Moderate" | "High" | "Critical", string> = {
  Low: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Moderate: "bg-amber-50 text-amber-800 border-amber-200",
  High: "bg-orange-50 text-orange-800 border-orange-200",
  Critical: "bg-rose-50 text-rose-800 border-rose-200",
};
