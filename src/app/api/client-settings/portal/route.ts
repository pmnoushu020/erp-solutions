import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export interface ClientPortalPermissions {
  disableOnlineAccess: boolean;
  enableRegistration: boolean;
  viewProfile: boolean;
  editProfile: boolean;
  viewSharedNotes: boolean;
  viewPayInvoices: boolean;
  viewApproveEstimates: boolean;
  viewWorkOrders: boolean;
  viewAppointments: boolean;
  viewRefundReceipts: boolean;
  viewCreditNotes: boolean;
}

const DEFAULT_PORTAL_SETTINGS: ClientPortalPermissions = {
  disableOnlineAccess: false,
  enableRegistration: false,
  viewProfile: true,
  editProfile: true,
  viewSharedNotes: true,
  viewPayInvoices: true,
  viewApproveEstimates: true,
  viewWorkOrders: false,
  viewAppointments: false,
  viewRefundReceipts: false,
  viewCreditNotes: false,
};

function mergePortalSettings(raw: unknown): ClientPortalPermissions {
  const src =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    disableOnlineAccess:
      typeof src.disableOnlineAccess === "boolean"
        ? src.disableOnlineAccess
        : DEFAULT_PORTAL_SETTINGS.disableOnlineAccess,
    enableRegistration:
      typeof src.enableRegistration === "boolean"
        ? src.enableRegistration
        : DEFAULT_PORTAL_SETTINGS.enableRegistration,
    viewProfile:
      typeof src.viewProfile === "boolean"
        ? src.viewProfile
        : DEFAULT_PORTAL_SETTINGS.viewProfile,
    editProfile:
      typeof src.editProfile === "boolean"
        ? src.editProfile
        : DEFAULT_PORTAL_SETTINGS.editProfile,
    viewSharedNotes:
      typeof src.viewSharedNotes === "boolean"
        ? src.viewSharedNotes
        : DEFAULT_PORTAL_SETTINGS.viewSharedNotes,
    viewPayInvoices:
      typeof src.viewPayInvoices === "boolean"
        ? src.viewPayInvoices
        : DEFAULT_PORTAL_SETTINGS.viewPayInvoices,
    viewApproveEstimates:
      typeof src.viewApproveEstimates === "boolean"
        ? src.viewApproveEstimates
        : DEFAULT_PORTAL_SETTINGS.viewApproveEstimates,
    viewWorkOrders:
      typeof src.viewWorkOrders === "boolean"
        ? src.viewWorkOrders
        : DEFAULT_PORTAL_SETTINGS.viewWorkOrders,
    viewAppointments:
      typeof src.viewAppointments === "boolean"
        ? src.viewAppointments
        : DEFAULT_PORTAL_SETTINGS.viewAppointments,
    viewRefundReceipts:
      typeof src.viewRefundReceipts === "boolean"
        ? src.viewRefundReceipts
        : DEFAULT_PORTAL_SETTINGS.viewRefundReceipts,
    viewCreditNotes:
      typeof src.viewCreditNotes === "boolean"
        ? src.viewCreditNotes
        : DEFAULT_PORTAL_SETTINGS.viewCreditNotes,
  };
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("clients", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    return NextResponse.json({
      settings: mergePortalSettings(workspace.clientPortalSettings),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load client portal settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("clients", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const current = mergePortalSettings(workspace.clientPortalSettings);
    const next = mergePortalSettings({ ...current, ...body });

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        clientPortalSettings: next as unknown as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json({ settings: next });
  } catch (error) {
    return handleApiError(error, "Failed to save client portal settings");
  }
}
