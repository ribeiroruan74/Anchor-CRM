import type { NextRequest } from "next/server";
import { checkSite } from "@/lib/sitecheck";
import { bad, ok } from "../_util";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Analisa o site de um lead. Rota protegida pela sessão (middleware). */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { url?: string } | null;
  const url = typeof body?.url === "string" ? body.url.slice(0, 300) : "";
  try { return ok(await checkSite(url)); } catch { return bad("não foi possível analisar o site", 502); }
}
