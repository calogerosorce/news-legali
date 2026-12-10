// Aree di pratica e parole chiave per classificare le notizie.
// Le parole sono cercate (senza accenti, minuscolo) nel titolo + sommario.
// Prefisso "=" = parola intera (es. "=iva" non deve matchare "derivativa").
// Prefisso "!" = parola chiave forte (vale 2 punti: basta da sola anche nelle aree "deboli").

export const AREAS = {
  penale: {
    label: 'Penale',
    keywords: [
      'penale', 'penali', 'reato', 'reati', 'reati e pene', 'imputat', 'indagat',
      'pena detentiva', '=pene', 'carcer', 'detenut', 'detenzione', 'penitenziari',
      'misure cautelari', 'custodia cautelare', 'misure di sicurezza', 'liberta vigilata',
      'intercettazion', 'stupefacent', 'furto', 'rapina', 'truffa', 'omicidio', 'lesioni personali',
      'stalking', 'atti persecutori', 'maltrattament', 'violenza sessuale', 'querela',
      'riciclaggio', 'bancarotta', 'peculato', 'corruzione', 'concussione', 'estorsione',
      'usura', 'ricettazione', 'associazione mafiosa', 'associazione per delinquere',
      'sequestro preventivo', 'confisca', 'processo penale', 'codice penale',
      'procedura penale', 'pubblico ministero', 'giudice per le indagini', 'dibattimento',
      'patteggiamento', 'messa alla prova', 'reati tributari', 'guida in stato di ebbrezza',
      'omissione di soccorso', 'esecuzione penale', 'casellario giudiziale',
      '!parte civile', '!parti civili', 'persona offesa', '!vittima del reato', '!vittime di reato',
      '!risarcimento del danno da reato', '!costituzione di parte civile',
    ],
  },
  civile: {
    label: 'Civile',
    keywords: [
      'civile', 'contratto', 'contratti', 'contrattual', 'obbligazion', '!responsabilita civile',
      'risarcimento', 'danno non patrimoniale', 'danno biologico', 'proprieta', 'possesso',
      '!condominio', 'condomin', '!locazione', 'locazioni', 'sfratto', '!successione', 'successioni',
      'eredita', 'ereditari', 'testament', 'donazione', '!usucapione', 'servitu',
      'esecuzione forzata', '!pignoramento', 'espropriazione forzata', 'ipoteca',
      'fondo patrimoniale', 'responsabilita patrimoniale', '!liquidazione giudiziale',
      'crisi d\'impresa', 'crisi di impresa', 'fallimento', 'fallimentare', 'concordato',
      'sovraindebitamento', 'consumatore', 'consumatori', 'clausole abusive', 'garanzia',
      'assicurazion', 'sinistro stradale', '!responsabilita medica', 'responsabilita sanitaria',
      'colpa medica', 'diffamazione a mezzo', 'diritto d\'autore', 'marchio', 'brevett',
      'societa', 'societario', 'appalto privato', 'compravendita', 'mutuo', '=banca',
      'bancari', 'intermediari finanziari', 'protezione dei dati', 'privacy', '!processo civile',
      '!codice civile', '!procedura civile', 'mediazione civile',
    ],
  },
  bancario: {
    label: 'Bancario e finanziario',
    keywords: [
      '!contratti bancari', '!contratto bancario', '!rapporti bancari', '!rapporto bancario', '!conto corrente',
      '!conti correnti', '=mutuo', '!contratto di mutuo', '=mutui', '!decreto ingiuntivo', '!cessione del credito',
      '!cessione dei crediti', '!cartolarizzazion', '!fideiussion', '!anatocismo', '!usura bancaria',
      '!tasso usurario', '!interessi usurari', 'interessi moratori', '!commissione di massimo scoperto',
      '!intermediari finanziari', '!intermediario finanziario', '!arbitro bancario finanziario', '=abf',
      '!credito al consumo', '!centrale rischi', '=crif', '!leasing', '=banca', '=banche', 'bancari',
      '!istituto di credito', '!istituti di credito', '!servizi di investimento', '=consob',
      '!testo unico bancario', '!testo unico della finanza', 'titoli di credito', '=assegno bancario',
      '=cambiale', '!carta di credito', '!carte di pagamento', '!servizi di pagamento', '!phishing',
      '!sovraindebitamento', '!segnalazione alla centrale', '!estinzione anticipata', '!piano di ammortamento',
      '!tassi effettivi globali medi', '!legge sull\'usura', '!usura', '!tasso soglia', '!credito ai consumatori',
      '!contratti di credito', '!garanzia autonoma', '!polizza fideiussoria', '!opposizione a decreto ingiuntivo',
    ],
  },
  partecivile: {
    label: 'Parte civile e vittime di reato',
    keywords: [
      '!parte civile', '!parti civili', '!persona offesa', '!persone offese', '!vittima del reato',
      '!vittime di reato', '!vittime del reato', '!vittima di reato', '!risarcimento del danno da reato',
      '!costituzione di parte civile', '!interessi civili', '!responsabile civile', '!provvisionale',
      '!danno da reato', '!fondo per le vittime', '!vittime di reati intenzionali violenti',
    ],
  },
  successioni: {
    label: 'Successioni ed eredità',
    keywords: [
      '!successione ereditaria', '!successioni ereditarie', '!successione legittima', '!successione testamentaria',
      '!successione mortis causa', '!dichiarazione di successione', '!imposta di successione', '!imposta sulle successioni',
      '!eredita', '!ereditari', '!eredita giacente', '!eredita giacenti', '!curatore dell\'eredita', '!coeredi',
      '!testament', '!legittimari', '!quota di legittima', '!lesione di legittima', '!azione di riduzione',
      '!rinuncia all\'eredita', '!accettazione dell\'eredita', '!beneficio d\'inventario', '!collazione',
      '!divisione ereditaria', '!comunione ereditaria', '!patti successori', '!esecutore testamentario',
      '!de cuius', '!certificato successorio', '!chiamato all\'eredita', '!chiamati all\'eredita', '!donazione',
      '!donazioni', '!successioni e donazioni', '!debiti ereditari',
    ],
  },
  infortunistica: {
    label: 'Circolazione stradale e infortuni',
    keywords: [
      '!codice della strada', '!circolazione stradale', '!sicurezza stradale', '!patente di guida', '!=patente',
      '!=patenti', '!sospensione della patente', '!revoca della patente', '!guida in stato di ebbrezza',
      '!stato di ebbrezza', '!guida sotto l\'effetto', '!omicidio stradale', '!lesioni stradali',
      '!lesioni personali stradali', '!sinistro stradale', '!sinistri stradali', '!incidente stradale',
      '!incidenti stradali', '!r.c. auto', '!=rc auto', '!=rca', '!responsabilita civile automobilistica',
      '!assicurazione obbligatoria', '!risarcimento diretto', '!fondo di garanzia per le vittime della strada',
      '!infortunio sul lavoro', '!infortuni sul lavoro', '!malattia professionale', '!malattie professionali',
      '!=inail', '!danno biologico', '!tabelle milanesi', '!micropermanent', '!autovelox', '!omissione di soccorso',
      '!monopattin', '!strade e autostrade', '!circolazione dei veicoli', '!veicoli a motore',
    ],
  },
  sanitaria: {
    label: 'Responsabilità medica',
    keywords: [
      '!responsabilita medica', '!responsabilita sanitaria', '!responsabilita professionale sanitaria', '!colpa medica', '!errore medico',
      '!malpractice', '!legge gelli', '!gelli-bianco', '!legge 8 marzo 2017, n. 24', '!l. n. 24 del 2017', '!struttura sanitaria', '!strutture sanitarie',
      '!esercente la professione sanitaria', '!esercenti le professioni sanitarie', '!consenso informato', '!infezione nosocomiale', '!infezioni ospedaliere',
      '!danno da emotrasfusione', '!emotrasfusioni', '!vaccinazioni obbligatorie', '!indennizzo l. n. 210', '!azienda ospedaliera', '!aziende ospedaliere',
      '!medico curante', '!prestazione medica', '!intervento chirurgico', '!danno iatrogeno',
    ],
  },
  crediti: {
    label: 'Recupero crediti ed esecuzioni',
    keywords: [
      '!decreto ingiuntivo', '!procedimento monitorio', '!ingiunzione di pagamento', '!recupero crediti',
      '!recupero del credito', '!esecuzione forzata', '!pignoramento', '!atto di precetto', '!=precetto',
      '!titolo esecutivo', '!opposizione all\'esecuzione', '!opposizione agli atti esecutivi',
      '!ritardi di pagamento', '!ritardo nei pagamenti', '!transazioni commerciali', '!insinuazione al passivo',
      '!espropriazione forzata', '!pignoramento presso terzi', '!vendita forzata', '!azione revocatoria',
      '!esecuzione immobiliare', '!esecuzioni immobiliari', '!espropriazione immobiliare', '!processo esecutivo',
      '!procedura esecutiva', '!procedure esecutive', '!vendita delegata', '!delegato alla vendita', '!professionista delegato',
      '!custode giudiziario', '!custodia giudiziaria', '!asta giudiziaria', '!aste giudiziarie', '!decreto di trasferimento',
      '!aggiudicatario', '!aggiudicazione', '!art. 591-bis', '!creditore procedente', '!intervento dei creditori',
      '!ipoteca', '!ipotecaria', '!ipotecario', '!procedere all\'esecuzione', '!espropriazione presso terzi',
    ],
  },
  crisi: {
    label: 'Crisi d\'impresa e sovraindebitamento',
    keywords: [
      '!sovraindebitamento', '!sovraindebitato', '!codice della crisi', '!crisi d\'impresa', '!crisi di impresa', '!crisi e dell\'insolvenza',
      '!decreto legislativo 12 gennaio 2019, n. 14', '!d.lgs. n. 14/2019', '!d.lgs. 14/2019', '!composizione negoziata',
      '!liquidazione controllata', '!liquidazione giudiziale', '!esdebitazione', '!concordato minore', '!concordato preventivo',
      '!ristrutturazione dei debiti', '!piano di ristrutturazione', '!accordi di ristrutturazione', '!organismo di composizione della crisi',
      '!organismi di composizione della crisi', '!gestore della crisi', '!procedura concorsuale', '!procedure concorsuali',
      '!fallimento', '!fallimentare', '!curatore fallimentare', '!curatore', '!stato passivo', '!insolvenza',
    ],
  },
  immobili: {
    label: 'Proprietà, immobili e mediazione',
    keywords: [
      '!usucapione', '!usucapit', '!diritti reali', '!diritto reale', '!diritto di proprieta', '!azione di rivendicazione',
      '!rivendicazione della proprieta', '!regolamento di confini', '!servitu', '!usufrutto', '!enfiteusi', '!diritto di superficie',
      '!comunione', '!divisione giudiziale', '!scioglimento della comunione', '!distanze legali', '!distanze tra costruzioni',
      '!azione di reintegrazione', '!azione di manutenzione', '!azioni possessorie', '!spoglio', '!possesso ad usucapionem', '!possesso utile', '!tutela del possesso', '!possessore',
      '!condominio', '!condomin', '!amministratore di condominio', '!parti comuni', '!regolamento condominiale',
      '!locazione', '!locazioni', '!conduttore', '!locatore', '!sfratto', '!convalida di sfratto', '!canone di locazione',
      '!comodato', '!compravendita immobiliare', '!contratto preliminare', '!vizi dell\'immobile', '!registri immobiliari',
      '!trascrizione', '!immobile', '!immobili', '!multiproprieta', '!mediazione civile', '!mediazione obbligatoria',
      '!procedimento di mediazione', '!organismo di mediazione', '!organismi di mediazione', '!mediatori civili',
      '!accordo di conciliazione', '!negoziazione assistita', '!decreto legislativo 4 marzo 2010, n. 28', '!d.lgs. n. 28/2010',
    ],
  },
  patrocinio: {
    label: 'Patrocinio a spese dello Stato',
    keywords: [
      '!patrocinio a spese dello stato', '!gratuito patrocinio', '!patrocinio gratuito', '!ammissione al patrocinio',
      '!spese di giustizia', '!testo unico sulle spese di giustizia', '!difensore d\'ufficio', '!difesa d\'ufficio',
      '!non abbienti', '!liquidazione dei compensi al difensore', '!limite di reddito per l\'ammissione',
    ],
  },
  famiglia: {
    label: 'Famiglia e minori',
    keywords: [
      'famiglia', 'familiar', '!separazione personale', '!separazione dei coniugi', '!separazione consensuale',
      '!divorzio', '!divorzil', '!scioglimento del matrimonio', '!cessazione degli effetti civili',
      'matrimonio', 'coniug', '!affidamento dei figli', '!affidamento condiviso', '!adozione e affidamento',
      '!assegno di mantenimento', '!assegno divorzile', '!casa familiare', 'mantenimento',
      '=minori', '!minorenn', '!filiazione', '=figli', '=figlio', '=figlia', '!responsabilita genitoriale', 'genitori',
      '!adozione di minori', '!adozione del minore', '!adozione di maggiorenni', '!adozioni internazionali',
      '!adozione in casi particolari', '!stato di adottabilita', 'adottiv', 'adottand',
      '!unione civile', '!unioni civili', '!unite civilmente', 'convivenz',
      '!violenza domestica', '!codice rosso', '!tribunale per i minorenni',
      '!tribunale per le persone, per i minorenni e per le famiglie', '!amministrazione di sostegno',
      '!amministratore di sostegno', 'interdizione', '!tutela del minore', '!sottrazione internazionale',
      'maltrattamenti contro familiari',
    ],
  },
  lavoro: {
    label: 'Lavoro e previdenza',
    keywords: [
      'lavoro', 'lavorator', 'lavoratrice', 'licenziament', 'retribuzion', 'stipendio',
      'contratto collettivo', 'ccnl', 'previdenz', 'pension', '=inps', '=inail',
      'infortunio sul lavoro', 'infortuni sul lavoro', 'malattia professionale',
      'sicurezza sul lavoro', 'sicurezza nei luoghi di lavoro', 'sindacal', 'sciopero',
      'rapporto di lavoro', 'datore di lavoro', 'dipendent', 'lavoro subordinato', 'mansioni',
      'demansionamento', 'mobbing', 'trattamento di fine rapporto', '=tfr', 'contratto a termine',
      'somministrazione di lavoro', 'cassa integrazione', 'naspi', 'pubblico impiego',
      'impiego pubblico', 'assistenza sociale', 'previdenza e assistenza', 'contributi previdenziali',
    ],
  },
  tributario: {
    label: 'Tributario e fiscale',
    keywords: [
      'tribut', 'fiscal', 'fisco', '=irpef', '=ires', '=irap', '=iva', '=imposta', 'imposte',
      'imposte e tasse', 'tasse', 'avviso di accertamento', 'accertamento fiscale', 'accertamento tributario', 'accertamento con adesione', 'agenzia delle entrate', 'riscossione',
      'cartella di pagamento', 'cartelle', 'contribuent', 'interpello', 'dichiarazione dei redditi',
      'detrazion', 'deduzion', 'credito d\'imposta', 'crediti d\'imposta',
      'agevolazion', 'dogan', 'accise', 'catast', '=imu', '=tari', 'rottamazione',
      'definizione agevolata', 'concordato preventivo biennale', 'giustizia tributaria',
      'corte di giustizia tributaria', 'sanzioni tributarie', 'd.p.r. n. 600', 'd.p.r. n. 602',
      'd.p.r. n. 633', 'statuto del contribuente', 'zes unica', 'transfer pricing',
    ],
  },
  amministrativo: {
    label: 'Amministrativo',
    keywords: [
      'amministrativ', 'pubblica amministrazione', 'pubbliche amministrazioni', '!appalti pubblici',
      '!contratti pubblici', '!codice dei contratti', 'gara d\'appalto', 'procedura di gara',
      'concessione', 'concessioni demaniali', '!=tar', '!consiglio di stato', 'urbanistic',
      'edilizi', 'edilizia', '!permesso di costruire', 'condono', '!abuso edilizio', 'espropri',
      '!procedimento amministrativo', '!accesso agli atti', 'accesso civico', 'trasparenza',
      'enti locali', '=comuni', '=regioni', 'autorizzazione', 'sanzioni amministrative',
      '!codice della strada', 'responsabilita erariale', '!corte dei conti', 'ambiente',
      'ambientale', 'rifiuti', 'paesaggistic', 'beni culturali', '!interdittiva antimafia',
    ],
  },
  immigrazione: {
    label: 'Immigrazione e cittadinanza',
    keywords: [
      'immigrazion', 'stranier', 'straniero', 'cittadinanza', 'permesso di soggiorno',
      'protezione internazionale', 'protezione speciale', 'richiedent', 'diritto di asilo', 'domanda di asilo', '=asilo politico', 'rifugiat',
      'espulsione', 'rimpatri', 'trattenimento', 'ricongiungimento familiare', 'visto d\'ingresso',
      'apolid',
    ],
  },
  professione: {
    label: 'Professione forense e giustizia',
    keywords: [
      '!avvocat', '!professione forense', '!ordinamento forense', '!consiglio nazionale forense',
      '!ordine degli avvocati', '!ordinamento giudiziario', 'magistrat', 'uffici giudiziari',
      'giustizia', '!processo telematico', 'deposito telematico', 'portale telematico',
      '!negoziazione assistita', 'mediazione', 'arbitrato', '!spese di giustizia',
      '!contributo unificato', '!patrocinio a spese dello stato', '!gratuito patrocinio',
      'compensi', '!parametri forensi', 'tribunale', 'tribunali', 'corte d\'appello',
      'giudice di pace', 'geografia giudiziaria', '!ministero della giustizia', 'notifiche',
      'avvocato e procuratore', 'udienza', 'cartabia',
    ],
  },
  ue: {
    label: 'Diritto UE',
    keywords: [
      'unione europea', 'corte di giustizia dell\'unione', 'diritto dell\'unione',
      'direttiva (ue)', 'regolamento (ue)', 'direttiva ue', 'regolamento ue', 'trattato',
      'carta dei diritti fondamentali', 'cedu', 'corte europea dei diritti',
    ],
  },
};

export const AREA_IDS = Object.keys(AREAS);

function norm(s) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'");
}

const COMPILED = Object.fromEntries(
  Object.entries(AREAS).map(([id, a]) => [
    id,
    a.keywords.map((k) => {
      const strong = k.startsWith('!');
      if (strong) k = k.slice(1);
      const whole = k.startsWith('=');
      const w = norm(whole ? k.slice(1) : k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return { re: new RegExp(whole ? `\\b${w}\\b` : `(^|[^a-z])${w}`, 'i'), pts: strong ? 2 : 1 };
    }),
  ]),
);

/** Ritorna {area: punteggio} per le aree che matchano. */
export function scoreAreas(text) {
  const t = norm(text);
  const out = {};
  for (const [id, regs] of Object.entries(COMPILED)) {
    let n = 0;
    for (const r of regs) if (r.re.test(t)) n += r.pts;
    if (n) out[id] = n;
  }
  return out;
}

/**
 * Classifica: aree forzate dalla fonte + aree trovate dalle parole chiave.
 * Le aree "deboli" (professione, amministrativo, civile) richiedono 2 match
 * se non sono forzate, per evitare falsi positivi (es. "tribunale" ovunque).
 */
// Esclusioni: se il testo parla di questo, l'area non si applica (falsi positivi noti).
const EXCLUDE = {
  bancario: /credit[oi] d'?\s?imposta|superbonus|bonus edilizi|crediti fiscali/i,
};

export function classify(text, forced = []) {
  // "banca dati" non riguarda le banche
  const scores = scoreAreas(String(text).replace(/\bbanch?[ae] dati\b/gi, ' '));
  for (const [id, re] of Object.entries(EXCLUDE)) if (re.test(text) && !forced.includes(id)) delete scores[id];
  const weak = { professione: 2, amministrativo: 2, civile: 2, famiglia: 2, ue: 1 };
  const areas = new Set(forced);
  for (const [id, n] of Object.entries(scores)) {
    if (n >= (weak[id] || 1)) areas.add(id);
  }
  return [...areas];
}
