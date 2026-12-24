"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  X,
  Send,
  Loader2,
  Sparkles,
  AlertCircle,
  Globe,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/ui";
import {
  getLocalComplaint,
  listLocalChatMessages,
  saveLocalChatMessages,
} from "@/lib/local-store";
import type { ChatMessage } from "@/lib/types";

type LanguageMode = "auto" | "en" | "ur" | "roman-ur";

const QUICK_PROMPTS: Record<LanguageMode, string[]> = {
  auto: [
    "How do I report garbage in my area?",
    "Plastic aur glass ko alag kaise recycle karein?",
    "کراچی میں نامیاتی کچرے کا بہتر استعمال کیا ہے؟",
    "Give me 3 easy tips to reduce household waste",
  ],
  en: [
    "How do I report garbage in Karachi Clean Hub?",
    "How should I separate Plastic, Glass, and Organic waste?",
    "How can I track my complaint using a Tracking ID?",
    "Share practical eco-friendly tips for Karachi homes",
  ],
  ur: [
    "کراچی کلین ہب پر کچرے کی شکایت کیسے درج کریں؟",
    "پلاسٹک اور شیشے کو ری سائیکل کرنے کا طریقہ کیا ہے؟",
    "اپنی شکایت کا اسٹیٹس کیسے چیک کریں؟",
    "گھر میں کچرا کم کرنے کی مفید تجاویز بتائیں",
  ],
  "roman-ur": [
    "Kachre ki shikayat kaise darj karein?",
    "Plastic aur organic waste ko alag kaise rakhein?",
    "Apni complaint track karne ka tareeka bataein",
    "Karachi ke liye safai aur recycling tips dein",
  ],
};

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "kch-server";
  const key = "cleanbot_session_id";
  let existing = window.localStorage.getItem(key);
  if (!existing) {
    existing = `kch-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    window.localStorage.setItem(key, existing);
  }
  return existing;
}

export function CleanBotWidget() {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<LanguageMode>("auto");
  const [sessionId, setSessionId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const id = getOrCreateSessionId();
    setSessionId(id);
    setMessages(listLocalChatMessages(id));
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  async function sendMessage(textToSend?: string) {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    const activeSession = sessionId || getOrCreateSessionId();
    if (!sessionId) setSessionId(activeSession);

    setInput("");
    setErrorMsg(null);

    const optimisticUser: ChatMessage = {
      id: `tmp-${Date.now()}`,
      session_id: activeSession,
      role: "user",
      content,
      language,
      related_tracking_id: null,
      model_name: null,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUser]);
    setLoading(true);

    try {
      const trackingMatch = content.toUpperCase().match(/\bKCH-[A-Z0-9-]{4,20}\b/);
      const localTracking = trackingMatch ? getLocalComplaint(trackingMatch[0]) : null;
      const priorHistory = listLocalChatMessages(activeSession).slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSession,
          message: content,
          language,
          localMode: true,
          history: priorHistory,
          trackingRecord: localTracking,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.available) {
        setErrorMsg(
          data.error ||
            "CleanBot is currently unavailable. Please configure GEMINI_API_KEY in .env or try again shortly."
        );
        return;
      }

      const persisted = saveLocalChatMessages(activeSession, [
        data.userMessage,
        data.assistantMessage,
      ]);
      setMessages(persisted);
    } catch {
      setErrorMsg("Network error while contacting CleanBot. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function resetConversation() {
    const newId = `kch-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("cleanbot_session_id", newId);
    }
    setSessionId(newId);
    setMessages([]);
    setErrorMsg(null);
  }

  const isUrduScript = (text: string) => /[\u0600-\u06FF]/.test(text);

  return (
    <>
      {/* Floating launcher button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-3 text-white shadow-glow transition hover:scale-105 hover:from-emerald-500 hover:to-teal-600 focus:outline-none focus:ring-4 focus:ring-emerald-300"
          aria-label="Open CleanBot AI Assistant"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
            <Bot className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-emerald-700 bg-lime-300" />
          </span>
          <span className="text-sm font-semibold pr-1">Ask CleanBot</span>
        </button>
      )}

      {/* Floating chat panel */}
      {open && (
        <div
          className="fixed bottom-4 right-4 z-50 flex h-[600px] max-h-[82vh] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-emerald-950/15 bg-white shadow-2xl animate-fade-up"
          role="dialog"
          aria-label="CleanBot AI Chat"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 px-4 py-3.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold leading-tight">
                    CleanBot
                    <Sparkles className="h-3.5 w-3.5 text-emerald-200" />
                  </div>
                  <p className="text-[11px] text-emerald-100">
                    English · اردو · Roman Urdu
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={resetConversation}
                  className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/15 hover:text-white"
                  title="New conversation"
                  aria-label="New conversation"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/15 hover:text-white"
                  aria-label="Close CleanBot"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Language Selector */}
            <div className="mt-2.5 flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-emerald-200 shrink-0" />
              {(
                [
                  { id: "auto", label: "Auto" },
                  { id: "en", label: "English" },
                  { id: "roman-ur", label: "Roman Urdu" },
                  { id: "ur", label: "اردو" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  onClick={() => setLanguage(lang.id)}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-medium transition",
                    language === lang.id
                      ? "bg-white text-emerald-800 shadow-sm"
                      : "bg-white/15 text-white hover:bg-white/25"
                  )}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto bg-slate-50/70 px-3.5 py-4 space-y-3">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-emerald-200/80 bg-white p-3.5 text-xs leading-relaxed text-slate-700 shadow-sm">
                  <p className="font-semibold text-emerald-800">
                    Assalam-o-Alaikum! I&apos;m CleanBot 👋
                  </p>
                  <p className="mt-1">
                    Ask me about recycling, garbage reporting, complaint tracking (just paste your{" "}
                    <code className="rounded bg-emerald-50 px-1 font-mono text-[11px] text-emerald-800">
                      KCH-...
                    </code>{" "}
                    ID), or eco-friendly tips in <strong>English</strong>, <strong>Urdu</strong>, or{" "}
                    <strong>Roman Urdu</strong>.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Suggested Questions
                  </p>
                  {QUICK_PROMPTS[language].map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => sendMessage(prompt)}
                      className={cn(
                        "block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50/50",
                        isUrduScript(prompt) ? "text-right font-urdu leading-loose" : "text-left"
                      )}
                      dir={isUrduScript(prompt) ? "rtl" : "ltr"}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const urdu = isUrduScript(msg.content);
              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex",
                    msg.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    dir={urdu ? "rtl" : "ltr"}
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm whitespace-pre-wrap",
                      msg.role === "user"
                        ? "bg-emerald-600 text-white rounded-br-sm"
                        : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm",
                      urdu && "font-urdu text-[13px] leading-[2.1]"
                    )}
                  >
                    {msg.content}
                    {msg.related_tracking_id && msg.role === "assistant" && (
                      <div className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] font-medium text-emerald-700">
                        Verified against DB record: {msg.related_tracking_id}
                      </div>
                    )}
                    {msg.model_name && msg.role === "assistant" && (
                      <div className="mt-1 text-[10px] text-slate-400">
                        {msg.model_name}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs text-emerald-700 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  CleanBot is thinking...
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="border-t border-slate-200 bg-white p-3"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  language === "ur"
                    ? "اپنا سوال لکھیں..."
                    : language === "roman-ur"
                      ? "Apna sawal yahan likhein..."
                      : "Ask CleanBot anything..."
                }
                dir={language === "ur" ? "rtl" : "ltr"}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-slate-400">
              Powered by Google Gemini · Human admins finalize all complaints
            </p>
          </form>
        </div>
      )}
    </>
  );
}
