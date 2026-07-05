import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Restrained, dark-capable palette. Amber = solar accent, used sparingly.
        ink: {
          950: "#0a0f14",
          900: "#0f1720",
          850: "#141e29",
          800: "#1a2633",
          700: "#243447",
          600: "#33465c",
          500: "#4d6377",
          400: "#71889c",
          300: "#9db0c0",
          200: "#c6d3de",
          100: "#e6edf3",
          50: "#f4f8fb",
        },
        solar: {
          600: "#c77e1a",
          500: "#e09526",
          400: "#f0ae45",
          300: "#f6c76e",
        },
        good: "#3da06b",
        warn: "#d9a13b",
        bad: "#cf5a4e",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
