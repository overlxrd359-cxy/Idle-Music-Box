/**
 * Subtle Nordic Holly Leaves, Crimson Berries & Mini Golden Bell corner accent
 * for Hero cards in HomeView and QqHomeView. Strictly pointer-events-none.
 */
export function HolidayCornerAccent() {
  return (
    <div
      aria-hidden="true"
      className="xmas-sway pointer-events-none absolute top-2.5 right-3 z-10 opacity-85"
    >
      <svg
        viewBox="0 0 46 38"
        className="h-9 w-11 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
        fill="none"
      >
        {/* Pine & Holly leaves */}
        <path
          d="M24 12 C16 6, 8 7, 4 14 C10 14, 14 18, 22 16 Z"
          fill="#0f766e"
          stroke="#5eead4"
          strokeWidth="0.7"
          strokeOpacity="0.5"
        />
        <path
          d="M25 13 C33 6, 40 9, 43 16 C37 15, 33 19, 26 16 Z"
          fill="#115e59"
          stroke="#34d399"
          strokeWidth="0.7"
          strokeOpacity="0.5"
        />
        {/* Golden mini bell */}
        <path
          d="M20 16 C20 13, 28 13, 28 16 L30.5 26 C31 28, 29.5 29.5, 27.5 29.5 H20.5 C18.5 29.5, 17 28, 17.5 26 Z"
          fill="#fbbf24"
        />
        <path
          d="M21.5 16.5 L20 25.5"
          stroke="#fef3c7"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.7"
        />
        <circle cx="24" cy="30.8" r="2.1" fill="#f59e0b" />
        {/* Three crimson berries */}
        <circle cx="24" cy="12.5" r="2.6" fill="#f43f5e" />
        <circle cx="20.6" cy="14.5" r="2.2" fill="#e11d48" />
        <circle cx="27.4" cy="14.5" r="2.2" fill="#e11d48" />
        <circle cx="23.2" cy="11.7" r="0.7" fill="#ffe4e6" />
      </svg>
    </div>
  );
}
