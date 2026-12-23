/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      colors: {
        felt: {
          center: '#114232',
          mid: '#0c3024',
          edge: '#061a14',
        },
        brass: {
          DEFAULT: '#e8b84b',
          soft: '#f5d47a',
          dim: '#a37d2b',
        },
        crimson: {
          DEFAULT: '#c81e32',
          bright: '#e62e45',
          dark: '#8f1322',
        },
        ivory: '#fcfbf7',
      },
    },
  },
  plugins: [],
};
