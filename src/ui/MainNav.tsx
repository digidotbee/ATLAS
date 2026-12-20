import { NAV_ICONS } from './headerIcons';

export interface NavLink {
  label: string;
  href: string;
  active: boolean;
  icon: keyof typeof NAV_ICONS;
}

/**
 * The app's three destinations. The header shows them as text links; on phones the same list is
 * the bottom bar, with an icon above each label.
 */
export function MainNav({ links, className, label, icons = false }: { links: NavLink[]; className: string; label?: string; icons?: boolean }) {
  return (
    <nav className={className} aria-label={label}>
      {links.map((link) => (
        <a key={link.label} href={link.href} className={link.active ? 'active' : ''}>
          {icons && NAV_ICONS[link.icon]}
          {link.label}
        </a>
      ))}
    </nav>
  );
}
