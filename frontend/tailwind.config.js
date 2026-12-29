/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F7F6F2',
        charcoal: '#252820',
        emeraldAccent: '#267A58',
        mutedOrange: '#E58B54',
        softLime: '#DDE9C9',
        warmBorder: '#E6E4DC',
        mutedOlive: '#77786F',
        darkBg: '#20251F',
        darkSurface: '#292F28',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(37, 40, 32, 0.05), 0 4px 12px rgba(37, 40, 32, 0.03)',
      },
    },
  },
  plugins: [],
};
