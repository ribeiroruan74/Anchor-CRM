"use client";

import { sendLeadToCrm } from "@/lib/crm";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, m } from "framer-motion";
import { Check, X } from "lucide-react";
import { useQuote } from "@/components/Providers";
import { addons, services, servicePriceLabel } from "@/config/content";
import { formatBRL, site, whatsappLink } from "@/config/site";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Monta a mensagem de WhatsApp a partir do formulário. */
export function buildQuoteMessage(data: {
  name: string;
  serviceName: string;
  price: number;
  business?: string;
  addonNames: string[];
  details?: string;
}) {
  const lines = [
    `Olá, Anchor Studio! Me chamo ${data.name}.`,
    `Quero solicitar um orçamento de: ${data.serviceName} (a partir de ${formatBRL(data.price)}).`,
  ];
  if (data.business?.trim()) lines.push(`Negócio/projeto: ${data.business.trim()}.`);
  if (data.addonNames.length) lines.push(`Serviços adicionais de interesse: ${data.addonNames.join(", ")}.`);
  if (data.details?.trim()) lines.push(`Sobre o projeto: ${data.details.trim()}`);
  return lines.join("\n");
}

export function QuoteModal() {
  const { open, closeQuote, serviceId } = useQuote();
  const panel = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();

  const [name, setName] = useState("");
  const [service, setService] = useState("landing-page");
  const [business, setBusiness] = useState("");
  const [details, setDetails] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [errors, setErrors] = useState<{ name?: string }>({});
  const [sentLink, setSentLink] = useState<string | null>(null);

  const current = useMemo(() => services.find((s) => s.id === service) ?? services[2], [service]);
  const addonsTotal = useMemo(
    () => addons.filter((a) => picked.includes(a.id)).reduce((sum, a) => sum + (a.price ?? 0), 0),
    [picked],
  );
  const hasExpress = picked.includes("entrega-expressa");

  /* Abre já com o serviço escolhido */
  useEffect(() => {
    if (open) {
      setService(serviceId ?? "landing-page");
      setSentLink(null);
      setErrors({});
      returnFocus.current = document.activeElement as HTMLElement;
      const t = setTimeout(() => panel.current?.querySelector<HTMLElement>("input, select")?.focus(), 450);
      return () => clearTimeout(t);
    }
    returnFocus.current?.focus?.();
  }, [open, serviceId]);

  /* Esc fecha; Tab fica preso dentro do painel */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return closeQuote();
      if (e.key !== "Tab" || !panel.current) return;
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeQuote]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setErrors({ name: "Informe seu nome para iniciarmos a conversa." });
      panel.current?.querySelector<HTMLInputElement>("input[name=name]")?.focus();
      return;
    }
    setErrors({});
    const message = buildQuoteMessage({
      name: name.trim(),
      serviceName: current.name,
      price: current.price,
      business,
      details,
      addonNames: addons.filter((a) => picked.includes(a.id)).map((a) => a.name),
    });
    sendLeadToCrm({ name: name.trim(), service, business: business.trim(), details: details.trim(), addons: picked });
    const link = whatsappLink(message);
    setSentLink(link);
    window.open(link, "_blank", "noopener,noreferrer");
  };

  const field =
    "w-full rounded-xl border border-edge/15 bg-card px-4 py-3.5 text-[0.95rem] text-fg placeholder:text-mute outline-none transition-colors focus:border-fg";

  return (
    <AnimatePresence>
      {open && (
        <m.div
          className="fixed inset-0 z-[90] flex justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { delay: 0.2 } }}
          transition={{ duration: 0.4 }}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeQuote} aria-hidden data-cursor="Fechar" />
          <m.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            data-theme="light"
            data-lenis-prevent
            className="relative flex h-full w-full max-w-[34rem] flex-col overflow-y-auto border-l border-edge/10 bg-surface px-6 pb-10 pt-6 sm:px-10"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-start justify-between gap-6">
              <div>
                <p className="eyebrow">Orçamento</p>
                <h2 id={titleId} className="mt-3 text-[2rem] font-semibold leading-[1.02] tracking-tightest sm:text-[2.4rem]">
                  Vamos conversar sobre o <span className="serif-i">seu projeto</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={closeQuote}
                aria-label="Fechar"
                className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-edge/20 transition-colors hover:bg-fg hover:text-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-mute">
              Preencha em menos de um minuto. Ao enviar, abrimos o WhatsApp com sua mensagem pronta — é por lá que seguimos com o atendimento.
            </p>

            <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-1 flex-col gap-5">
              <div>
                <label htmlFor="q-name" className="mb-2 block text-sm text-mute">Seu nome</label>
                <input
                  id="q-name"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "q-name-err" : undefined}
                  placeholder="Como podemos te chamar?"
                  className={`${field} ${errors.name ? "!border-red-400/70" : ""}`}
                />
                {errors.name && (
                  <p id="q-name-err" role="alert" className="mt-2 text-sm text-red-300">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="q-service" className="mb-2 block text-sm text-mute">O que você precisa?</label>
                <select
                  id="q-service"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className={`${field} appearance-none`}
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id} className="bg-surface">
                      {s.name} — {servicePriceLabel(s)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="q-business" className="mb-2 block text-sm text-mute">
                  Seu negócio <span className="text-mute">(opcional)</span>
                </label>
                <input
                  id="q-business"
                  value={business}
                  onChange={(e) => setBusiness(e.target.value)}
                  placeholder="Ex.: clínica de estética, escritório de advocacia…"
                  className={field}
                />
              </div>

              <fieldset>
                <legend className="mb-2 text-sm text-mute">
                  Serviços adicionais <span className="text-mute">(opcional)</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {addons.map((a) => {
                    const on = picked.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => toggle(a.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[0.82rem] transition-colors ${
                          on ? "border-fg bg-fg text-surface" : "border-edge/20 text-mute hover:border-edge/40"
                        }`}
                      >
                        {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label htmlFor="q-details" className="mb-2 block text-sm text-mute">
                  Conte um pouco sobre a ideia <span className="text-mute">(opcional)</span>
                </label>
                <textarea
                  id="q-details"
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Objetivo, referências, prazo desejado…"
                  className={`${field} resize-none`}
                />
              </div>

              <div className="mt-auto border-t border-edge/10 pt-6">
                <div className="mb-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="eyebrow">Estimativa inicial</p>
                    <p className="mt-1 text-[1.7rem] font-semibold tracking-tightest" aria-live="polite">
                      a partir de {formatBRL(current.price + addonsTotal)}
                    </p>
                  </div>
                  <p className="max-w-[11rem] text-right text-xs leading-relaxed text-mute">
                    {hasExpress ? "+30% pela entrega expressa. " : ""}Valor final confirmado no atendimento.
                  </p>
                </div>

                <button
                  type="submit"
                  className="group flex w-full items-center justify-center gap-3 rounded-full bg-fg px-8 py-4 font-medium text-surface transition-transform duration-300 hover:scale-[1.015] active:scale-[0.985]"
                >
                  Enviar pelo WhatsApp
                </button>

                {sentLink && (
                  <p role="status" className="mt-4 text-center text-sm text-mute">
                    Abrimos o WhatsApp em uma nova aba.{" "}
                    <a href={sentLink} target="_blank" rel="noopener noreferrer" className="text-fg underline underline-offset-4">
                      Não abriu? Clique aqui.
                    </a>
                  </p>
                )}
                {!site.contact.whatsappConfigured && process.env.NODE_ENV !== "production" && (
                  <p className="mt-4 rounded-lg border border-amber-300/30 bg-amber-300/10 p-3 text-xs text-amber-200">
                    Modo desenvolvimento: defina NEXT_PUBLIC_WHATSAPP_NUMBER em .env.local para o botão apontar ao seu número.
                  </p>
                )}
              </div>
            </form>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
