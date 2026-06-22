/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      fontFamily: {
        mono: ['"JetBrains Mono"', 'monospace'],
        sans: ['"Noto Sans SC"', 'sans-serif'],
      },
      colors: {
        terrain: {
          dark: '#0a0a1a',
          panel: '#0d1117',
          surface: '#1e1e2e',
          border: '#21262d',
          hover: '#2a2a3e',
          accent: '#00d2ff',
        },
      },
    },
  },
  plugins: [],
};
