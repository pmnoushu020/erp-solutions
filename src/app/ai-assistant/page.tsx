"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Coins,
  Key,
  Loader2,
  Lock,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { AiModelDef, AiProvider } from "@/lib/ai-assistant";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  modelName?: string;
  provider?: AiProvider;
  mode?: "live_api" | "erp_engine";
  creditsCharged?: number;
}

const PROVIDER_STYLE: Record<AiProvider, { badge: string; dot: string }> = {
  claude: {
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
  },
  gemini: {
    badge: "border-blue-200 bg-blue-50 text-[#2b58c8]",
    dot: "bg-[#2b58c8]",
  },
  gpt: {
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-600",
  },
};

function renderFormattedText(text: string) {
  return text.split("\n").map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className={line.trim() === "" ? "h-2" : "leading-relaxed"}>
        {parts.map((part, idx) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={idx} className="font-bold text-slate-900">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <React.Fragment key={idx}>{part}</React.Fragment>
          )
        )}
      </p>
    );
  });
}

export default function AiAssistantPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [creditsBalance, setCreditsBalance] = useState(0);
  const [unlockedTier, setUnlockedTier] = useState<"standard" | "pro">("standard");
  const [models, setModels] = useState<AiModelDef[]>([]);
  const [selectedModelId, setSelectedModelId] = useState("gemini-hydrogen");
  const [hasKeys, setHasKeys] = useState<Record<AiProvider, boolean>>({
    claude: false,
    gemini: false,
    gpt: false,
  });
  const [canManageKeys, setCanManageKeys] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  // API Keys Modal
  const [showKeysModal, setShowKeysModal] = useState(false);
  const [claudeKey, setClaudeKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [savingKeys, setSavingKeys] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  const loadAiStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCreditsBalance(data.creditsBalance ?? 0);
      setUnlockedTier(data.unlockedTier === "pro" ? "pro" : "standard");
      setModels(Array.isArray(data.models) ? data.models : []);
      if (data.defaultModel) setSelectedModelId(data.defaultModel);
      if (data.hasKeys) setHasKeys(data.hasKeys);
      setCanManageKeys(Boolean(data.canManageKeys));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAiStatus();
  }, [loadAiStatus]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const activeModel = models.find((m) => m.id === selectedModelId) ?? models[0];

  const sendPrompt = async (promptText?: string) => {
    const q = (promptText ?? input).trim();
    if (!q || sending) return;

    const model = activeModel;
    if (model && model.tier === "pro" && unlockedTier !== "pro") {
      setError(
        isAr
          ? `النموذج ${model.nameAr} يتطلب باقة Business Pro أو Enterprise. يرجى الترقية من صفحة الباقات.`
          : `${model.name} is a Pro model. Please purchase Business Pro or Enterprise to unlock Claude Sonnet 4, Gemini Pro (Latest), and GPT-4o.`
      );
      return;
    }

    setError(null);
    if (!promptText) setInput("");

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
    };
    const priorHistory = messages
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          modelId: selectedModelId,
          locale,
          history: priorHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to get AI response.");
        return;
      }

      if (data.providerError) {
        setError(
          isAr
            ? `تعذر الاتصال بمزود ${data.model?.providerLabel || "AI"} (${data.providerError}) — تم الرد عبر محرك بيانات النظام.`
            : `${data.model?.providerLabel || "AI"} Live API error (${data.providerError}) — answered using Built-in ERP Engine.`
        );
      }

      setCreditsBalance(data.creditsRemaining);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          modelName: data.model?.name,
          provider: data.model?.provider,
          mode: data.mode,
          creditsCharged: data.creditsCharged,
        },
      ]);
    } catch {
      setError("Network error communicating with AI assistant.");
    } finally {
      setSending(false);
    }
  };

  const handleSaveKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKeys(true);
    try {
      const body: Record<string, string> = { defaultModel: selectedModelId };
      if (claudeKey.trim()) body.anthropicApiKey = claudeKey.trim();
      if (geminiKey.trim()) body.geminiApiKey = geminiKey.trim();
      if (openaiKey.trim()) body.openaiApiKey = openaiKey.trim();

      const res = await fetch("/api/ai", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update AI provider keys.");
        return;
      }
      if (data.hasKeys) setHasKeys(data.hasKeys);
      setClaudeKey("");
      setGeminiKey("");
      setOpenaiKey("");
      setShowKeysModal(false);
      setNotice(isAr ? "تم تحديث مفاتيح نماذج الذكاء الاصطناعي." : "AI provider keys updated.");
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSavingKeys(false);
    }
  };

  const suggestions = isAr
    ? [
        "اعرض تفاصيل حساب الشركة والضريبة وZATCA",
        "ما هي أرصدة الخزائن والبنوك والمصروفات والإيرادات؟",
        "لخّص فواتير المبيعات والمبالغ المستحقة",
        "هل توجد منتجات منخفضة المخزون أو مستحقات موردين؟",
        "كيف أنشئ مستخدمين وأتحكم في الصلاحيات والأدوار؟",
      ]
    : [
        "Show company account details, VAT/CR & ZATCA status",
        "What are my treasury balances, expenses, and incomes?",
        "Summarize sales invoices, collections, and open receivables",
        "Check suppliers, purchase payables, and low stock alerts",
        "How do I create users, assign roles, and use all modules?",
      ];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2b58c8] text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isAr
                ? "المساعد الذكي للنظام (Claude · Gemini · GPT)"
                : "ERP AI Assistant (Claude · Gemini · GPT)"}
            </h1>
            <p className="text-xs text-slate-500">
              {isAr
                ? "اسأل عن أرصدة الحسابات، الفواتير، الخزائن، المخزون، أو طريقة استخدام أي شاشة بالنظام."
                : "Ask about live account details, treasuries, invoices, ZATCA, inventory, or how to operate any module."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xs border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
            <Coins className="h-4 w-4 text-emerald-600" />
            <span>
              {creditsBalance} {isAr ? "نقطة متاحة" : "Credits"}
            </span>
          </div>

          <Link
            href="/ai-assistant/plans"
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{isAr ? "شراء نقاط وفتح النماذج" : "Buy Credits & Plans"}</span>
          </Link>

          {canManageKeys && (
            <button
              type="button"
              onClick={() => setShowKeysModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Key className="h-3.5 w-3.5 text-[#2b58c8]" />
              <span>{isAr ? "مفاتيح API" : "API Keys"}</span>
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <span>{error}</span>
          <Link
            href="/ai-assistant/plans"
            className="rounded-xs bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
          >
            {isAr ? "شراء باقة" : "Upgrade / Buy Credits"}
          </Link>
        </div>
      )}

      {/* Model Selector (Claude, Gemini, GPT) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {models.map((m) => {
          const isSelected = m.id === selectedModelId;
          const isLocked = m.tier === "pro" && unlockedTier !== "pro";
          const style = PROVIDER_STYLE[m.provider];
          const liveKeyActive = hasKeys[m.provider];

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedModelId(m.id)}
              className={`flex flex-col justify-between rounded-xs border p-3 text-start transition ${
                isSelected
                  ? "border-[#2b58c8] bg-blue-50/40 ring-1 ring-[#2b58c8]"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                  {m.providerLabel}
                </span>
                {isLocked ? (
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <span className="text-[10px] font-bold text-slate-500">
                    {m.creditCost} {isAr ? "ن" : "cr"}
                  </span>
                )}
              </div>

              <div className="mt-2">
                <p className="truncate text-xs font-bold text-slate-900">
                  {isAr ? m.nameAr : m.name}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  {liveKeyActive
                    ? isAr ? "مفتاح API مباشر" : "Live Provider API"
                    : isAr ? "محرك بيانات ERP" : "ERP Live Engine"}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Chat Area */}
      <div className="flex h-[540px] flex-col overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Sparkles className="h-3.5 w-3.5 text-[#2b58c8]" />
            <span>
              {activeModel
                ? `${isAr ? "النموذج النشط:" : "Active Model:"} ${
                    isAr ? activeModel.nameAr : activeModel.name
                  } (${activeModel.creditCost} ${isAr ? "نقطة/سؤال" : "credit/query"})`
                : "AI Assistant"}
            </span>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600"
            >
              <Trash2 className="h-3 w-3" />
              <span>{isAr ? "مسح المحادثة" : "Clear Chat"}</span>
            </button>
          )}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-2xl space-y-5 py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2b58c8]">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isAr
                    ? "كيف يمكنني مساعدتك في حساباتك وتطبيقك اليوم؟"
                    : "Ask anything about your accounts, balances, or ERP workflows"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {isAr
                    ? "اختر النموذج (Claude أو Gemini أو GPT) واضغط على أحد الأسئلة السريعة أدناه."
                    : "Choose Claude, Gemini, or GPT above and pick a quick prompt or ask your own question."}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendPrompt(s)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:border-[#2b58c8] hover:bg-blue-50 hover:text-[#2b58c8]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-xs ${
                    m.role === "user"
                      ? "bg-[#2b58c8] text-white"
                      : "border border-slate-200 bg-slate-50/70 text-slate-800"
                  }`}
                >
                  {m.role === "assistant" ? (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 pb-1.5 text-[10px] font-bold text-slate-500">
                        <span>{m.modelName}</span>
                        <span>·</span>
                        <span>
                          {m.mode === "live_api" ? "Live Provider API" : "ERP Live Data"}
                        </span>
                        {m.creditsCharged !== undefined && (
                          <>
                            <span>·</span>
                            <span>-{m.creditsCharged} cr</span>
                          </>
                        )}
                      </div>
                      <div className="space-y-1">{renderFormattedText(m.content)}</div>
                    </div>
                  ) : (
                    <p className="leading-relaxed">{m.content}</p>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#2b58c8]" />
              <span>
                {isAr ? "جاري تحليل بيانات التطبيق..." : "Analyzing ERP workspace data..."}
              </span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Prompt Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt();
          }}
          className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isAr
                ? "اكتب سؤالك عن الحسابات، الفواتير، الخزائن، أو استخدام النظام..."
                : "Ask about your balances, invoices, VAT/CR, stock, or how to use the ERP..."
            }
            className="flex-1 rounded-xs border border-slate-300 px-3.5 py-2.5 text-xs focus:border-[#2b58c8] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isAr ? "إرسال" : "Send"}</span>
          </button>
        </form>
      </div>

      {/* Provider API Keys Modal */}
      {showKeysModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-xs border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                {isAr
                  ? "ربط مفاتيح نماذج AI الخارجية (اختياري)"
                  : "Connect External AI Provider Keys (Optional)"}
              </h2>
              <button
                type="button"
                onClick={() => setShowKeysModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveKeys} className="space-y-4 p-5 text-xs">
              <p className="text-slate-500">
                {isAr
                  ? "بدون مفاتيح خارجية يعمل محرك بيانات ERP المباشر تلقائياً. أضف مفاتيحك للتوجيه المباشر عبر Anthropic وGoogle Gemini وOpenAI."
                  : "Without external keys, the built-in Live ERP Data Engine answers directly from PostgreSQL. Add keys below to route live through Anthropic, Google AI, or OpenAI."}
              </p>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Anthropic (Claude) API Key {hasKeys.claude && <span className="text-emerald-600">(Configured)</span>}
                </label>
                <input
                  type="password"
                  value={claudeKey}
                  onChange={(e) => setClaudeKey(e.target.value)}
                  placeholder="sk-ant-..."
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Google Gemini API Key {hasKeys.gemini && <span className="text-emerald-600">(Configured)</span>}
                </label>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  OpenAI (GPT) API Key {hasKeys.gpt && <span className="text-emerald-600">(Configured)</span>}
                </label>
                <input
                  type="password"
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowKeysModal(false)}
                  className="rounded-xs border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={savingKeys}
                  className="rounded-xs bg-[#2b58c8] px-5 py-2 font-semibold text-white hover:bg-[#2349a8]"
                >
                  {savingKeys ? "..." : isAr ? "حفظ" : "Save Keys"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
