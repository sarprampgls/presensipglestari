/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F7F5',
        surface: '#FFFFFF',
        line: '#DFE4E0',
        primary: {
          DEFAULT: '#0F4C3A',
          hover: '#0B382B',
          subtle: '#E8F0ED',
        },
        ink: '#141A17',
        muted: '#57635C',
        badge: {
          ok: { bg: '#E6F4EC', text: '#0F5132', border: '#B7DFC8' },
          late: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
          early: { bg: '#FFEDD5', text: '#9A3412', border: '#FDBA74' },
          info: { bg: '#E0F2FE', text: '#075985', border: '#BAE6FD' },
          sick: { bg: '#FCE7F3', text: '#9D174D', border: '#FBCFE8' },
          neutral: { bg: '#F1F3F2', text: '#3F4A44', border: '#D5DBD7' },
          danger: { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' },
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
