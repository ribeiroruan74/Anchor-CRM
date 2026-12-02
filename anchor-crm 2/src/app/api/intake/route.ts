import { NextResponse, type NextRequest } from "next/server";
import { SERVICES, servicePrice } from "@/config/crm";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Recebe solicitações de orçamento da landing page e cria um lead automaticamente. */
const hits = new Map<string, number[]>();
const limited = (ip: string) => {
  const now = Date.now(); const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 500) for (const [k, v] of hits) if (!v.some((t) => now - t < 60_000)) hits.delete(k);
  return arr.length > 6;
};

function cors(req: NextRequest) {
  const allowed = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.get("origin") ?? "";
  const ok = allowed.includes("*") || allowed.includes(origin);
  return {
    ok,
    headers: {
      "Access-Control-Allow-Origin": ok ? (allowed.includes("*") ? "*" : origin) : "null",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Intake-Token",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    } as Record<string, string>,
  };
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max) : "");

export async function OPTIONS(req: NextRequest) { return new NextResponse(null, { status: 204, headers: cors(req).headers }); }

export async function POST(req: NextRequest) {
  const { ok, headers } = cors(req);
  if (!ok) return NextResponse.json({ error: "origin_not_allowed" }, { status: 403, headers });
  const tokenEnv = process.env.INTAKE_TOKEN;
  if (tokenEnv && req.headers.get("x-intake-token") !== tokenEnv) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  if (limited(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400, headers }); }
  if (clean(body.website, 200)) return NextResponse.json({ ok: true }, { status: 200, headers }); // honeypot: bots preenchem

  const name = clean(body.name, 120);
  if (name.length < 2) return NextResponse.json({ error: "name_required" }, { status: 422, headers });
  const owner = process.env.OWNER_USER_ID;
  if (!owner || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "server_not_configured" }, { status: 500, headers });

  const serviceRaw = clean(body.service, 60);
  const service = SERVICES.find((s) => s.id === serviceRaw)?.id ?? null;
  const addons = Array.isArray(body.addons) ? body.addons.map((a) => clean(a, 80)).filter(Boolean).slice(0, 12) : [];
  const details = clean(body.details, 1500);
  const notes = [details && `Detalhes: ${details}`, addons.length && `Extras de interesse: ${addons.join(", ")}`].filter(Boolean).join("\n") || null;

  const sb = supabaseAdmin();
  const { data, error } = await sb.from("leads").insert({
    user_id: owner, name, company: clean(body.business, 120) || null, phone: clean(body.phone, 40) || null, email: clean(body.email, 120) || null,
    source: clean(body.source, 60) || "Site (formulário)", service, value: service ? servicePrice(service) : 0, status: "novo", priority: "alta",
    next_followup: new Date().toISOString(), notes,
  }).select("id").single();
  if (error || !data) { console.error("intake", error); return NextResponse.json({ error: "save_failed" }, { status: 500, headers }); }
  await sb.from("interactions").insert({ user_id: owner, lead_id: data.id, kind: "nota", content: "Lead recebido pelo formulário do site." });
  return NextResponse.json({ ok: true }, { status: 201, headers });
}
