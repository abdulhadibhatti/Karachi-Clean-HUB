"use client";

import { useEffect, useRef, useState } from "react";
import {
  Recycle,
  UploadCloud,
  Loader2,
  Sparkles,
  AlertTriangle,
  Scissors,
  Lightbulb,
  Leaf,
  MapPin,
  History,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { SystemStatusBanner } from "@/components/SystemStatusBanner";
import { listLocalRecyclingQueries, saveLocalRecyclingQuery } from "@/lib/local-store";
import type { RecyclingQuery } from "@/lib/types";
import { formatDate, cn } from "@/lib/ui";

const SAMPLE_QUESTIONS = [
  "How do I recycle empty plastic cooking oil bottles?",
  "Glass aur cardboard box ko alag kaise karein?",
  "Used tea leaves aur sabzi ke chhilkon ka kya karein?",
  "How can I reuse old glass jars at home?",
];

export default function RecyclePage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState<"auto" | "en" | "roman-ur" | "ur">("auto");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<RecyclingQuery | null>(null);
  const [history, setHistory] = useState<RecyclingQuery[]>([]);

  function loadHistory() {
    setHistory(listLocalRecyclingQueries(20));
  }

  useEffect(() => {
    loadHistory();
  }, []);

  function handleFileSelect(selected: File | null) {
    if (!selected) return;
    setError(null);
    if (selected.size > 5 * 1024 * 1024) {
      setError("Image must be 5 MB or smaller.");
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() && !file) {
      setError("Ask a recycling question or upload a waste image first.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("query", query.trim());
      formData.append("language", language);
      formData.append("localMode", "true");
      if (file) formData.append("image", file);

      const res = await fetch("/api/ai/recycling-advisor", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.available) {
        setError(data.error || "Recycling Advisor is unavailable right now.");
        return;
      }

      const savedLocal = saveLocalRecyclingQuery(data.record);
      setLatest(savedLocal);
      loadHistory();
    } catch {
      setError("Network error while contacting AI Recycling Advisor.");
    } finally {
      setLoading(false);
    }
  }

  const isUrdu = (text: string) => /[\u0600-\u06FF]/.test(text);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Multimodal Eco Assistant
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
          AI Recycling Advisor
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Upload a waste item photo and/or ask how to recycle any material in English, Urdu, or
          Roman Urdu. Get step-by-step separation, creative reuse ideas, and Karachi-practical eco
          tips.
        </p>
      </div>

      <SystemStatusBanner compact />

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft space-y-5 h-fit"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Recycle className="h-5 w-5 text-emerald-600" />
              Ask Advisor
            </h2>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as typeof language)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium"
            >
              <option value="auto">Auto language</option>
              <option value="en">English</option>
              <option value="roman-ur">Roman Urdu</option>
              <option value="ur">اردو</option>
            </select>
          </div>

          <div
            onClick={() => fileRef.current?.click()}
            className="cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-emerald-500 hover:bg-emerald-50/40"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
            />
            {preview ? (
              <div className="flex items-center gap-3 text-left">
                <img
                  src={preview}
                  alt="Material preview"
                  className="h-16 w-16 rounded-xl object-cover border border-emerald-200"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{file?.name}</p>
                  <p className="text-[11px] text-emerald-700">Click to replace photo</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    setPreview(null);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-rose-600"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="py-2">
                <UploadCloud className="mx-auto h-7 w-7 text-emerald-600" />
                <p className="mt-1.5 text-xs font-semibold text-slate-800">
                  Optional: Upload waste photo
                </p>
                <p className="text-[11px] text-slate-500">JPEG, PNG, WEBP, HEIC · Max 5 MB</p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Your Recycling Question
            </label>
            <textarea
              rows={4}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              dir={language === "ur" ? "rtl" : "ltr"}
              placeholder="e.g. How do I clean and recycle greasy pizza boxes or milk cartons?"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuery(q)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 hover:border-emerald-300 hover:bg-emerald-50"
              >
                {q}
              </button>
            ))}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Consulting Gemini...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Get Recycling Advice
              </>
            )}
          </button>
        </form>

        <div className="lg:col-span-3 space-y-6">
          {latest ? (
            <div
              dir={isUrdu(latest.detected_material + latest.karachi_guidance) ? "rtl" : "ltr"}
              className={cn(
                "rounded-3xl border border-emerald-200 bg-white p-6 shadow-soft space-y-5 animate-fade-up",
                isUrdu(latest.karachi_guidance) && "font-urdu leading-loose"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    AI Recycling Guidance
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-slate-900">
                    {latest.detected_material}
                  </h2>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold",
                    latest.recyclable === true
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : latest.recyclable === false
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                  )}
                >
                  {latest.recyclable === true ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : latest.recyclable === false ? (
                    <XCircle className="h-3.5 w-3.5" />
                  ) : null}
                  {latest.recyclable === true
                    ? "Recyclable"
                    : latest.recyclable === false
                      ? "Non-Recyclable"
                      : "Depends on Condition"}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                    <Recycle className="h-4 w-4 text-emerald-600" />
                    Recycling Steps
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 list-disc list-inside">
                    {latest.recycling_steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                    <Scissors className="h-4 w-4 text-sky-600" />
                    Waste Separation
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 list-disc list-inside">
                    {latest.separation_instructions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
                    <Lightbulb className="h-4 w-4 text-amber-600" />
                    Creative Reuse Ideas
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 list-disc list-inside">
                    {latest.reuse_ideas.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
                    <Leaf className="h-4 w-4 text-emerald-600" />
                    Environmental Tips
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 list-disc list-inside">
                    {latest.environmental_tips.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-xs text-teal-950">
                <MapPin className="h-4 w-4 shrink-0 text-teal-700 mt-0.5" />
                <div>
                  <p className="font-bold">Practical Karachi Context</p>
                  <p className="mt-1 leading-relaxed">{latest.karachi_guidance}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Recycle className="mx-auto h-10 w-10 text-emerald-500/70" />
              <h3 className="mt-3 text-base font-bold text-slate-800">
                Ready to turn waste into value?
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                Upload a photo of a plastic container, glass jar, metal can, paper carton, or food
                waste — or ask a question on the left — for personalized recycling instructions.
              </p>
            </div>
          )}

          {/* History */}
          {history.length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <History className="h-4 w-4 text-emerald-700" />
                Previous Advisor Queries (Saved Locally)
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {history.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setLatest(item)}
                    className="rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-emerald-300 hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-emerald-800 truncate">
                        {item.detected_material}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatDate(item.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.user_query}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
