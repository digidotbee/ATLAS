import { lazy, Suspense, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { AtlasData } from './domain/types';
import { useCloud, useStoreActions, useSync, useVentures } from './state/store';
import { downloadJson } from './storage/local';
import { Banner } from './ui/common';
import { href, parsePath, stripBase, useRoute, type Route } from './ui/router';
import { noticeCount, NoticesProvider, useNotices } from './ui/Notices';
import { MainNav, type NavLink } from './ui/MainNav';
import { Masthead, Wordmark } from './ui/Masthead';
import { legalReady } from './ui/legal';
import { SettingsIcon } from './ui/headerIcons';
import { AccountDeleted } from './ui/AccountDeleted';

// Routes load on demand (refactor audit #7): the shell above is all a group link or the log in
// screen shares with the planner, so /invite/… downloads only the invitation page's own code.
const loadPlanner = () => import('./plannerPages');
const TripList = lazy(() => loadPlanner().then((m) => ({ default: m.TripList })));
const AllTrips = lazy(() => loadPlanner().then((m) => ({ default: m.AllTrips })));
const NewTrip = lazy(() => loadPlanner().then((m) => ({ default: m.NewTrip })));
const ProfilePage = lazy(() => loadPlanner().then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => loadPlanner().then((m) => ({ default: m.SettingsPage })));
const TripView = lazy(() => loadPlanner().then((m) => ({ default: m.TripView })));
const HeaderShare = lazy(() => loadPlanner().then((m) => ({ default: m.HeaderShare })));
const PrintView = lazy(() => loadPlanner().then((m) => ({ default: m.PrintView })));
const SignInScreen = lazy(() => import('./ui/SignIn').then((m) => ({ default: m.SignInScreen })));
const LegalPage = lazy(() => import('./ui/LegalPage').then((m) => ({ default: m.LegalPage })));
const InvitePage = lazy(() => import('./ui/InvitePage').then((m) => ({ default: m.InvitePage })));

// Opening the planner itself starts its download straight away, alongside the shell.
const firstPath = stripBase(window.location.pathname);
const firstPage = firstPath === null ? 'notFound' : parsePath(firstPath).page;
if (firstPage !== 'invite' && firstPage !== 'login' && firstPage !== 'privacy' && firstPage !== 'terms') void loadPlanner();

// The site serves these two pages with their text already in them (vite.config.ts): keep it on screen while the page loads.
const servedLegal = document.querySelector('main.legal-page')?.innerHTML;

export function App() {
  const route = useRoute();
  const legal = route.page === 'privacy' || route.page === 'terms' ? route.page : null;
  const isPrint = route.page === 'print';
  const home = route.page === 'trips';
  const board = route.page === 'trip' && (route.tab === 'plan' || route.tab === 'setup');
  const settings = (
    <a className="icon-btn" href={href({ page: 'settings' })} aria-label="Settings" title="Settings">
      <SettingsIcon />
    </a>
  );
  // Stopping the masthead lasts until the page is reloaded, on every visit to Home.
  const [paused, setPaused] = useState(false);

  const { cloud } = useCloud();
  const { dismissDeleted } = useStoreActions();
  if (cloud.mode === 'on' && cloud.deleted) return <AccountDeleted state={cloud.deleted} onHome={dismissDeleted} />;

  // The log in or sign up screen is a focused page of its own, without the app's header (PRD v0.40).
  if (route.page === 'login') {
    return (
      <Suspense fallback={null}>
        <SignInScreen next={route.next} />
      </Suspense>
    );
  }
  if (route.page === 'invite') {
    return (
      <Suspense fallback={null}>
        <InvitePage token={route.token} />
      </Suspense>
    );
  }

  return (
    <NoticesProvider at={JSON.stringify(route)}>
      {!isPrint && (
        <>
        {home && <Masthead paused={paused} onToggle={() => setPaused((p) => !p)} />}
        {board && (
          <div className="signin-head board-brand no-print">
            <a className="signin-wordmark" href={href({ page: 'trips' })} aria-label="ifcancan home">
              <Wordmark />
              <span className="signin-sub">Adventure planner</span>
            </a>
          </div>
        )}
        <header className={`app-header no-print${home || board ? ' cover-header' : ''}${board ? ' board-heading' : ''}`}>
          {home ? <>
            <span className="cover-volume">Vol. {__APP_VERSION__.split('.')[1]}</span>
            <span className="cover-label">Adventure planner</span>
          </> : board ? (
            <a className="cover-volume" href={href({ page: 'all' })}><ChevronLeft size={13} aria-hidden />All Ventures</a>
          ) : (
            <a className="logo" href={href({ page: 'trips' })} aria-label="ifcancan home"><Wordmark /></a>
          )}
          <div className="header-actions">
            <AppNav route={route} className="app-nav" />
            {route.page === 'trip' && !board && <Suspense fallback={null}><HeaderShare key={route.id} id={route.id} /></Suspense>}
            {settings}
          </div>
        </header>
        </>
      )}

      <AppBanners route={route} />

      <Suspense fallback={legal && servedLegal ? <main className="page narrow legal-page" dangerouslySetInnerHTML={{ __html: servedLegal }} /> : <div className="page" aria-busy="true" />}>
        {route.page === 'trips' && <TripList />}
        {route.page === 'all' && <AllTrips />}
        {route.page === 'new' && <NewTrip />}
        {route.page === 'profile' && <ProfilePage />}
        {route.page === 'settings' && <SettingsPage />}
        {route.page === 'trip' && <TripView key={route.id} id={route.id} tab={route.tab} />}
        {route.page === 'print' && <PrintView id={route.id} />}
        {legal && legalReady && <LegalPage key={legal} name={legal} />}
      </Suspense>
      {(route.page === 'notFound' || (legal && !legalReady)) && (
        <div className="page narrow">
          <h1>Page not found</h1>
          <a className="btn" href={href({ page: 'trips' })}>Back to Home</a>
        </div>
      )}
      {!isPrint && (
        <footer className="app-footer no-print">
          <div className="footer-inner">
            <p className="footer-tag">The ifcancan app was built with aloha for friends and fam.</p>
            {legalReady && <p className="footer-tag footer-legal"><a href={href({ page: 'privacy' })}>Privacy Policy</a><a href={href({ page: 'terms' })}>Terms</a></p>}
          </div>
        </footer>
      )}
      {!isPrint && (
        <AppNav route={route} className="bottom-nav no-print" label="Main" icons />
      )}
    </NoticesProvider>
  );
}

/**
 * The app's three destinations, drawn as the header's text links and the phone's bottom bar. Its
 * own component so that editing a Venture redraws only these links, not the whole app.
 */
function AppNav({ route, className, label, icons }: { route: Route; className: string; label?: string; icons?: boolean }) {
  const { data } = useVentures();
  const { notices } = useNotices();
  // Stay with the active Venture even if a different one was edited more recently.
  const latest = [...data.trips].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const current = route.page === 'trip' ? route.id : latest?.id;
  const plannerHref = current ? href({ page: 'trip', id: current, tab: 'plan' }) : href({ page: 'new' });
  const links: NavLink[] = [
    { label: 'Home', href: href({ page: 'trips' }), active: route.page === 'trips', icon: 'home', count: noticeCount(notices) },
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
  const { resetCorruptLocal, refreshCloud, dismissReplaced } = useStoreActions();
  return (
    <div className="banners no-print">
      {loadError && (
        <Banner tone="error">
          <p>
            <strong>Saved data in this browser couldn't be read.</strong> {loadError.error} Nothing has been overwritten.
          </p>
          <div className="actions">
            <button type="button" className="btn btn-small" onClick={() => downloadJson({ raw: loadError!.raw }, 'ifcancan-unreadable-data.json')}>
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
      {cloud.mode === 'on' && cloud.replaced && !isPrint && (
        <Banner tone="warn">
          <p>
            {cloud.replaced.deleted
              ? <><strong>{cloud.replaced.title}</strong> was deleted in another tab or on another device, so your last change wasn’t saved.</>
              : <><strong>{cloud.replaced.title}</strong> was changed in another tab or on another device. This is the newer version, so your last change wasn’t saved.</>}
          </p>
          <div className="actions">
            <button type="button" className="btn btn-small" onClick={dismissReplaced}>Got it</button>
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
        <button type="button" className="btn btn-small btn-ghost" onClick={() => downloadJson(localData, 'ifcancan-this-device.json')}>
          Download this device's copy first
        </button>
      </div>
    </Banner>
  );
}
