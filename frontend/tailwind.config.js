/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#101A33', soft: '#3D4763', muted: '#66708A' },
        night: { DEFAULT: '#0F1A38', raised: '#1B2850', text: '#AEB9D6' },
        canvas: '#F3F5FA',
        line: '#E1E6F0',
        brand: { DEFAULT: '#2F4BD8', dark: '#2339B0', tint: '#EBEEFD' },
        marker: '#FFE45C',
        urgent: { DEFAULT: '#CC2544', tint: '#FDECEF' },
        important: { DEFAULT: '#975A00', tint: '#FFF2D6' },
        done: { DEFAULT: '#137A55', tint: '#E3F5EE' },
      },
      fontFamily: {
        sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"Instrument Sans"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
