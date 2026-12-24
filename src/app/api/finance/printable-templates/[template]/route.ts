import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import {
  getPrintableTemplateDefinition,
  isPrintableTemplateKey,
  mergeTemplateConfig,
  readFinancePrintableTemplates,
} from "@/lib/printable-templates";
import { readTemplateSettings } from "@/lib/templates";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ template: string }>;
}

function readFinanceRoot(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("finance", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { template } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();

    if (!isPrintableTemplateKey(template)) {
      const tSettings = readTemplateSettings(workspace.templateSettings);
      const custom = tSettings.customPrintable.find(
        (c) => c.key === template || c.id === template
      );
      if (!custom) {
        return NextResponse.json(
          { error: "Unknown printable template." },
          { status: 404 }
        );
      }
      return NextResponse.json({
        template: {
          key: custom.key,
          title: custom.title,
          titleAr: custom.titleAr || custom.title,
          desc: custom.desc,
          descAr: custom.descAr || custom.desc,
        },
        config: custom.config,
      });
    }

    const def = getPrintableTemplateDefinition(template)!;
    const allConfigs = readFinancePrintableTemplates(workspace.financeSettings);

    return NextResponse.json({
      template: {
        key: def.key,
        title: def.title,
        titleAr: def.titleAr,
        desc: def.desc,
        descAr: def.descAr,
      },
      config: allConfigs[template],
    });
  } catch (error) {
    return handleApiError(error, "Failed to load printable template");
  }
}

async function saveTemplate(request: NextRequest, context: RouteContext) {
  try {
    const { template } = await context.params;
    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();

    if (!isPrintableTemplateKey(template)) {
      const tSettings = readTemplateSettings(workspace.templateSettings);
      const idx = tSettings.customPrintable.findIndex(
        (c) => c.key === template || c.id === template
      );
      if (idx < 0) {
        return NextResponse.json(
          { error: "Unknown printable template." },
          { status: 404 }
        );
      }
      const nextCustom = [...tSettings.customPrintable];
      const nextConfig = {
        ...nextCustom[idx].config,
        ...(body?.config ?? body),
      };
      nextCustom[idx] = { ...nextCustom[idx], config: nextConfig };
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          templateSettings: { ...tSettings, customPrintable: nextCustom } as never,
        },
      });
      return NextResponse.json({ template, config: nextConfig });
    }

    const root = readFinanceRoot(workspace.financeSettings);
    const existingTemplates = readFinancePrintableTemplates(workspace.financeSettings);

    const nextConfig = body?.reset
      ? mergeTemplateConfig(template)
      : mergeTemplateConfig(template, body?.config ?? body);

    const nextFinanceSettings = {
      ...root,
      printableTemplates: {
        ...existingTemplates,
        [template]: nextConfig,
      },
    };

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { financeSettings: nextFinanceSettings as unknown as object },
    });

    return NextResponse.json({
      template,
      config: nextConfig,
    });
  } catch (error) {
    return handleApiError(error, "Failed to save printable template");
  }
}

export const PATCH = saveTemplate;
export const PUT = saveTemplate;
