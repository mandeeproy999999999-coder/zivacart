/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './context/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#880E4F',
          dark: '#6A0B3D',
          light: '#FCE4EC',
        },
        surface: {
          page: '#F1F3F6',
          card: '#FFFFFF',
          border: '#E0E0E0',
        },
        action: {
          primary: '#FB641B',
          primaryHover: '#E55A14',
          whatsapp: '#25D366',
          whatsappHover: '#1EBE5D',
        },
        discount: '#388E3C',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
