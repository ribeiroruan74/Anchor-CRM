/** Envia a solicitação de orçamento para o Anchor CRM (se NEXT_PUBLIC_CRM_INTAKE_URL estiver configurada). */
export type CrmLead = { name: string; service: string; business: string; details: string; addons: string[] };

export function sendLeadToCrm(lead: CrmLead) {
  const url = process.env.NEXT_PUBLIC_CRM_INTAKE_URL;
  if (!url) return;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = process.env.NEXT_PUBLIC_CRM_INTAKE_TOKEN;
  if (token) headers["X-Intake-Token"] = token;
  try {
    fetch(url, { method: "POST", headers, keepalive: true, body: JSON.stringify({ ...lead, source: "Site (formulário)" }) }).catch(() => {});
  } catch {
    /* a conversa no WhatsApp segue normalmente mesmo se o CRM estiver indisponível */
  }
}
