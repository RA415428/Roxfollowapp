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
          50: 'rgb(var(--rf-pink-50) / <alpha-value>)', 100: 'rgb(var(--rf-pink-100) / <alpha-value>)', 200: 'rgb(var(--rf-pink-200) / <alpha-value>)',
          300: 'rgb(var(--rf-pink-300) / <alpha-value>)', 400: 'rgb(var(--rf-pink-400) / <alpha-value>)', 500: 'rgb(var(--rf-pink-500) / <alpha-value>)',
          600: 'rgb(var(--rf-pink-600) / <alpha-value>)', 700: 'rgb(var(--rf-pink-700) / <alpha-value>)', 800: 'rgb(var(--rf-pink-800) / <alpha-value>)',
          900: 'rgb(var(--rf-pink-900) / <alpha-value>)', 950: 'rgb(var(--rf-pink-950) / <alpha-value>)',
        },
        fuchsia: {
          50: 'rgb(var(--rf-pink-50) / <alpha-value>)', 100: 'rgb(var(--rf-pink-100) / <alpha-value>)', 200: 'rgb(var(--rf-pink-200) / <alpha-value>)',
          300: 'rgb(var(--rf-pink-300) / <alpha-value>)', 400: 'rgb(var(--rf-pink-400) / <alpha-value>)', 500: 'rgb(var(--rf-pink-500) / <alpha-value>)',
          600: 'rgb(var(--rf-pink-600) / <alpha-value>)', 700: 'rgb(var(--rf-pink-700) / <alpha-value>)', 800: 'rgb(var(--rf-pink-800) / <alpha-value>)',
          900: 'rgb(var(--rf-pink-900) / <alpha-value>)', 950: 'rgb(var(--rf-pink-950) / <alpha-value>)',
        },
        rose: {
          50: 'rgb(var(--rf-rose-50) / <alpha-value>)', 100: 'rgb(var(--rf-rose-100) / <alpha-value>)', 200: 'rgb(var(--rf-rose-200) / <alpha-value>)',
          300: 'rgb(var(--rf-rose-300) / <alpha-value>)', 400: 'rgb(var(--rf-rose-400) / <alpha-value>)', 500: 'rgb(var(--rf-rose-500) / <alpha-value>)',
          600: 'rgb(var(--rf-rose-600) / <alpha-value>)', 700: 'rgb(var(--rf-rose-700) / <alpha-value>)', 800: 'rgb(var(--rf-rose-800) / <alpha-value>)',
          900: 'rgb(var(--rf-rose-900) / <alpha-value>)', 950: 'rgb(var(--rf-rose-950) / <alpha-value>)',
        },
        purple: {
          50: 'rgb(var(--rf-purple-50) / <alpha-value>)', 100: 'rgb(var(--rf-purple-100) / <alpha-value>)', 200: 'rgb(var(--rf-purple-200) / <alpha-value>)',
          300: 'rgb(var(--rf-purple-300) / <alpha-value>)', 400: 'rgb(var(--rf-purple-400) / <alpha-value>)', 500: 'rgb(var(--rf-purple-500) / <alpha-value>)',
          600: 'rgb(var(--rf-purple-600) / <alpha-value>)', 700: 'rgb(var(--rf-purple-700) / <alpha-value>)', 800: 'rgb(var(--rf-purple-800) / <alpha-value>)',
          900: 'rgb(var(--rf-purple-900) / <alpha-value>)', 950: 'rgb(var(--rf-purple-950) / <alpha-value>)',
        },
        violet: {
          50: 'rgb(var(--rf-purple-50) / <alpha-value>)', 100: 'rgb(var(--rf-purple-100) / <alpha-value>)', 200: 'rgb(var(--rf-purple-200) / <alpha-value>)',
          300: 'rgb(var(--rf-purple-300) / <alpha-value>)', 400: 'rgb(var(--rf-purple-400) / <alpha-value>)', 500: 'rgb(var(--rf-purple-500) / <alpha-value>)',
          600: 'rgb(var(--rf-purple-600) / <alpha-value>)', 700: 'rgb(var(--rf-purple-700) / <alpha-value>)', 800: 'rgb(var(--rf-purple-800) / <alpha-value>)',
          900: 'rgb(var(--rf-purple-900) / <alpha-value>)', 950: 'rgb(var(--rf-purple-950) / <alpha-value>)',
        },
        indigo: {
          50: 'rgb(var(--rf-indigo-50) / <alpha-value>)', 100: 'rgb(var(--rf-indigo-100) / <alpha-value>)', 200: 'rgb(var(--rf-indigo-200) / <alpha-value>)',
          300: 'rgb(var(--rf-indigo-300) / <alpha-value>)', 400: 'rgb(var(--rf-indigo-400) / <alpha-value>)', 500: 'rgb(var(--rf-indigo-500) / <alpha-value>)',
          600: 'rgb(var(--rf-indigo-600) / <alpha-value>)', 700: 'rgb(var(--rf-indigo-700) / <alpha-value>)', 800: 'rgb(var(--rf-indigo-800) / <alpha-value>)',
          900: 'rgb(var(--rf-indigo-900) / <alpha-value>)', 950: 'rgb(var(--rf-indigo-950) / <alpha-value>)',
        },
      }
    },
  },
  plugins: [],
}
