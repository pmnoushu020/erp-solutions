import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import {
  PRINTABLE_TEMPLATES,
  readFinancePrintableTemplates,
} from "@/lib/printable-templates";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("finance", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const configs = readFinancePrintableTemplates(workspace.financeSettings);

    return NextResponse.json({
      templates: PRINTABLE_TEMPLATES.map((item) => ({
        key: item.key,
        title: item.title,
        titleAr: item.titleAr,
        desc: item.desc,
        descAr: item.descAr,
        config: configs[item.key],
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load printable templates");
  }
}
