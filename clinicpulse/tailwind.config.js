/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#25D366',
          'green-dark': '#128C7E',
        },
        status: {
          pending: '#F59E0B',
          sent: '#10B981',
          waiting: '#6366F1',
          overdue: '#EF4444',
          cancelled: '#9CA3AF',
          rescheduled: '#3B82F6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
