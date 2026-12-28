import { validGear } from './gear';
import { foodStyles } from './board';
import { validWhen } from './dayParts';
import { migrateData } from './migrate';
import { CATEGORIES, SCHEMA_VERSION, type AtlasData, type PlanDecision, type Trip } from './types';

function validateBoard(trip: Trip, fail: (message: string) => never) {
  const invalid = () => fail('Invalid Plan Board for “' + trip.name + '”.');
  if (trip.decisions !== undefined && !Array.isArray(trip.decisions)) invalid();
  const groups = new Map<string, { decision: PlanDecision; selected: number; total: number }>();
  for (const d of trip.decisions ?? []) {
    if (!d || typeof d.id !== 'string' || !d.id || groups.has(d.id) ||
        typeof d.title !== 'string' || !CATEGORIES.some(c => c.id === d.category) ||
        (d.foodStyle !== undefined && (d.category !== 'food' || typeof d.foodStyle !== 'string' || !Object.hasOwn(foodStyles, d.foodStyle))) ||
        (d.boardQuestion !== undefined && (d.boardQuestion !== true || d.mode !== 'question' ||
          (d.category !== 'flights' && d.category !== 'transport'))) ||
        (d.when !== undefined && !validWhen(d.when)) ||
        (d.mode !== 'direct' && d.mode !== 'question') ||
        (d.day !== null && (!Number.isSafeInteger(d.day) || d.day < 0))) invalid();
    groups.set(d.id, { decision: d, selected: 0, total: 0 });
  }
  const ids = new Set<string>();
  for (const c of trip.candidates) {
    if (!c || typeof c.id !== 'string' || !c.id || ids.has(c.id) || typeof c.name !== 'string' ||
        !CATEGORIES.some(category => category.id === c.category) || !['selected', 'considering', 'rejected'].includes(c.status) ||
        (c.day != null && (!Number.isSafeInteger(c.day) || c.day < 0))) invalid();
    if (c.placeKind !== undefined && c.placeKind !== 'public' && c.placeKind !== 'home') invalid();
    ids.add(c.id);
    if (c.decisionId === undefined) {
      if (groups.has('saved-' + c.id)) invalid();
      continue;
    }
    const group = groups.get(c.decisionId);
    if (!group || group.decision.category !== c.category || (c.day ?? null) !== group.decision.day ||
        (c.plannerVote !== undefined && typeof c.plannerVote !== 'boolean') ||
        (c.time !== undefined && typeof c.time !== 'string') ||
        (c.booked !== undefined && typeof c.booked !== 'boolean')) return invalid();
    group.total++;
    if (c.status === 'selected' && ++group.selected > 1) invalid();
  }
  for (const d of trip.decisions ?? []) {
    const group = groups.get(d.id)!;
    if (d.mode === 'direct' && (group.total !== 1 || group.selected !== 1)) invalid();
  }
}

/**
 * Structural validation for data loaded from the browser or a Gist.
 * Throws a descriptive error instead of silently repairing data — a corrupt file must be noticed.
 */
export function parseAtlasData(raw: unknown, source: string): AtlasData {
  const fail = (msg: string): never => {
    throw new Error(`${source}: ${msg}`);
  };
  if (typeof raw !== 'object' || raw === null) fail('data is not an object.');
  const d = raw as Record<string, unknown>;
  if (d.schemaVersion !== SCHEMA_VERSION) {
    fail(`unsupported schemaVersion ${String(d.schemaVersion)} (this version of ifcancan reads version ${SCHEMA_VERSION}).`);
  }
  if (typeof d.updatedAt !== 'string') fail('missing updatedAt.');
  if (typeof d.profile !== 'object' || d.profile === null) fail('missing profile.');
  const p = d.profile as Record<string, unknown>;
  if (!Array.isArray(p.interests)) fail('profile.interests must be a list.');
  if (!Array.isArray(d.trips)) fail('trips must be a list.');
  (d.trips as unknown[]).forEach((t, i) => {
    if (typeof t !== 'object' || t === null) fail(`Venture ${i + 1} is not an object.`);
    const tr = t as Record<string, unknown>;
    for (const key of ['id', 'name', 'destination', 'currency']) {
      if (typeof tr[key] !== 'string') fail(`Venture ${i + 1} is missing "${key}".`);
    }
    if (tr.briefShared !== undefined && typeof tr.briefShared !== 'boolean') fail('Invalid Venture brief privacy setting.');
    if (tr.planningHeadcount !== undefined && (typeof tr.planningHeadcount !== 'number' ||
        !Number.isInteger(tr.planningHeadcount) || tr.planningHeadcount < 1 || tr.planningHeadcount > 2147483647)) {
      fail('The planning headcount must be a positive whole number.');
    }
    if (tr.timeZone !== undefined && typeof tr.timeZone !== 'string') fail(`Venture "${String(tr.name)}" has a time zone that isn't text.`);
    if (tr.budgetTotal !== null && typeof tr.budgetTotal !== 'number') fail(`Venture "${String(tr.name)}" has no numeric budgetTotal or null budget target.`);
    if (tr.budgetBasis !== undefined && tr.budgetBasis !== 'total' && tr.budgetBasis !== 'perPerson') {
      fail(`Venture "${String(tr.name)}" has an unknown budget basis "${String(tr.budgetBasis)}".`);
    }
    if (tr.budgetBasis === 'perPerson' && tr.budgetPerPerson !== null && typeof tr.budgetPerPerson !== 'number') {
      fail(`Venture "${String(tr.name)}" has a per-person budget basis but no numeric per-person amount or null.`);
    }
    for (const key of ['dateOptions', 'candidates']) {
      if (!Array.isArray(tr[key])) fail(`Venture "${String(tr.name)}" has no ${key} list.`);
    }
    const gear = (t as Trip).gear;
    if (gear !== undefined && !validGear(gear)) fail('Invalid gear list.');
    validateBoard(t as Trip, fail);
    if (typeof tr.travelers !== 'object' || tr.travelers === null) fail(`Venture "${String(tr.name)}" has no travelers.`);
  });
  return migrateData(raw as AtlasData);
}
