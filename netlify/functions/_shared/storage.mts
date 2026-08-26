import { getDeployStore, getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";

export type Payment = {
  id: string;
  supplier: string;
  document: string;
  costCenter: string;
  owner: string;
  method: string;
  bank: string;
  value: number;
  due: string;
  time: string;
  note: string;
  approval: "Pendente" | "Em revisão" | "Aprovado" | "Devolvido";
  risk: "normal" | "attention";
  createdAt: string;
  updatedAt: string;
};

export function stores(context: Context) {
  const production = context.deploy?.context === "production";
  return {
    payments: production
      ? getStore("fluxo-pagamentos", { consistency: "strong" })
      : getDeployStore("fluxo-pagamentos"),
    audit: production
      ? getStore("fluxo-auditoria", { consistency: "strong" })
      : getDeployStore("fluxo-auditoria"),
  };
}

export async function listPayments(context: Context): Promise<Payment[]> {
  const { payments } = stores(context);
  const { blobs } = await payments.list({ prefix: "payments/" });
  const entries = await Promise.all(blobs.map(blob => payments.get(blob.key, { type: "json" }) as Promise<Payment | null>));
  return entries.filter((item): item is Payment => Boolean(item)).sort((a, b) => `${a.due}T${a.time}`.localeCompare(`${b.due}T${b.time}`));
}

export async function auditEvent(context: Context, event: Record<string, unknown>) {
  const { audit } = stores(context);
  const occurredAt = new Date().toISOString();
  await audit.setJSON(`audit/${occurredAt}-${crypto.randomUUID()}`, { ...event, occurredAt, requestId: context.requestId });
}
