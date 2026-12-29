/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        fintech: {
          canvas: '#F1F5F9', // Balanced, soft slate-grey canvas (no glare, no black)
          surface: '#FFFFFF', // Clean surface card
          border: '#E2E8F0', // Crisp subtle border
          text: '#0F172A', // Deep slate primary text
          muted: '#64748B', // Balanced secondary text
        },
        navy: {
          950: '#070D1B',
          900: '#0F1D38',
          850: '#142548',
          800: '#1B315B',
          700: '#234175',
          600: '#2C5292',
        },
        finblue: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
        finemerald: {
          50: '#ECFDF5',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
        },
        finrose: {
          50: '#FFF1F2',
          500: '#F43F5E',
          600: '#E11D48',
          700: '#BE123C',
        }
      },
      boxShadow: {
        'card-subtle': '0 2px 8px -2px rgba(15, 23, 42, 0.06), 0 1px 3px -1px rgba(15, 23, 42, 0.04)',
        'dock-standard': '0 16px 36px -8px rgba(15, 23, 42, 0.12), 0 4px 12px -2px rgba(15, 23, 42, 0.06)',
      },
      fontFamily: {
        sans: ['Poppins', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        poppins: ['Poppins', 'system-ui', 'sans-serif'],
        mono: ['Poppins', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
