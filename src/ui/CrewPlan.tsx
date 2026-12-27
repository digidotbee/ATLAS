import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, House, MapPin } from 'lucide-react';
import type { CrewPlan as Plan, CrewPlanItem } from '../cloud/crew';
import { addDays } from '../domain/calendarDays';
import { formatDate, formatLocalTime } from './common';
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
            <strong>{item.name}</strong>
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

function Day({ title, items, defaultOpen }: { title: string; items: CrewPlanItem[]; defaultOpen: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="crew-plan-part is-day">
      <h3>
        <button type="button" className="reveal-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {title}<small>{items.length} {items.length === 1 ? 'plan' : 'plans'}</small><ChevronDown size={18} aria-hidden />
        </button>
      </h3>
      <Reveal id={id} open={open}><Items items={items} /></Reveal>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <div className="crew-plan-part"><h3>{title}</h3>{children}</div>;
}

/**
 * **The plan** (D6; Dot, December 27, 2026): what the Planner has decided, read only, under the answer
 * of someone who is in. **Whole Venture** comes first, then each day with something in it. The first of
 * those starts open, and the others say how much they hold. The server chooses what's in it.
 */
export function CrewPlan({ plan, dated, planner }: { plan: Plan; dated: { start: string } | null; planner: string }) {
  const whole = plan.items.filter((i) => i.day === null);
  const days = [...new Set(plan.items.flatMap((i) => (i.day === null ? [] : [i.day])))].sort((a, b) => a - b);
  const empty = !plan.items.length && !plan.bring.length && !plan.feel && !plan.avoid && !plan.notes;
  return (
    <section className="crew-plan" aria-labelledby="crew-plan-title">
      <h2 id="crew-plan-title">The plan</h2>
      {empty && <p>Nothing decided yet. It shows up here as {planner} plans.</p>}
      {plan.feel && <p>{plan.feel}</p>}
      {plan.avoid && <p><strong>Please avoid:</strong> {plan.avoid}</p>}
      {plan.notes && <p className="crew-plan-notes">{plan.notes}</p>}
      {whole.length > 0 && <Part title="Whole Venture"><Items items={whole} /></Part>}
      {days.map((day, i) => (
        <Day key={day} defaultOpen={i === 0} items={plan.items.filter((item) => item.day === day)}
          title={dated ? formatDate(addDays(dated.start, day), { weekday: 'long', month: 'short', day: 'numeric' }) : `Day ${day + 1}`} />
      ))}
      {plan.bring.length > 0 && <Part title="What to bring">
        <p>{plan.bring.map((g) => (g.quantity > 1 ? `${g.name} × ${g.quantity}` : g.name)).join(' · ')}</p>
      </Part>}
    </section>
  );
}
