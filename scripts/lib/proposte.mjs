// Notizie approvate dagli studi e pagine settimanali di proposta.
//
// Flusso:
//  1. ogni build genera proposte/<studio>.html con le notizie migliori degli ultimi 7 giorni,
//     ciascuna con un codice di 6 caratteri (es. K4P9QZ);
//  2. l'avvocato spunta quelle che vuole e invia la scelta (WhatsApp o testo copiato);
//  3. la scelta va incollata in config/approvate.txt, una riga per studio:
//        studio-macri: K4P9QZ, 7HD2MA
//  4. dalla build successiva il sito dello studio mostra SOLO le notizie approvate.
//     Finché uno studio non ha approvazioni, il sito mostra la rassegna automatica.

import { createHash } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // niente 0/O, 1/I per non confondersi
export const CODE_RE = /\b[A-HJ-NP-Z2-9]{6}\b/g;

export function codice(id) {
  const h = createHash('sha1').update(String(id)).digest();
  let out = '';
  for (let k = 0; k < 6; k++) out += ALPHABET[h[k] % 32];
  return out;
}

/** Legge config/approvate.txt: righe "slug: CODICE, CODICE" (anche il messaggio WhatsApp incollato così com'è). */
export function parseApprovate(text, slugs) {
  const out = {};
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const slug = slugs.find((s) => new RegExp(`(^|[^a-z0-9-])${s}([^a-z0-9-]|$)`).test(line));
    if (!slug) continue;
    const codes = line.match(CODE_RE) || [];
    (out[slug] ||= []).push(...codes);
  }
  for (const s of Object.keys(out)) out[s] = [...new Set(out[s])];
  return out;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (d) => {
  if (!d) return '';
  const [y, m, g] = d.split('-');
  return `${+g} ${['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'][+m - 1]} ${y}`;
};

const CSS = `
:root{--ink:#1f2a24;--muted:#5d665f;--line:#d9d3c4;--paper:#f6f2e9;--card:#fffdf8;--accent:#244a3a;--ox:#7a5b45}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:860px;margin:0 auto;padding:28px 18px 120px}
h1{font:600 clamp(1.5rem,4vw,2.1rem)/1.2 Georgia,serif;margin:6px 0 6px}
.eyebrow{font-size:.74rem;letter-spacing:.14em;text-transform:uppercase;color:var(--ox);margin:0}
.lead{color:var(--muted);margin:0 0 22px}
.how{background:var(--card);border:1px solid var(--line);padding:14px 16px;margin:0 0 22px;font-size:.95rem}
.how ol{margin:6px 0 0;padding-left:20px}
.card{display:grid;grid-template-columns:auto 1fr;gap:14px;background:var(--card);border:1px solid var(--line);padding:16px;margin:0 0 12px;cursor:pointer}
.card:has(input:checked){border-color:var(--accent);box-shadow:inset 4px 0 0 var(--accent)}
.card input{width:24px;height:24px;margin:2px 0 0;accent-color:var(--accent)}
.meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.78rem;color:var(--muted);margin:0 0 6px}
.meta b{color:var(--ox);letter-spacing:.08em;text-transform:uppercase;font-weight:600}
.code{font:600 .8rem/1 ui-monospace,Menlo,monospace;background:#efe9dc;padding:3px 6px;letter-spacing:.08em;color:var(--ink)}
.n{font-weight:700;color:var(--ink)}
h2{font:600 1.08rem/1.35 Georgia,serif;margin:0 0 6px}
.sum{margin:0 0 8px;color:#38413a;font-size:.95rem}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px}.chip{font-size:.72rem;border:1px solid var(--line);padding:2px 7px;color:var(--muted)}
a{color:var(--accent)}
.bar{position:fixed;left:0;right:0;bottom:0;background:var(--ink);color:#fff;padding:12px 18px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap}
.bar span{font-size:.9rem;margin-right:6px;flex-basis:100%;text-align:center}@media(min-width:560px){.bar span{flex-basis:auto}}
.bar button,.bar a{font:600 .92rem system-ui,sans-serif;border:0;padding:11px 16px;cursor:pointer;text-decoration:none}
.wa{background:#25d366;color:#08311b}.cp{background:#f6f2e9;color:var(--ink)}
.bar [disabled]{opacity:.45;pointer-events:none}
.ok{background:var(--card);border:1px solid var(--line);padding:12px 16px;margin:0 0 22px;font-size:.92rem}
.empty{background:var(--card);border:1px dashed var(--line);padding:22px;text-align:center;color:var(--muted)}
footer{font-size:.78rem;color:var(--muted);margin-top:26px}
`;

export function paginaProposte({ slug, nome, aree, candidati, approvate, settimana, now }) {
  const cards = candidati.map((it, k) => `
<label class="card"><input type="checkbox" value="${esc(it.code)}" data-n="${k + 1}">
<div><p class="meta"><span class="n">${k + 1}</span><b>${esc(it.kind || it.sourceLabel)}</b><span>${esc(fmtDate(it.date))}</span><span class="code">${esc(it.code)}</span></p>
<h2>${esc(it.headline || it.title)}</h2>
${it.body ? `<p class="sum">${esc(it.body.length > 320 ? it.body.slice(0, 317) + '…' : it.body)}</p>` : ''}
${it.subtitle ? `<p class="sum">${esc(it.subtitle)}</p>` : ''}
<div class="chips">${(it.areas || []).filter((a) => aree.some((x) => x.id === a)).map((a) => `<span class="chip">${esc(aree.find((x) => x.id === a).label)}</span>`).join('')}</div>
<p class="meta"><span>${esc(it.sourceLabel || '')}</span><a href="${esc(it.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Leggi la fonte ↗</a></p></div></label>`).join('');
  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Notizie proposte — ${esc(nome)}</title><style>${CSS}</style></head><body><div class="wrap">
<p class="eyebrow">Notizie proposte per il sito · ${esc(settimana)}</p>
<h1>${esc(nome)}</h1>
<p class="lead">Le novità ufficiali della settimana sulle materie dello studio. Sul sito vengono pubblicate solo quelle che approvi.</p>
<div class="how"><b>Come funziona</b><ol><li>Spunta le notizie che vuoi pubblicare sul tuo sito.</li><li>Premi <b>Invia la scelta</b> e manda il messaggio a chi gestisce il sito.</li><li>Le notizie approvate compaiono sul sito entro poche ore.</li></ol></div>
${approvate ? `<p class="ok">Notizie già pubblicate sul sito: <b>${approvate}</b>.</p>` : ''}
${candidati.length ? cards : '<p class="empty">Questa settimana non ci sono novità sulle materie dello studio.</p>'}
<footer>Fonti: Gazzetta Ufficiale, Corte di Cassazione, Corte costituzionale e altre fonti istituzionali. Pagina aggiornata il ${esc(new Date(now).toLocaleString('it-IT', { timeZone: 'Europe/Rome' }))}.</footer>
</div>
<div class="bar"><span id="cnt">Nessuna notizia selezionata</span><a class="wa" id="wa" href="#" target="_blank" rel="noopener" disabled>Invia la scelta</a><button class="cp" id="cp" disabled>Copia</button></div>
<script>
(function(){var slug=${JSON.stringify(slug)},nome=${JSON.stringify(nome)};
var boxes=[].slice.call(document.querySelectorAll('.card input')),wa=document.getElementById('wa'),cp=document.getElementById('cp'),cnt=document.getElementById('cnt');
function txt(){var s=boxes.filter(function(b){return b.checked});if(!s.length)return'';
return 'Approvo per il sito ('+slug+'): '+s.map(function(b){return b.value}).join(', ')+'\\n'+nome+' — notizie n. '+s.map(function(b){return b.dataset.n}).join(', ')}
function upd(){var t=txt(),n=boxes.filter(function(b){return b.checked}).length;cnt.textContent=n?(n===1?'1 notizia selezionata':n+' notizie selezionate'):'Nessuna notizia selezionata';
[wa,cp].forEach(function(e){if(n)e.removeAttribute('disabled');else e.setAttribute('disabled','')});wa.href='https://wa.me/?text='+encodeURIComponent(t)}
boxes.forEach(function(b){b.addEventListener('change',upd)});
cp.addEventListener('click',function(){var t=txt();if(navigator.clipboard)navigator.clipboard.writeText(t).then(function(){cp.textContent='Copiato ✓';setTimeout(function(){cp.textContent='Copia'},1600)});});
upd();})();
</script></body></html>`;
}

export function indiceProposte(rows, now) {
  const li = rows.map((r) => `<tr><td><a href="${esc(r.slug)}.html">${esc(r.nome)}</a></td><td>${r.candidati}</td><td>${r.approvate || '—'}</td><td>${r.modo}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Proposte settimanali — studi</title><style>${CSS}
table{width:100%;border-collapse:collapse;background:var(--card)}td,th{border-bottom:1px solid var(--line);padding:10px;text-align:left;font-size:.92rem}th{font-size:.75rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}</style></head>
<body><div class="wrap"><p class="eyebrow">Uso interno</p><h1>Proposte settimanali</h1>
<p class="lead">Apri la pagina dello studio e girala all'avvocato. Le scelte vanno incollate in <code>config/approvate.txt</code>.</p>
<table><tr><th>Studio</th><th>Proposte</th><th>Approvate</th><th>Sito</th></tr>${li}</table>
<footer>Aggiornato il ${esc(new Date(now).toLocaleString('it-IT', { timeZone: 'Europe/Rome' }))}.</footer></div></body></html>`;
}
