/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ep: {
          bg: '#080B14',
          surface: '#101625',
          card: '#151D30',
          elevated: '#1B253D',
          border: 'rgba(148, 163, 184, 0.14)',
          accent: '#5865F2',
          violet: '#9B6DFF',
          success: '#22C55E',
          warning: '#F59E0B',
          error: '#EF4444',
          text: '#F8FAFC',
          muted: '#94A3B8',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'glow-blue': '0 0 40px -10px rgba(88, 101, 242, 0.35)',
        'glow-violet': '0 0 40px -10px rgba(155, 109, 255, 0.3)',
        'card-subtle': '0 8px 30px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
};
