/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        blush: '#F6DCE5',
        roseSoft: '#E8B8C8',
        dusty: '#C98FA5',
        cream: '#FFF9F5',
        ivory: '#FAF4ED',
        lavender: '#E9E1F5',
        sage: '#DDE8DA',
        cocoa: '#68545A',
        muted: '#A99AA0',
      },
      fontFamily: {
        serif: ['"Playfair Display"', '"Cormorant Garamond"', 'Georgia', 'serif'],
        editorial: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px -10px rgba(104, 84, 90, 0.10)',
        card: '0 6px 24px -6px rgba(201, 143, 165, 0.18)',
        polaroid: '0 12px 28px -8px rgba(104, 84, 90, 0.16), 0 2px 6px rgba(104, 84, 90, 0.06)',
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },
    },
  },
  plugins: [],
};
