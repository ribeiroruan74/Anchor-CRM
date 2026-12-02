import type { NextRequest } from "next/server";
import { bad, ok } from "../_util";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const title = (s?: string | null) => (s ?? "").toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase()).trim();

/** Consulta CNPJ na BrasilAPI (gratuita, sem chave). */
export async function GET(req: NextRequest) {
  const cnpj = (req.nextUrl.searchParams.get("cnpj") ?? "").replace(/\D/g, "");
  if (cnpj.length !== 14) return bad("CNPJ deve ter 14 dígitos");
  try {
    const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { signal: AbortSignal.timeout(9000), headers: { accept: "application/json" } });
    if (r.status === 404) return bad("CNPJ não encontrado", 404);
    if (!r.ok) return bad("A BrasilAPI não respondeu agora. Tente de novo em instantes.", 502);
    const d = await r.json() as Record<string, string | number | null>;
    const addr = [d.descricao_tipo_de_logradouro, d.logradouro, d.numero, d.complemento].filter(Boolean).map(String).join(" ").trim();
    const city = [d.bairro, d.municipio && `${d.municipio}${d.uf ? `/${d.uf}` : ""}`].filter(Boolean).join(", ");
    return ok({
      cnpj,
      company: title(String(d.nome_fantasia || d.razao_social || "")),
      legal_name: title(String(d.razao_social || "")),
      segment: title(String(d.cnae_fiscal_descricao || "")),
      phone: String(d.ddd_telefone_1 || "").replace(/\D/g, "") || null,
      email: d.email ? String(d.email).toLowerCase() : null,
      address: [title(addr), city, d.cep ? `CEP ${d.cep}` : ""].filter(Boolean).join(" · "),
      situation: d.descricao_situacao_cadastral ? String(d.descricao_situacao_cadastral) : null,
    });
  } catch { return bad("Não consegui consultar o CNPJ agora.", 502); }
}
