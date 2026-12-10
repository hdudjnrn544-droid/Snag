/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#08090C',
        'ink-2': '#0C0E13',
        panel: '#111319',
        'panel-2': '#171A22',
        line: '#242833',
        chalk: '#E9EBEF',
        mute: '#8A93A3',
        lime: '#C8FA4B',
        violet: '#A78BFA',
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(200,250,75,0.25), 0 12px 40px -12px rgba(200,250,75,0.25)',
      },
    },
  },
  plugins: [],
};
