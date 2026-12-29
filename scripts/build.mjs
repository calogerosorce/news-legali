#!/usr/bin/env node
// Hub News Legali — raccoglie notizie da fonti ufficiali e pubblica JSON statici.
// Uso: node scripts/build.mjs [--offline]   (--offline = rigenera i JSON dall'archivio senza scaricare)

import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES, isGuNoise } from './lib/sources.mjs';
import { AREAS, AREA_IDS, classify } from './lib/areas.mjs';
import { enrichWithAI } from './lib/ai.mjs';
import { codice, parseApprovate, paginaProposte } from './lib/proposte.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARCHIVE = path.join(ROOT, 'data', 'archive.json');
const STATUS_IN = path.join(ROOT, 'data', 'sources-state.json');
const API = path.join(ROOT, 'api');
const APPROVED_STORE = path.join(ROOT, 'data', 'approvate.json');
const PROPOSTE = path.join(ROOT, 'proposte');
const LINKS = path.join(ROOT, 'data', 'link-proposte.json'); // slug -> codice segreto della pagina proposte

const KEEP_DAYS = 150;       // quanto restano in archivio le notizie
const MAX_ARCHIVE = 2500;
const PER_AREA = 40;         // notizie per file api/<area>.json
const ALL_LIMIT = 120;
const PER_STUDIO = 80;      // notizie per file api/studi/<studio>.json
const STALE_HOURS = 72;      // fonte in errore da più di N ore => il workflow fallisce (email da GitHub)

const offline = process.argv.includes('--offline');
const log = (...a) => console.log(...a);

async function readJson(p, fallback) {
  try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fallback; }
}

function daysAgo(n) {
  return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

const PUBLIC_FIELDS = ['id', 'source', 'sourceLabel', 'kind', 'headline', 'body', 'title', 'subtitle', 'summary', 'plain', 'url', 'date', 'areas'];

// Rende leggibili le massime "a catena" (Cassazione, Corte costituzionale):
// "Libertà vigilata - Condannato a ... - Applicabilità." ->
// headline "Libertà vigilata", body "Condannato a … · Applicabilità."
function readable(i) {
  const out = { ...i, headline: i.title, body: '' };
  if (!/^(cass-|gu-s1)/.test(i.source || '')) return out;
  const seg = String(i.title).split(/\s+[-–]\s*(?=[A-ZÀ-Ý«"“(0-9])/).map((x) => x.trim()).filter(Boolean);
  if (seg.length >= 2 && seg[0].length <= 80) {
    out.headline = seg[0].replace(/[.;:]$/, '');
    out.body = seg.slice(1).join(' · ');
  }
  return out;
}

const pub = (raw) => {
  const i = readable(raw);
  return Object.fromEntries(PUBLIC_FIELDS.filter((k) => i[k] != null && i[k] !== '').map((k) => [k, i[k]]));
};

function sortItems(a, b) {
  return (b.date || '').localeCompare(a.date || '')
    || (b.weight || 0) - (a.weight || 0)
    || (b.firstSeen || '').localeCompare(a.firstSeen || '');
}

async function main() {
  const now = new Date().toISOString();
  const archive = await readJson(ARCHIVE, { items: [] });
  const state = await readJson(STATUS_IN, {});
  const byId = new Map(archive.items.map((i) => [i.id, i]));
  const report = [];

  if (!offline) {
    const memos = Object.fromEntries(SOURCES.map((s) => [s.id, { ...(state[s.id]?.memo || {}) }]));
    const results = await Promise.allSettled(SOURCES.map((s) => s.fetch({ memo: memos[s.id], log })));
    results.forEach((r, idx) => {
      const s = SOURCES[idx];
      const st = state[s.id] || {};
      if (r.status === 'fulfilled') {
        const items = r.value;
        let added = 0;
        for (const it of items) {
          const prev = byId.get(it.id);
          if (prev) {
            // aggiorna i campi della fonte, conserva firstSeen e spiegazione AI
            byId.set(it.id, { ...prev, ...it, firstSeen: prev.firstSeen, plain: prev.plain });
          } else {
            byId.set(it.id, { ...it, firstSeen: now });
            added++;
          }
        }
        // 0 notizie da una fonte che ne dava = probabile cambio di layout: segnalalo
        const suspicious = items.length === 0 && (st.lastCount || 0) > 0;
        state[s.id] = {
          label: s.label, url: s.url,
          lastOk: suspicious ? st.lastOk : now,
          lastCount: items.length, lastAdded: added,
          lastError: suspicious ? 'Nessuna notizia estratta (layout cambiato?)' : null,
          lastAttempt: now,
          memo: memos[s.id],
        };
        log(`✔ ${s.label}: ${items.length} notizie (${added} nuove)${suspicious ? ' ⚠ 0 estratte' : ''}`);
      } else {
        state[s.id] = { ...st, label: s.label, url: s.url, lastError: String(r.reason?.message || r.reason), lastAttempt: now };
        log(`✘ ${s.label}: ${state[s.id].lastError}`);
      }
      report.push({ id: s.id, ...state[s.id] });
    });
  }

  // riclassifica tutto l'archivio con le regole attuali e scarta il rumore G.U.
  for (const [id, i] of byId) {
    if (i._ct == null) continue;
    if (i.source === 'gu-sg' && isGuNoise(i._ct)) { byId.delete(id); continue; }
    const areas = classify(i._ct, i._fa || []);
    if (i.source === 'gu-sg' && /conferenza (unificata|permanente)/i.test(i._ct)
        && !areas.some((a) => !['civile', 'amministrativo', 'professione', 'generale'].includes(a))) { byId.delete(id); continue; }
    i.areas = areas.length ? areas : ['generale'];
  }

  // pulizia archivio
  const minDate = daysAgo(KEEP_DAYS);
  let items = [...byId.values()].filter((i) => (i.date || '') >= minDate).sort(sortItems).slice(0, MAX_ARCHIVE);

  // spiegazioni AI (opzionali)
  const ai = await enrichWithAI(items, log);
  if (ai.enabled) log(`AI: ${ai.done} spiegazioni generate (${ai.model})`);

  // scrittura
  await mkdir(path.dirname(ARCHIVE), { recursive: true });
  await mkdir(API, { recursive: true });
  await writeFile(ARCHIVE, JSON.stringify({ updatedAt: now, items }, null, 1));
  await writeFile(STATUS_IN, JSON.stringify(state, null, 1));

  const meta = (extra = {}) => ({
    updatedAt: now,
    disclaimer: 'Rassegna automatica da fonti istituzionali. Fa fede il testo pubblicato dalla fonte ufficiale.',
    ...extra,
  });

  await writeFile(path.join(API, 'all.json'), JSON.stringify({ ...meta({ area: 'all' }), items: items.slice(0, ALL_LIMIT).map(pub) }));
  const areaIds = [...AREA_IDS, 'generale'];
  for (const a of areaIds) {
    const list = items.filter((i) => i.areas?.includes(a)).slice(0, PER_AREA).map(pub);
    await writeFile(path.join(API, `${a}.json`), JSON.stringify({ ...meta({ area: a, label: AREAS[a]?.label || 'Generale' }), items: list }));
  }
  // Profili degli studi clienti: un file per studio con le sue materie (config/studi.json)
  const studi = await readJson(path.join(ROOT, 'config', 'studi.json'), {});
  await mkdir(path.join(API, 'studi'), { recursive: true });
  await mkdir(PROPOSTE, { recursive: true });
  // notizie approvate dagli studi (config/approvate.txt) e copie salvate, così restano anche oltre i 150 giorni
  let approvateTxt = '';
  try { approvateTxt = await readFile(path.join(ROOT, 'config', 'approvate.txt'), 'utf8'); } catch {}
  const approvateCfg = parseApprovate(approvateTxt, Object.keys(studi));
  const store = await readJson(APPROVED_STORE, {});
  const byCode = new Map(items.map((i) => [codice(i.id), i]));
  // ogni studio ha una pagina proposte con indirizzo segreto (niente nomi nell'URL, nessun elenco pubblico)
  const links = await readJson(LINKS, {});
  const B32 = 'abcdefghijkmnpqrstuvwxyz23456789';
  const token = (slug) => (links[slug] ||= [...randomBytes(16)].map((b) => B32[b % 32]).join(''));
  for (const [slug, cfg] of Object.entries(studi)) {
    if (slug.startsWith('_') || !/^[a-z0-9-]+$/.test(slug)) continue;
    const aree = (cfg.aree || []).filter((a) => areaIds.includes(a));
    if (!aree.length) { log(`⚠ studio ${slug}: nessuna area valida`); continue; }
    // "escludi": scarta le notizie di aree non pertinenti (es. lavoro per chi fa successioni),
    // salvo che riguardino anche la materia principale dello studio (la prima della lista).
    // "salva" (facoltativo): altre materie che, come la principale, tengono la notizia anche se tocca un'area esclusa.
    const escludi = (cfg.escludi || []).filter((a) => areaIds.includes(a));
    const salva = [aree[0], ...(cfg.salva || []).filter((a) => aree.includes(a))];
    const list = items
      .filter((i) => i.areas?.some((a) => aree.includes(a)))
      .filter((i) => !escludi.length || i.areas.some((a) => salva.includes(a)) || !i.areas.some((a) => escludi.includes(a)))
      // la materia principale dello studio viene mostrata per prima (se recente, ultimi 45 giorni)
      .sort((a, b) => {
        const recent = daysAgo(45);
        const pa = a.areas.includes(aree[0]) && a.date >= recent ? 1 : 0;
        const pb = b.areas.includes(aree[0]) && b.date >= recent ? 1 : 0;
        return pb - pa || sortItems(a, b);
      })
      ;
    // approvate: codici da config/approvate.txt (e, facoltativo, "approvate" in studi.json)
    const codes = [...new Set([...(approvateCfg[slug] || []), ...(cfg.approvate || []).map((c) => String(c).trim().toUpperCase())])];
    const st = (store[slug] ||= {});
    for (const c of codes) {
      const it = byCode.get(c);
      if (it) st[c] = { ...it, approvedAt: st[c]?.approvedAt || now };
      else if (!st[c]) log(`⚠ studio ${slug}: codice ${c} non trovato nell'archivio`);
    }
    for (const c of Object.keys(st)) if (!codes.includes(c)) delete st[c]; // approvazione ritirata
    const approved = Object.values(st).sort(sortItems);
    const aree_ = aree.map((a) => ({ id: a, label: AREAS[a]?.label || 'Novità normative' }));
    // con almeno un'approvazione il sito mostra solo le notizie approvate
    await writeFile(path.join(API, 'studi', `${slug}.json`), JSON.stringify({
      ...meta({ studio: slug, modo: approved.length ? 'approvate' : 'automatico' }),
      ...(approved.length ? { disclaimer: 'Notizie selezionate dallo studio da fonti istituzionali. Fa fede il testo pubblicato dalla fonte ufficiale.' } : {}),
      aree: aree_,
      items: (approved.length ? approved : list).slice(0, PER_STUDIO).map(pub),
    }));
    // proposte della settimana: le migliori degli ultimi 7 giorni non ancora approvate (si allarga se sono poche)
    const fresh = (days) => list.filter((i) => !st[codice(i.id)] && ((i.date || '') >= daysAgo(days) || (i.firstSeen || '').slice(0, 10) >= daysAgo(days)));
    let pool = fresh(7); if (pool.length < 5) pool = fresh(21);
    const candidati = pool
      .sort((a, b) => (b.areas.includes(aree[0]) - a.areas.includes(aree[0])) || ((b.weight || 0) - (a.weight || 0)) || sortItems(a, b))
      .slice(0, 8).map((i) => ({ ...readable(i), code: codice(i.id) }));
    const settimana = `settimana del ${new Date(now).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric' })}`;
    if (!slug.startsWith('esempio-')) {
      await writeFile(path.join(PROPOSTE, `${token(slug)}.html`), paginaProposte({ slug, nome: cfg.nome || slug, aree: aree_, candidati, approvate: approved.length, settimana, now }));
    }
  }
  for (const s of Object.keys(store)) if (!studi[s]) delete store[s];
  await writeFile(APPROVED_STORE, JSON.stringify(store, null, 1));
  for (const s of Object.keys(links)) if (!studi[s]) delete links[s];
  await writeFile(LINKS, JSON.stringify(links, null, 1));
  // via le pagine vecchie (studi rimossi, vecchi indirizzi con il nome, eventuale indice)
  const keep = new Set(Object.entries(links).filter(([s]) => !s.startsWith('esempio-')).map(([, t]) => `${t}.html`));
  keep.add('index.html'); // reindirizza al portfolio
  for (const f of await readdir(PROPOSTE)) if (!keep.has(f)) await unlink(path.join(PROPOSTE, f));

  const areasIndex = areaIds.map((a) => ({
    id: a, label: AREAS[a]?.label || 'Generale',
    count: items.filter((i) => i.areas?.includes(a)).length,
    url: `api/${a}.json`,
  }));
  await writeFile(path.join(API, 'areas.json'), JSON.stringify({ updatedAt: now, areas: areasIndex }, null, 1));
  await writeFile(path.join(API, 'status.json'), JSON.stringify({
    updatedAt: now, totalItems: items.length, ai,
    sources: Object.entries(state).map(([id, { memo, ...s }]) => ({ id, ...s })),
  }, null, 1));

  log(`Archivio: ${items.length} notizie. Per area: ${areasIndex.map((a) => `${a.id}=${a.count}`).join(', ')}`);

  // Allarme: fonte ferma da troppo tempo -> exit 1 così GitHub manda l'email di workflow fallito.
  // I JSON vengono comunque scritti (e committati dal workflow) prima di uscire.
  if (!offline) {
    const staleLimit = Date.now() - STALE_HOURS * 3600000;
    const optional = new Set(SOURCES.filter((s) => s.optional).map((s) => s.id));
    const ferme = Object.entries(state).filter(([, s]) => s.lastError && (!s.lastOk || Date.parse(s.lastOk) < staleLimit));
    for (const [id, s] of ferme.filter(([id]) => optional.has(id))) {
      log(`Avviso: fonte facoltativa ferma da oltre ${STALE_HOURS}h: ${id} (${s.lastError})`);
    }
    const stale = ferme.filter(([id]) => !optional.has(id));
    if (stale.length) {
      console.error(`ATTENZIONE: fonti ferme da oltre ${STALE_HOURS}h: ${stale.map(([id, s]) => `${id} (${s.lastError})`).join('; ')}`);
      process.exitCode = 2;
    }
    if (report.length && report.every((r) => r.lastError)) {
      console.error('ATTENZIONE: tutte le fonti hanno fallito in questo giro.');
      process.exitCode = 3;
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
