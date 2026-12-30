"use client";

import { useEffect, useRef } from "react";

/**
 * Automatically invokes `onOpen` when a modal-based voucher page is opened with
 * `?new=1` (after `ready` becomes true) or receives an in-page `erp:new-voucher`
 * custom event from the top Quick Vouchers bar.
 */
export function useQuickNewVoucher(
  ready: boolean,
  targetPath: string,
  onOpen: () => void
) {
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const handledUrlRef = useRef(false);

  useEffect(() => {
    if (!ready || handledUrlRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      handledUrlRef.current = true;
      window.history.replaceState(null, "", targetPath);
      onOpenRef.current();
    }
  }, [ready, targetPath]);

  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<{ target?: string }>;
      if (custom.detail?.target === targetPath) {
        onOpenRef.current();
      }
    };
    window.addEventListener("erp:new-voucher", handler);
    return () => window.removeEventListener("erp:new-voucher", handler);
  }, [targetPath]);
}
