import { useId, type ReactNode } from 'react';
import type { CardFields } from '../domain/card/fields';
import { ventureSlideSvg } from '../domain/card/svg';
import { dateOrderOf } from '../domain/share';
import { useCloud } from '../state/store';
import { BASE, href } from './router';

/** Made-up Ventures for the three steps. The cabin weekend proposes two weekends; everyone is free on the second. */
const slide = (title: string, runs: CardFields['runs'] = []): CardFields => ({ title, planner: '', runs, dated: null, deadline: null, dateOrder: dateOrderOf() });
const day = (d: number) => ({ start: `2027-06-${d}`, end: `2027-06-${d}` });
const IDEAS = [slide('Taco night', [day(15)]), slide('Beach day', [day(26)]), slide('Cabin weekend', [{ start: '2027-06-11', end: '2027-06-12' }, { start: '2027-06-18', end: '2027-06-19' }])];

/** Before there's a Venture: what the app does, why, and how, for someone who has never seen it (LAUNCH-01). */
export function Welcome() {
  const { cloud } = useCloud();
  const start = <a className="btn btn-primary" href={href({ page: 'new' })}>Plan something <span aria-hidden="true">→</span></a>;
  return (
    <>
      <section className="welcome">
        <picture className="welcome-picture">
          <source media="(min-width: 800px)" type="image/avif" srcSet={`${BASE}home/welcome-desktop.avif`} width="1600" height="800" />
          <source media="(min-width: 800px)" type="image/webp" srcSet={`${BASE}home/welcome-desktop.webp`} width="1600" height="800" />
          <source type="image/avif" srcSet={`${BASE}home/welcome-phone.avif`} />
          <img src={`${BASE}home/welcome-phone.webp`} width="1080" height="819" alt="Three prints on one old magazine page: surfers under a breaking wave, two friends laughing, and Monument Valley at dusk." />
        </picture>
        <div className="welcome-copy">
          <h1 className="welcome-title">Can we<em>…?</em></h1>
          <p>Turn it into a real plan. Ask the group chat, see who’s in and lock the date.</p>
          <div className="welcome-actions">
            {start}
            {/* LAUNCH-05: signed out, a Planner who already has an account logs in beside the way to start. */}
            {cloud.mode === 'on' && !cloud.checking && !cloud.user && <a className="text-link" href={href({ page: 'login', next: '/' })}>Log in</a>}
          </div>
        </div>
      </section>
      <section className="how" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol className="how-steps" role="list">
          <Step n={1} title="Start with an idea" picture={<Ideas />}>
            Taco night, a beach day or a week away. We call it a Venture.
          </Step>
          <Step n={2} title="See who can" picture={<Chat />}>
            Send it to the group chat. Friends say they’re in, or tap the days they can make it. No app or account needed.
          </Step>
          <Step n={3} title="If can, can" picture={<Weeks />}>
            Lock the date that works and start looking forward to it.
          </Step>
        </ol>
        <div className="how-why">
          <h2>Made for real life</h2>
          <p>Planning should be part of the fun. The best part is still being in the same place.</p>
          {start}
        </div>
      </section>
    </>
  );
}

function Step({ n, title, picture, children }: { n: number; title: string; picture: ReactNode; children: ReactNode }) {
  return (
    <li>
      <div className="how-picture" aria-hidden="true">{picture}</div>
      <div>
        <h3><span aria-hidden="true">{n}. </span>{title}</h3>
        <p>{children}</p>
      </div>
    </li>
  );
}

function Slide({ fields }: { fields: CardFields }) {
  const id = `how-${useId()}`;
  return <div className="venture-slide" dangerouslySetInnerHTML={{ __html: ventureSlideSvg(fields, 'invite', id) }} />;
}

/** Three Ventures of different sizes, as slides in a loose pile. */
function Ideas() {
  return <div className="how-ideas">{IDEAS.map((fields) => <Slide key={fields.title} fields={fields} />)}</div>;
}

/** The link as friends get it: a message and the Venture's slide in a chat, and who said yes. */
function Chat() {
  return (
    <div className="how-chat">
      <p>Can we do a beach day?</p>
      <Slide fields={IDEAS[1]} />
      <ul>{['Linda', 'Kai', 'Ray'].map((name) => <li key={name}>{name} · Going</li>)}</ul>
    </div>
  );
}

/** Two weeks of June 2027, drawn small: how many of five can make each proposed day. */
function Weeks() {
  const counts: Record<number, number> = { 11: 2, 12: 3, 18: 5, 19: 5 };
  return (
    <div className="how-weeks">
      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <b key={i}>{d}</b>)}
      {Array.from({ length: 14 }, (_, i) => i + 6).map((d) => (
        <span key={d} className={[d % 7 === 4 ? 'from' : d % 7 === 5 ? 'to' : '', counts[d] === 5 ? 'best' : ''].filter(Boolean).join(' ') || undefined}>
          {d}{counts[d] && <small>{counts[d]}</small>}
        </span>
      ))}
      <p>All 5 can make Jun 18 – 19</p>
    </div>
  );
}
