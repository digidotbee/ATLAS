import { useEffect, useState } from 'react';
import { timeRemaining } from '../domain/coverText';
import { instantOf, ventureTimeZone } from '../domain/timeZone';
import type { Trip } from '../domain/types';

/** The clock, once a minute, for the time left to opt in. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/**
 * While dates are open, the time left to opt in (PRD v0.42), on the board's cover and on
 * **Review dates** (DATE-01); the card shows the deadline itself.
 */
export function OptInCountdown({ trip, className = 'board-optin' }: { trip: Trip; className?: string }) {
  const now = useMinuteClock();
  const optInBy = trip.availability?.optInBy;
  const instant = optInBy?.includes('T') ? instantOf(optInBy, ventureTimeZone(trip)) : null;
  if (instant === null) return null;
  const left = timeRemaining(instant - now);
  return <p className={className}>{left ? 'Time left to pick dates: ' + left : 'Picking dates has closed.'}</p>;
}
