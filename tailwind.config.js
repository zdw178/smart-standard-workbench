/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"PingFang SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
        serif: ['"Georgia"', '"Songti SC"', '"Noto Serif SC"', 'serif'],
        mono: ['"JetBrains Mono"', '"Cascadia Code"', 'monospace'],
      },
      colors: {
        /* 06 海岸编辑部主色系：#1A3E65 (深海奶源蓝) / #F0D393 (麦穗暖金) / #FFFBEE (鲜奶象牙白) */
        coast: {
          50: '#eef4fa',
          100: '#dce7f3',
          200: '#b8cfe6',
          300: '#8fb1d4',
          400: '#5c88b8',
          500: '#356496',
          600: '#244f7d',
          700: '#1a3e65',
          800: '#143150',
          900: '#0f263f',
          950: '#0a1b2e',
        },
        ivory: {
          50: '#fffdf7',
          100: '#fffbee',
          200: '#f5eed8',
          300: '#e6dcc0',
          400: '#d4c6a1',
        },
        sand: {
          50: '#fdf9ec',
          100: '#faf0d2',
          200: '#f5e1ae',
          300: '#f0d393',
          400: '#e2ba62',
          500: '#c89530',
          600: '#a3731b',
          700: '#7f5713',
        },
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(26, 62, 101, 0.06), 0 1px 2px -1px rgba(26, 62, 101, 0.04)',
        elevated: '0 16px 40px -10px rgba(15, 38, 63, 0.16), 0 4px 14px -4px rgba(15, 38, 63, 0.07)',
      },
    },
  },
  plugins: [],
};
