import { useEffect, useId, useRef, useState } from 'react';
import { Backpack, BedDouble, CarFront, Check, ChevronDown, LockKeyhole, Mountain, Pencil, Plane, Plus, Shapes, Utensils } from 'lucide-react';
import type { FoodStyle } from '../domain/types';
import { Reveal, scrollWhenRevealed } from './Reveal';
import { WhenPicker } from './WhenPicker';
import { createDecision, foodStyles, prompts, type BoardAction, type BoardKind } from '../domain/board';

const icons = { activities: Mountain, food: Utensils, lodging: BedDouble, flights: Plane, transport: CarFront, other: Shapes };
const starters = { activities: 'Something to do', food: 'Something to eat', lodging: 'A place to stay' };

type Draft = { title: string; answer: string };
type Props = {
  day: number | null;
  overnight: boolean;
  empty: boolean;
  hasPotluck: boolean;
  offerGear: boolean;
  onGear: () => void;
  onSave: (action: BoardAction) => void;
};

export function BoardComposer({ day, overnight, empty, hasPotluck, offerGear, onGear, onSave }: Props) {
  const id = useId();
  const composer = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [kind, setKind] = useState<BoardKind | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<BoardKind, Draft>>>({});
  const [editing, setEditing] = useState(false);
  const [when, setWhen] = useState<string | null>(null);
  const [style, setStyle] = useState<FoodStyle>();
  const [foodTitles, setFoodTitles] = useState<Partial<Record<FoodStyle | 'general', string>>>({});
  const activeFood = kind === 'food' ? style : undefined;
  const prompt = activeFood ? foodStyles[activeFood] : kind && prompts[kind];
  const draft = kind && prompt ? drafts[kind] ?? { title: prompt.question, answer: '' } : null;
  const filled = !!draft?.answer.trim();
  const kinds = (Object.keys(prompts) as BoardKind[]).filter(key => overnight || key !== 'lodging');

  useEffect(() => {
    if (!expanded) return;
    const panel = composer.current;
    scrollWhenRevealed(panel?.querySelector('.board-editor') ?? panel?.querySelector('.board-kinds'));
  }, [expanded, kind, activeFood]);

  function choose(key: BoardKind) {
    setExpanded(true);
    setEditing(false);
    setKind(key);
  }
  function pickFood(next?: FoodStyle) {
    // The answer is still the Planner's. Keep it even when trying another prompt.
    const current = drafts.food;
    const titles = { ...foodTitles, [style ?? 'general']: current?.title };
    setFoodTitles(titles);
    setStyle(next);
    setDrafts({ ...drafts, food: {
      title: titles[next ?? 'general'] ?? (next ? foodStyles[next] : prompts.food).question,
      answer: current?.answer ?? '',
    } });
    choose('food');
  }
  function patch(fields: Partial<Draft>) {
    if (kind && draft) setDrafts({ ...drafts, [kind]: { ...draft, ...fields } });
  }
  function close() {
    setExpanded(false);
    setEditing(false);
  }
  function save(direct: boolean) {
    if (!kind || !draft || (direct && !filled)) return;
    onSave(createDecision(kind, day, draft.title, draft.answer, direct, activeFood, when));
    setWhen(null);
    if (kind === 'food') {
      setStyle(undefined);
      setFoodTitles({});
    }
    setDrafts({ ...drafts, [kind]: undefined });
    close();
  }
  return (
    <div ref={composer} className="board-compose" onKeyDown={event => {
      if (event.key === 'Escape') {
        if (editing) setEditing(false);
        else {
          close();
          composer.current?.querySelector('button')?.focus();
        }
      }
    }}>
      <button type="button" className="board-add" aria-expanded={expanded} aria-controls={id} onClick={() => expanded ? close() : setExpanded(true)}>
        <Plus size={19} aria-hidden /> Add to the Venture <ChevronDown size={17} aria-hidden />
      </button>
      {empty && (
        <Reveal open={!expanded}><div className="board-starters">
          {(['activities', 'food', 'lodging'] as const).filter(key => overnight || key !== 'lodging').map(key => {
            const Icon = icons[key];
            return <button type="button" key={key} onClick={() => choose(key)}><Icon size={17} aria-hidden />{starters[key]}</button>;
          })}
          {offerGear && <button type="button" onClick={onGear}><Backpack size={17} aria-hidden />What to bring</button>}
        </div></Reveal>
      )}
      {hasPotluck && (
        <Reveal open={!expanded}><button type="button" className="board-link" onClick={() => pickFood('potluck')}>
          <Plus size={16} aria-hidden /> Add another dish
        </button></Reveal>
      )}
      <Reveal id={id} open={expanded} lazy onClosed={() => setKind(null)}>
        <div className="board-kinds" role="group" aria-label="Add a category">
          {kinds.map(key => {
            const Icon = icons[key];
            return (
              <button type="button" key={key} aria-pressed={key === kind} onClick={() => choose(key)}>
                <Icon size={21} aria-hidden />{prompts[key].label}
              </button>
            );
          })}
        </div>
        {!kind && <button type="button" className="gear-add" onClick={() => { close(); onGear(); }}>
          <Backpack size={19} aria-hidden />What to bring
        </button>}
        {kind && draft && prompt && (
          <Reveal open enter><div className="board-editor">
            {kind === 'lodging' && <span className="board-label">Whole Venture</span>}
            {editing ? (
              <div className="board-line">
                <input autoFocus aria-label="Question" value={draft.title} placeholder={prompt.question}
                  onChange={e => patch({ title: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') setEditing(false); }} />
                <button type="button" className="btn" onClick={() => setEditing(false)}><Check size={16} aria-hidden /> Done</button>
              </div>
            ) : (
              <button type="button" className="board-question" onClick={() => setEditing(true)} aria-label={'Edit question · ' + (draft.title.trim() || prompt.question)}>
                <span id={id + '-question'} aria-live="polite">{draft.title.trim() || prompt.question}</span><Pencil size={16} aria-hidden />
              </button>
            )}
            {kind === 'food' && <>
              <div className="food-choices" role="group" aria-label="Optional food prompts">
                {(Object.keys(foodStyles) as FoodStyle[]).map(key => (
                  <button type="button" key={key} aria-pressed={style === key} onClick={() => pickFood(style === key ? undefined : key)}>
                    {foodStyles[key].label}
                  </button>
                ))}
              </div>
              {style === 'potluck' && <div className="board-potluck">
                <button type="button" className="board-link" onClick={onGear}>
                  <Backpack size={18} aria-hidden />What to bring
                </button>
                <p>Claim dishes here or plan one below.</p>
              </div>}
            </>}
            {day !== null && kind !== 'lodging' && <WhenPicker value={when} onChange={setWhen} />}
            <label className="field-label" htmlFor={id + '-answer'}>Your answer</label>
            <div className="board-line">
              <input id={id + '-answer'} value={draft.answer} onChange={e => patch({ answer: e.target.value })}
                placeholder={'e.g. ' + prompt.example} />
              <button className="btn btn-primary" type="button" disabled={!filled} onClick={() => save(true)}>
                <LockKeyhole size={16} aria-hidden />Lock it in
              </button>
            </div>
            {/* The Crew can't see an open question yet, so nothing here says they're asked (Dot, December 28, 2026). */}
            <button type="button" className="board-link board-ask" aria-describedby={id + '-ask'} onClick={() => save(false)}>Save as a question</button>
            <p className="board-hint" id={id + '-ask'}>Decide later. Only you see it.</p>
          </div></Reveal>
        )}
      </Reveal>
    </div>
  );
}
