import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Anchor CRM", short_name: "Anchor CRM", description: "Gestão comercial privada da Anchor Studio.",
    start_url: "/hoje", scope: "/", display: "standalone", orientation: "portrait",
    background_color: "#0C0C0E", theme_color: "#0C0C0E", lang: "pt-BR",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hoje", url: "/hoje", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Novo lead", url: "/leads?new=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
