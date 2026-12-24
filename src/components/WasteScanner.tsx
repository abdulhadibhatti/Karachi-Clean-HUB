"use client";

import { useState, useRef } from "react";
import {
  UploadCloud,
  ScanLine,
  Loader2,
  AlertTriangle,
  Recycle,
  Trash2,
  ShieldAlert,
  Leaf,
  CheckCircle2,
  Info,
} from "lucide-react";
import { WASTE_CATEGORY_STYLES, cn } from "@/lib/ui";
import { saveLocalWasteDetection } from "@/lib/local-store";
import type { AIWasteDetection, WasteCategory } from "@/lib/types";

interface WasteScanOutput {
  primary_waste_type: WasteCategory;
  detected_types: WasteCategory[];
  summary: string;
  disposal_method: string;
  recycling_method: string;
  environmental_note?: string;
  hazard_warning?: string;
}

interface WasteScannerProps {
  onResult?: (data: { result: WasteScanOutput; detection: AIWasteDetection }) => void;
  compact?: boolean;
}

export function WasteScanner({ onResult, compact = false }: WasteScannerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<{
    result: WasteScanOutput;
    model: string;
    confidence_supported: boolean;
    confidence_score: number | null;
    confidence_note: string;
  } | null>(null);

  function handleFile(selected: File | null) {
    setError(null);
    setScanResult(null);
    if (!selected) return;

    const allowed = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
    if (!allowed.includes(selected.type)) {
      setError("Unsupported file type. Please upload a JPEG, PNG, WEBP, or HEIC photo.");
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError("File exceeds 5 MB limit. Please upload a smaller image.");
      return;
    }

    setFile(selected);
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
  }

  async function runAnalysis() {
    if (!file || loading) return;
    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("localMode", "true");

      const res = await fetch("/api/ai/waste-recognition", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.available) {
        setError(
          data.error ||
            "AI Vision service is currently unavailable. Please configure GEMINI_API_KEY in .env and try again."
        );
        return;
      }

      const savedLocal = saveLocalWasteDetection(data.detection);

      setScanResult({
        result: data.result,
        model: data.model,
        confidence_supported: data.confidence_supported,
        confidence_score: data.confidence_score,
        confidence_note: data.confidence_note,
      });
      onResult?.({ result: data.result, detection: savedLocal });
    } catch {
      setError("Network error while analyzing image. Please retry.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFile(e.dataTransfer.files?.[0] ?? null);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "group relative cursor-pointer rounded-2xl border-2 border-dashed transition",
          previewUrl
            ? "border-emerald-300 bg-emerald-50/30 p-3"
            : "border-slate-300 bg-slate-50 hover:border-emerald-500 hover:bg-emerald-50/40",
          compact ? "p-4" : "p-6 sm:p-8"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />

        {previewUrl ? (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <img
              src={previewUrl}
              alt="Uploaded waste preview"
              className="h-36 w-36 rounded-xl object-cover shadow-sm border border-emerald-200"
            />
            <div className="flex-1 text-center sm:text-left">
              <p className="text-sm font-semibold text-slate-900">{file?.name}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {file ? `${(file.size / 1024).toFixed(1)} KB · ${file.type}` : ""}
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                Click anywhere in this box to replace the image.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 transition group-hover:scale-105">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Drop a garbage photo here, or click to upload
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports JPEG, PNG, WEBP, HEIC · Max 5 MB · Validated server-side
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={runAnalysis}
          disabled={!file || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing with Gemini Vision...
            </>
          ) : (
            <>
              <ScanLine className="h-4 w-4" />
              Analyze Waste Image
            </>
          )}
        </button>

        {file && (
          <button
            type="button"
            onClick={() => {
              setFile(null);
              setPreviewUrl(null);
              setScanResult(null);
              setError(null);
            }}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Clear
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-semibold">AI Analysis Unavailable</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-900">{error}</p>
          </div>
        </div>
      )}

      {scanResult && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-soft animate-fade-up space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Gemini Vision Result (Saved Locally)
              </div>
              <h3 className="mt-1 text-xl font-bold text-slate-900">
                Primary Type: {scanResult.result.primary_waste_type}
              </h3>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              {scanResult.model}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {scanResult.result.detected_types.map((t) => (
              <span
                key={t}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                  WASTE_CATEGORY_STYLES[t]?.badge ?? "bg-slate-100 text-slate-700 border-slate-200"
                )}
              >
                <span className={cn("h-2 w-2 rounded-full", WASTE_CATEGORY_STYLES[t]?.dot)} />
                {t}
              </span>
            ))}
          </div>

          <p className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 border border-slate-100">
            {scanResult.result.summary}
          </p>

          {scanResult.result.hazard_warning && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-bold">Safety / Hazard Warning</p>
                <p className="mt-0.5">{scanResult.result.hazard_warning}</p>
              </div>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <Trash2 className="h-4 w-4 text-slate-600" />
                Proper Disposal Method
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                {scanResult.result.disposal_method}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
                <Recycle className="h-4 w-4 text-emerald-600" />
                Recycling & Sorting Advice
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                {scanResult.result.recycling_method}
              </p>
            </div>
          </div>

          {scanResult.result.environmental_note && (
            <div className="flex items-start gap-2 text-xs text-emerald-800 bg-emerald-50 rounded-xl p-3">
              <Leaf className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{scanResult.result.environmental_note}</span>
            </div>
          )}

          {/* Honest confidence disclosure */}
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-500 mt-0.5" />
            <span>
              {scanResult.confidence_supported && scanResult.confidence_score !== null
                ? `Model-reported confidence: ${(scanResult.confidence_score * 100).toFixed(1)}%`
                : `Confidence score not shown: ${scanResult.confidence_note}`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
