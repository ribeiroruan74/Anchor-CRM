import type { Lead } from "@/types/db";
import { serviceName } from "@/config/crm";

const first = (n: string) => n.trim().split(" ")[0];
const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export type Suggestion = { id: string; label: string; variants: string[] };

/** Frase de gancho baseada na análise do site (ou na falta dele). Nunca inventa: só usa o que foi verificado. */
export function siteHook(l: Lead): string | null {
  const emp = l.company || l.name;
  const sc = l.site_check;
  if (sc?.status === "sem_site" || (!sc && !l.website && l.maps_url)) return `Vi que ${l.company ? `a ${emp}` : "você"} ainda não tem um site próprio, só aparece no Google Maps e nas redes.`;
  if (sc && (sc.status === "fraco" || sc.status === "fora_do_ar") && sc.reasons[0]) return `Dei uma olhada no site ${l.company ? `da ${emp}` : "de vocês"} e percebi que ${sc.reasons[0]}.`;
  return null;
}

/** Sugestões de mensagem por etapa, cada uma com 2–3 versões. Nada é enviado sozinho: o texto é editado e aprovado antes de abrir o WhatsApp. */
export function suggestMessages(l: Lead, sender = "Anchor Studio"): Suggestion[] {
  const generic = !!l.company && normalize(l.company) === normalize(l.name);
  const nome = generic ? "" : first(l.name);
  const N = nome ? `, ${nome}` : ""; const Nc = nome ? `${nome}, ` : "";
  const servico = l.service ? serviceName(l.service).toLowerCase() : "um site para o seu negócio";
  const empresa = l.company ?? "";
  const daEmp = empresa ? ` da ${empresa}` : "";
  const sign = `\n\n${sender}`;
  const hook = siteHook(l);
  const cold = !!l.maps_url || /maps|google/i.test(l.source ?? "") || !!l.site_check;
  const S: Suggestion[] = [];

  if (l.status === "novo" || l.status === "primeiro_contato") {
    if (cold) {
      const g = hook ? `${hook} ` : "";
      S.push({ id: "abordagem", label: "Abordagem inicial", variants: [
        `Olá${N}! Tudo bem? Aqui é da ${sender}. ${g}Trabalho criando sites rápidos e bonitos para pequenos negócios. Posso te mostrar em 2 minutos como ficaria${empresa ? ` para a ${empresa}` : ""}?${sign}`,
        `Oi${N}, tudo bem? Encontrei${empresa ? ` a ${empresa}` : " seu negócio"} aqui na região. ${g}Faço sites que ajudam o cliente a chamar direto no WhatsApp. Faz sentido eu te enviar uma ideia, sem compromisso?${sign}`,
        `Olá! Falo com ${nome ? `o ${nome}` : "o responsável"}? ${g}Sou da ${sender} e ajudo negócios locais a aparecerem melhor na internet. Se quiser, preparo um exemplo para${empresa ? ` a ${empresa}` : " você"} dar uma olhada.${sign}`,
      ] });
    } else {
      S.push({ id: "abertura", label: "Primeiro contato", variants: [
        `Olá${N}! Aqui é da ${sender}. Vi seu interesse em ${servico}${daEmp} e queria entender melhor o que você precisa. Posso te fazer duas perguntas rápidas?${sign}`,
        `Oi${N}, tudo bem? Recebi seu contato sobre ${servico}. Para te passar um valor certinho, me conta rapidinho: qual o objetivo principal e se você já tem logo e fotos?${sign}`,
        `Olá${N}! Obrigado pelo interesse em ${servico}. Posso te chamar por aqui para alinharmos prazo e valor? Costuma levar poucos minutos.${sign}`,
      ] });
    }
  }
  if (l.status === "aguardando" || l.status === "primeiro_contato") {
    S.push({ id: "retomar", label: "Retomar conversa", variants: [
      `Oi${N}! Passando para saber se você conseguiu ver minha mensagem sobre ${servico}. Se fizer sentido, posso te enviar uma proposta ainda hoje.${sign}`,
      `${Nc}tudo certo? Só confirmando se minha última mensagem chegou direitinho. Se preferir, posso explicar por áudio ou ligação rápida.${sign}`,
      `Olá${N}! Sei que a correria é grande. Quando tiver um minutinho, me diz se ainda tem interesse em ${servico}${daEmp} para eu organizar aqui.${sign}`,
    ] });
  }
  if (l.status === "negociacao") {
    S.push({ id: "negociacao", label: "Avançar negociação", variants: [
      `${Nc}tudo bem? Pensando no que conversamos para ${servico}${daEmp}, consigo te passar um valor fechado e o prazo. Prefere receber por aqui mesmo?${sign}`,
      `Oi${N}! Fechei aqui as opções para ${servico}. Posso te mandar o resumo com valor e prazo para você decidir com calma?${sign}`,
    ] });
  }
  if (l.status === "proposta") {
    S.push({ id: "proposta", label: "Após enviar proposta", variants: [
      `Oi${N}! Conseguiu olhar a proposta que enviei? Fico à disposição para ajustar qualquer ponto. Condição: 50% na contratação e 50% antes da publicação.${sign}`,
      `${Nc}bom dia! Passando para ver se ficou alguma dúvida sobre a proposta. Se estiver tudo certo, já consigo reservar sua vaga na agenda de produção.${sign}`,
      `Olá${N}! A proposta para ${servico} ainda está válida. Quer que eu ajuste algo no escopo ou no valor?${sign}`,
    ] });
  }
  S.push({ id: "generico", label: "Retorno simples", variants: [
    `Olá${N}! Passando para dar um retorno sobre ${servico}. Podemos conversar rapidinho hoje?${sign}`,
    `Oi${N}! Tudo bem? Queria saber se ainda faz sentido conversarmos sobre ${servico}.${sign}`,
  ] });
  S.push({ id: "encerramento", label: "Último contato", variants: [
    `${Nc}não quero ser insistente. Se o momento não for agora, sem problema, fico por aqui caso queira retomar ${servico}${daEmp} mais para frente.${sign}`,
    `Oi${N}! Vou encerrar por aqui para não incomodar. Se mudar de ideia sobre ${servico}, é só me chamar. Sucesso${daEmp ? ` para a ${empresa}` : ""}!${sign}`,
    `${Nc}última mensagem por enquanto: deixo meu contato à disposição. Quando quiser tirar o projeto do papel, é só falar.${sign}`,
  ] });
  return S.map((x) => ({ ...x, variants: x.variants.map(cap) }));
}

/** Escolhe a versão inicial de forma estável por lead (varia entre leads) e avança a cada contato já feito. */
export function startVariant(leadId: string, count: number, contacts = 0) {
  let h = 0; for (let i = 0; i < leadId.length; i++) h = (h * 31 + leadId.charCodeAt(i)) >>> 0;
  return count ? (h + contacts) % count : 0;
}
