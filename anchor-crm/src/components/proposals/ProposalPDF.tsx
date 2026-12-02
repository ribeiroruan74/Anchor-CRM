import { Document, Font, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { LOGO_VIEWBOX, logoPieces } from "@/config/logo-paths";
import { MAINTENANCE } from "@/config/crm";
import { brl, fmtDateFull } from "@/lib/format";
import type { Proposal, Settings } from "@/types/db";

let registered = false;
export function registerFonts(origin: string) {
  if (registered) return; registered = true;
  Font.register({ family: "Geist", fonts: [
    { src: `${origin}/fonts/Geist-Regular.ttf`, fontWeight: 400 }, { src: `${origin}/fonts/Geist-Medium.ttf`, fontWeight: 500 },
    { src: `${origin}/fonts/Geist-SemiBold.ttf`, fontWeight: 600 }, { src: `${origin}/fonts/Geist-Bold.ttf`, fontWeight: 700 },
  ] });
  Font.registerHyphenationCallback((w) => [w]);
}

const ink = "#111113", mute = "#6D6F75", edge = "#E4E4E0", soft = "#F7F7F5";
const s = StyleSheet.create({
  page: { fontFamily: "Geist", fontSize: 10, color: ink, paddingTop: 48, paddingBottom: 64, paddingHorizontal: 52, lineHeight: 1.45 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: edge },
  brand: { flexDirection: "row", alignItems: "center" },
  brandName: { fontSize: 14, fontWeight: 600, letterSpacing: 0.4 }, brandSub: { fontSize: 6.5, letterSpacing: 2.4, color: mute, marginTop: 2 },
  eyebrow: { fontSize: 7.5, letterSpacing: 1.8, color: mute, textTransform: "uppercase" },
  h1: { fontSize: 26, fontWeight: 600, letterSpacing: -0.6, marginTop: 28 },
  meta: { flexDirection: "row", marginTop: 20, gap: 26 },
  metaBlock: { flexGrow: 1 }, metaVal: { fontSize: 11, fontWeight: 500, marginTop: 3 },
  th: { flexDirection: "row", marginTop: 30, paddingBottom: 7, borderBottomWidth: 1, borderBottomColor: ink },
  row: { flexDirection: "row", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: edge },
  cName: { flexGrow: 1 }, cQty: { width: 36, textAlign: "right" }, cPrice: { width: 80, textAlign: "right" },
  totals: { marginTop: 16, alignSelf: "flex-end", width: 230 },
  tRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  tTotal: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: ink },
  box: { marginTop: 26, padding: 16, backgroundColor: soft, borderRadius: 8 },
  boxTitle: { fontSize: 9, fontWeight: 600, marginBottom: 6 },
  foot: { position: "absolute", bottom: 28, left: 52, right: 52, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: mute },
});

export function ProposalPDF({ p, settings }: { p: Proposal; settings: Settings }) {
  const subtotal = p.items.reduce((t, i) => t + i.price * i.qty, 0);
  const discount = p.discount_type === "percentual" ? (subtotal * p.discount_value) / 100 : p.discount_value;
  const plan = MAINTENANCE.find((m) => m.id === p.maintenance_plan);
  const half = p.total / 2;
  return (
    <Document title={`Proposta ${p.number} — ${p.client_name}`} author={settings.company_name ?? "Anchor Studio"}>
      <Page size="A4" style={s.page}>
        <View style={s.head}>
          <View style={s.brand}>
            <Svg viewBox={LOGO_VIEWBOX} style={{ width: 24 * 0.8706, height: 24, marginRight: 9 }}>
              {Object.values(logoPieces).map((d, i) => <Path key={i} d={d as string} fill={ink} />)}
            </Svg>
            <View><Text style={s.brandName}>Anchor</Text><Text style={s.brandSub}>STUDIO</Text></View>
          </View>
          <Text style={s.eyebrow}>Proposta nº {String(p.number).padStart(3, "0")}</Text>
        </View>

        <Text style={s.h1}>Proposta comercial</Text>
        <View style={s.meta}>
          <View style={s.metaBlock}><Text style={s.eyebrow}>Preparada para</Text><Text style={s.metaVal}>{p.client_name}</Text>{p.client_company ? <Text style={{ color: mute }}>{p.client_company}</Text> : null}</View>
          <View style={s.metaBlock}><Text style={s.eyebrow}>Data</Text><Text style={s.metaVal}>{fmtDateFull(p.created_at)}</Text></View>
          <View style={s.metaBlock}><Text style={s.eyebrow}>Válida até</Text><Text style={s.metaVal}>{p.valid_until ? fmtDateFull(p.valid_until) : "—"}</Text></View>
        </View>

        <View style={s.th}><Text style={[s.eyebrow, s.cName]}>Descrição</Text><Text style={[s.eyebrow, s.cQty]}>Qtd</Text><Text style={[s.eyebrow, s.cPrice]}>Valor</Text></View>
        {p.items.map((i, n) => (
          <View key={n} style={s.row} wrap={false}>
            <Text style={[s.cName, { fontWeight: i.kind === "service" ? 600 : 400 }]}>{i.name}</Text>
            <Text style={s.cQty}>{i.qty}</Text><Text style={s.cPrice}>{brl(i.price * i.qty)}</Text>
          </View>
        ))}

        <View style={s.totals} wrap={false}>
          <View style={s.tRow}><Text style={{ color: mute }}>Subtotal</Text><Text>{brl(subtotal)}</Text></View>
          {discount > 0 && <View style={s.tRow}><Text style={{ color: mute }}>Desconto{p.discount_type === "percentual" ? ` (${p.discount_value}%)` : ""}</Text><Text>− {brl(discount)}</Text></View>}
          <View style={s.tTotal}><Text style={{ fontWeight: 600 }}>Total do projeto</Text><Text style={{ fontSize: 15, fontWeight: 700 }}>{brl(p.total)}</Text></View>
        </View>

        <View style={s.box} wrap={false}>
          <Text style={s.boxTitle}>Condições de pagamento</Text>
          <View style={s.tRow}><Text>50% na contratação</Text><Text style={{ fontWeight: 600 }}>{brl(half)}</Text></View>
          <View style={s.tRow}><Text>50% antes da publicação</Text><Text style={{ fontWeight: 600 }}>{brl(p.total - half)}</Text></View>
        </View>

        {plan && (
          <View style={s.box} wrap={false}>
            <Text style={s.boxTitle}>Manutenção mensal — {plan.name} · {brl(plan.price)}/mês</Text>
            <Text style={{ color: mute }}>{plan.perks.join("  ·  ")}</Text>
            <Text style={{ color: mute, marginTop: 4 }}>Opcional, com início após a publicação. Não está incluída no total do projeto.</Text>
          </View>
        )}

        {p.notes ? <View style={{ marginTop: 22 }} wrap={false}><Text style={s.eyebrow}>Observações</Text><Text style={{ marginTop: 5 }}>{p.notes}</Text></View> : null}

        <View style={s.foot} fixed>
          <Text>{settings.company_name ?? "Anchor Studio"}{settings.company_site ? `  ·  ${settings.company_site}` : ""}</Text>
          <Text>{[settings.company_whatsapp, settings.company_email].filter(Boolean).join("  ·  ")}</Text>
        </View>
      </Page>
    </Document>
  );
}
