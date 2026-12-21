import type { AtlasData } from './domain/types';
import { useCloud, useStoreActions, useSync, useVentures } from './state/store';
import { downloadJson } from './storage/local';
import { Banner } from './ui/common';
import { NewTrip } from './ui/NewTrip';
import { PrintView } from './ui/PrintView';
import { ProfilePage } from './ui/ProfilePage';
import { href, useRoute, type Route } from './ui/router';
import { SettingsPage } from './ui/SettingsPage';
import { SignInScreen } from './ui/SignIn';
import { InvitePage } from './ui/InvitePage';
import { AllTrips, TripList } from './ui/TripList';
import { TripView } from './ui/TripView';
import { useThemePref } from './ui/theme';
import { MainNav, type NavLink } from './ui/MainNav';
import { FamilyIcon, SettingsIcon, StormIcon, SunIcon } from './ui/headerIcons';

export function App() {
  const route = useRoute();
  const isPrint = route.page === 'print';
  const [, setTheme, effectiveTheme] = useThemePref();

  // The log in or sign up screen is a focused page of its own, without the app's header (PRD v0.40).
  if (route.page === 'login') return <SignInScreen next={route.next} />;
  if (route.page === 'invite') return <InvitePage token={route.token} />;

  return (
    <>
      {!isPrint && (
        <header className="app-header no-print">
          <a className="logo" href={href({ page: 'trips' })} aria-label="ORIVOIR home">
            <span className="logo-copy">
              <span className="logo-word">
                ORI<span className="logo-v">V</span>OIR
              </span>
              <span className="logo-sub">Adventure planner</span>
            </span>
          </a>
          <AppNav route={route} className="app-nav" />
          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTheme(effectiveTheme === 'storm' ? 'daylight' : 'storm')}
              aria-label={effectiveTheme === 'storm' ? 'Switch to Daylight' : 'Switch to Storm'}
              title={effectiveTheme === 'storm' ? 'Daylight' : 'Storm'}
            >
              {effectiveTheme === 'storm' ? <SunIcon /> : <StormIcon />}
            </button>
            <a className="icon-btn" href={href({ page: 'profile' })} aria-label="Family profile" title="Family profile">
              <FamilyIcon />
            </a>
            <a className="icon-btn" href={href({ page: 'settings' })} aria-label="Settings" title="Settings">
              <SettingsIcon />
            </a>
          </div>
        </header>
      )}

      <AppBanners route={route} />

      {route.page === 'trips' && <TripList />}
      {route.page === 'all' && <AllTrips />}
      {route.page === 'new' && <NewTrip />}
      {route.page === 'profile' && <ProfilePage />}
      {route.page === 'settings' && <SettingsPage />}
      {route.page === 'trip' && <TripView key={route.id} id={route.id} tab={route.tab} />}
      {route.page === 'print' && <PrintView id={route.id} />}
      {route.page === 'notFound' && (
        <div className="page narrow">
          <h1>Page not found</h1>
          <a href={href({ page: 'trips' })}>Back to Ventures</a>
        </div>
      )}
      {!isPrint && (
        <footer className="app-footer no-print">
          <div className="footer-inner">
            <p className="footer-tag">Orivoir was engineered with love for family and friends.</p>
          </div>
        </footer>
      )}
      {!isPrint && (
        <AppNav route={route} className="bottom-nav no-print" label="Main" icons />
      )}
    </>
  );
}

/**
 * The app's three destinations, drawn as the header's text links and the phone's bottom bar. Its
 * own component so that editing a Venture redraws only these links, not the whole app.
 */
function AppNav({ route, className, label, icons }: { route: Route; className: string; label?: string; icons?: boolean }) {
  const { data } = useVentures();
  // Stay with the active Venture even if a different one was edited more recently.
  const latest = [...data.trips].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const current = route.page === 'trip' ? route.id : latest?.id;
  const plannerHref = current ? href({ page: 'trip', id: current, tab: 'plan' }) : href({ page: 'new' });
  const links: NavLink[] = [
    { label: 'Home', href: href({ page: 'trips' }), active: route.page === 'trips', icon: 'home' },
    { label: 'Ventures', href: href({ page: 'all' }), active: route.page === 'all', icon: 'ventures' },
    { label: 'Planner', href: plannerHref, active: route.page === 'trip' || route.page === 'new', icon: 'planner' },
  ];
  return <MainNav className={className} label={label} links={links} icons={icons} />;
}

/** Load, save, account and Gist problems, shown above every page. */
function AppBanners({ route }: { route: Route }) {
  const isPrint = route.page === 'print';
  const { loadError, saveError, sync } = useSync();
  const { cloud } = useCloud();
  const { resetCorruptLocal, refreshCloud } = useStoreActions();
  return (
    <div className="banners no-print">
      {loadError && (
        <Banner tone="error">
          <p>
            <strong>Saved data in this browser couldn't be read.</strong> {loadError.error} Nothing has been overwritten.
          </p>
          <div className="actions">
            <button type="button" className="btn btn-small" onClick={() => downloadJson({ raw: loadError!.raw }, 'orivoir-unreadable-data.json')}>
              Download the unreadable data
            </button>
            <button
              type="button"
              className="btn btn-small danger"
              onClick={() => confirm('Discard the unreadable data in this browser and start fresh?') && resetCorruptLocal()}
            >
              Discard and start fresh
            </button>
          </div>
        </Banner>
      )}
      {saveError && <Banner tone="error">{saveError}</Banner>}
      {cloud.mode === 'invalid' && <Banner tone="error">{cloud.message} Ventures are saved in this browser only.</Banner>}
      {cloud.mode === 'on' && cloud.error && !isPrint && (
        <Banner tone="error">
          <p>{cloud.error}</p>
          <div className="actions">
            <button type="button" className="btn btn-small" onClick={() => void refreshCloud()}>
              Try again
            </button>
          </div>
        </Banner>
      )}
      {sync.state === 'error' && route.page !== 'settings' && !isPrint && (
        <Banner tone="error">
          {sync.message} <a href={href({ page: 'settings' })}>Open settings</a>
        </Banner>
      )}
      {sync.state === 'conflict' && <ConflictBanner remote={sync.remote} />}
    </div>
  );
}

/** The Gist and this browser both changed (two-way sync only). Reads this browser's Ventures, so it's drawn only while there's a conflict. */
function ConflictBanner({ remote }: { remote: AtlasData }) {
  const { localData } = useVentures();
  const { resolveConflict } = useStoreActions();
  return (
    <Banner tone="warn">
      <p>
        <strong>Your Ventures changed on another device and here.</strong> This device: {localData.trips.length} Ventures, last edited{' '}
        {new Date(localData.updatedAt).toLocaleString()}. Gist: {remote.trips.length} Ventures, last edited{' '}
        {new Date(remote.updatedAt).toLocaleString()}.
      </p>
      <div className="actions">
        <button type="button" className="btn btn-small" onClick={() => void resolveConflict('remote')}>
          Use the Gist version
        </button>
        <button type="button" className="btn btn-small" onClick={() => void resolveConflict('local')}>
          Keep this device's version
        </button>
        <button type="button" className="btn btn-small btn-ghost" onClick={() => downloadJson(localData, 'orivoir-this-device.json')}>
          Download this device's copy first
        </button>
      </div>
    </Banner>
  );
}
