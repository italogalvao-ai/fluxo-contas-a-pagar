import type { Config, Context } from "@netlify/functions";
import { auditEvent, listPayments, stores, type Payment } from "./_shared/storage.mts";
import { requireUser, unauthorized } from "./_shared/auth.mts";

const allowedApprovals = new Set(["Pendente", "Em revisão", "Aprovado", "Devolvido"]);
const clean = (value: unknown, max = 180) => String(value ?? "").trim().slice(0, max);

function validateImportedItem(raw: Record<string, unknown>) {
  const value = Number(raw.value);
  const due = clean(raw.due, 10);
  if (!clean(raw.supplier) || !clean(raw.document) || !Number.isFinite(value) || value <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return null;
  return { supplier: clean(raw.supplier), document: clean(raw.document, 100), costCenter: clean(raw.costCenter) || "Não informado", owner: clean(raw.owner) || "Não informado", method: clean(raw.method, 80) || "Não informado", bank: clean(raw.bank, 100) || "Não informado", value, due, time: /^\d{2}:\d{2}$/.test(clean(raw.time, 5)) ? clean(raw.time, 5) : "09:00", note: clean(raw.note, 300), risk: raw.risk === "attention" ? "attention" as const : "normal" as const };
}

export default async (req: Request, context: Context) => {
  const user = await requireUser(context);
  if (!user) return unauthorized();
  const url = new URL(req.url);
  const id = context.params.id;

  if (req.method === "GET" && !id) {
    return Response.json({ payments: await listPayments(context), user });
  }

  if (req.method === "POST" && !id) {
    const body = await req.json().catch(() => null) as { items?: Record<string, unknown>[] } | null;
    if (!body?.items?.length || body.items.length > 500) return Response.json({ error: "Envie entre 1 e 500 lançamentos." }, { status: 400 });
    const valid = body.items.map(validateImportedItem);
    if (valid.some(item => !item)) return Response.json({ error: "Há lançamentos inválidos no arquivo." }, { status: 400 });

    const existing = await listPayments(context);
    const documents = new Set(existing.map(item => item.document.toLowerCase()));
    const duplicated = valid.find(item => item && documents.has(item.document.toLowerCase()));
    if (duplicated) return Response.json({ error: `O documento ${duplicated.document} já existe.` }, { status: 409 });

    const { payments } = stores(context);
    const now = new Date().toISOString();
    const created: Payment[] = valid.map(item => ({ ...item!, id: crypto.randomUUID(), approval: "Pendente", createdAt: now, updatedAt: now }));
    await Promise.all(created.map(item => payments.setJSON(`payments/${item.id}`, item)));
    await auditEvent(context, { action: "IMPORT", actor: user, count: created.length, paymentIds: created.map(item => item.id) });
    return Response.json({ payments: created }, { status: 201 });
  }

  if (req.method === "PATCH" && id) {
    const body = await req.json().catch(() => null) as { approval?: string; reason?: string } | null;
    if (!body?.approval || !allowedApprovals.has(body.approval)) return Response.json({ error: "Status inválido." }, { status: 400 });
    if (body.approval === "Devolvido" && clean(body.reason, 300).length < 3) return Response.json({ error: "Informe o motivo da devolução." }, { status: 400 });
    const { payments } = stores(context);
    const key = `payments/${id}`;
    const current = await payments.get(key, { type: "json" }) as Payment | null;
    if (!current) return Response.json({ error: "Pagamento não encontrado." }, { status: 404 });
    const updated: Payment = { ...current, approval: body.approval as Payment["approval"], updatedAt: new Date().toISOString() };
    await payments.setJSON(key, updated);
    await auditEvent(context, { action: body.approval === "Aprovado" ? "APPROVE" : body.approval === "Devolvido" ? "RETURN" : "STATUS_CHANGE", actor: user, paymentId: id, from: current.approval, to: updated.approval, reason: clean(body.reason, 300) || undefined });
    return Response.json({ payment: updated });
  }

  return Response.json({ error: "Operação não permitida." }, { status: 405, headers: { Allow: "GET, POST, PATCH" } });
};

export const config: Config = {
  path: ["/api/payments", "/api/payments/:id"],
};
