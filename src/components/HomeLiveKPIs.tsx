"use client";

import { useEffect, useState } from "react";
import { computeDeterministicAnalytics } from "@/lib/analytics";
import {
  listLocalComplaints,
  listLocalWasteDetections,
  STORE_UPDATED_EVENT,
} from "@/lib/local-store";
import { KARACHI_AREAS } from "@/lib/types";

export function HomeLiveKPIs() {
  const [counts, setCounts] = useState({
    totalComplaints: 0,
    realRecordCount: 0,
    sampleRecordCount: 0,
    pendingReviewComplaints: 0,
    detectionsCount: 0,
  });

  useEffect(() => {
    function refresh() {
      const complaints = listLocalComplaints();
      const detections = listLocalWasteDetections(100);
      const analytics = computeDeterministicAnalytics(complaints);
      setCounts({
        totalComplaints: analytics.totalComplaints,
        realRecordCount: analytics.realRecordCount,
        sampleRecordCount: analytics.sampleRecordCount,
        pendingReviewComplaints: analytics.pendingReviewComplaints,
        detectionsCount: detections.length,
      });
    }
    refresh();
    window.addEventListener(STORE_UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(STORE_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return (
    <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur">
        <p className="text-xs font-medium text-emerald-200">Stored Complaints</p>
        <p className="mt-1 text-2xl sm:text-3xl font-bold">{counts.totalComplaints}</p>
        <p className="mt-1 text-[11px] text-emerald-100/70">
          {counts.sampleRecordCount > 0
            ? `${counts.realRecordCount} citizen · ${counts.sampleRecordCount} sample`
            : "Saved in browser localStorage"}
        </p>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur">
        <p className="text-xs font-medium text-emerald-200">Awaiting Admin Review</p>
        <p className="mt-1 text-2xl sm:text-3xl font-bold">{counts.pendingReviewComplaints}</p>
        <p className="mt-1 text-[11px] text-emerald-100/70">Human-verified workflow</p>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur">
        <p className="text-xs font-medium text-emerald-200">AI Image Scans Saved</p>
        <p className="mt-1 text-2xl sm:text-3xl font-bold">{counts.detectionsCount}</p>
        <p className="mt-1 text-[11px] text-emerald-100/70">7 waste categories</p>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur">
        <p className="text-xs font-medium text-emerald-200">Karachi Zones Covered</p>
        <p className="mt-1 text-2xl sm:text-3xl font-bold">{KARACHI_AREAS.length}</p>
        <p className="mt-1 text-[11px] text-emerald-100/70">South · East · West · Central</p>
      </div>
    </div>
  );
}
