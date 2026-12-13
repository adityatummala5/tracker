// Turns the tracker data into the chapters of the playable CV.
// Nothing personal lives in this file: everything comes from data/tracker.json at runtime.
//
// Optional config in tracker.json (top-level "play" key):
//   name, tagline
//   chapters: [{ match: ["SD"], title, subtitle, theme, projects: [projectId…], features: [{ type: "pond"|"soccer"|… }] }]
//     "match" strings are compared with the end of each activity's location ("City, ST" → "ST").
//   extraStops: activity-shaped entries shown only in the game (e.g. high school activities)
//   extraProjects: project-shaped entries shown only in the game (e.g. science fair projects),
//     with "chapter" (a match string) and optional "mergeWith" (a project id they continue)
// Without config, activities are grouped by region and themes are assigned in turn.

import { CATEGORIES, category, activityDates, activitySort } from '../js/model.js';

export const THEMES = ['campus', 'city', 'prairie', 'rainforest', 'savanna'];
const PROJECT_STAGES = ['published', 'accepted', 'revision', 'submitted', 'in_progress'];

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
const matches = (loc, m) => {
  const l = String(loc || '').toLowerCase(), k = String(m).toLowerCase();
  return region(loc).toLowerCase() === k || l.endsWith(k) || l.includes(k);
};

export function buildChapters(s) {
  const cfg = s.play || {};
  const cfgChapters = cfg.chapters || [];
  const onCv = s.activities.filter((a) => a.onCv !== false);
  const extra = (cfg.extraStops || []).map((a, i) => ({ id: a.id || `extra-${i}`, ...a }));
  const entries = [...onCv, ...extra].filter((a) => category(a.category).style === 'entry' && a.location);
  const honors = onCv.filter((a) => category(a.category).style === 'line');
  const skills = onCv.filter((a) => category(a.category).style === 'skills');

  // Group entries into chapters.
  const groups = new Map();
  const cfgFor = (loc) => cfgChapters.find((c) => (c.match || []).some((m) => matches(loc, m)));
  for (const a of entries) {
    const c = cfgFor(a.location);
    const key = c ? `cfg:${cfgChapters.indexOf(c)}` : `r:${region(a.location)}`;
    if (!groups.has(key)) groups.set(key, { key, cfg: c || null, items: [] });
    groups.get(key).items.push(a);
  }

  const chapters = [...groups.values()].map((g) => {
    const starts = g.items.map((a) => ym(a.start)).filter(Boolean).sort();
    const ends = g.items.map((a) => (a.current ? '9999' : ym(a.end || a.start))).filter(Boolean).sort();
    const cities = {};
    for (const a of g.items) cities[a.location] = (cities[a.location] || 0) + 1 + (a.category === 'education' ? 5 : 0);
    const place = Object.entries(cities).sort((x, y) => y[1] - x[1])[0]?.[0] || '';
    return {
      key: g.key, cfg: g.cfg,
      title: g.cfg?.title || city(place) || 'Somewhere',
      subtitle: g.cfg?.subtitle || '',
      place,
      theme: g.cfg?.theme || '',
      features: g.cfg?.features || [],
      landmarks: g.cfg?.landmarks || [],
      start: starts[0] || '',
      end: ends[ends.length - 1] || '',
      activities: g.items.slice().sort((a, b) => order(a) - order(b) || activitySort(a, b)).map(toStation),
      projects: [],
      honors: [],
    };
  });
  chapters.sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
  chapters.forEach((c, i) => {
    if (!THEMES.includes(c.theme)) c.theme = THEMES[i % THEMES.length];
    c.index = i;
    c.years = yearSpan(c.start, c.end);
  });
  if (!chapters.length) return { chapters, skills: [], honorsTotal: 0, cfg };

  const homes = chapters.filter((c) => c.activities.some((st) => st.kind === 'education') || c.activities.length >= 3);
  const homeFor = (y) => (y && homes.filter((c) => c.start && c.start.slice(0, 4) <= y).pop()) || chapters[0];
  const current = homes[homes.length - 1] || chapters[chapters.length - 1];

  // ---------- projects ----------
  const extraProjects = (cfg.extraProjects || []).map((p, i) => ({ id: p.id || `xp-${i}`, ...p }));
  const mergedInto = new Map(extraProjects.filter((p) => p.mergeWith).map((p) => [p.mergeWith, p]));
  const talksAll = s.presentations.filter((p) => ['presented', 'accepted'].includes(p.status));
  const linked = new Set();
  const talksFor = (id) => talksAll.filter((t) => t.projectId === id && !linked.has(t.id)).map((t) => (linked.add(t.id), talk(t)));
  // Unlinked talks find their project by shared distinctive words in the title.
  const words = (t) => new Set(String(t).toLowerCase().match(/[a-z][a-z-]{4,}/g)?.filter((w) => !STOP.has(w)) || []);
  const projs = s.projects.filter((p) => PROJECT_STAGES.includes(p.stage));
  for (const t of talksAll) {
    if (t.projectId) continue;
    const tw = words(t.title);
    let best = null, bestN = 1;
    for (const p of projs) { const n = [...words(p.title)].filter((w) => tw.has(w)).length; if (n > bestN) { best = p; bestN = n; } }
    if (best) t._project = best.id;
  }
  const extraTalks = (id) => talksAll.filter((t) => t._project === id && !linked.has(t.id)).map((t) => (linked.add(t.id), talk(t)));

  const chapterForProject = (id, fallbackYear) => chapters.find((c) => (c.cfg?.projects || []).includes(id)) || (fallbackYear ? homeFor(fallbackYear) : current);
  for (const p of projs) {
    if (mergedInto.has(p.id)) continue;
    const talks = [...talksFor(p.id), ...extraTalks(p.id)];
    const year = talks.map((t) => t.date.slice(0, 4)).filter(Boolean).sort()[0] || '';
    chapterForProject(p.id).projects.push(projectStation({
      id: p.id, title: p.title, stage: p.stage, venue: p.venue, authors: p.authors, links: p.links, year, talks,
    }));
  }
  for (const x of extraProjects) {
    const base = x.mergeWith ? s.projects.find((p) => p.id === x.mergeWith) : null;
    const talks = base ? [...talksFor(base.id), ...extraTalks(base.id)] : [];
    const ch = chapters.find((c) => c.cfg && (c.cfg.match || []).includes(x.chapter)) || chapterForProject(x.id, String(x.year || ''));
    ch.projects.push(projectStation({
      id: x.id, title: x.title, stage: x.stage || 'isef', venue: x.venue, authors: x.authors, year: String(x.year || ''),
      abstract: x.abstract, awards: x.awards, links: [...(x.links || []), ...(base?.links || [])], talks,
      published: base ? { venue: base.venue, title: base.title, stage: base.stage } : null,
    }));
  }
  for (const c of chapters) c.projects.sort((a, b) => (a.year || '9999').localeCompare(b.year || '9999'));

  // Talks about an activity go on its stop; the rest on a podium in the chapter of their year.
  const leftovers = new Map();
  for (const t of talksAll) {
    if (linked.has(t.id)) continue;
    const hay = `${t.title} ${t.conference}`.toLowerCase();
    const st = chapters.flatMap((c) => c.activities).find((a) => a.organization.length > 8 && hay.includes(a.organization.toLowerCase().replace(/\s*\(.*\)$/, '')));
    if (st) { (st.talks ||= []).push(talk(t)); continue; }
    const ch = homeFor(String(t.date || '').slice(0, 4));
    if (!leftovers.has(ch)) leftovers.set(ch, []);
    leftovers.get(ch).push(talk(t));
  }
  for (const [ch, talks] of leftovers) {
    ch.activities.push({ id: `podium-${ch.index}`, kind: 'podium', section: 'Presentations', organization: 'Talks & Posters', title: '', location: '', dates: '', bullets: [], label: 'Talks & Posters', talks });
  }

  // Interleave: a project, then a few other stops, so projects are spread around the loop.
  for (const c of chapters) {
    const out = [], A = c.activities.slice(), P = c.projects.slice();
    const per = P.length ? Math.max(1, Math.round(A.length / (P.length + 1))) : 0;
    const edu = A.findIndex((a) => a.kind === 'education');
    if (edu >= 0) out.push(...A.splice(edu, 1));
    while (A.length || P.length) {
      if (P.length) out.push(P.shift());
      for (let k = 0; k < (per || A.length) && A.length; k++) out.push(A.shift());
    }
    c.stations = out;
  }

  // Honors go to the chapter whose organization matches, else to where he was based that year.
  for (const h of honors) {
    const org = String(h.organization || '').toLowerCase();
    let ch = org && chapters.find((c) => c.activities.some((st) => st.organization.toLowerCase().includes(org) || org.includes(st.organization.toLowerCase().split(' (')[0])));
    if (!ch) ch = homeFor(yearOf(h));
    ch.honors.push({ id: h.id, title: h.title || 'Award', organization: h.organization || '', date: activityDates(h), detail: (h.bullets || []).join('; ') });
  }

  return { chapters, skills: skills.map((a) => ({ title: a.title, items: a.bullets || [] })), honorsTotal: honors.length, cfg };
}

const STOP = new Set(['study', 'analysis', 'among', 'based', 'novel', 'using', 'patient', 'patients', 'through', 'their', 'between', 'toward', 'towards', 'review', 'project', 'approach', 'design', 'implications', 'technology', 'validation', 'testing']);

const talk = (t) => ({ title: t.title, venue: t.conference || '', date: t.date || '', types: t.types || [] });

function projectStation(p) {
  return {
    ...p, kind: 'project', section: 'Research project',
    organization: p.title, topic: topicOf(`${p.title} ${p.venue || ''}`),
    label: shortTitle(p.title), bullets: [], awards: p.awards || [], talks: p.talks || [], links: p.links || [],
  };
}

// A picture for the exhibit, from words in the title.
function topicOf(t) {
  const s = t.toLowerCase();
  if (/mri|deep brain|neuro|lead construct|electrode/.test(s)) return 'brain';
  if (/thin-film|deposition|fabricat|substrate/.test(s)) return 'wafer';
  if (/smallpox|virus|viral|mpox|inhaled|airborne/.test(s)) return 'virus';
  if (/opioid|tamper|substance|addiction|drug/.test(s)) return 'pill';
  if (/language model|llm|artificial intelligence|\bai\b|scribe|machine learning/.test(s)) return 'ai';
  if (/heart|cardi/.test(s)) return 'heart';
  if (/rare disease|genetic|hack/.test(s)) return 'dna';
  if (/labor|rural|economic|medicare|medicaid|nursing home|value-based|policy|nhanes/.test(s)) return 'chart';
  if (/language|literacy|communication|fingerspelling|asl|qualitative|interview|embodied|identity|social context/.test(s)) return 'speech';
  if (/global|conservation/.test(s)) return 'globe';
  return 'flask';
}

// "A Novel Lead Construct to Reduce MRI-Induced RF Heating: Construction, …" → a signpost-sized title
function shortTitle(t) {
  let s = String(t).replace(/^[A-Z]{2,6} Project:\s*/, '').split(/[:?—]|\.\s|\.$/)[0].trim();
  if (s.length > 40) s = s.slice(0, 38).replace(/\s+\S*$/, '') + '…';
  return s;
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
