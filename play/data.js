// Turns the tracker data into the chapters of the playable CV.
// Nothing personal lives in this file: everything comes from data/tracker.json at runtime.
//
// Optional config in tracker.json (top-level "play" key):
//   { "name": "…", "tagline": "…",
//     "chapters": [{ "match": ["SD"], "title": "…", "theme": "prairie|campus|rainforest|savanna|city" }, …] }
// "match" strings are compared with the end of each activity's location ("City, ST" → "ST").
// Without config, activities are grouped by that region and themes are assigned in turn.

import { CATEGORIES, category, activityDates, activitySort } from '../js/model.js';

export const THEMES = ['campus', 'city', 'prairie', 'rainforest', 'savanna'];

const region = (loc) => {
  const parts = String(loc || '').split(',').map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : '';
};
const city = (loc) => String(loc || '').split(',')[0].trim();
const ym = (s) => String(s || '').slice(0, 7);
const yearOf = (a) => {
  if (a.start) return a.start.slice(0, 4);
  const m = String(a.dateText || '').match(/(19|20)\d{2}/);
  return m ? m[0] : '';
};

export function buildChapters(s) {
  const cfg = s.play || {};
  const onCv = s.activities.filter((a) => a.onCv !== false);
  const entries = onCv.filter((a) => category(a.category).style === 'entry' && a.location);
  const honors = onCv.filter((a) => category(a.category).style === 'line');
  const skills = onCv.filter((a) => category(a.category).style === 'skills');

  // Group entries into chapters.
  const groups = new Map();
  const cfgFor = (a) => (cfg.chapters || []).find((c) => (c.match || []).some((m) => {
    const loc = String(a.location || '').toLowerCase(), k = String(m).toLowerCase();
    return region(a.location).toLowerCase() === k || loc.endsWith(k) || loc.includes(k);
  }));
  for (const a of entries) {
    const c = cfgFor(a);
    const key = c ? `cfg:${(cfg.chapters || []).indexOf(c)}` : `r:${region(a.location)}`;
    if (!groups.has(key)) groups.set(key, { key, cfg: c || null, items: [] });
    groups.get(key).items.push(a);
  }

  let chapters = [...groups.values()].map((g) => {
    const starts = g.items.map((a) => ym(a.start)).filter(Boolean).sort();
    const ends = g.items.map((a) => (a.current ? '9999' : ym(a.end || a.start))).filter(Boolean).sort();
    const cities = {};
    for (const a of g.items) cities[a.location] = (cities[a.location] || 0) + 1 + (a.category === 'education' ? 5 : 0);
    const place = Object.entries(cities).sort((x, y) => y[1] - x[1])[0]?.[0] || '';
    return {
      key: g.key,
      title: g.cfg?.title || city(place) || 'Somewhere',
      place,
      theme: g.cfg?.theme || '',
      start: starts[0] || '',
      end: ends[ends.length - 1] || '',
      stations: g.items.slice().sort((a, b) => order(a) - order(b) || activitySort(a, b)).map(toStation),
      honors: [],
    };
  });

  // Chronological, and the config order breaks ties.
  chapters.sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
  chapters.forEach((c, i) => {
    if (!THEMES.includes(c.theme)) c.theme = THEMES[i % THEMES.length];
    c.index = i;
    c.years = yearSpan(c.start, c.end);
  });
  if (!chapters.length) return { chapters, skills: [], honorsTotal: 0, cfg };

  // Honors go to the chapter whose organization matches, else to where he was based that year.
  for (const h of honors) {
    const org = String(h.organization || '').toLowerCase();
    let ch = org && chapters.find((c) => c.stations.some((st) => st.organization.toLowerCase().includes(org) || org.includes(st.organization.toLowerCase().split(' (')[0])));
    if (!ch) {
      // Otherwise the "home" chapter of that year: the latest-starting chapter with an education entry or 3+ stops.
      const y = yearOf(h);
      const homes = chapters.filter((c) => c.stations.some((st) => st.kind === 'education') || c.stations.length >= 3);
      ch = (y && homes.filter((c) => c.start && c.start.slice(0, 4) <= y).pop()) || chapters[0];
    }
    ch.honors.push({ id: h.id, title: h.title || 'Award', organization: h.organization || '', date: activityDates(h), detail: (h.bullets || []).join('; ') });
  }

  // Publications and talks: one library in the chapter covering most of them.
  const pubs = s.projects.filter((p) => p.stage === 'published').map((p) => ({ title: p.title, venue: p.venue || '' }));
  const talks = s.presentations.filter((p) => ['presented', 'accepted'].includes(p.status))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .map((p) => ({ title: p.title, venue: p.conference || '', date: p.date || '', types: p.types || [] }));
  if (pubs.length || talks.length) {
    const dates = talks.map((t) => ym(t.date)).filter(Boolean);
    const score = (c) => dates.filter((d) => d >= c.start && d <= c.end).length;
    const home = chapters.slice().sort((a, b) => score(b) - score(a) || b.stations.length - a.stations.length)[0];
    home.stations.splice(Math.min(2, home.stations.length), 0, {
      id: 'library', kind: 'library', organization: 'Publications & Presentations', title: '', location: '', dates: '',
      label: 'Library', bullets: [], pubs, talks,
    });
  }

  return { chapters, skills: skills.map((a) => ({ title: a.title, items: a.bullets || [] })), honorsTotal: honors.length, cfg };
}

// Education first in each chapter, then the CV's own section order.
const order = (a) => CATEGORIES.findIndex((c) => c.id === category(a.category).id);

function toStation(a) {
  return {
    id: a.id,
    kind: category(a.category).id,
    section: category(a.category).label,
    organization: a.organization || 'Organization',
    title: a.title || '',
    location: a.location || '',
    dates: activityDates(a),
    hours: a.hours || '',
    bullets: a.bullets || [],
    label: shortName(a.organization || a.title || ''),
  };
}

// "Some Long Organization Name (SLON)" → "SLON"; long names are shortened for signposts.
function shortName(org) {
  const paren = org.match(/\(([^)]{2,12})\)\s*$/);
  if (paren) return paren[1];
  const clean = org.replace(/\s+[–-]\s+.*$/, '');
  return clean.length > 34 ? clean.slice(0, 32).replace(/\s+\S*$/, '') + '…' : clean;
}

function yearSpan(start, end) {
  const a = start.slice(0, 4), b = end === '9999' ? 'Present' : end.slice(0, 4);
  if (!a) return b || '';
  return !b || a === b ? a : `${a} – ${b}`;
}
