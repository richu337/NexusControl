import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "#0A0A0F",
          elevated: "#111118",
          card: "#16161F",
        },
        primary: {
          DEFAULT: "#00D4FF",
          50: "#E6F9FF",
          100: "#C2F1FF",
          200: "#8AE7FF",
          300: "#52DCFF",
          400: "#26D5FF",
          500: "#00D4FF",
          600: "#00A6CC",
          700: "#007A99",
        },
        secondary: {
          DEFAULT: "#4F46E5",
          50: "#EEF1FF",
          500: "#4F46E5",
          700: "#3730A3",
        },
        success: { DEFAULT: "#22C55E" },
        warning: { DEFAULT: "#F59E0B" },
        danger: { DEFAULT: "#EF4444" },
      },
      fontFamily: {
        display: ["'Chakra Petch'", "sans-serif"],
        body: ["'Manrope'", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px -6px rgba(0,212,255,0.45)",
        "glow-lg": "0 0 48px -8px rgba(0,212,255,0.5)",
        card: "0 8px 32px rgba(0,0,0,0.35)",
      },
      backgroundImage: {
        "grid-glow":
          "radial-gradient(1200px 600px at 20% -10%, rgba(0,212,255,0.10), transparent 60%), radial-gradient(900px 500px at 100% 0%, rgba(79,70,229,0.14), transparent 55%)",
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        float: "float 6s ease-in-out infinite",
        shimmer: "shimmer 1.8s infinite",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      backdropBlur: {
        xs: "2px",
      },
    },
  },
  plugins: [],
} satisfies Config;
