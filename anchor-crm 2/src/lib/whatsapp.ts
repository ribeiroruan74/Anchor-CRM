import { digits } from "./format";
/** Normaliza telefone brasileiro para o formato do wa.me (adiciona 55 quando necessário). */
export function waNumber(phone?: string | null) {
  let d = digits(phone);
  if (!d) return "";
  if (d.length <= 11) d = "55" + d;
  return d;
}
export const waLink = (phone?: string | null, text?: string) => {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}` : "";
};
