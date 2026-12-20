/**
 * The app frame's own line icons: the header's theme, Family profile and Settings buttons and the
 * phone's bottom bar. Drawn by hand before WILDSTROM adopted Lucide (design system §7); kept as they
 * are so the header looks the same. Each is decorative: its link or button carries the name.
 */
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true } as const;

export function SunIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" {...line}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </svg>
  );
}

export function StormIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" {...line}>
      <path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18z" />
      <path d="m11.5 13-1.5 3h3l-1.5 3" />
    </svg>
  );
}

export function FamilyIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5" />
      <circle cx="16.5" cy="7.5" r="2.6" />
      <path d="M16 12.6c2.6 0 4.5 1.5 5 4.4" />
    </svg>
  );
}

export function SettingsIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" {...line}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

/** The bottom bar's three icons, 26px. */
export const NAV_ICONS = {
  home: (
    <svg width="26" height="26" viewBox="0 0 24 24" {...line}>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v10h13V10" />
      <path d="M10 20v-5.5h4V20" />
    </svg>
  ),
  ventures: (
    <svg width="26" height="26" viewBox="0 0 24 24" {...line}>
      <rect x="3" y="7" width="18" height="13" rx="2.5" />
      <path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M8.5 7v13M15.5 7v13" />
    </svg>
  ),
  planner: (
    <svg width="26" height="26" viewBox="0 0 24 24" {...line}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
      <path d="M7.5 14h.01M12 14h.01M16.5 14h.01M7.5 17.5h.01M12 17.5h.01M16.5 17.5h.01" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  ),
} as const;
