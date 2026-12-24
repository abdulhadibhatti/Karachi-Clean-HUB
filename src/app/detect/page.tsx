"use client";

import { useEffect, useState } from "react";
import { ScanLine, History, Trash2, Recycle, Leaf, Package, Wine, Wrench, Apple } from "lucide-react";
import { WasteScanner } from "@/components/WasteScanner";
import { SystemStatusBanner } from "@/components/SystemStatusBanner";
import { listLocalWasteDetections, STORE_UPDATED_EVENT } from "@/lib/local-store";
import type { AIWasteDetection, WasteCategory } from "@/lib/types";
import { WASTE_CATEGORY_STYLES, formatDate, cn } from "@/lib/ui";

const CATEGORY_GUIDE: { type: WasteCategory; icon: typeof Recycle; tip: string }[] = [
  { type: "Plastic", icon: Package, tip: "Rinse bottles, flatten PET, separate soft bags from hard plastics." },
  { type: "Paper", icon: Trash2, tip: "Keep dry and flat; grease-stained food paper belongs in organic/general waste." },
  { type: "Glass", icon: Wine, tip: "Wrap broken glass securely in cardboard/newspaper to protect sanitation workers." },
  { type: "Metal", icon: Wrench, tip: "Aluminum cans and scrap tins are high-value recyclables for local kabari dealers." },
  { type: "Organic", icon: Apple, tip: "Food scraps and yard waste can be composted instead of dumped in drains." },
  { type: "Household", icon: Leaf, tip: "Everyday domestic items — separate recyclables and batteries first." },
  { type: "Mixed Waste", icon: ScanLine, tip: "Combined waste streams requiring sorting before disposal or recovery." },
];

export default function DetectPage() {
  const [history, setHistory] = useState<AIWasteDetection[]>([]);

  function loadHistory() {
    setHistory(listLocalWasteDetections(50));
  }

  useEffect(() => {
    loadHistory();
    window.addEventListener(STORE_UPDATED_EVENT, loadHistory);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, loadHistory);
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Google Gemini Vision
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
          AI Waste Image Recognition
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Upload any garbage photo to identify waste categories across Plastic, Paper, Glass, Metal,
          Organic, Household, and Mixed Waste — with practical disposal and recycling advice.
        </p>
      </div>

      <SystemStatusBanner compact />

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-soft">
        <WasteScanner onResult={() => loadHistory()} />
      </div>

      {/* 7 Categories Guide */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Supported Waste Classification Categories</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_GUIDE.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.type}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                      WASTE_CATEGORY_STYLES[item.type].badge
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.type}
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{item.tip}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Saved Detection History */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-emerald-700" />
          <h2 className="text-lg font-bold text-slate-900">Recent AI Detections (Saved Locally)</h2>
        </div>

        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No AI waste scans recorded yet. Upload your first photo above to analyze and store it.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                      WASTE_CATEGORY_STYLES[item.primary_waste_type].badge
                    )}
                  >
                    {item.primary_waste_type}
                  </span>
                  <span className="text-[11px] text-slate-400">{formatDate(item.created_at)}</span>
                </div>
                <p className="text-xs font-medium text-slate-500 truncate">{item.file_name}</p>
                {item.raw_summary && (
                  <p className="text-xs text-slate-700 leading-relaxed">{item.raw_summary}</p>
                )}
                <p className="text-[11px] text-emerald-700">
                  <strong>Recycling:</strong> {item.recycling_method}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
