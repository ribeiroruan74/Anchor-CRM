import Papa from "papaparse";
import type { Lead } from "@/types/db";
import { SERVICES, SOURCES, STATUSES, serviceName, statusLabel } from "@/config/crm";

export function downloadCSV(filename: string, rows: Record<string, unknown>[]) {
  const csv = Papa.unparse(rows, { delimiter: ";" });
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const leadsToRows = (leads: Lead[]) => leads.map((l) => ({
  Nome: l.name, Empresa: l.company ?? "", Segmento: l.segment ?? "", Telefone: l.phone ?? "", Email: l.email ?? "", Instagram: l.instagram ?? "",
  Site: l.website ?? "", Origem: l.source ?? "", Servico: serviceName(l.service), Valor: l.value, Status: statusLabel(l.status), Prioridade: l.priority,
  ProximoFollowUp: l.next_followup ?? "", Observacoes: l.notes ?? "", CriadoEm: l.created_at,
}));

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES: Record<string, string[]> = {
  name: ["nome", "name", "contato", "cliente", "lead"], company: ["empresa", "company", "negocio"], segment: ["segmento", "segment", "nicho", "ramo"],
  phone: ["telefone", "whatsapp", "celular", "phone", "fone", "telefonewhatsapp"], email: ["email", "mail", "emailcontato"], instagram: ["instagram", "insta", "ig"],
  website: ["site", "website", "sitedoatual", "siteatual", "url"], source: ["origem", "source", "fonte", "canal"], service: ["servico", "servicodeinteresse", "interesse", "service"],
  value: ["valor", "valorestimado", "value", "preco", "orcamento"], status: ["status", "etapa", "fase"], priority: ["prioridade", "priority"], notes: ["observacoes", "obs", "notes", "notas", "observacao"],
};
export type ParsedLead = Partial<Pick<Lead, "name" | "company" | "segment" | "phone" | "email" | "instagram" | "website" | "source" | "service" | "value" | "status" | "priority" | "notes">>;

export function mapRow(row: Record<string, string>): ParsedLead {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    const nk = norm(k);
    for (const [field, names] of Object.entries(ALIASES)) if (names.includes(nk) && v?.trim()) out[field] = v.trim();
  }
  const svc = out.service ? SERVICES.find((s) => norm(s.name) === norm(out.service) || s.id === out.service || norm(out.service).includes(norm(s.name))) : undefined;
  const st = out.status ? STATUSES.find((s) => norm(s.label) === norm(out.status) || s.id === out.status) : undefined;
  const pr = out.priority ? (["alta", "media", "baixa"].find((p) => norm(out.priority).startsWith(p.slice(0, 3))) as "alta" | "media" | "baixa" | undefined) : undefined;
  const value = out.value ? Number(out.value.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")) : 0;
  const src = out.source ? SOURCES.find((s) => norm(s).startsWith(norm(out.source).slice(0, 4))) ?? out.source : undefined;
  return { name: out.name, company: out.company, segment: out.segment, phone: out.phone, email: out.email, instagram: out.instagram, website: out.website, source: src, service: svc?.id, value: isFinite(value) ? value : 0, status: st?.id, priority: pr, notes: out.notes };
}

export function parseLeadsCSV(file: File): Promise<{ rows: ParsedLead[]; skipped: number }> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true, skipEmptyLines: true, delimiter: "", encoding: "UTF-8",
      complete: (res) => {
        const mapped = res.data.map(mapRow);
        const rows = mapped.filter((r) => r.name);
        resolve({ rows, skipped: mapped.length - rows.length });
      },
      error: reject,
    });
  });
}
