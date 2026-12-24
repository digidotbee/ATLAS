import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { blankCandidate, createTrip } from '../domain/factory';
import { summarize } from '../domain/budget';
import { Landscape } from '../ui/Landscape';
import { VentureCard } from '../ui/VentureCard';
import { ScheduleModeControl, type ScheduleMode } from '../ui/ScheduleModeControl';
import { CalendarPicker } from '../ui/CalendarPicker';
import { ProposedDates } from '../ui/ProposedDates';
import { CrewCalendar, DayCounts } from '../ui/CrewCalendar';
import { BestStretches, stretchName } from '../ui/BestStretches';
import { Reveal } from '../ui/Reveal';
import { ChevronDown, Lock } from 'lucide-react';
import { rankStretches } from '../domain/stretches';
import { answerLabel, countsByDay, daysOfRuns } from '../domain/crewAnswer';
import type { Proposal } from '../domain/proposal';
import { addDays } from '../domain/calendarDays';
import { todayISO } from '../ui/common';
import { BudgetMeter } from '../ui/BudgetPanel';
import { Banner, Field, NumberInput, PriceBadge } from '../ui/common';
import '../theme.css';
import './showcase.css';

// Dev-only fixture. No StoreProvider, network calls, localStorage or actual Crew.
const sample = createTrip({name:'Sunday Picnic', destination:'The park', region:'', timeZone:'UTC', currency:'USD', budgetTotal:100, adults:4, children:0, flexibility:'', dateOptions:[{label:'',start:'2030-06-15',end:'2030-06-15',flightPerPerson:null,flightStatus:'estimated',notes:''}]});
sample.candidates=[{...blankCandidate('food'),name:'Sample picnic supplies',price:24,basis:'total',status:'selected',priceStatus:'verified'},{...blankCandidate('activities'),name:'Sample activity',price:18,basis:'total',status:'selected',priceStatus:'estimated'}];
const second={...sample,id:'showcase-second',name:'Ridge to Cove'};
const draft={...sample,id:'showcase-draft',name:'Botanical Gardens',dateOptions:[],chosenDateId:null};
// The four calendar modes share one grid; sample days sit two to three weeks out so they're never past.
const soon=(n:number)=>addDays(todayISO(),n);
const crewRuns=[{start:soon(16),end:soon(19)},{start:soon(23),end:soon(24)}];
const crewCounts=new Map([[soon(16),1],[soon(17),3],[soon(18),5],[soon(19),4],[soon(23),2],[soon(24),0]]);
// Review dates with a length of 2 nights (DATE-01): five fictional answers and one still pending.
const reviewCrew=[['Ana',[soon(16),soon(17),soon(18)]],['Ben',[soon(16),soon(17),soon(18)]],['Cy',[soon(17),soon(18),soon(19)]],['Dee',[soon(17),soon(18),soon(19)]],['Eli',[soon(18)]],['Fay',[]]].map(([name,days],i)=>({id:`r${i}`,name:name as string,answered:i<5,days:days as string[]}));
const reviewStretches=rankStretches(crewRuns,2,reviewCrew).filter(s=>s.all+s.part>0).slice(0,3);
function Showcase() {
  const [theme,setTheme]=useState('storm');
  const [mode,setMode]=useState<ScheduleMode>('date');
  const [date,setDate]=useState('');
  const [proposal,setProposal]=useState<Proposal>({ranges:[{start:soon(16),end:soon(19)},{start:soon(23),end:soon(24)}],struck:[soon(18)]});
  const [crewDays,setCrewDays]=useState<string[]>([soon(17),soon(19)]);
  const [stretch,setStretch]=useState<string|null>(null);
  const [cardOpen,setCardOpen]=useState(true);
  const [whoOpen,setWhoOpen]=useState(false);
  const ringed=reviewStretches.find(s=>s.start===stretch)??reviewStretches[0];
  const [amount,setAmount]=useState<number|null>(100);
  const [title,setTitle]=useState('Sunday Picnic');
  const [notice,setNotice]=useState('');
  const [menu,setMenu]=useState(false);
  function chooseTheme(value:string) {document.documentElement.dataset.theme=value;setTheme(value);}
  return <main className="page wildstrom-showcase">
    <header className="showcase-head"><div><p className="eyebrow">ORIVOIR · Developer preview</p><h1>WILDSTROM</h1><p className="muted">Living components · Fictional data only</p></div><Field label="Theme"><select value={theme} onChange={e=>chooseTheme(e.target.value)}><option value="storm">Storm</option><option value="daylight">Daylight / Meadow</option><option value="auto">Auto</option></select></Field></header>
    <section className="hero-card"><Landscape/><div className="hero-copy"><h2 className="hero-title">Good things <span className="accent">await.</span></h2><p className="hero-subtitle">Gather your people. Pick a date. Plan something worth looking forward to together.</p><button className="btn btn-primary btn-lg" onClick={()=>setNotice('Primary action previewed.')}>Start a Venture <span aria-hidden="true">→</span></button></div></section>
    <section className="home" aria-label="Venture cards"><div className="section-head"><h2 className="section-label">Upcoming · 2</h2></div><VentureCard t={sample} featured upcoming link="#cards" actions={<div className="trip-menu"><button type="button" className="more-btn" aria-label="Example actions" aria-haspopup="menu" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}>···</button>{menu&&<div className="trip-menu-list" role="menu"><button type="button" role="menuitem" onClick={()=>{setMenu(false);setNotice('Example action only.');}}>Open example</button></div>}</div>}/><div id="cards" className="trip-stack"><VentureCard t={second} upcoming link="#cards"/><VentureCard t={draft} link="#cards"/></div></section>
    <div className="showcase-grid">
      <section className="card stack"><h2>Actions</h2><div className="actions"><button className="btn btn-primary" onClick={()=>setNotice('Primary action previewed.')}>Primary</button><button className="btn" onClick={()=>setNotice('Secondary action previewed.')}>Secondary</button><button className="btn btn-ghost" onClick={()=>setNotice('Optional action previewed.')}>Skip for now</button><button className="btn danger" onClick={()=>setNotice('Nothing was removed.')}>Remove</button><button className="btn btn-primary" disabled>Unavailable</button></div><p role="status" className="small muted">{notice}</p></section>
      <section className="card stack"><h2>Fields and selection</h2><Field label="Venture title"><input value={title} onChange={e=>setTitle(e.target.value)}/></Field><Field label="Budget target"><NumberInput value={amount} onChange={setAmount}/></Field><ScheduleModeControl value={mode} onChange={setMode}/></section>
      <section className="card stack"><h2>Calendar</h2><CalendarPicker label="Set a date" mode="single" start={date} onChange={setDate}/></section>
      <section className="card stack"><h2>Calendar · Planner proposes</h2><ProposedDates proposal={proposal} onChange={setProposal}/></section>
      <section className="card stack"><h2>Calendar · Crew picks</h2><CrewCalendar runs={crewRuns} selected={crewDays} onChange={setCrewDays}/></section>
      <section className="card stack"><h2>Calendar · Who can make each day</h2><DayCounts runs={crewRuns} counts={crewCounts} total={5}/></section>
      <section className="card who-can-make"><h3><button type="button" className="reveal-toggle" aria-expanded={cardOpen} aria-controls="showcase-who-can-make" onClick={()=>setCardOpen(v=>!v)}><span>Who can make it?</span><small>5 answers so far.</small><ChevronDown size={18} aria-hidden/></button></h3><Reveal id="showcase-who-can-make" open={cardOpen}><div className="stack-sm who-can-make-body"><DayCounts runs={crewRuns} total={reviewCrew.length} counts={countsByDay(reviewCrew.map(m=>m.days),daysOfRuns(crewRuns))} chosen={ringed?.days} canPick={d=>reviewStretches.some(s=>s.start===d)} onTap={setStretch}/>{ringed&&<div className="lock-choice"><button type="button" className="btn btn-primary"><Lock size={17} aria-hidden/>Lock {stretchName(ringed)}</button></div>}<BestStretches stretches={reviewStretches} oneDay={false} chosen={ringed?.start??null} open={stretch} onOpen={s=>setStretch(s?.start??null)}/><div><button type="button" className="reveal-link" aria-expanded={whoOpen} aria-controls="showcase-answers" onClick={()=>setWhoOpen(v=>!v)}>See who <ChevronDown size={16} aria-hidden/></button><Reveal id="showcase-answers" open={whoOpen}><ul className="response-pills" aria-label="Answers">{reviewCrew.map(m=><li key={m.id} className={m.answered?undefined:'pending'}><strong>{m.name}</strong> · {m.answered?answerLabel(m.days,daysOfRuns(crewRuns)):'No answer yet'}</li>)}</ul></Reveal></div></div></Reveal></section>
      <section className="card stack"><h2>Budget and feedback</h2><BudgetMeter summary={summarize(sample)} currency="USD"/><div className="actions"><PriceBadge status="verified"/><PriceBadge status="estimated"/></div><Banner tone="info">Illustrative example only.</Banner><Banner tone="warn">Review this decision.</Banner><Banner tone="error">Example error state.</Banner></section>
    </div>
  </main>;
}
const root=document.getElementById('root');if(!root)throw Error('Missing showcase root');
document.documentElement.dataset.theme='storm';createRoot(root).render(<Showcase/>);
