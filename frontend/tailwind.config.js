/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/App.jsx', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        head: ['Manrope', 'Inter', 'sans-serif']
      },
      colors: {
        apollo: {
          purple: 'var(--color-primary, #7C3AED)',
          red: 'var(--red, #C22B3D)',
          accent: 'var(--color-accent, #8B5CF6)',
          sidebar: 'var(--color-sidebar-bg, #3B0F63)'
        }
      },
      boxShadow: {
        card: '0 1px 2px rgba(59, 15, 99, 0.06)',
        elevated: '0 6px 20px rgba(59, 15, 99, 0.08)'
      }
    }
  },
  plugins: []
};
