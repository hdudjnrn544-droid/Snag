const PATHS = {
  dashboard: 'M4 4h6.5v6.5H4zM13.5 4H20v4h-6.5zM13.5 10.5H20V20h-6.5zM4 13h6.5v7H4z',
  plus: 'M12 5v14M5 12h14',
  history: 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3.5 4.5v5h5|M12 8v4.5l3 1.8',
  reports: 'M5 20v-6M11 20V7M17 20v-9M3 20h18',
  settings: 'M5 20v-6M5 10V4M12 20v-9M12 7V4M19 20v-4M19 12V4|M3 14h4M10 11h4M17 16h4',
  support: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z|M9.6 9.2a2.5 2.5 0 1 1 3.6 2.3c-.7.4-1.2 1-1.2 1.8v.2|M12 17h.01',
  spark: 'M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  download: 'M12 3v12M8 11l4 4 4-4M4 19h16',
  external: 'M14 4h6v6M20 4l-8.5 8.5|M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  check: 'M4.5 12.5l5 5L19.5 7',
  alert: 'M12 9.5v4.5M12 17.5h.01|M10.3 4.4 2.7 18a1.5 1.5 0 0 0 1.3 2.2h16a1.5 1.5 0 0 0 1.3-2.2L13.7 4.4a1.5 1.5 0 0 0-2.6 0Z',
  trash: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13',
  refresh: 'M20 12a8 8 0 1 1-2.4-5.7M20 4.5v5h-5',
  arrow: 'M4.5 12h14M13 6l6 6-6 6',
  arrowLeft: 'M19 12H5M11 18l-6-6 6-6',
  file: 'M14 3.5v5h5|M14 3.5H7a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V8.5z',
  link: 'M10.5 13.5a4.5 4.5 0 0 0 6.4 0l2-2a4.5 4.5 0 0 0-6.4-6.4l-1 1|M13.5 10.5a4.5 4.5 0 0 0-6.4 0l-2 2a4.5 4.5 0 0 0 6.4 6.4l1-1',
  image: 'M4 5h16v14H4zM4 15.5l4.5-4.5 4 4 3-3L20 16',
  code: 'M9.5 8 5.5 12l4 4M14.5 8l4 4-4 4',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z|M12 7.5V12l3 1.8',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4.2-4.2',
  shield: 'M12 3.5l8 3v5.7c0 4.9-3.4 7.9-8 8.8-4.6-.9-8-3.9-8-8.8V6.5z',
  key: 'M15.5 8.5a3.5 3.5 0 1 1-3.2 4.9L10 15.5H8v2H5v-3l6.4-6.4a3.5 3.5 0 0 1 4.1-2.6Z',
  layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
  chevron: 'M9 6l6 6-6 6',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z|M3.5 9.5h17M3.5 14.5h17|M12 3c2.5 2.4 3.8 5.5 3.8 9s-1.3 6.6-3.8 9c-2.5-2.4-3.8-5.5-3.8-9S9.5 5.4 12 3Z',
};

export default function Icon({ name, className = 'h-4 w-4', strokeWidth = 1.6 }) {
  const d = PATHS[name] || PATHS.dashboard;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {d.split('|').map((segment, i) => (
        <path key={i} d={segment} />
      ))}
    </svg>
  );
}
