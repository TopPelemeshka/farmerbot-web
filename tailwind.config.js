/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          light: '#6ee7b7', // emerald-300
          DEFAULT: '#10b981', // emerald-500
          dark: '#047857', // emerald-700
        },
        secondary: {
          light: '#a7f3d0', // emerald-200
          DEFAULT: '#34d399', // emerald-400
          dark: '#065f46', // emerald-800
        }
      }
    },
  },
  plugins: [],
}