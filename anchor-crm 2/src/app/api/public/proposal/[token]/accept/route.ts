import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hits = new Map<string, number[]>();
const limited = (k: string) => { const now = Date.now(); const a = (hits.get(k) ?? []).filter((t) => now - t < 60_000); a.push(now); hits.set(k, a); if (hits.size > 500) for (const [x, v] of hits) if (!v.some((t) => now - t < 60_000)) hits.delete(x); return a.length > 8; };
const j = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Aceite público da proposta, protegido pelo token secreto do link. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID.test(token)) return j({ error: "Link inválido." }, 404);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (limited(`${ip}:${token}`)) return j({ error: "Muitas tentativas. Aguarde um minuto." }, 429);
  const body = await req.json().catch(() => null) as { name?: string } | null;
  const name = (typeof body?.name === "string" ? body.name : "").replace(/[\u0000-\u001F]/g, "").trim().slice(0, 120);
  if (name.length < 3) return j({ error: "Informe seu nome completo." }, 422);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return j({ error: "Indisponível no momento." }, 503);

  const sb = supabaseAdmin();
  const { data: p } = await sb.from("proposals").select("id,user_id,lead_id,number,status,valid_until").eq("public_token", token).maybeSingle();
  if (!p || p.status === "rascunho") return j({ error: "Proposta não encontrada." }, 404);
  if (p.status === "aceita") return j({ ok: true });
  if (p.status === "recusada") return j({ error: "Esta proposta foi encerrada." }, 409);
  if (p.valid_until && new Date(p.valid_until + "T23:59:59").getTime() < Date.now()) return j({ error: "Esta proposta expirou." }, 409);

  const now = new Date().toISOString();
  const { error } = await sb.from("proposals").update({ status: "aceita", accepted_at: now, accepted_name: name }).eq("id", p.id).eq("status", "enviada");
  if (error) return j({ error: "Não foi possível registrar agora." }, 500);
  if (p.lead_id) {
    await sb.from("interactions").insert({ user_id: p.user_id, lead_id: p.lead_id, kind: "nota", content: `Proposta nº ${String(p.number).padStart(3, "0")} aceita online por ${name}.` });
    await sb.from("leads").update({ next_followup: now, priority: "alta" }).eq("id", p.lead_id).not("status", "in", "(fechado,perdido)");
  }
  return j({ ok: true });
}
