/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        // Superficies de la app (slate frío con tinte azulado)
        ink: {
          950: "#070b16",
          900: "#0b1020",
          850: "#0f1528",
          800: "#141b32",
          700: "#1d2745",
          600: "#2a375f",
        },
        brand: {
          50: "#eef2ff",
          200: "#c7d2fe",
          300: "#a5b4fc",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
        },
        accent: {
          400: "#c084fc",
          500: "#a855f7",
        },
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "scale(.96)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "bounce-dot": {
          "0%, 80%, 100%": { transform: "translateY(0)", opacity: ".35" },
          "40%": { transform: "translateY(-4px)", opacity: "1" },
        },
        "gradient-pan": {
          "0%, 100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
      },
      animation: {
        "fade-up": "fade-up .35s cubic-bezier(.21,1.02,.73,1) both",
        "fade-in": "fade-in .4s ease-out both",
        "scale-in": "scale-in .25s ease-out both",
        "bounce-dot": "bounce-dot 1.4s infinite ease-in-out",
        "gradient-pan": "gradient-pan 8s ease infinite",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(99,102,241,.35), 0 12px 40px -12px rgba(99,102,241,.55)",
        "glow-sm": "0 8px 24px -10px rgba(99,102,241,.5)",
        card: "0 1px 0 0 rgba(255,255,255,.04) inset, 0 18px 50px -20px rgba(0,0,0,.6)",
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)",
      },
    },
  },
  plugins: [],
};
