import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { logActivity } from "@/lib/employees";
import {
  AI_MODELS,
  buildLiveErpSnapshot,
  callExternalProvider,
  generateBuiltInErpAnswer,
  readAiWorkspaceState,
  resolveAiModelId,
  type AiUsageRecord,
} from "@/lib/ai-assistant";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("ai_assistant", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    if (!auth.user.isPlatformOwner && !ws.enabledModules.includes("ai.assistant")) {
      return NextResponse.json(
        {
          error: "AI Assistant add-on is not enabled for this workspace. Grant access in Settings → Apps Manager.",
          code: "MODULE_DISABLED",
        },
        { status: 403 }
      );
    }
    const body = await request.json();
    const question = typeof body.question === "string" ? body.question.trim() : "";
    const modelId = resolveAiModelId(body.modelId);
    const isAr = body.locale === "ar";
    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (m: { role?: unknown; content?: unknown }) =>
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string"
          )
          .slice(-8)
      : [];

    if (!question) {
      return NextResponse.json({ error: "Question is required." }, { status: 400 });
    }

    const model = AI_MODELS.find((m) => m.id === modelId) ?? AI_MODELS[0];
    const state = readAiWorkspaceState(ws.systemSettings);

    if (model.tier === "pro" && state.unlockedTier !== "pro") {
      return NextResponse.json(
        {
          error: `${model.name} requires a Business Pro or Enterprise AI credit pack.`,
          code: "MODEL_LOCKED",
        },
        { status: 403 }
      );
    }

    if (state.creditsBalance < model.creditCost) {
      return NextResponse.json(
        {
          error: "Insufficient AI credits. Please purchase a credit pack to continue.",
          code: "INSUFFICIENT_CREDITS",
        },
        { status: 402 }
      );
    }

    const snapshot = await buildLiveErpSnapshot(ws.id, auth.user);

    const apiKey =
      model.provider === "claude"
        ? state.anthropicApiKey || process.env.ANTHROPIC_API_KEY || ""
        : model.provider === "gemini"
          ? state.geminiApiKey || process.env.GEMINI_API_KEY || ""
          : state.openaiApiKey || process.env.OPENAI_API_KEY || "";

    let reply = "";
    let mode: "live_api" | "erp_engine" = "erp_engine";
    let providerError: string | null = null;

    if (apiKey) {
      const systemPrompt = [
        `You are the embedded ${model.name} AI Assistant for "${snapshot.account.companyName}" ERP Solutions.`,
        `Answer questions accurately using ONLY the live authorized ERP database snapshot below and application knowledge.`,
        `Respect user privacy: only reveal modules included in the snapshot.`,
        `Current User: ${snapshot.user.fullName} (@${snapshot.user.username}, Role: ${snapshot.user.role}).`,
        isAr ? "Respond concisely in Arabic." : "Respond clearly in English.",
        `LIVE_ERP_SNAPSHOT:\n${JSON.stringify(snapshot)}`,
      ].join("\n");

      const trimmedHistory = [...history];
      const lastHist = trimmedHistory[trimmedHistory.length - 1];
      if (
        lastHist &&
        lastHist.role === "user" &&
        lastHist.content.trim() === question
      ) {
        trimmedHistory.pop();
      }

      const messages = [
        ...trimmedHistory.map((m: { role: "user" | "assistant"; content: string }) => ({
          role: m.role,
          content: m.content,
        })),
        { role: "user" as const, content: question },
      ];

      try {
        reply = await callExternalProvider({
          provider: model.provider,
          apiModel: model.apiModel,
          apiKey,
          systemPrompt,
          messages,
        });
        mode = "live_api";
      } catch (err) {
        providerError =
          err instanceof Error ? err.message : "External AI provider failed.";
        console.warn(`[AI Assistant] ${model.provider} fallback:`, providerError);
        reply = generateBuiltInErpAnswer(question, model, snapshot, isAr);
        mode = "erp_engine";
      }
    } else {
      reply = generateBuiltInErpAnswer(question, model, snapshot, isAr);
      mode = "erp_engine";
    }

    const usageEntry: AiUsageRecord = {
      id: `aiu-${Date.now().toString(36)}`,
      userId: auth.user.id,
      userName: auth.user.fullName,
      modelId: model.id,
      provider: model.provider,
      question: question.slice(0, 160),
      creditsUsed: model.creditCost,
      mode,
      createdAt: new Date().toISOString(),
    };

    const nextState = {
      ...state,
      creditsBalance: Math.max(0, state.creditsBalance - model.creditCost),
      totalUsed: state.totalUsed + model.creditCost,
      usageLogs: [usageEntry, ...state.usageLogs].slice(0, 100),
    };

    const sysRoot =
      ws.systemSettings &&
      typeof ws.systemSettings === "object" &&
      !Array.isArray(ws.systemSettings)
        ? (ws.systemSettings as Record<string, unknown>)
        : {};

    await prisma.workspace.update({
      where: { id: ws.id },
      data: {
        systemSettings: { ...sysRoot, ai: nextState } as never,
      },
    });

    await logActivity({
      workspaceId: ws.id,
      module: "AI_ASSISTANT",
      action: "QUERY",
      entityType: model.providerLabel,
      entityId: usageEntry.id,
      entityLabel: `${model.name}: ${question.slice(0, 60)}`,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({
      reply,
      model,
      mode,
      providerError,
      creditsCharged: model.creditCost,
      creditsRemaining: nextState.creditsBalance,
      totalUsed: nextState.totalUsed,
    });
  } catch (error) {
    return handleApiError(error, "AI query failed");
  }
}
