/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        base: '#0f172a',
        card: '#1e293b',
        elevated: '#273548',
        accent: '#f97316',
        'accent-soft': '#fb923c',
        border: '#334155',
        muted: '#94a3b8',
        success: '#22c55e',
        warning: '#eab308',
        danger: '#ef4444',
      },
    },
  },
  plugins: [],
};