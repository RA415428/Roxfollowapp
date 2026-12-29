/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        instagram: {
          pink: '#E1306C',
          purple: '#833AB4',
          orange: '#F56040',
          yellow: '#FCAF45',
          gold: '#FFD700',
        },
        dark: {
          bg: '#0F172A',
          card: '#1E293B',
          border: '#334155'
        },
        // --- Gold Premium theme remap (fix28) ---
        // Repaints every existing pink/rose/fuchsia/purple/violet/indigo
        // utility class app-wide to a warm gold/bronze palette, with no
        // changes to any component markup or layout.
        pink: {
          50: '#fdf8ec', 100: '#faebc0', 200: '#f3d885', 300: '#edc35a',
          400: '#e6ad3f', 500: '#c4860f', 600: '#a66f0c', 700: '#855a0a',
          800: '#614209', 900: '#3d2a07', 950: '#211704',
        },
        fuchsia: {
          50: '#fdf8ec', 100: '#faebc0', 200: '#f3d885', 300: '#edc35a',
          400: '#e6ad3f', 500: '#c4860f', 600: '#a66f0c', 700: '#855a0a',
          800: '#614209', 900: '#3d2a07', 950: '#211704',
        },
        rose: {
          50: '#fdf6ec', 100: '#faeac7', 200: '#f2cf8d', 300: '#e6b05f',
          400: '#d6923f', 500: '#b8761f', 600: '#9c6417', 700: '#7a4f14',
          800: '#59390e', 900: '#392408', 950: '#1f1304',
        },
        purple: {
          50: '#f8f1e6', 100: '#ecddbd', 200: '#d9bc85', 300: '#c49a5a',
          400: '#ad7d3f', 500: '#8f611f', 600: '#754e18', 700: '#583a12',
          800: '#3d280c', 900: '#251807', 950: '#140d04',
        },
        violet: {
          50: '#f8f1e6', 100: '#ecddbd', 200: '#d9bc85', 300: '#c49a5a',
          400: '#ad7d3f', 500: '#8f611f', 600: '#754e18', 700: '#583a12',
          800: '#3d280c', 900: '#251807', 950: '#140d04',
        },
        indigo: {
          50: '#f6f0e8', 100: '#e6d6bd', 200: '#cbab7c', 300: '#ad8657',
          400: '#8f6a3f', 500: '#6b4e28', 600: '#533c1c', 700: '#3c2a13',
          800: '#28190b', 900: '#171006', 950: '#0c0804',
        },
      }
    },
  },
  plugins: [],
}
