const PATHS = {
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  home: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18",
  photo: "M4 5h16v14H4V5ZM4 16l5-5 4 4 2-2 5 5M15.5 9h.01",
  pin: "M12 21s7-6.5 7-11.5a7 7 0 1 0-14 0C5 14.5 12 21 12 21ZM12 9.5h.01",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5",
  streets: "M8 3 5 21M16 3l3 18M12 4v3M12 10.5v3M12 17v3",
  map: "M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4ZM9 4v13.5M15 6.5V20",
  passport: "M6 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6V3ZM12 7.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM10 17.5h4",
  album: "M4 4h7v9H4V4ZM13 4h7v5h-7V4ZM13 11h7v9h-7v-9ZM4 15h7v5H4v-5Z",
  more: "M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4",
  camera: "M4 7h4l2-2.5h4L16 7h4v12H4V7ZM12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
  locate: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM12 2.5V6M12 18v3.500M2.500 12H6M18 12h3.500",
  share: "M12 15V4M8 7.500 12 3.500l4 4M6 12v8h12v-8",
  slide: "M12 4v16M8.500 8.500 5 12l3.500 3.500M15.500 8.500 19 12l-3.500 3.500",
} as const;

export function Icon({ name, size = 22 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
