import type { Metadata } from "next";
import { headers } from "next/headers";
import { LogoMark } from "@/components/ui/Logo";
import { brl, fmtDateFull } from "@/lib/format";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { waLink } from "@/lib/whatsapp";
import { AcceptForm } from "./AcceptForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Proposta · Anchor Studio", robots: { index: false, follow: false } };

type Item = { kind: string; name: string; price: number; qty: number };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawler|spider|preview|facebookexternalhit|whatsapp|slack|telegram|discord|skype|embedly|quora|pinterest|vkshare|google|bing|yahoo/i;

function Shell({ children, brand = "Anchor Studio" }: { children: React.ReactNode; brand?: string }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
      <header className="mb-8 flex items-center justify-between"><span className="inline-flex items-center gap-2.5"><LogoMark className="h-6" /><span className="text-[14px] font-semibold tracking-[.02em]">{brand}</span></span><span className="eyebrow">Proposta comercial</span></header>
      {children}
      <footer className="mt-12 border-t border-edge pt-5 text-[12px] text-mute">Documento privado, gerado exclusivamente para o destinatário.</footer>
    </main>
  );
}
const Unavailable = ({ text }: { text: string }) => <Shell><div className="card p-8 text-center"><p className="text-[15px] font-medium">Proposta indisponível</p><p className="mt-1.5 text-[13.5px] text-mute">{text}</p></div></Shell>;

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID.test(token)) return <Unavailable text="Este link não é válido. Peça um novo link a quem enviou." />;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return <Unavailable text="Esta página ainda não foi configurada. Fale com quem enviou a proposta." />;
  const sb = supabaseAdmin();
  const { data: p } = await sb.from("proposals").select("*").eq("public_token", token).maybeSingle();
  if (!p || p.status === "rascunho") return <Unavailable text="Não encontramos esta proposta. Ela pode ter sido substituída por uma versão nova." />;
  const { data: st } = await sb.from("settings").select("company_name,company_whatsapp,company_email,company_site").eq("user_id", p.user_id).maybeSingle();

  const ua = (await headers()).get("user-agent") ?? "";
  if (!p.viewed_at && !BOT.test(ua)) {
    const now = new Date().toISOString();
    await sb.from("proposals").update({ viewed_at: now }).eq("id", p.id).is("viewed_at", null);
    if (p.lead_id) await sb.from("interactions").insert({ user_id: p.user_id, lead_id: p.lead_id, kind: "nota", content: `Cliente abriu a proposta nº ${String(p.number).padStart(3, "0")} pelo link.` });
  }

  const items = (p.items ?? []) as Item[];
  const subtotal = items.reduce((t, i) => t + Number(i.price) * Number(i.qty), 0);
  const discount = Math.min(subtotal, p.discount_type === "percentual" ? (subtotal * Number(p.discount_value)) / 100 : Number(p.discount_value));
  const expired = !!p.valid_until && new Date(p.valid_until + "T23:59:59").getTime() < Date.now();
  const accepted = p.status === "aceita";
  const refused = p.status === "recusada";
  const company = st?.company_name || "Anchor Studio";
  const wa = waLink(st?.company_whatsapp, `Olá! Estou com a proposta nº ${String(p.number).padStart(3, "0")} e gostaria de conversar.`);
  const half = Math.round((Number(p.total) / 2) * 100) / 100;

  return (
    <Shell brand={company}>
      <p className="text-[13px] text-mute">Nº {String(p.number).padStart(3, "0")} · {fmtDateFull(p.created_at)}</p>
      <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight">Proposta para {p.client_company || p.client_name}</h1>
      {p.client_company && <p className="mt-1 text-[14px] text-mute">A/C {p.client_name}</p>}

      <section className="card mt-7 overflow-hidden">
        <ul className="divide-y divide-edge">
          {items.map((i, k) => (
            <li key={k} className="flex items-baseline justify-between gap-4 px-5 py-3.5"><span className="text-[14px]">{i.name}{Number(i.qty) > 1 ? <span className="text-mute"> × {i.qty}</span> : null}</span><span className="tabular-nums text-[14px]">{brl(Number(i.price) * Number(i.qty))}</span></li>
          ))}
        </ul>
        <dl className="space-y-1.5 border-t border-edge bg-fg/[.025] px-5 py-4 text-[13.5px]">
          {discount > 0 && <><div className="flex justify-between text-mute"><dt>Subtotal</dt><dd className="tabular-nums">{brl(subtotal)}</dd></div><div className="flex justify-between text-mute"><dt>Desconto</dt><dd className="tabular-nums">− {brl(discount)}</dd></div></>}
          <div className="flex items-baseline justify-between text-[17px] font-semibold"><dt>Total</dt><dd className="tabular-nums">{brl(Number(p.total))}</dd></div>
          {Number(p.maintenance_price) > 0 && <div className="flex justify-between text-mute"><dt>Manutenção mensal{p.maintenance_plan ? ` (${p.maintenance_plan})` : ""}</dt><dd className="tabular-nums">{brl(Number(p.maintenance_price))}/mês</dd></div>}
        </dl>
      </section>

      <section className="mt-6 grid gap-3 text-[13.5px] sm:grid-cols-2">
        <div className="card p-4"><p className="eyebrow">Pagamento</p><p className="mt-1.5 leading-relaxed">50% na contratação ({brl(half)}) e 50% antes da publicação ({brl(Number(p.total) - half)}).</p></div>
        <div className="card p-4"><p className="eyebrow">Validade</p><p className="mt-1.5 leading-relaxed">{p.valid_until ? (expired && !accepted ? `Expirou em ${fmtDateFull(p.valid_until)}` : `Até ${fmtDateFull(p.valid_until)}`) : "Sem data limite"}</p></div>
      </section>
      {p.notes && <section className="mt-3 card p-4 text-[13.5px]"><p className="eyebrow">Observações</p><p className="mt-1.5 whitespace-pre-wrap leading-relaxed">{p.notes}</p></section>}

      <section className="mt-8">
        {accepted ? (
          <div className="card border-ok/40 p-6 text-center"><p className="text-[16px] font-semibold text-ok">Proposta aceita</p><p className="mt-1.5 text-[13.5px] text-mute">{p.accepted_name ? `Aceita por ${p.accepted_name}` : "Aceita"}{p.accepted_at ? ` em ${fmtDateFull(p.accepted_at)}` : ""}. A {company} entrará em contato para os próximos passos.</p></div>
        ) : refused ? (
          <div className="card p-6 text-center text-[13.5px] text-mute">Esta proposta foi encerrada. Se mudar de ideia, fale com a {company}.</div>
        ) : expired ? (
          <div className="card p-6 text-center"><p className="text-[15px] font-medium">Proposta expirada</p><p className="mt-1 text-[13.5px] text-mute">Peça uma atualização para a {company}.</p></div>
        ) : (
          <AcceptForm token={token} defaultName={p.client_name} />
        )}
        {wa && !accepted && <a href={wa} target="_blank" rel="noreferrer" className="btn mt-3 !h-10 w-full">Tirar dúvidas no WhatsApp</a>}
      </section>
    </Shell>
  );
}
