/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        navy: {
          DEFAULT: '#163A5F',
          dark: '#102C49',
          light: '#1E4C7A',
        },
        teal: {
          DEFAULT: '#187F83',
          dark: '#13666A',
          soft: '#EBF6F6',
        },
        surface: '#FFFFFF',
        canvas: '#F4F7FA',
        ink: '#182B3A',
        muted: '#718096',
        line: '#E2E8F0',
        clinicalSuccess: '#16845B',
        clinicalWarning: '#C58A2A',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(22, 58, 95, 0.05), 0 1px 3px 0 rgba(22, 58, 95, 0.04)',
      },
    },
  },
  plugins: [],
};
