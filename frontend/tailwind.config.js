/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2f9',
          100: '#d8e1f0',
          200: '#b5c6e3',
          300: '#84a0cf',
          400: '#5376b5',
          500: '#35589a',
          600: '#27447e',
          700: '#1f3666',
          800: '#16284d',
          900: '#0f1d38',
          950: '#091224',
        },
      },
    },
  },
  plugins: [],
}
