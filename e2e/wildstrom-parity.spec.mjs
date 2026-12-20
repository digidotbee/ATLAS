import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createTrip, emptyData } from '../src/domain/factory.ts';

// Compare production-compiled styles on the same real React DOM. The pretest:e2e
// script builds the immutable deployed commit; never update it to conceal drift.
const baseline=readFileSync(new URL('../.wildstrom-parity/baseline.css', import.meta.url),'utf8');
if (!baseline.trim()) throw new Error('Missing compiled WILDSTROM baseline. Run npm run test:e2e.');
const boardCss=readFileSync(new URL('../.wildstrom-parity/plan-board.css', import.meta.url),'utf8');
const timeRangeCss=readFileSync(new URL('../.wildstrom-parity/time-range.css', import.meta.url),'utf8');
const proposedDatesCss=readFileSync(new URL('../.wildstrom-parity/proposed-dates.css', import.meta.url),'utf8');
const monthCalendarCss=readFileSync(new URL('../.wildstrom-parity/month-calendar.css', import.meta.url),'utf8');
const litWavesCss=readFileSync(new URL('../.wildstrom-parity/lit-waves.css', import.meta.url),'utf8');
const ventureCardCss=readFileSync(new URL('../.wildstrom-parity/venture-card.css', import.meta.url),'utf8');
const scheduleCss=readFileSync(new URL('../.wildstrom-parity/schedule-layout.css', import.meta.url),'utf8');

// Share only the new, isolated components between the two cascades. A global
// rule here could mask a regression outside them, so fail closed.
const scoped=[['Venture card',()=>ventureCardCss,/^\.venture-card-preview(?:$|[\s.:>])/],['Plan Board',()=>boardCss,/^(?:\.page\.narrow)?\.plan-board(?:$|[\s.:])/],['time picker',()=>timeRangeCss,/^\.time-range(?:$|[\s.:])/],['proposed dates',()=>proposedDatesCss,/^\.proposed-dates(?:$|[\s.:])/],['month calendar',()=>monthCalendarCss,/^\.month-calendar(?:$|[\s.:])/],['lit waves',()=>litWavesCss,/^(?::root\[data-theme="(?:daylight|auto)"\] )?\.lit-waves(?:$|[\s.:])/]];
for(const [name,css,root] of scoped)test(`the separately compiled ${name} rules stay inside its root`, async ({page})=>{
  const selectors=await page.evaluate(css=>{
    const sheet=new CSSStyleSheet();
    sheet.replaceSync(css);
    const read=rules=>Array.from(rules).flatMap(rule=>{
      if(rule instanceof CSSMediaRule) return read(rule.cssRules);
      // The lit waves' drift keyframes are named for the component.
      if(rule instanceof CSSKeyframesRule && /^lw-/.test(rule.name)) return [];
      if(!(rule instanceof CSSStyleRule)) throw new Error('Unexpected global rule: '+rule.cssText);
      let selector=rule.selectorText;
      // Remove functional arguments before splitting selector lists.
      while(/\([^()]*\)/.test(selector)) selector=selector.replace(/\([^()]*\)/g,'');
      return selector.split(',').map(part=>part.trim());
    });
    return read(sheet.cssRules);
  },css());
  expect(selectors.length).toBeGreaterThan(0);
  for(const selector of selectors) expect(selector).toMatch(root);
});

const fixture=emptyData();
fixture.trips=['Sunday Picnic','Ridge to Cove'].map((name,i)=>createTrip({name,destination:name,region:'',timeZone:'UTC',currency:'USD',budgetTotal:100,adults:4,children:0,flexibility:'',dateOptions:[{label:'',start:`2030-06-${15+i}`,end:`2030-06-${15+i}`,flightPerPerson:null,flightStatus:'estimated',notes:''}]}));

async function snapshot(page) {
  return page.evaluate(async()=>{
    await document.fonts.ready;
    return Array.from(document.querySelectorAll('#root, #root *')).filter(el=>!['SCRIPT','STYLE'].includes(el.tagName)).map(el=>{
      const rect=el.getBoundingClientRect(),style=getComputedStyle(el);
      // Compare actual computed values, not raw custom-property whitespace or CSS text.
      const props=Array.from(style).filter(k=>!k.startsWith('--')&&!k.startsWith('animation')&&!k.startsWith('transition')&&k!=='caret-color');
      const values=Object.fromEntries(props.map(k=>[k,style.getPropertyValue(k)]));
      const pseudo=['::before','::after'].map(part=>{const p=getComputedStyle(el,part);return ['content','display','position','background-color','background-image','color','width','height','inset','border','box-shadow'].map(k=>p.getPropertyValue(k));});
      return {tag:el.tagName,cls:el.getAttribute('class'),bounds:[rect.x,rect.y,rect.width,rect.height].map(n=>Math.round(n*100)/100),values,pseudo};
    });
  });
}

async function compare(page, label, output) {
  // The built app loads same-origin CSS; Google Fonts are blocked in this test
  // so fallback metrics remain stable across both passes.
  const links=page.locator('link[rel="stylesheet"]');
  const appCss=await links.evaluateAll(els=>els.filter(el=>new URL(el.href).origin===location.origin).map(el=>el.href));
  expect(appCss.length).toBeGreaterThan(0);
  // Park the pointer and let hover transitions settle, so both passes see the same state.
  await page.mouse.move(0,0);await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{}))));
  const actual=await snapshot(page);
  const capture=['home','wizard-schedule','print'].includes(label);
  if(capture)await page.screenshot({path:output(`${label}-refactored.png`),fullPage:true,animations:'disabled'});
  const isBoard=['workspace-plan','workspace-explore','workspace-itinerary','workspace-setup'].includes(label);
  await expect(page.locator('.plan-board')).toHaveCount(isBoard?1:0);
  const isSchedule=['wizard-schedule','wizard-decision'].includes(label);
  const style=await page.addStyleTag({content:[
    baseline, isBoard && boardCss, isBoard && litWavesCss, isBoard && ventureCardCss, timeRangeCss, monthCalendarCss, proposedDatesCss, isSchedule && scheduleCss,
  ].filter(Boolean).join('\n')});
  await links.evaluateAll((els,urls)=>els.forEach(el=>{if(urls.includes(el.href))el.disabled=true;}),appCss);
  try {
    const before=await snapshot(page);
    if(capture)await page.screenshot({path:output(`${label}-baseline.png`),fullPage:true,animations:'disabled'});
    expect(actual,`CSS parity: ${label}`).toEqual(before);
  } finally {
    await style.evaluate(el=>el.remove());
    await links.evaluateAll((els,urls)=>els.forEach(el=>{if(urls.includes(el.href))el.disabled=false;}),appCss);
  }
}

for(const width of [390,1280])for(const theme of ['storm','daylight','auto-light','auto-dark']){
  test(`LAUNCH-01 / BUDGET-01: WILDSTROM cascade parity ${theme} ${width}px`,async({page},info)=>{
    test.setTimeout(120_000);
    await page.clock.setFixedTime(new Date('2030-06-10T12:00:00Z'));
    await page.route('https://fonts.googleapis.com/**',r=>r.abort());
    await page.route('https://fonts.gstatic.com/**',r=>r.abort());
    await page.setViewportSize({width,height:844});
    await page.emulateMedia({colorScheme:theme==='auto-light'||theme==='daylight'?'light':'dark',reducedMotion:'reduce'});
    await page.addInitScript(({data,mode})=>{localStorage.setItem('atlas:data:v1',JSON.stringify(data));localStorage.setItem('atlas:theme',mode);},{data:fixture,mode:theme.startsWith('auto')?'auto':theme});
    await page.goto('./');
    await expect(page.locator('.trip-row')).toHaveCount(2);
    await expect(page.locator('.app-header')).toHaveCSS('backdrop-filter','blur(8px)');
    await expect(page.locator('.bottom-nav')).toHaveCSS('backdrop-filter',width<=640?'blur(10px)':'none');
    const output=name=>info.outputPath(name);
    await compare(page,'home',output);
    await page.getByRole('button',{name:'Actions for Sunday Picnic'}).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await compare(page,'card-menu',output);
    await page.keyboard.press('Escape');
    await page.goto('./ventures');await page.reload();await expect(page.getByRole('heading',{name:'All Ventures',exact:true})).toBeVisible();await expect(page.locator('.trip-row')).toHaveCount(2);await compare(page,'all',output);
    await page.goto('./settings');await page.reload();await expect(page.getByRole('button',{name:'Storm',exact:true})).toBeVisible();await compare(page,'settings',output);
    await page.goto('./new');await page.reload();await page.getByRole('textbox',{name:'Destination'}).fill('Picnic');await compare(page,'wizard-scene',output);
    await page.getByRole('button',{name:'Next →',exact:true}).click();await expect(page.getByRole('group',{name:'Date planning mode'})).toBeVisible();await compare(page,'wizard-schedule',output);
    await page.getByRole('button',{name:/^set for date decision$/i}).click();await compare(page,'wizard-decision',output);
    for(const tab of ['plan','dates','explore','itinerary','setup','budget']){
      await page.goto(`./ventures/${fixture.trips[0].id}/${tab}`);await page.reload();await expect(page.getByRole('heading',{name:'Sunday Picnic',exact:true})).toBeVisible();await compare(page,`workspace-${tab}`,output);
    }
    await page.goto(`./ventures/${fixture.trips[0].id}/print`);await page.reload();await expect(page.locator('.print-page')).toBeVisible();await page.emulateMedia({media:'print'});await compare(page,'print',output);
  });
}
