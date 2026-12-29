import { ScheduleModeControl } from './ScheduleModeControl';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { newId } from '../domain/factory';
import { CURRENCY_CODE, tripFromDraft, endsNextDay, NEW_TRIP_STEPS, optInDeadlineAfter, stepErrors, type BudgetMode, type NewTripDraft, type NewTripStep } from '../domain/newTrip';
import { lengthLabel, proposedDays, runsOf } from '../domain/proposal';
import { deviceTimeZone, timeZoneOptionLabel, timeZoneOptions, zoneAbbreviation } from '../domain/timeZone';
import { useVentures, useCloud, useStoreActions } from '../state/store';
import { clearDraft, loadDraft, saveDraft, takeJustSignedIn } from '../storage/local';
import { clearDraftPhoto, loadDraftPhoto, saveDraftPhoto, type DraftPhoto } from '../storage/draftPhoto';
import { framePhoto } from './photo';
import { offerAgain } from './VenturePhoto';
import { Banner, Field, formatDateTimeLocal, formatLocalTime, NEXT_DAY_SUFFIX, todayISO } from './common';
import { LengthPicker, ProposedDates, runText } from './ProposedDates';
import { CalendarPicker } from './CalendarPicker';
import { IdeaStep } from './IdeaStep';
import { TimeRangePicker } from './TimeRangePicker';
import { Details } from './Reveal';
import { go, href } from './router';

/** What the wizard keeps in this browser while the Planner signs in (M1 part 2). */
interface SavedDraft {
  draft: NewTripDraft;
  /** Drafts saved before PRD v0.41 may name the retired Crew or Budget & Launch step. */
  step: NewTripStep | 'who' | 'budget';
  budgetMode?: BudgetMode;
  /** The new Venture's ID, so a retried launch returns the same Venture (LAUNCH-05). */
  launchId: string;
  /** A photo waits beside this draft (`storage/draftPhoto.ts`). */
  photo?: boolean;
}

const STEP_COPY: Record<NewTripStep, { title: string; hint: string }> = {
  where: { title: 'Set the Scene', hint: 'Where does this Venture begin? Enter a destination, a spot, or a vibe.' },
  when: { title: 'Schedule', hint: 'Set a date or give your Crew a window to choose from.' },
};

/**
 * The schedule in words. With `nameZone`, set times carry the Venture's zone (D10):
 * the invite card always names it; Planner summaries name it only when it isn't the device's.
 */
function scheduleSummary(draft: NewTripDraft, nameZone: boolean): string {
  if (draft.whenMode === 'decision') {
    // Duration first (FLOW-02), then the proposed dates.
    const runs = runsOf(proposedDays(draft.proposal));
    const dates = runs.length ? runs.map(runText).join(' · ') : 'No dates proposed yet';
    return [lengthLabel(draft.lengthNights), dates].filter(Boolean).join(' · ');
  }
  const firstTime = draft.startTime || draft.endTime;
  const zone = nameZone && draft.date && firstTime ? ` ${zoneAbbreviation(draft.timeZone, `${draft.date}T${firstTime}`)}` : '';
  const start = formatDateTimeLocal(`${draft.date}T${draft.startTime}`);
  if (!draft.singleDay) return `${start} – ${formatDateTimeLocal(`${draft.endDate}T${draft.endTime}`)}${zone}`;
  if (!draft.endTime) return `${start}${zone}`;
  const nextDay = endsNextDay(draftDates(draft)) ? NEXT_DAY_SUFFIX : '';
  return `${start} ${draft.startTime ? '–' : 'until'} ${formatLocalTime(draft.endTime)}${zone}${nextDay}`;
}

/** The draft's fixed date in the shape the saved Venture uses. */
function draftDates(draft: NewTripDraft) {
  return { start: draft.date, end: draft.singleDay ? draft.date : draft.endDate, startTime: draft.startTime, endTime: draft.endTime };
}

export function NewTrip() {
  const { data } = useVentures();
  const { cloud, photos } = useCloud();
  const { addTrip, launchTrip, savePhoto } = useStoreActions();
  const p = data.profile;
  const defaultCurrency = CURRENCY_CODE.test(p.defaultCurrency) ? p.defaultCurrency : 'USD';
  const today = todayISO();
  const [saved] = useState(() => loadDraft<SavedDraft>());
  const [launchId] = useState(() => saved?.launchId ?? newId());
  const [launching, setLaunching] = useState(false);
  // The card's photo: undefined while the one kept through log in is read back.
  const [photo, setPhoto] = useState<DraftPhoto | null | undefined>(() => (saved?.photo ? undefined : null));
  const [photoLost, setPhotoLost] = useState(false);
  useEffect(() => {
    if (!saved?.photo) return void clearDraftPhoto();
    let live = true;
    void loadDraftPhoto(launchId).then((kept) => {
      if (!live) return;
      setPhoto(kept);
      setPhotoLost(!kept);
    });
    return () => { live = false; };
  }, [saved, launchId]);
  function changePhoto(next: DraftPhoto | null) {
    setPhoto(next);
    setPhotoLost(false);
    if (next || !saved?.photo) return;
    // Removed after coming back from log in, so it goes from this browser too.
    saveDraft<SavedDraft>({ ...saved, photo: false });
    void clearDraftPhoto();
  }
  // Back from the log in screen: say once that they're signed in and nothing was shared.
  const [signedInNote] = useState(() => takeJustSignedIn());
  const [d, setD] = useState<NewTripDraft>(() => saved?.draft ? {
    // A draft saved before the two-step wizard has no proposal yet.
    ...saved.draft,
    // Before PRD v0.78 the name was optional and the place stood in for it.
    ...(saved.draft.name.trim() ? {} : { name: saved.draft.destination, destination: '' }),
    proposal: saved.draft.proposal ?? { ranges: [], struck: [] },
    lengthNights: saved.draft.lengthNights ?? null,
  } : {
    destination: '',
    name: '',
    region: '',
    timeZone: deviceTimeZone(),
    budget: null,
    budgetSkipped: false,
    currency: defaultCurrency,
    whenMode: 'date',
    date: today,
    endDate: '',
    startTime: '',
    endTime: '',
    singleDay: true,
    proposal: { ranges: [], struck: [] },
    lengthNights: null,
    optInBy: '',
    adults: p.defaultAdults,
    children: p.defaultChildren,
  });
  const [step, setStep] = useState<NewTripStep>(() =>
    saved?.step === 'where' ? 'where' : saved ? 'when' : NEW_TRIP_STEPS[0]);
  const [errors, setErrors] = useState<string[]>([]);
  const stepIndex = NEW_TRIP_STEPS.indexOf(step);
  const completedSteps = NEW_TRIP_STEPS.slice(0, stepIndex);
  const set = (patch: Partial<NewTripDraft>) => {
    setD((x) => ({ ...x, ...patch }));
    setErrors([]); // a correction clears the old message
  };
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const device = useMemo(deviceTimeZone, []);
  const zoneOptions = useMemo(() => timeZoneOptions(d.timeZone), [d.timeZone]);
  const otherZone = d.timeZone !== device;

  // Move focus to the new question so keyboard and screen-reader users follow along.
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  function visit(target: NewTripStep) {
    setErrors([]);
    setStep(target);
  }

  function create() {
    const trip = tripFromDraft(d, launchId, defaultCurrency);
    if (cloud.mode === 'on' && cloud.checking) {
      setErrors(['Still checking whether you’re signed in. Try again in a moment.']);
      return;
    }
    if (cloud.mode === 'on' && !cloud.user) {
      // Sign in at launch. The draft is saved first, so it's waiting after sign-in (M1 part 2),
      // and the log in screen returns here (PRD v0.40).
      const toLogin = () => {
        saveDraft<SavedDraft>({ draft: d, step, launchId, ...(photo ? { photo: true } : {}) });
        go({ page: 'login', next: '/new' });
      };
      if (!photo) return toLogin();
      setLaunching(true);
      // Re-saved first, so its location never waits in the browser. If it can't be kept, the wizard says so after log in.
      void framePhoto(photo.file, photo.position)
        .then(({ whole }) => saveDraftPhoto(launchId, { file: whole, position: photo.position }))
        .catch(() => clearDraftPhoto())
        .then(toLogin);
      return;
    }
    // Both schedule modes open the board after launch succeeds.
    const open = () => go({ page: 'trip', id: trip.id, tab: 'plan' });
    if (cloud.mode !== 'on') {
      // No account in this build: the Venture is saved in this browser, as before M1 part 2.
      addTrip(trip);
      clearDraft();
      open();
      return;
    }
    setLaunching(true);
    launchTrip(trip).then(
      async () => {
        // Before the board opens, so a card can't be shared without the photo it was given.
        if (photo) {
          try {
            await savePhoto(trip.id, { ...await framePhoto(photo.file, photo.position), position: photo.position });
          } catch {
            offerAgain(trip.id, photo);
          }
        }
        clearDraft();
        void clearDraftPhoto();
        open();
      },
      (e: Error) => {
        setErrors([e.message]);
        setLaunching(false);
      },
    );
  }

  function next(e: FormEvent) {
    e.preventDefault();
    const errs = stepErrors(step, d);
    if (errs.length) {
      setErrors(errs);
      if (step === 'where') nameRef.current?.focus();
      return;
    }
    if (step === 'when') create();
    else visit(NEW_TRIP_STEPS[stepIndex + 1]);
  }

  const summaries: Record<NewTripStep, string> = {
    where: d.name.trim(),
    when: scheduleSummary(d, otherZone),
  };

  return (
    <main className={`page narrow wizard${step === 'where' ? ' wizard-idea' : ''}`}>
      <div className="wizard-top">
        <a className="crumb" href={href({ page: 'trips' })}>
          Cancel
        </a>
        <span className="wizard-count">
          Step {stepIndex + 1} of {NEW_TRIP_STEPS.length}
        </span>
      </div>
      <div className="wizard-progress" role="progressbar" aria-valuemin={1} aria-valuemax={NEW_TRIP_STEPS.length} aria-valuenow={stepIndex + 1} aria-valuetext={STEP_COPY[step].title} aria-label="Venture creation progress">
        {NEW_TRIP_STEPS.map((s, k) => (
          <span key={s} className={k <= stepIndex ? 'done' : ''} />
        ))}
      </div>

      {completedSteps.length > 0 && (
        <ul className="wizard-answers">
          {completedSteps.map((completed) => (
            <li key={completed}>
              <button
                type="button"
                aria-label={`Edit ${STEP_COPY[completed].title}`}
                aria-description={summaries[completed]}
                onClick={() => visit(completed)}
              >
                <span>{STEP_COPY[completed].title}</span>
                {summaries[completed]}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className={`wizard-step ${step === 'when' ? 'when-wizard-step' : ''}`} onSubmit={next} noValidate>
        <h1 ref={headingRef} tabIndex={-1}>
          {STEP_COPY[step].title}
        </h1>
        {STEP_COPY[step].hint && <p className="muted">{STEP_COPY[step].hint}</p>}

        {step === 'where' && <IdeaStep draft={d} set={set} error={errors[0]} nameRef={nameRef} photo={photo ?? null} onPhoto={photos ? changePhoto : undefined} />}

        {step === 'when' && (
          <div className="stack when-step">
            <ScheduleModeControl value={d.whenMode} onChange={whenMode => set({ whenMode })} />
            {d.whenMode === 'date' ? (
              <div className="stack when-mode-content">
                <label className="single-day-checkbox">
                  <input
                    type="checkbox"
                    checked={d.singleDay}
                    onChange={(e) => set(e.target.checked ? { singleDay: true, endDate: '' } : { singleDay: false })}
                  />
                  <span>Single day / evening</span>
                </label>
                <CalendarPicker
                  label="Venture dates"
                  showLabel={false}
                  mode={d.singleDay ? 'single' : 'range'}
                  start={d.date}
                  end={d.endDate}
                  startLabel="Start date"
                  endLabel="End date"
                  onChange={(date, end = '') => set(d.singleDay ? { date } : { date, endDate: end })}
                />
                <TimeRangePicker startTime={d.startTime} endTime={d.endTime} onChange={set} />
                {endsNextDay(draftDates(d)) && (
                  <p className="muted small" role="status">
                    Ends {formatLocalTime(d.endTime)} the next day.
                  </p>
                )}
                <p className="muted small when-helper">Your Venture will open in planning with these dates.</p>
              </div>
            ) : (
              <div className="stack when-mode-content">
                <div className="stack-sm">
                  <h2>How long? (optional)</h2>
                  <LengthPicker value={d.lengthNights} onChange={(lengthNights) => set({ lengthNights })} />
                </div>
                <div className="stack-sm">
                  <h2>Which dates could work?</h2>
                  <ProposedDates proposal={d.proposal} onChange={(proposal) => set({ proposal })} />
                </div>
                <Field label="Pick your dates by" hint="Your Crew answers by this time.">
                  <input type="datetime-local" value={d.optInBy} onChange={(e) => set({ optInBy: e.target.value })} />
                </Field>
                <div className="chips" role="group" aria-label="Deadline shortcuts">
                  <button type="button" className="chip" onClick={() => set({ optInBy: optInDeadlineAfter(24, d.timeZone) })}>In 24 hours</button>
                  <button type="button" className="chip" onClick={() => set({ optInBy: optInDeadlineAfter(72, d.timeZone) })}>In 3 days</button>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 'when' && (
          <Details className="more" summary={`Times are in ${timeZoneOptionLabel(d.timeZone)}`}>
            <Field label="Time zone" hint="Dates, times and deadlines use this time zone.">
              <select value={d.timeZone} onChange={(e) => set({ timeZone: e.target.value })}>
                {zoneOptions.map(({ zone, label }) => (
                  <option key={zone} value={zone}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </Details>
        )}

        {step === 'when' && errors.length > 0 && (
          <Banner tone="error">
            {errors.length === 1 ? (
              errors[0]
            ) : (
              <ul>
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </Banner>
        )}

        {step === 'when' && photoLost && (
          <Banner tone="info">Your photo didn’t stay while you logged in. You can add it again on your Plan Board.</Banner>
        )}

        <div className="wizard-actions">
          {stepIndex > 0 ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => visit(NEW_TRIP_STEPS[stepIndex - 1])}
            >
              ← Back
            </button>
          ) : (
            <span />
          )}
          <div className="actions">
            <button className={`btn btn-primary ${step === 'when' ? '' : 'wizard-next'}`} type="submit" disabled={launching || photo === undefined}>
              {step === 'when' ? (launching ? 'Launching…' : 'Launch Venture') : 'Pick dates →'}
            </button>
          </div>
        </div>
      </form>

      {step === 'when' && signedInNote && cloud.mode === 'on' && cloud.user && (
        <div className="sign-in-slot">
          <Banner tone="info">
            You’re signed in as <strong>{cloud.user.email}</strong>. Your Venture is just as you left it. Nothing has been shared.
          </Banner>
        </div>
      )}
    </main>
  );
}
