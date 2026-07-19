/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#0A0A0C',
          card: '#121316',
          hover: '#191B20',
          light: '#1F2128',
        },
        cream: {
          DEFAULT: '#F4F4F6',
          muted: '#A1A1AA',
          dark: '#71717A',
        },
        volt: {
          DEFAULT: '#C5FF44',
          hover: '#D4FF70',
          dark: '#9AC91C',
        },
        vermilion: {
          DEFAULT: '#FF5D38',
          hover: '#FF7B5C',
          dark: '#E04420',
        },
        gray: {
          matte: '#1D1E22',
          medium: '#3E4048',
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        display: ['"Space Grotesk"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      animation: {
        'ticket-print': 'ticketPrint 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'slide-up': 'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
      keyframes: {
        ticketPrint: {
          '0%': { transform: 'translateY(-10%) scaleY(0.8)', opacity: '0' },
          '100%': { transform: 'translateY(0) scaleY(1)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        }
      }
    },
  },
  plugins: [],
}
