// Tailwind loads its config through jiti, so requiring a .ts module works here.
const { colors } = require('./src/constants/colors.ts');

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Paths to every file that uses Nativewind classes.
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' lets NativeWind's web runtime follow the app's color scheme instead of
  // throwing when the <html> class changes ('media' mode forbids manual changes).
  darkMode: 'class',
  theme: {
    extend: {
      colors,
      fontFamily: {
        tajawal: ['Tajawal_400Regular'],
        'tajawal-medium': ['Tajawal_500Medium'],
        'tajawal-bold': ['Tajawal_700Bold'],
        'tajawal-extrabold': ['Tajawal_800ExtraBold'],
      },
    },
  },
  plugins: [],
};
