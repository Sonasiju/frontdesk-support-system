/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f5ff',
          100: '#e0ebff',
          200: '#c7d9fe',
          300: '#a3c0fd',
          400: '#759dfa',
          500: '#4e77f5',
          600: '#2d53ea',
          700: '#1d3ed4',
          800: '#1c34ab',
          900: '#1b3086',
          950: '#0f1b4c',
        },
      },
    },
  },
  plugins: [],
}
