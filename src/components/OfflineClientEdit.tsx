"use client";

import React, { useEffect, useState } from "react";
import { ClientForm, type ClientRecord } from "./ClientForm";
import { offlineDb } from "@/lib/offline-db";
import { useLanguage } from "./LanguageProvider";

export function OfflineClientEdit({ clientId }: { clientId: string }) {
  const { t } = useLanguage();
  const [client, setClient] = useState<ClientRecord | null>(null);

  useEffect(() => {
    offlineDb.getClient<ClientRecord>(clientId).then((found) => {
      if (found) setClient(found);
    });
  }, [clientId]);

  if (!client) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  return <ClientForm mode="edit" initialData={client} />;
}
