import { NAV_ICONS } from './headerIcons';

export interface NavLink {
  label: string;
  href: string;
  active: boolean;
  icon: keyof typeof NAV_ICONS;
  /** How many notices wait there. */
  count?: number;
}

/**
 * The app's three destinations. The header shows them as text links; on phones the same list is
 * the bottom bar, with an icon above each label.
 */
export function MainNav({ links, className, label, icons = false }: { links: NavLink[]; className: string; label?: string; icons?: boolean }) {
  return (
    <nav className={className} aria-label={label}>
      {links.map((link) => (
        <a key={link.label} href={link.href} className={link.active ? 'active' : ''}
          aria-label={link.count ? `${link.label}, ${link.count} waiting on you` : undefined}>
          {icons && NAV_ICONS[link.icon]}
          {link.label}
          {!!link.count && <span className="nav-count">{link.count > 9 ? '9+' : link.count}</span>}
        </a>
      ))}
    </nav>
  );
}
