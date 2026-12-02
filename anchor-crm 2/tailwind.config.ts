import type { Config } from "tailwindcss";
const v = (n: string) => `rgb(var(--${n}) / <alpha-value>)`;
const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { bg: v("bg"), panel: v("panel"), fg: v("fg"), mute: v("mute"), edge: v("edge"), accent: v("accent"), ok: v("ok"), warn: v("warn"), bad: v("bad") },
      fontFamily: { sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"], mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"] },
      transitionTimingFunction: { expo: "cubic-bezier(0.16, 1, 0.3, 1)" },
      borderRadius: { xl: "0.9rem", "2xl": "1.2rem" },
    },
  },
  plugins: [],
};
export default config;
