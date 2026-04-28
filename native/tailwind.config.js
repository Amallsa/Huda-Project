/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        haram: {
          green: '#1B4D3E',
          'green-light': '#2D7A62',
          gold: '#C9A227',
          'gold-light': '#E5C76B',
          cream: '#F5F0E8',
          black: '#1A1A1A',
          marble: '#F8F6F0',
        },
      },
    },
  },
  plugins: [],
};
