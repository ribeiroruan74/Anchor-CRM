"use client";
import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { Modal } from "@/components/ui/kit";
import { parseLeadsCSV, type ParsedLead } from "@/lib/csv";
import { serviceName, statusLabel } from "@/config/crm";
import { useCRM } from "@/store/CRMProvider";

export function ImportCSV({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addLeads } = useCRM();
  const ref = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedLead[]>([]); const [skipped, setSkipped] = useState(0); const [file, setFile] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState<{ added: number; duplicates: number } | null>(null); const [err, setErr] = useState("");

  const reset = () => { setRows([]); setSkipped(0); setFile(""); setDone(null); setErr(""); if (ref.current) ref.current.value = ""; };
  const close = () => { reset(); onClose(); };
  async function pick(f?: File) {
    if (!f) return; setErr(""); setDone(null);
    try { const r = await parseLeadsCSV(f); setRows(r.rows); setSkipped(r.skipped); setFile(f.name); if (!r.rows.length) setErr("Não encontrei nenhuma linha com a coluna de nome. Confira o cabeçalho (Nome, Empresa, Telefone…)."); }
    catch { setErr("Não consegui ler o arquivo. Use um CSV com cabeçalho na primeira linha."); }
  }
  async function run() { setBusy(true); const n = await addLeads(rows as never); setBusy(false); setDone(n); setRows([]); }

  return (
    <Modal open={open} onClose={close} title="Importar leads por CSV" wide>
      {done !== null ? (
        <div className="py-6 text-center"><p className="text-[15px] font-medium">{done.added} lead{done.added === 1 ? "" : "s"} importado{done.added === 1 ? "" : "s"}.</p>{done.duplicates > 0 && <p className="mt-1 text-[13px] text-mute">{done.duplicates} ignorado{done.duplicates === 1 ? "" : "s"} por já existir{done.duplicates === 1 ? "" : "em"} (mesmo telefone ou link).</p>}<button className="btn btn-primary mt-5" onClick={close}>Concluir</button></div>
      ) : (
        <>
          <p className="mb-4 text-[13px] leading-relaxed text-mute">Envie um arquivo .csv com cabeçalho. As colunas são reconhecidas automaticamente: <span className="text-fg">Nome</span> (obrigatória), Empresa, Segmento, Telefone, E-mail, Instagram, Site, Origem, Serviço, Valor, Status, Prioridade e Observações.</p>
          <button onClick={() => ref.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-edge px-4 py-8 text-mute transition hover:border-fg/40 hover:text-fg"><FileUp size={20} /><span className="text-[13px]">{file || "Selecionar arquivo CSV"}</span></button>
          <input ref={ref} type="file" accept=".csv,text/csv" hidden onChange={(e) => pick(e.target.files?.[0])} />
          {err && <p role="alert" className="mt-3 text-[13px] text-bad">{err}</p>}
          {rows.length > 0 && (
            <>
              <p className="mb-2 mt-5 text-[13px]"><b>{rows.length}</b> lead{rows.length > 1 ? "s" : ""} prontos para importar{skipped ? ` · ${skipped} linha(s) sem nome ignoradas` : ""}.</p>
              <div className="max-h-56 overflow-auto rounded-lg border border-edge">
                <table className="w-full text-left text-[12.5px]"><thead className="sticky top-0 bg-panel text-mute"><tr><th className="p-2 font-medium">Nome</th><th className="p-2 font-medium">Empresa</th><th className="p-2 font-medium">Telefone</th><th className="p-2 font-medium">Serviço</th><th className="p-2 font-medium">Status</th></tr></thead>
                  <tbody>{rows.slice(0, 8).map((r, i) => <tr key={i} className="border-t border-edge"><td className="p-2">{r.name}</td><td className="p-2">{r.company ?? "—"}</td><td className="p-2">{r.phone ?? "—"}</td><td className="p-2">{r.service ? serviceName(r.service) : "—"}</td><td className="p-2">{statusLabel(r.status ?? "novo")}</td></tr>)}</tbody></table>
              </div>
              {rows.length > 8 && <p className="mt-1.5 text-[12px] text-mute">Mostrando 8 de {rows.length}.</p>}
              <div className="mt-5 flex justify-end gap-2"><button className="btn" onClick={reset}>Trocar arquivo</button><button className="btn btn-primary" disabled={busy} onClick={run}>{busy ? "Importando…" : `Importar ${rows.length}`}</button></div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
