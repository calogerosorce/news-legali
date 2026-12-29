// Fonti ufficiali. Ogni fonte espone fetch() -> array di notizie normalizzate:
// { id, source, sourceLabel, kind, title, subtitle, summary, url, date, areas[] }

import {
  fetchText, parseRssItems, channelTag, clean, italianDate, slashDate, rfcDate,
  sanitizeDate, https, sentenceCase, truncate, decodeEntities,
} from './util.mjs';
import { classify } from './areas.mjs';

// Ogni notizia porta con sé il testo usato per classificarla (_ct) e le aree forzate (_fa),
// così il build può riclassificare tutto l'archivio quando le parole chiave cambiano.
function withClass(item, text, forced = []) {
  return Object.assign(item, { _ct: text, _fa: forced });
}

export function isGuNoise(text) {
  return GU_RUMORE.some((r) => r.test(text));
}

// ---------------------------------------------------------------- Gazzetta Ufficiale
// Feed: https://www.gazzettaufficiale.it/rss/SG (ultimo numero della Serie Generale)
// <title> = tipo atto + data + numero; <content:encoded> = rubrica (oggetto dell'atto)

const GU_TYPES_RILEVANTI = [
  'LEGGE COSTITUZIONALE', 'DECRETO-LEGGE', 'DECRETO LEGISLATIVO', 'LEGGE',
  'DECRETO DEL PRESIDENTE DELLA REPUBBLICA', 'TESTO COORDINATO DEL DECRETO-LEGGE',
];
const GU_EMITTENTI_RILEVANTI = [
  'MINISTERO DELLA GIUSTIZIA', "MINISTERO DELL'ECONOMIA E DELLE FINANZE",
  'MINISTERO DEL LAVORO E DELLE POLITICHE SOCIALI', "MINISTERO DELL'INTERNO",
  'AGENZIA DELLE ENTRATE', 'PRESIDENZA DEL CONSIGLIO DEI MINISTRI',
  'GARANTE PER LA PROTEZIONE DEI DATI PERSONALI', 'AUTORITA NAZIONALE ANTICORRUZIONE',
  'CORTE SUPREMA DI CASSAZIONE', 'CONSIGLIO SUPERIORE DELLA MAGISTRATURA',
];
const GU_RUMORE = [
  /scioglimento del consiglio comunale/i, /sospensione del consiglio comunale/i,
  /nomina del commissario/i, /\bnomina\b.*\b(componente|membro|presidente)\b/i,
  /prosciutto|denominazione di origine|indicazione geografica|disciplinare di produzione/i,
  /medicinal|farmac|specialit[aà] medicinale|immissione in commercio/i,
  /cambi di riferimento|tassi di cambio|valute/i, /protezione civile.*ordinanza/i,
  /stato di emergenza/i, /\brettifica\b|\berrata[- ]corrige\b|comunicato relativo/i,
  /emissione di francobolli|francobollo/i, /graduatori/i, /lotteri/i,
  /^nomina\b/i, /\bnomina (del|della|di) (dott|prof|sig|avv|ing|gen)/i, /commissario straordinario/i,
  /consiglio comunale/i, /casa religiosa|ente ecclesiastico|riconoscimento della personalit[aà] giuridica/i,
  /notai dispensandi|concorso notarile|trasferimento di notai/i,
  /testo coordinato del decreto-legge|ripubblicazione del testo/i, /\bencomio\b|onorificenz/i,
];

function guHead(h) {
  const t = h.replace(/,\s*n\.\s*/i, ', n. ')
    .replace(/[A-ZÀ-Ý][A-ZÀ-Ý'’-]+(?:\s+[A-ZÀ-Ý][A-ZÀ-Ý'’-]*)*/g, (m) => (m.length > 3 ? m.toLowerCase() : m));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function guMinorKind(head) {
  if (/conferenza (unificata|permanente)/i.test(head)) return /\bINTESA\b/i.test(head) ? 'Intesa Stato-Regioni' : 'Accordo Stato-Regioni';
  const m = head.toUpperCase().match(/\b(DECRETO|PROVVEDIMENTO|DELIBERA|DETERMINA|CIRCOLARE|ORDINANZA|COMUNICATO)\b/);
  if (!m) return 'Provvedimento';
  return m[1] === 'DECRETO' && /^MINISTERO/i.test(head) ? 'Decreto ministeriale' : sentenceCase(m[1].toLowerCase());
}

function guTypeOf(title) {
  const T = title.toUpperCase();
  return GU_TYPES_RILEVANTI.find((t) => T.startsWith(t)) || null;
}

// "legittimita'" -> "legittimità" (la G.U. usa l'apostrofo al posto dell'accento)
export function fixAccents(t = '') {
  const map = { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', A: 'À', E: 'È', I: 'Ì', O: 'Ò', U: 'Ù' };
  return t.replace(/([a-zA-Z]{2,})([aeiouAEIOU])'(?=[\s,.;:)\]»-]|$)/g, (m, pre, v) =>
    /^(po|de|da|ne|su|co|mo|to)$/i.test(pre + v) ? m : pre + map[v]);
}

const GU_BASE = 'https://www.gazzettaufficiale.it';
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/** Costruisce la notizia per un atto della Serie Generale (null = da scartare). */
function makeSG({ head, emettitore = '', desc, code, pubDate, issueLabel, url }) {
  head = clean(head); desc = fixAccents(clean(desc).replace(/\s*\(\d{2}[A-Z]\d{5}\)\s*\.?\s*$/, ''));
  if (!head || !desc) return null;
  const text = `${emettitore} ${head} ${desc}`;
  if (GU_RUMORE.some((r) => r.test(text))) return null;
  const tipo = guTypeOf(head);
  const em = (emettitore || head).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const emittenteOk = GU_EMITTENTI_RILEVANTI.some((e) => em.startsWith(e));
  const areas = classify(text);
  // Atti normativi primari sempre; gli altri solo se l'emittente è rilevante e c'è un'area.
  if (!tipo && !(emittenteOk && areas.length)) return null;
  // Accordi/intese della Conferenza Stato-Regioni o Unificata: tenuti solo se toccano una materia precisa
  const conferenza = /conferenza (unificata|permanente)/i.test(`${emettitore} ${head}`);
  const deboli = ['civile', 'amministrativo', 'professione', 'generale'];
  if (conferenza && !areas.some((a) => !deboli.includes(a))) return null;
  if (!areas.length) areas.push('generale');
  if (conferenza) {
    desc = desc.replace(/^(accordo|intesa),?\s+ai sensi dell'articolo [^,]+(, comma [^,]+)?(, lettera [^,]+\))?,? del decreto legislativo 28 agosto 1997, n\. 281,?\s*(tra il governo[^,]*(, [^,]*)*? (?=concernente|relativo|sul|sulla|per|di |in materia))?/i,
      (m, tipoAtto) => `${tipoAtto.charAt(0).toUpperCase() + tipoAtto.slice(1).toLowerCase()} Stato-Regioni `);
  }
  const fullHead = emettitore && !head.toUpperCase().startsWith(emettitore.toUpperCase()) ? `${emettitore} - ${head}` : head;
  return withClass({
    id: `gu-${code}`,
    source: 'gu-sg',
    sourceLabel: 'Gazzetta Ufficiale',
    kind: tipo ? sentenceCase(tipo.toLowerCase()) : guMinorKind(fullHead),
    title: truncate(sentenceCase(desc), 220),
    subtitle: `${fixAccents(guHead(fullHead))}${issueLabel ? ' — ' + issueLabel : ''}`,
    summary: '',
    url,
    date: sanitizeDate(pubDate || italianDate(head)),
    areas,
    weight: tipo ? 3 : 1,
  }, text);
}

/** Notizia per una decisione della Corte costituzionale (G.U. 1ª Serie Speciale). */
function makeS1({ head, desc, code, pubDate, issueLabel, url }) {
  head = clean(head);
  if (/promovimento|ricorso/i.test(head) || !/\b(sentenza|ordinanza)\b/i.test(head)) return null;
  const body = fixAccents(clean(desc)
    .replace(/\s*\((?:T-)?\d{2}[A-Z]?\d{4,6}\)\s*\.?\s*$/, '')
    .replace(/\s*\.{3,}\s*$/, '…'))
    .replace(/^giudizio di legittimit[àa]'? costituzionale[^.]*\.\s*/i, '')
    .replace(/^giudizio[^.]{0,80}conflitto[^.]*\.\s*/i, '');
  const areas = classify(`${head} ${body}`);
  if (!areas.length) areas.push('generale');
  const num = (head.match(/n\.\s*(\d+)/i) || [])[1];
  return withClass({
    id: `gu-${code}`,
    source: 'gu-s1',
    sourceLabel: 'Corte costituzionale',
    kind: /sentenza/i.test(head) ? 'Sentenza Corte cost.' : 'Ordinanza Corte cost.',
    title: truncate(body || head, 240),
    subtitle: `${/sentenza/i.test(head) ? 'Sentenza' : 'Ordinanza'}${num ? ' n. ' + num : ''} ${(head.match(/(\d{1,2}\s+\w+(?:\s+\d{4})?\s*-\s*\d{1,2}\s+\w+\s+\d{4}|\d{1,2}\s+\w+\s+\d{4})/) || [''])[0]}`.trim() + (issueLabel ? ' — ' + issueLabel : ''),
    summary: '',
    url,
    date: sanitizeDate(pubDate),
    areas,
    weight: 3,
  }, `${head} ${body}`);
}

/**
 * Legge i sommari degli ultimi 30 giorni dal sito della G.U. (pagine "30giorni").
 * Scarica solo i numeri non ancora elaborati + gli ultimi 2 (per eventuali aggiornamenti).
 */
async function guEntriesFromHtml(slug, memo) {
  const list = await fetchText(`${GU_BASE}/30giorni/${slug}`);
  const re = new RegExp(`href="(/gazzetta/${slug}/caricaDettaglio\\?[^"]+)"`, 'g');
  const links = [...new Set([...list.matchAll(re)].map((m) => decodeEntities(m[1])))];
  const issues = links.map((l) => ({
    link: l,
    date: (l.match(/dataPubblicazioneGazzetta=(\d{4}-\d{2}-\d{2})/) || [])[1],
    num: (l.match(/numeroGazzetta=(\d+)/) || [])[1],
  })).filter((i) => i.date && i.num).sort((a, b) => a.date.localeCompare(b.date) || a.num - b.num);
  if (!issues.length) throw new Error('nessun numero trovato nella pagina 30giorni');

  const done = new Set(memo.issues || []);
  const recent = new Set(issues.slice(-2).map((i) => i.link));
  const todo = issues.filter((i) => !done.has(i.link) || recent.has(i.link));
  const entries = [];
  for (const iss of todo) {
    let html;
    try { html = await fetchText(GU_BASE + iss.link, { retries: 1 }); } catch { continue; }
    const serieLabel = slug === 'serie_generale' ? 'G.U. Serie Generale' : 'G.U. 1ª Serie Speciale';
    const issueLabel = `${serieLabel} n. ${iss.num} del ${iss.date.split('-').reverse().join('-')}`;
    const marks = [...html.matchAll(/<span class="(rubrica|emettitore|risultato)">/g)];
    let sezione = '', emettitore = '';
    marks.forEach((m, k) => {
      const chunk = html.slice(m.index + m[0].length, k + 1 < marks.length ? marks[k + 1].index : undefined);
      if (m[1] === 'rubrica') { sezione = clean(chunk.split('</span>')[0]); emettitore = ''; return; }
      if (m[1] === 'emettitore') { emettitore = clean(chunk.split('</span>')[0]); return; }
      const anchors = [...chunk.matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
      if (anchors.length < 2) return;
      const code = (anchors[0][1].match(/codiceRedazionale=([A-Z0-9-]+)/) || [])[1];
      const head = (anchors[0][2].match(/<span class="data">([\s\S]*?)<\/span>/) || [])[1] || anchors[0][2];
      const desc = anchors[1][2].replace(/<span class="(riferimento|pagina)">[\s\S]*?<\/span>/g, '');
      if (!code) return;
      entries.push({ sezione, emettitore, head, desc, code, pubDate: iss.date, issueLabel });
    });
    done.add(iss.link);
    await delay(400);
  }
  memo.issues = [...done].slice(-80);
  return entries;
}

function eliUrl(date, code) {
  const [y, m, d] = date.split('-');
  return `${GU_BASE}/eli/id/${y}/${m}/${d}/${code}/SG`;
}

export const gazzettaSG = {
  id: 'gu-sg',
  label: 'Gazzetta Ufficiale',
  url: `${GU_BASE}/30giorni/serie_generale`,
  rss: `${GU_BASE}/rss/SG`,
  async fetch(ctx = {}) {
    const memo = ctx.memo || {};
    try {
      const entries = await guEntriesFromHtml('serie_generale', memo);
      if (entries.length || (memo.issues || []).length) {
        return entries.map((e) => makeSG({ ...e, url: eliUrl(e.pubDate, e.code) })).filter(Boolean);
      }
    } catch (e) {
      ctx.log?.(`  G.U. pagine 30 giorni non disponibili (${e.message}): uso il feed RSS`);
    }
    // Riserva: feed RSS (solo l'ultimo numero)
    const xml = await fetchText(this.rss);
    const issue = channelTag(xml, 'description').replace(/^Gazzetta Ufficiale - /, 'G.U. ');
    return parseRssItems(xml).map((it) => {
      const link = https(it.link);
      const code = (link.match(/\/(\d{2}[A-Z]\d{5})\//) || [])[1];
      if (!code) return null;
      return makeSG({ head: it.title, desc: it.content || it.description, code, pubDate: rfcDate(it.pubDate), issueLabel: issue, url: link });
    }).filter(Boolean);
  },
};

// ---------------------------------------------------------------- GU 1a Serie Speciale (Corte costituzionale)
// Solo le decisioni della Corte (sentenze/ordinanze), non gli atti di promovimento/ricorsi.

export const gazzettaS1 = {
  id: 'gu-s1',
  label: 'Corte costituzionale (G.U. 1ª S.S.)',
  url: `${GU_BASE}/30giorni/corte_costituzionale`,
  rss: `${GU_BASE}/rss/S1`,
  async fetch(ctx = {}) {
    const memo = ctx.memo || {};
    try {
      const entries = await guEntriesFromHtml('corte_costituzionale', memo);
      return entries
        .filter((e) => /sentenze|ordinanze della corte/i.test(e.sezione))
        .map((e) => makeS1({
          ...e,
          url: `${GU_BASE}/atto/corte_costituzionale/caricaDettaglioAtto/originario?atto.dataPubblicazioneGazzetta=${e.pubDate}&atto.codiceRedazionale=${e.code}`,
        }))
        .filter(Boolean);
    } catch (e) {
      ctx.log?.(`  G.U. 1ª S.S. pagine 30 giorni non disponibili (${e.message}): uso il feed RSS`);
    }
    const xml = await fetchText(this.rss);
    const issue = channelTag(xml, 'description').replace(/^Gazzetta Ufficiale - /, 'G.U. ');
    return parseRssItems(xml).map((it) => {
      const link = https(it.link);
      const code = (link.match(/\/([A-Z]?-?\d{2}[A-Z]?\d{4,6})\//) || [])[1] || link.replace(/\W+/g, '').slice(-20);
      return makeS1({ head: it.title, desc: it.content || it.description, code, pubDate: rfcDate(it.pubDate), issueLabel: issue, url: link });
    }).filter(Boolean);
  },
};

// ---------------------------------------------------------------- Corte di Cassazione
// Pagine "Giurisprudenza penale / civile": card con sezione, estremi, materia e massima.

// Toglie i prefissi di classificazione del massimario ("91. LOCAZIONE. - ") e le ripetizioni.
function dedupeMassima(t) {
  let s = t.replace(/^\s*:\s*/, '');
  for (let k = 0; k < 4; k++) {
    s = s.replace(/^\d{1,3}\.\s+[A-ZÀ-Ý'’ ,]{3,}\.\s*(-\s*)?/, '');
  }
  const half = Math.floor(s.length / 2);
  const a = s.slice(0, half).trim();
  if (a.length > 30 && s.slice(half).trim().startsWith(a.slice(0, 30))) s = a;
  return s.trim();
}

function shortKind(k) {
  const t = sentenceCase(k.trim().toLowerCase());
  return t.replace(/^Ordinanza interlocutoria/, 'Ord. interlocutoria').replace(/^Ordinanze/, 'Ordinanze').replace(/^Questione.*/, 'Questione');
}

function parseCassazioneCards(html, settore) {
  const out = [];
  const parts = html.split(/<div class="card-news\b/).slice(1);
  for (const p of parts) {
    const href = (p.match(/href="(https:\/\/www\.cortedicassazione\.it\/it\/[a-z]+_dettaglio\.page\?contentId=([A-Z0-9]+))"/) || []);
    if (!href[1]) continue;
    const sezione = clean((p.match(/class="card-category">([\s\S]*?)<\/span>/) || [])[1] || '');
    const estremi = clean((p.match(/<h3[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/) || [])[1] || '');
    const pNoComments = p.replace(/<!--[\s\S]*?-->/g, ' ');
    const pBlock = (pNoComments.match(/<p class="mb-3">([\s\S]*?)<\/p>/) || [])[1] || '';
    const materia = clean((pBlock.match(/<span[^>]*>([\s\S]*?)<\/span>/) || [])[1] || '');
    const massima = dedupeMassima(clean(pBlock.replace(/<span[^>]*>[\s\S]*?<\/span>\s*:?/, '')));
    const hidden = clean((p.match(/class="visually-hidden">\s*([\s\S]*?)<\/span>\s*<svg/) || [])[1] || '');
    const pubblicata = slashDate((hidden.match(/del (\d{1,2}\/\d{1,2}\/\d{2,4})\s*$/) || [])[1] || '');
    const deposito = slashDate((estremi.match(/deposito del (\d{1,2}\/\d{1,2}\/\d{2,4})/) || estremi.match(/del (\d{1,2}\/\d{1,2}\/\d{2,4})/) || [])[1] || '');
    if (!estremi || !massima) continue;
    const kind = (estremi.match(/^(Sentenze|Sentenza|Ordinanze|Ordinanza interlocutoria|Ordinanza|Decreto|Relazione|Questione[^n]*)/i) || [])[1] || 'Provvedimento';
    const forced = settore === 'penale' ? ['penale'] : ['civile'];
    const areas = classify(`${materia} ${massima}`, forced);
    out.push(withClass({
      id: `cass-${href[2]}`,
      source: settore === 'penale' ? 'cass-pen' : 'cass-civ',
      sourceLabel: 'Corte di Cassazione',
      kind: `${shortKind(kind)} Cass. ${settore === 'penale' ? 'pen.' : 'civ.'}`,
      title: truncate(massima, 260),
      subtitle: [sezione && `${sezione} ${settore}`, estremi.replace(/\s+/g, ' ')].filter(Boolean).join(' — '),
      summary: materia ? sentenceCase(materia.toLowerCase()) : '',
      url: href[1],
      date: sanitizeDate(pubblicata || deposito),
      areas,
      weight: 2,
    }, `${materia} ${massima}`, forced));
  }
  return out;
}

export const cassazionePenale = {
  id: 'cass-pen',
  label: 'Cassazione penale',
  url: 'https://www.cortedicassazione.it/it/giurisprudenza_penale.page',
  async fetch() {
    return parseCassazioneCards(await fetchText(this.url), 'penale');
  },
};

export const cassazioneCivile = {
  id: 'cass-civ',
  label: 'Cassazione civile',
  url: 'https://www.cortedicassazione.it/it/giurisprudenza_civile.page',
  async fetch() {
    return parseCassazioneCards(await fetchText(this.url), 'civile');
  },
};

// ---------------------------------------------------------------- Corte di giustizia UE (comunicati stampa in italiano)

export const curiaUE = {
  id: 'curia',
  label: 'Corte di giustizia UE',
  url: 'https://curia.europa.eu/site/rss.jsp?lang=it&secondLang=en',
  async fetch() {
    const xml = await fetchText(this.url);
    const out = [];
    for (const it of parseRssItems(xml)) {
      const head = clean(it.title); // "172/2026 : 26 novembre 2026 - Sentenza della Corte Nelle cause riunite"
      const desc = decodeEntities(it.description);
      // descrizione: causa/parti <br/> materia <br/> <p>sintesi</p>
      const segs = desc.split(/<br\s*\/?>/i).map(clean).filter(Boolean);
      const sintesi = clean((desc.match(/<p>([\s\S]*?)<\/p>/i) || [])[1] || segs[segs.length - 1] || '');
      const causa = segs[0] || '';
      const materia = segs.length > 2 ? segs[1] : '';
      if (!sintesi) continue;
      const tipoRaw = (head.split(' - ').slice(1).join(' - ') || '').trim();
      const tipo = /sentenza del tribunale/i.test(tipoRaw) ? 'Sentenza Tribunale UE'
        : /sentenza/i.test(tipoRaw) ? 'Sentenza Corte UE'
        : /conclusioni/i.test(tipoRaw) ? 'Conclusioni Avv. gen. UE'
        : /parere/i.test(tipoRaw) ? 'Parere Corte UE'
        : /ordinanza/i.test(tipoRaw) ? 'Ordinanza Corte UE' : null;
      if (!tipo) continue; // cerimonie, nomine, statistiche: non interessano ai clienti
      const ctx = `${materia} ${sintesi} ${causa}`
        .replace(/avvocat[oa] general[ei]/gi, ' ')
        .replace(/\btribunale\b/gi, ' ');
      const areas = classify(ctx, ['ue']);
      const guid = clean(it.guid) || it.link;
      out.push(withClass({
        id: `curia-${(guid.match(/p1_(\d+)/) || [])[1] || guid}`,
        source: this.id,
        sourceLabel: "Corte di giustizia dell'Unione europea",
        kind: tipo,
        title: truncate(sintesi, 260),
        subtitle: [causa, materia].filter(Boolean).join(' — '),
        summary: '',
        url: https(clean(it.link)),
        date: sanitizeDate(rfcDate(it.pubDate) || italianDate(head)),
        areas,
        weight: 1,
      }, ctx, ['ue']));
    }
    return out;
  },
};

// ---------------------------------------------------------------- Agenzia delle Entrate (novità)

export const agenziaEntrate = {
  id: 'ade',
  label: 'Agenzia delle Entrate',
  url: 'https://www.agenziaentrate.gov.it/portale/c/portal/rss/entrate?idrss=0753fcb1-1a42-4f8c-f40d-02793c6aefb4',
  async fetch() {
    const xml = await fetchText(this.url);
    const out = [];
    for (const it of parseRssItems(xml)) {
      const title = clean(it.title);
      if (!title) continue;
      const link = https(clean(it.link));
      const kind = (title.match(/^(Interpello|Risoluzione|Circolare|Provvedimento|Principio di diritto|Comunicato stampa)/i) || [])[1] || 'Novità';
      out.push({
        id: `ade-${(clean(it.guid) || link).replace(/[^a-z0-9]+/gi, '').slice(-40)}`,
        source: this.id,
        sourceLabel: 'Agenzia delle Entrate',
        kind: sentenceCase(kind.toLowerCase()),
        title: truncate(title.replace(/^(Interpello|Risoluzione|Circolare|Provvedimento):\s*/i, ''), 240),
        subtitle: '',
        summary: truncate(clean(it.description), 240),
        url: link,
        date: sanitizeDate(rfcDate(it.pubDate)),
        areas: ['tributario'],
        weight: 1,
      });
    }
    return out;
  },
};


// ---------------------------------------------------------------- Arbitro Bancario Finanziario (Banca d'Italia)
// Il feed RSS annuncia i gruppi di decisioni pubblicati. Per ogni annuncio leggiamo l'elenco
// (oggetto di ogni decisione) e creiamo: 1 notizia per ogni decisione del Collegio di coordinamento
// (le più importanti, con la sintesi ufficiale), 1 notizia di riepilogo per ogni gruppo di decisioni.

const ABF_BASE = 'https://www.arbitrobancariofinanziario.it';

function abfDecisions(html) {
  const i = html.indexOf('pageMgr.objects = [');
  if (i < 0) return [];
  const start = html.indexOf('[', i);
  const end = html.indexOf('];', start);
  try { return JSON.parse(html.slice(start, end + 1)); } catch { return []; }
}

const ABF_LABELS = {
  BFP: 'buoni fruttiferi postali',
  'CAI Centrale di allarme interbancaria': 'centrale di allarme interbancaria',
  'Sistemi di informazione creditizia (SIC)': 'segnalazioni nelle banche dati creditizie',
};
function abfLabel(c) {
  return ABF_LABELS[c] || (c === c.toUpperCase() ? c : c.charAt(0).toLowerCase() + c.slice(1));
}

function abfTopic(o) {
  return (o.Oggetto || []).map((x) => [x.Categoria, x.SottoCategoria].filter(Boolean).map((t) => t.trim()).join(' – '));
}

export const abf = {
  id: 'abf',
  label: 'Arbitro Bancario Finanziario',
  url: `${ABF_BASE}/footer/rss/index.html`,
  async fetch(ctx = {}) {
    const memo = ctx.memo || {};
    const xml = await fetchText(this.url);
    const news = parseRssItems(xml)
      .map((it) => ({ title: clean(it.title), link: https(clean(it.link)), date: rfcDate(it.pubDate) }))
      .filter((n) => /decision/i.test(n.title) && /nuove-decisioni/.test(n.link))
      .slice(0, 8);
    // Aggiunge gli annunci precedenti elencati nella colonna "Ultime Decisioni" della prima notizia
    if (news.length) {
      try {
        const first = await fetchText(news[0].link);
        for (const m of first.matchAll(/<a href="(\/novita\/notizia\/nuove-decisioni-(\d{2})(\d{2})(\d{4}))\/?">([\s\S]*?)<\/a>/g)) {
          const link = ABF_BASE + m[1];
          if (news.some((n) => n.link.replace(/\/$/, '') === link)) continue;
          const title = clean((m[5].match(/class="news-title">([\s\S]*?)<\/div>/) || [])[1] || 'Pubblicato un gruppo di decisioni');
          news.push({ title, link, date: `${m[4]}-${m[3]}-${m[2]}` });
        }
      } catch { /* la colonna è un extra: se manca, bastano gli annunci del feed */ }
    }
    const done = new Set(memo.news || []);
    const out = [];
    for (const n of news) {
      if (done.has(n.link) && memo.cache?.[n.link]) { out.push(...memo.cache[n.link]); continue; }
      try {
        const page = await fetchText(n.link);
        const searchHref = decodeEntities((page.match(/href="(\/decisioni\/ricerca\/ricerca\.html\?[^"]+)"/) || [])[1] || '');
        const sintesi = clean((page.match(/(Il Collegio di coordinamento[^<]{20,600})/) || [])[1] || '');
        if (!searchHref) continue;
        const listUrl = ABF_BASE + searchHref;
        const decs = abfDecisions(await fetchText(listUrl));
        if (!decs.length) continue;
        const made = [];
        const date = sanitizeDate(n.date);
        // Il sito ABF (Banca d'Italia) non consente di riprodurre i suoi contenuti su altri siti senza
        // autorizzazione scritta: pubblichiamo solo un annuncio scritto da noi + il link alla fonte.
        if (/coordinamento/i.test(n.title)) {
          const d = decs[0];
          made.push(withClass({
            id: `abf-${d.Anno}-${d.Numero}`,
            source: 'abf',
            sourceLabel: 'Arbitro Bancario Finanziario',
            kind: 'Collegio di coordinamento ABF',
            title: `Nuova decisione del Collegio di coordinamento dell'Arbitro Bancario Finanziario (n. ${d.Numero}/${d.Anno})`,
            subtitle: 'Il Collegio di coordinamento orienta le decisioni di tutti i collegi territoriali dell\'ABF.',
            summary: '',
            url: n.link,
            date,
            areas: ['bancario'],
            weight: 3,
          }, 'arbitro bancario finanziario', ['bancario']));
        } else {
          made.push(withClass({
            id: `abf-gruppo-${searchHref.replace(/\D+/g, '')}`,
            source: 'abf',
            sourceLabel: 'Arbitro Bancario Finanziario',
            kind: 'Decisioni ABF',
            title: 'L\'Arbitro Bancario Finanziario ha pubblicato un nuovo gruppo di decisioni',
            subtitle: 'Decisioni su controversie tra clienti e banche o intermediari finanziari, consultabili sul sito dell\'ABF.',
            summary: '',
            url: n.link,
            date,
            areas: ['bancario'],
            weight: 1,
          }, 'arbitro bancario finanziario', ['bancario']));
        }
        out.push(...made);
        done.add(n.link);
        memo.cache = { ...(memo.cache || {}), [n.link]: made };
      } catch (e) {
        ctx.log?.(`  ABF: ${n.link} non letto (${e.message})`);
      }
      await delay(300);
    }
    memo.news = [...done].slice(-30);
    if (memo.cache) memo.cache = Object.fromEntries(Object.entries(memo.cache).filter(([k]) => memo.news.includes(k)));
    return out;
  },
};


// ---------------------------------------------------------------- Giustizia amministrativa (TAR, Consiglio di Stato, CGARS)
// "In evidenza" dell'Ufficio massimario: le decisioni scelte dall'Ufficio, con il principio in una riga.

const MESI_EN = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
function gaDate(s = '') {
  const m = s.match(/[A-Z][a-z]{2} ([A-Z][a-z]{2}) (\d{2}) [\d:]+ \w+ (\d{4})/);
  return m ? `${m[3]}-${MESI_EN[m[1]]}-${m[2]}` : '';
}
function gaCourt(est) {
  if (/^Consiglio di giustizia amministrativa/i.test(est)) return { kind: 'CGARS', label: 'Consiglio di giustizia amministrativa per la Regione Siciliana' };
  if (/adunanza plenaria/i.test(est)) return { kind: 'Cons. Stato Ad. plen.', label: 'Consiglio di Stato' };
  if (/^Consiglio di Stato/i.test(est)) return { kind: 'Cons. Stato', label: 'Consiglio di Stato' };
  if (/^T\.?\s?a\.?\s?r\.?/i.test(est)) return { kind: /Sicilia/i.test(est) ? 'TAR Sicilia' : 'TAR', label: 'Giustizia amministrativa' };
  return { kind: 'Giustizia amm.', label: 'Giustizia amministrativa' };
}

export function parseGiustiziaAmministrativa(html) {
  const out = [];
  for (const part of html.split(/<h1 class="prova"/).slice(1)) {
    const created = gaDate((part.match(/"createDate":\s*"([^"]+)"/) || [])[1] || '');
    const h3 = part.match(/<h3[^>]*>\s*<a href="([^"]+\/-\/([\d-]+))"[^>]*>([\s\S]*?)<\/a>/);
    const prov = part.match(/<a target="_blank" href="(https:\/\/portali\.giustizia-amministrativa\.it[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!h3 || !prov) continue; // newsletter e avvisi non hanno un provvedimento collegato
    const title = clean(h3[3]).replace(/^News UM n\.\s*\d+\/\d{4}\.\s*/i, '');
    const estremi = clean(prov[2]).replace(/\s*[–-]\s*Pres\..*$/, '');
    const court = gaCourt(estremi);
    const tipo = /\bordinanza\b/i.test(estremi) ? 'Ordinanza' : /\bparere\b/i.test(estremi) ? 'Parere' : 'Sentenza';
    const forced = ['amministrativo'];
    out.push(withClass({
      id: `ga-${h3[2]}`,
      source: 'ga',
      sourceLabel: court.label,
      kind: `${tipo} ${court.kind}`,
      title: truncate(title, 260),
      subtitle: estremi,
      summary: '',
      url: decodeEntities(prov[1]),
      date: sanitizeDate(created),
      areas: classify(title, forced),
      weight: /Sicilia|Siciliana/i.test(estremi) ? 3 : 2,
    }, title, forced));
  }
  return out;
}

export const giustiziaAmministrativa = {
  id: 'ga',
  label: 'Giustizia amministrativa',
  url: 'https://www.giustizia-amministrativa.it/archivio-in-evidenza-ufficio-massimario',
  // Il sito a volte blocca (HTTP 403) le richieste dai server di GitHub: se è fermo
  // non fa fallire il workflow, le notizie già raccolte restano e si riprova a ogni giro.
  optional: true,
  async fetch() {
    return parseGiustiziaAmministrativa(await fetchText(this.url));
  },
};

export const SOURCES = [gazzettaSG, gazzettaS1, cassazionePenale, cassazioneCivile, giustiziaAmministrativa, curiaUE, agenziaEntrate, abf];
