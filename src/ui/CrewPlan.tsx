import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, House, MapPin } from 'lucide-react';
import type { CrewIdea, CrewPlan as Plan, CrewPlanItem } from '../cloud/crew';
import { addDays } from '../domain/calendarDays';
import { byPart, dividesDay, PART_LABELS } from '../domain/dayParts';
import { daysInclusive } from '../domain/proposal';
import { formatDate, formatLocalTime } from './common';
import { AddIdea, Ideas, type Helping } from './CrewIdeas';
import { Reveal } from './Reveal';

const mapsLink = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

function Items({ items }: { items: CrewPlanItem[] }) {
  // A list with no times needs no column for them.
  const timed = items.some((i) => i.time);
  return (
    <ul className={timed ? 'is-timed' : undefined}>
      {items.map((item, i) => (
        <li key={i}>
          {timed && <span className="crew-plan-time">{item.time && formatLocalTime(item.time)}</span>}
          <span>
            <strong>{item.name}</strong>{item.booked && <span className="crew-plan-booked">Booked</span>}
            {item.place && <a href={mapsLink(item.place)} target="_blank" rel="noreferrer noopener" aria-label={`${item.place}, open in Maps`}>
              <MapPin size={16} aria-hidden />{item.place}
            </a>}
            {item.home && !item.place && <span className="crew-plan-home"><House size={16} aria-hidden />At someone’s home</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Entry = { plan: CrewPlanItem } | { idea: CrewIdea };
const whenOf = (e: Entry) => ('plan' in e ? e.plan.time ?? e.plan.part : e.idea.when);

/** What's decided and then what's suggested, in the day's order, and by part of the day when it divides (BOARD-06). */
function Parts({ items, ideas, onRemove }: { items: CrewPlanItem[]; ideas: CrewIdea[]; onRemove?: Helping['onRemove'] }) {
  const ordered = byPart<Entry>([...items.map((plan) => ({ plan })), ...ideas.map((idea) => ({ idea }))], whenOf);
  const divided = dividesDay(items.map((i) => i.time ?? i.part));
  const groups = divided ? ordered : [{ part: null, items: ordered.flatMap((g) => g.items) }];
  return groups.map(({ part, items: entries }) => {
    const plans = entries.flatMap((e) => ('plan' in e ? [e.plan] : []));
    return (
      <div className="crew-plan-when" key={part ?? 'any'}>
        {divided && <h4>{part ? PART_LABELS[part] : 'Any time'}</h4>}
        {plans.length > 0 && <Items items={plans} />}
        <Ideas ideas={entries.flatMap((e) => ('idea' in e ? [e.idea] : []))} divided={divided} onRemove={onRemove} />
      </div>
    );
  });
}

const counted = (n: number, word: string) => (n ? [`${n} ${word}${n === 1 ? '' : 's'}`] : []);

function Day({ day, title, items, ideas, helping, defaultOpen }:
  { day: number; title: string; items: CrewPlanItem[]; ideas: CrewIdea[]; helping?: Helping; defaultOpen: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="crew-plan-part is-day">
      <h3>
        <button type="button" className="reveal-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {title}<small>{[...counted(items.length, 'plan'), ...counted(ideas.length, 'idea')].join(' · ') || 'Nothing yet'}</small><ChevronDown size={18} aria-hidden />
        </button>
      </h3>
      <Reveal id={id} open={open}>
        <Parts items={items} ideas={ideas} onRemove={helping?.onRemove} />
        {helping && <AddIdea day={day} onAdd={helping.onAdd} where={title} />}
      </Reveal>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <div className="crew-plan-part"><h3>{title}</h3>{children}</div>;
}

/**
 * **The plan** (D6; Dot, December 27, 2026): what the Planner has decided, read only, under the answer
 * of someone who is in. **Whole Venture** comes first, then each day with something in it. The first of
 * those starts open, and the others say how much they hold. The server chooses what's in it. Ideas waiting
 * for the Planner sit under what's decided, for everyone who's in (Dot, December 28, 2026); someone who
 * helps plan (`helping`) sees every day and can add to it.
 */
export function CrewPlan({ plan, dated, planner, ideas = [], helping, nights = null }: {
  plan: Plan; dated: { start: string; end?: string } | null; planner: string; ideas?: CrewIdea[]; helping?: Helping; nights?: number | null;
}) {
  const whole = plan.items.filter((i) => i.day === null);
  const wholeIdeas = ideas.filter((i) => i.day === null);
  const used = [...plan.items, ...ideas].flatMap((i) => (i.day === null ? [] : [i.day]));
  // Someone adding ideas needs the empty days too: the dates, or the length while dates are open.
  const length = dated ? daysInclusive(dated.start, dated.end ?? dated.start) : (nights ?? 0) + 1;
  const days = [...new Set([...used, ...(helping ? Array.from({ length }, (_, i) => i) : [])])].sort((a, b) => a - b);
  const empty = !plan.items.length && !ideas.length && !plan.bring.length && !plan.feel && !plan.avoid && !plan.notes;
  return (
    <section className="crew-plan" aria-labelledby="crew-plan-title">
      <h2 id="crew-plan-title">The plan</h2>
      {empty && <p>Nothing decided yet. It shows up here as {planner} plans.</p>}
      {plan.feel && <p>{plan.feel}</p>}
      {plan.avoid && <p><strong>Please avoid:</strong> {plan.avoid}</p>}
      {plan.notes && <p className="crew-plan-notes">{plan.notes}</p>}
      {(whole.length > 0 || wholeIdeas.length > 0 || (helping && days.length > 1)) && <Part title="Whole Venture">
        {whole.length > 0 && <Items items={whole} />}
        <Ideas ideas={wholeIdeas} onRemove={helping?.onRemove} />
        {helping && <AddIdea day={null} onAdd={helping.onAdd} where="Whole Venture" />}
      </Part>}
      {days.map((day, i) => (
        <Day key={day} day={day} defaultOpen={i === 0} items={plan.items.filter((item) => item.day === day)} ideas={ideas.filter((idea) => idea.day === day)} helping={helping}
          title={dated ? formatDate(addDays(dated.start, day), { weekday: 'long', month: 'short', day: 'numeric' }) : `Day ${day + 1}`} />
      ))}
      {plan.bring.length > 0 && <Part title="What to bring">
        <p>{plan.bring.map((g) => (g.quantity > 1 ? `${g.name} × ${g.quantity}` : g.name)).join(' · ')}</p>
      </Part>}
    </section>
  );
}
