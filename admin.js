/* ENCY Extension Store — admin sections that store.js leaves out.
   Loaded after store.js and shares its globals ($, esc, state, EXTS, …). Every
   section registers its body in ACCT_BODY; the nav rows already sit in
   ACCT_NAV (store.js), in the store's five groups. Contents follow the stand
   snapshots in ency-store-screens/support-echo, built from ENCY Core parts. */

/* --------------------------------- ask ---------------------------------- */

/* One small window for every "are you sure" and every "say why": a title, a
   body, Cancel and the action. `needText` keeps the action off until the
   textarea in the body has something. */
let ASK = null;
function ask(opts) {
  ASK = opts;
  $('#askCap').textContent = opts.title;
  $('#askBody').innerHTML = opts.body;
  const ok = $('#askOk');
  ok.textContent = opts.ok || 'OK';
  ok.classList.toggle('is-danger', !!opts.danger);
  ok.disabled = !!opts.needText;
  $('#askWin').hidden = false;
  const t = $('[data-asktext]');
  if (t) t.focus();
}
function closeAsk() { ASK = null; $('#askWin').hidden = true; }
$('#askWin').addEventListener('click', ev => {
  if (ev.target === $('#askWin')) { closeAsk(); return; }
  const b = ev.target.closest('[data-ask]');
  if (!b) return;
  if (b.dataset.ask === 'ok' && ASK) {
    const t = $('[data-asktext]');
    const fn = ASK.onOk;
    closeAsk();
    fn(t ? t.value.trim() : '');
  } else closeAsk();
});
$('#askWin').addEventListener('input', ev => {
  if ('asktext' in ev.target.dataset && ASK?.needText) $('#askOk').disabled = !ev.target.value.trim();
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && ASK) { ev.stopImmediatePropagation(); closeAsk(); }
}, true);

/* admin-only state: kept here, out of store.js's `state` */
const ADM = {
  payScope:'all', payQuery:'', onlyFailed:false, customer:null, reconciled:null, busy:'',
  healthAsked:'2026-10-06 09:40', catAdd:false, catEdit:null, tagEdit:null,
};

const nowStamp = () => {
  const d = new Date();
  return `2026-10-06 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const extName = id => (EXTS.find(x => x.id === id) || REQUESTS.find(x => x.id === id) || {}).name || id;
const caption = text => `<p class="acct__caption adm__lead">${text}</p>`;

/* ------------------------------ pipeline -------------------------------- */

/* Five steps a version walks through, each with what stands on it now and
   what went through lately. The live counts come from the moderation and
   signing queues, so deciding there moves them here. */
const PIPE_HISTORY = {
  checks:[
    { at:'2026-10-06 08:02', ext:'export-info', ver:'1.0.2', res:'passed', note:'' },
    { at:'2026-10-05 17:40', ext:'ency3check', ver:'0.1.4', res:'caveats',
      note:'name: the Utilities menu of ENCY shows this extension as “Check”, which does not say Ency3Check — whoever installs it will not find it there.' },
    { at:'2026-10-05 11:12', ext:'viewcube', ver:'1.1.0', res:'caveats', note:'antivirus: no virus scanner is configured on this store' },
    { at:'2026-10-04 15:20', ext:'import-svg', ver:'1.0.1', res:'passed', note:'' },
    { at:'2026-10-03 13:41', ext:'helloency', ver:'0.1.1', res:'refused', note:'version: 0.1.0 is already on the feed and cannot be replaced' },
  ],
  inspect:[
    { at:'2026-10-05 17:40', ext:'ency3check', ver:'0.1.4', res:'passed', note:'reaches for: the file system (reads the project folder)' },
    { at:'2026-10-05 11:12', ext:'viewcube', ver:'1.1.0', res:'passed', note:'reaches for: nothing notable' },
  ],
  moderator:[
    { at:'2026-10-06 08:39', ext:'export-info', ver:'1.0.2', res:'approved', note:'k.belousov' },
    { at:'2026-10-04 16:58', ext:'import-svg', ver:'1.0.1', res:'approved', note:'renal' },
  ],
  signing:[
    { at:'2026-10-06 08:40', ext:'export-info', ver:'1.0.2', res:'signed', note:'office signature · licence container' },
    { at:'2026-10-05 10:40', ext:'planar-slicing', ver:'1.2.2', res:'signed', note:'office signature · licence container' },
  ],
  feed:[
    { at:'2026-10-05 10:41', ext:'planar-slicing', ver:'1.2.2', res:'in feed', note:'' },
    { at:'2026-10-02 09:58', ext:'helloency', ver:'0.1.0', res:'in feed', note:'' },
  ],
};
const PIPE_RES = { passed:'is-ok', caveats:'is-wait', refused:'is-bad', approved:'is-ok', signed:'is-ok', 'in feed':'is-ok' };

function acctPipeline() {
  const waitMod = REQUESTS.length;
  const waitSign = SIGN_QUEUE.filter(r => r.state === 'pending' || r.state === 'failed').length;
  const waitFeed = SIGN_QUEUE.filter(r => r.state === 'signed').length;
  const steps = [
    ['checks', 'Submission checks', null, null,
      'Package, antivirus, agreement, card language, daily limit, layout and SDK, name and owner, other brands, store policy, screenshots, declaration, paid profile, version. A failed check refuses the author on the spot; brands, policy and screenshots only warn the moderator.',
      'Runs inside the submission — nothing waits here.'],
    ['inspect', 'Inspection', null, null,
      'What the code reaches for, and text addressed to an AI reviewer. Never refuses — it is what the moderator reads.',
      'Runs inside the submission — nothing waits here.'],
    ['moderator', 'Moderator', waitMod, 'moderation',
      'A person approves these exact bytes or rejects them with a reason. Trusted publishers skip it unless the package speaks to an AI reviewer.',
      waitMod ? REQUESTS.map(r => `${esc(r.name)} ${esc(r.ver)}`).join(' · ') : 'Nobody.'],
    ['signing', 'Preparation and signing', waitSign, 'signing',
      'AddonGuard sealing, the licsys anchor, the office signature.',
      waitSign ? SIGN_QUEUE.filter(r => r.state !== 'signed').map(r => `${esc(extName(r.ext))} v${r.ver}`).join(' · ') : 'Nobody.'],
    ['feed', 'Feed', waitFeed, 'signing',
      'The signed package goes to Nexus; only then does the version appear in the catalog.',
      waitFeed ? SIGN_QUEUE.filter(r => r.state === 'signed').map(r => `${esc(extName(r.ext))} v${r.ver}`).join(' · ') : 'Nobody.'],
  ];
  return `
  <div class="acct__toolbar">
    <span class="acct__aside">Every step a version goes through: what stands on each now and what went through lately.</span>
    <span class="acct__hspacer"></span>
    <button class="btn-secondary" data-adm="refresh"><svg><use href="#i-refresh"/></svg>Refresh</button>
  </div>
  <ol class="pipe">${steps.map(([k, title, n, link, what, now], i) => `
    <li class="pipe__step">
      <span class="pipe__n ${n ? 'is-busy' : ''}">${i + 1}</span>
      <div class="acard pipe__card">
        <div class="pipe__head">
          <h2 class="acard__title">${title}</h2>
          ${n !== null ? `<span class="statetag ${n ? 'is-wait' : 'is-off'}">${n} now</span>` : ''}
          <span class="acct__hspacer"></span>
          ${link ? `<button class="btn-quiet" data-asec="${link}">${link === 'moderation' ? 'Moderation' : 'Signing'}<svg><use href="#i-chev"/></svg></button>` : ''}
        </div>
        <p class="acard__lead">${what}</p>
        <div class="pipe__now"><span>Now</span>${now}</div>
        <table class="atable atable--plain pipe__hist">
          <tbody>${PIPE_HISTORY[k].slice(0, 3).map(h => `
            <tr>
              <td class="nowrap pipe__at">${fmtStamp(h.at)}</td>
              <td class="nowrap"><b class="atable__strong">${esc(extName(h.ext))}</b> <span class="atable__sub atable__sub--inline">v${h.ver}</span></td>
              <td class="nowrap"><span class="statetag ${PIPE_RES[h.res]}">${h.res === 'caveats' ? 'passed with caveats' : h.res}</span></td>
              <td class="pipe__note">${esc(h.note)}</td>
            </tr>`).join('')}</tbody>
        </table>
      </div>
    </li>`).join('')}
  </ol>`;
}

/* --------------------------- moderation rules --------------------------- */

const RULE_DEFAULTS = {
  products:['# CAD/CAM products and their makers', 'Mastercam', 'Fusion 360', 'Autodesk', 'SolidCAM', 'hyperMILL',
    'OPEN MIND', 'NX CAM', 'Siemens NX', 'PowerMill', 'FeatureCAM', 'ESPRIT', 'GibbsCAM', 'Edgecam', 'CAMWorks',
    'SprutCAM', 'Cimatron', 'WorkNC', 'TopSolid', 'BobCAD', 'Vectric', 'mastercam.com', 'solidcam.com'],
  payments:['# payments that go around the store', 'paypal.me', 'patreon.com', 'buymeacoffee.com', 'ko-fi.com',
    'gumroad.com', 'donate', 'donation', 'licence key', 'license key', 'activation code', 'boosty.to', 'buy it on'],
  forbidden:['# content the store does not carry', 'crack', 'cracked', 'keygen', 'serial key', 'warez', 'nulled',
    'licence bypass', 'license bypass', 'casino', 'betting', 'porn', 'nsfw'],
};
const RULES = Object.fromEntries(Object.entries(RULE_DEFAULTS).map(([k, v]) => [k, { text:v.join('\n'), saved:v.join('\n') }]));
const RULE_INFO = {
  products:['Other products', 'Names of other CAD/CAM products and their makers. A card naming one is shown to the moderator: an extension may work with that product, but must not pass for it.'],
  payments:['Payment outside the store', 'Addresses and words of payments that go around the store: donations, outside shops, licence keys sold elsewhere.'],
  forbidden:['Forbidden content', 'Words of content ENCY\'s store does not carry: cracks, licence bypass, adult content, gambling.'],
};
const ruleCount = t => t.split('\n').filter(l => l.trim() && !l.trim().startsWith('#')).length;

function acctRules() {
  return `
  ${caption('The words a submission is warned about. One word, phrase or address a line; words are found whole, an address with a dot or a slash anywhere in a link. Lines starting with # are notes.')}
  <div class="rules">${Object.entries(RULES).map(([k, r]) => {
    const dirty = r.text !== r.saved;
    const isDefault = r.saved === RULE_DEFAULTS[k].join('\n');
    return `
    <div class="acard rules__card">
      <div class="acard__head"><h2 class="acard__title">${RULE_INFO[k][0]}</h2>
        <span class="acct__aside">${ruleCount(r.saved)} entries · ${isDefault ? 'the default list' : 'changed'}</span></div>
      <p class="acard__lead">${RULE_INFO[k][1]}</p>
      <textarea class="field mtext rules__text" data-rule="${k}" rows="9" spellcheck="false">${esc(r.text)}</textarea>
      <div class="rules__foot">
        <button class="btn-primary" data-adm="rule-save" data-k="${k}" ${dirty ? '' : 'disabled'}>Save</button>
        <button class="btn-quiet" data-adm="rule-default" data-k="${k}" ${isDefault && !dirty ? 'disabled' : ''}>Back to default</button>
        ${dirty ? '<span class="acct__aside">Not saved yet</span>' : ''}
      </div>
    </div>`;
  }).join('')}</div>`;
}

/* -------------------------------- reviews ------------------------------- */

/* every review in the store, newest first; hiding one takes it off the card
   (store.js reviewsBlock skips `hidden`) without deleting it */
function allReviews() {
  return Object.keys(REVIEWS).flatMap(id => reviewsOf(id).map(r => ({ id, r })))
    .sort((a, b) => b.r.at.localeCompare(a.r.at));
}
function acctReviews() {
  const list = allReviews();
  if (!list.length) return emptyCard('No reviews yet.', 'browse', 'i-store', 'Browse extensions');
  return `
  ${caption('Every review in the store, newest first: hide one or bring it back. A hidden review stays with its author.')}
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Extension</th><th>Review</th><th>Who</th><th>When</th><th></th></tr></thead>
      <tbody>${list.map(({ id, r }, i) => `
        <tr class="${r.hidden ? 'is-muted' : ''}">
          <td>${extCell(id, `on v${esc(r.ver)}`)}</td>
          <td class="adm__text">${esc(r.text)}${r.hidden ? ' <span class="statetag is-off">Hidden</span>' : ''}</td>
          <td><span class="atable__name">${esc(r.mine ? ME.name : r.who)}</span><span class="atable__sub">${esc(r.mine ? ME.company : r.co || '')}</span></td>
          <td class="nowrap">${fmtDate(r.at)}</td>
          <td class="atable__act atable__act--wide"><button class="btn-quiet" data-adm="review-hide" data-ext="${id}" data-at="${r.at}" data-i="${i}">${r.hidden ? 'Show' : 'Hide'}</button></td>
        </tr>`).join('')}</tbody>
    </table>
  </div>`;
}

/* ------------------------------ categories ------------------------------ */

const CAT_RELATED = { utility:['global'], operation:['popup'], popup:['operation'], global:['utility'] };
/* spellings packages asked for with a category: tag that the store does not have */
const CAT_ASKED = [
  { spell:'postprocessor', n:2, to:'' },
  { spell:'cam-utility', n:1, to:'' },
];

function acctCategories() {
  const rows = CATS.filter(c => c.id !== 'all');
  return `
  <div class="acct__toolbar">
    <span class="acct__aside">The categories the store assigns: every card and the catalog filter read them.</span>
    <span class="acct__hspacer"></span>
    <button class="btn-secondary" data-adm="cat-add"><svg><use href="#i-plus"/></svg>Add a category</button>
  </div>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Category</th><th>Id</th><th class="num">Extensions</th><th>Related to</th><th></th></tr></thead>
      <tbody>
        ${ADM.catAdd ? `
        <tr class="adm__editrow">
          <td><input class="field" data-catname placeholder="Name, as the filter shows it"></td>
          <td><span class="atable__sub atable__sub--inline">made from the name</span></td>
          <td class="num">0</td><td></td>
          <td class="atable__act atable__act--wide">
            <button class="btn-quiet" data-adm="cat-cancel">Cancel</button>
            <button class="btn-primary" data-adm="cat-save">Add</button></td>
        </tr>` : ''}
        ${rows.map(c => ADM.catEdit === c.id ? `
        <tr class="adm__editrow">
          <td><input class="field" data-catname value="${esc(c.label)}"></td>
          <td><code class="adm__code">${c.id}</code></td>
          <td class="num">${catCount(c.id)}</td>
          <td>${(CAT_RELATED[c.id] || []).join(', ') || '—'}</td>
          <td class="atable__act atable__act--wide">
            <button class="btn-quiet" data-adm="cat-cancel">Cancel</button>
            <button class="btn-primary" data-adm="cat-rename" data-id="${c.id}">Save</button></td>
        </tr>` : `
        <tr>
          <td><span class="atable__name">${esc(c.label)}</span></td>
          <td><code class="adm__code">${c.id}</code></td>
          <td class="num">${catCount(c.id)}</td>
          <td>${(CAT_RELATED[c.id] || []).join(', ') || '<span class="atable__sub atable__sub--inline">—</span>'}</td>
          <td class="atable__act atable__act--wide"><button class="btn-quiet" data-adm="cat-edit" data-id="${c.id}">Edit</button></td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>
  <h2 class="acct__subhead">Asked for by packages</h2>
  ${caption('A package can name its own category with a <code>category:</code> tag. It fills an empty one and never overrules a person; a spelling the store does not have is refused without a word — so a card can sit in the wrong place with nobody able to say why. Create the category the author meant, or point their spelling at one that exists.')}
  ${CAT_ASKED.length ? `
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Asked for</th><th class="num">Packages</th><th>Point it at</th><th></th></tr></thead>
      <tbody>${CAT_ASKED.map((a, i) => `
        <tr>
          <td><code class="adm__code">category:${esc(a.spell)}</code></td>
          <td class="num">${a.n}</td>
          <td><select class="field adm__select" data-catpoint="${i}">
            <option value="">Choose a category…</option>
            ${rows.map(c => `<option value="${c.id}" ${a.to === c.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
          </select></td>
          <td class="atable__act atable__act--wide">
            <button class="btn-quiet" data-adm="cat-create" data-i="${i}">Create it</button>
            <button class="btn-secondary" data-adm="cat-point" data-i="${i}" ${a.to ? '' : 'disabled'}>Point</button></td>
        </tr>`).join('')}</tbody>
    </table>
  </div>` : '<div class="acard"><p class="acard__lead">Every category packages asked for exists.</p></div>'}`;
}

/* --------------------------------- tags --------------------------------- */

/* the vocabulary authors' spellings fold onto; the rest stay on cards and in
   search, but do not become a filter chip */
const TAG_VOCAB = [
  { tag:'Additive', also:['3d-printing', 'am'] }, { tag:'CAM', also:['cam-core'] }, { tag:'Cladding', also:['clad'] },
  { tag:'Export', also:['exporter', 'exporting'] }, { tag:'Fdm', also:['fff'] }, { tag:'Import', also:['importer'] },
  { tag:'Reporting', also:['report', 'reports', 'documentation'] }, { tag:'Utility', also:['tool', 'utilities'] },
  { tag:'Milling', also:['mill', 'milled'] }, { tag:'Lathe', also:['turn', 'turning'] },
];
const tagUses = t => EXTS.filter(e => e.tags.some(x => x.toLowerCase() === t.toLowerCase())).length;
function strayTags() {
  const known = new Set(TAG_VOCAB.flatMap(v => [v.tag, ...v.also].map(s => s.toLowerCase())));
  const all = new Map();
  EXTS.forEach(e => e.tags.forEach(t => { if (!known.has(t.toLowerCase())) all.set(t, (all.get(t) || 0) + 1); }));
  return [...all].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function acctTags() {
  const stray = strayTags();
  return `
  <div class="acct__toolbar">
    <span class="acct__aside">Authors write tags in their packages; here is the vocabulary their spellings fold onto.</span>
  </div>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Tag</th><th class="num">Extensions</th><th>Also written as</th><th></th></tr></thead>
      <tbody>${TAG_VOCAB.map((v, i) => ADM.tagEdit === i ? `
        <tr class="adm__editrow">
          <td><span class="atable__name">${esc(v.tag)}</span></td>
          <td class="num">${tagUses(v.tag)}</td>
          <td><input class="field" data-tagalso value="${esc(v.also.join(', '))}" placeholder="comma-separated"></td>
          <td class="atable__act atable__act--wide">
            <button class="btn-quiet" data-adm="tag-cancel">Cancel</button>
            <button class="btn-primary" data-adm="tag-save" data-i="${i}">Save</button></td>
        </tr>` : `
        <tr>
          <td><span class="atable__name">${esc(v.tag)}</span></td>
          <td class="num">${tagUses(v.tag) || '<span class="atable__sub atable__sub--inline">0</span>'}</td>
          <td>${v.also.map(s => `<span class="xtag adm__alias">${esc(s)}</span>`).join('') || '—'}</td>
          <td class="atable__act atable__act--wide"><button class="btn-quiet" data-adm="tag-edit" data-i="${i}">Edit</button></td>
        </tr>`).join('')}</tbody>
    </table>
  </div>
  <h2 class="acct__subhead">Written by authors, not in the vocabulary</h2>
  ${caption('These stay on the cards and remain searchable — they just do not become a filter chip. Adopt one to make it a tag of its own, or add it to “Also written as” of a tag you already have.')}
  ${stray.length ? `
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Spelling</th><th class="num">Extensions</th><th></th></tr></thead>
      <tbody>${stray.map(([s, n]) => `
        <tr><td>${esc(s)}</td><td class="num">${n}</td>
          <td class="atable__act atable__act--wide"><button class="btn-secondary" data-adm="tag-adopt" data-s="${esc(s)}">Adopt</button></td></tr>`).join('')}</tbody>
    </table>
  </div>` : '<div class="acard"><p class="acard__lead">Every spelling folds onto a tag.</p></div>'}`;
}

/* ------------------------------- customers ------------------------------ */

/* one buyer at a time: their orders and licences, and the hand tools */
const CUSTOMERS = {
  'charlie@millworks.example': {
    name:'Charlie Buyer', co:'MillWorks Inc.', since:'2026-03-02',
    orders:[
      { id:'pi_3Qa81', at:'2026-10-02', ext:'directcladding', kind:'month', cents:1000, st:'paid' },
      { id:'pi_3Qa1F', at:'2026-09-02', ext:'directcladding', kind:'month', cents:1000, st:'paid' },
      { id:'pi_3PzX2', at:'2026-08-14', ext:'planar-slicing', kind:'once', cents:4900, st:'paid' },
    ],
    lic:[
      { ext:'directcladding', type:'Subscription', until:'2026-11-02', st:'active' },
      { ext:'planar-slicing', type:'Perpetual', until:null, st:'active' },
      { ext:'loading-game', type:'Trial', until:'2026-10-09', st:'active' },
    ],
  },
  'anna.k@robotica.example': {
    name:'Anna Kowalska', co:'Robotica Srl', since:'2026-05-19',
    orders:[
      { id:'pi_3Qb02', at:'2026-09-21', ext:'import-svg', kind:'once', cents:1900, st:'paid' },
      { id:'pi_3Qb01', at:'2026-09-21', ext:'import-svg', kind:'once', cents:1900, st:'refunded' },
    ],
    lic:[{ ext:'import-svg', type:'Perpetual', until:null, st:'active' }],
  },
};
const LIC_TONE = { active:'is-ok', ended:'is-off', revoked:'is-bad' };

function acctCustomers() {
  const c = ADM.customer && CUSTOMERS[ADM.customer];
  return `
  ${caption('One buyer\'s orders and licences, and the hand tools: refund, set an end, revoke, grant.')}
  <div class="acct__toolbar">
    <div class="search adm__find">
      <svg><use href="#i-search"/></svg>
      <input class="field" data-custfind placeholder="Email or login of the buyer" value="${esc(ADM.custQuery || '')}">
    </div>
    <button class="btn-secondary" data-adm="cust-find">Find</button>
    <span class="acct__aside">Try: ${Object.keys(CUSTOMERS).map(k => `<button class="publink" data-adm="cust-pick" data-k="${k}">${k}</button>`).join(', ')}</span>
  </div>
  ${ADM.customer && !c ? '<div class="acard"><p class="acard__lead">Nobody by that email or login has bought anything here.</p></div>' : ''}
  ${c ? `
  <div class="acard adm__buyer">
    <span class="avatar" style="--av:#9ec5ff">${initials(c.name)}</span>
    <div><b>${esc(c.name)}</b><span>${esc(ADM.customer)} · ${esc(c.co)} · buying since ${fmtDate(c.since)}</span></div>
  </div>
  <h2 class="acct__subhead">Orders</h2>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Date</th><th>Extension</th><th>Plan</th><th class="num">Amount</th><th>State</th><th>Stripe</th><th></th></tr></thead>
      <tbody>${c.orders.map((o, i) => `
        <tr class="${o.st === 'refunded' ? 'is-muted' : ''}">
          <td class="nowrap">${fmtDate(o.at)}</td>
          <td>${extCell(o.ext)}</td>
          <td>${PLAN[o.kind].label}</td>
          <td class="num">${fmtMoney(o.cents)}</td>
          <td><span class="statetag ${o.st === 'paid' ? 'is-ok' : 'is-off'}">${o.st === 'paid' ? 'Paid' : 'Refunded'}</span></td>
          <td><code class="adm__code">${o.id}</code></td>
          <td class="atable__act atable__act--wide">${o.st === 'paid' ? `<button class="btn-quiet" data-adm="refund" data-i="${i}">Refund</button>` : ''}</td>
        </tr>`).join('')}</tbody>
    </table>
  </div>
  <h2 class="acct__subhead">Licences</h2>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Extension</th><th>Licence</th><th>Until</th><th>State</th><th></th></tr></thead>
      <tbody>${c.lic.map((l, i) => `
        <tr class="${l.st === 'active' ? '' : 'is-muted'}">
          <td>${extCell(l.ext)}</td>
          <td>${l.type}</td>
          <td class="nowrap">${l.until ? fmtDate(l.until) : 'no end'}</td>
          <td><span class="statetag ${LIC_TONE[l.st]}">${l.st[0].toUpperCase() + l.st.slice(1)}</span></td>
          <td class="atable__act atable__act--wide">${l.st === 'active' ? `
            <button class="btn-quiet" data-adm="lic-end" data-i="${i}">Set an end</button>
            <button class="btn-quiet is-danger" data-adm="lic-revoke" data-i="${i}">Revoke</button>` : ''}</td>
        </tr>`).join('')}</tbody>
    </table>
  </div>
  <div class="acct__toolbar adm__grant">
    <span class="acct__aside">Grant a licence</span>
    <select class="field adm__select" data-grantext>
      ${EXTS.filter(e => e.prices).map(e => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}
    </select>
    <select class="field adm__select" data-granttype>
      <option>Perpetual</option><option>30 days</option><option>Trial</option>
    </select>
    <button class="btn-secondary" data-adm="grant"><svg><use href="#i-plus"/></svg>Grant</button>
  </div>` : ''}`;
}

/* --------------------------------- admins ------------------------------- */

function acctAdmins() {
  const admins = PEOPLE.filter(p => p.roles.includes('admin'));
  return `
  ${caption('Every way to be an admin here: the role, a Keycloak role, a company.')}
  <div class="acard">
    <div class="acard__head"><h2 class="acard__title">By the Admin role</h2></div>
    <p class="acard__lead">Granted on People: find the person and press Make admin. Every change is in Events.</p>
  </div>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Person</th><th>Company</th><th>Last seen</th><th></th></tr></thead>
      <tbody>${admins.map(p => `
        <tr>
          <td><span class="atable__name">${esc(p.email)}${p.me ? '<span class="youtag">you</span>' : ''}</span><span class="atable__sub">${esc(p.name) || '—'}</span></td>
          <td>${esc(p.co) || '—'}</td>
          <td class="nowrap">${p.seen}</td>
          <td class="atable__act atable__act--wide">${p.me ? '' : `<button class="btn-quiet is-danger" data-adm="unadmin" data-mail="${esc(p.email)}">Take the role</button>`}</td>
        </tr>`).join('')}</tbody>
    </table>
  </div>
  <h2 class="acct__subhead">Whatever their role says</h2>
  <div class="acard">
    <p class="acard__lead">The way back in when nobody with the Admin role can sign in. Changed on
      <button class="publink" data-asec="settings">Settings</button>, under People; a change applies at once.</p>
    <div class="reqcard__kv adm__kv">
      <span>Admins by email or login</span><b>${esc(SETTINGS_VAL('adminsByEmail')) || 'nobody'}</b>
      <span>Admins by Keycloak role</span><b>${esc(SETTINGS_VAL('adminsByRole')) || 'nobody'}</b>
      <span>Admins by licsys company</span><b>${esc(SETTINGS_VAL('adminsByCompany')) || 'nobody'}</b>
    </div>
  </div>`;
}

/* -------------------------------- payments ------------------------------ */

const PAYMENTS = [
  { at:'2026-10-06 08:12', buyer:'charlie@millworks.example', ext:'directcladding', what:'renewal', kind:'month', cents:1000, id:'in_1Qa81Kx' },
  { at:'2026-10-05 14:31', buyer:'mark.lee@cnctech.example', ext:'loading-game', what:'purchase', kind:'once', cents:2900, id:'pi_3Qa7Rm' },
  { at:'2026-10-04 10:02', buyer:'office@fraesen.example', ext:'export-info', what:'first', kind:'month', cents:1000, id:'sub_1Qa5Tz' },
  { at:'2026-10-02 09:40', buyer:'charlie@millworks.example', ext:'directcladding', what:'renewal', kind:'month', cents:1000, id:'in_1Qa1Fv' },
  { at:'2026-09-29 16:20', buyer:'tom@millworks.example', ext:'planar-slicing', what:'dispute', kind:'once', cents:-4900, id:'dp_1PzQ8n' },
  { at:'2026-09-22 08:15', buyer:'anna.k@robotica.example', ext:'import-svg', what:'refund', kind:'once', cents:-1900, id:'re_3Qb01a' },
  { at:'2026-09-21 16:03', buyer:'anna.k@robotica.example', ext:'import-svg', what:'purchase', kind:'once', cents:1900, id:'pi_3Qb02c' },
  { at:'2026-09-21 16:03', buyer:'anna.k@robotica.example', ext:'import-svg', what:'purchase', kind:'once', cents:1900, id:'pi_3Qb01b' },
  { at:'2026-09-14 11:47', buyer:'jan@cncworks.example', ext:'export-info', what:'first', kind:'year', cents:10000, id:'sub_1PyK2w' },
  { at:'2026-08-14 12:00', buyer:'charlie@millworks.example', ext:'planar-slicing', what:'purchase', kind:'once', cents:4900, id:'pi_3PzX2e' },
];
const PAY_WHAT = { purchase:'Purchase', first:'First payment', renewal:'Renewal', refund:'Refund', dispute:'Lost dispute' };
const PAY_SCOPES = [['all', 'All', () => true], ['buy', 'Purchases and first payments', p => p.what === 'purchase' || p.what === 'first'],
  ['renewal', 'Renewals', p => p.what === 'renewal'], ['refund', 'Refunds', p => p.what === 'refund'], ['dispute', 'Lost disputes', p => p.what === 'dispute']];
const authorOf = id => (EXTS.find(e => e.id === id) || {}).pub || '—';

function acctAPayments() {
  const [, , inScope] = PAY_SCOPES.find(s => s[0] === ADM.payScope);
  const q = ADM.payQuery.toLowerCase();
  const list = PAYMENTS.filter(inScope).filter(p => !q || p.buyer.includes(q) || extName(p.ext).toLowerCase().includes(q) || p.id.toLowerCase().includes(q));
  const taken = list.reduce((s, p) => s + p.cents, 0);
  return `
  ${caption('Every charge the store took from buyers: purchases, renewals, refunds.')}
  <div class="acct__toolbar">
    ${PAY_SCOPES.map(([id, label, f]) => `
      <button class="fchip ${ADM.payScope === id ? 'is-active' : ''}" data-payscope="${id}">${label}<span class="fchip__cnt">${PAYMENTS.filter(f).length}</span></button>`).join('')}
    <span class="acct__hspacer"></span>
    <div class="search" style="width:220px"><svg><use href="#i-search"/></svg>
      <input class="field" data-payfind placeholder="Buyer, extension or Stripe id" value="${esc(ADM.payQuery)}"></div>
  </div>
  <div class="adm__sum">${list.length} payments · <b>${fmtMoney(taken)}</b> taken · <b>${fmtMoney(Math.round(taken * SET_VAL.commission / 100))}</b> the store's share (before Stripe fees)</div>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Date</th><th>Buyer</th><th>Extension</th><th>What</th><th>Plan</th><th class="num">Amount</th><th class="num">Author</th><th class="num">Store</th><th>Stripe</th></tr></thead>
      <tbody>${list.length ? list.map(p => `
        <tr class="${p.cents < 0 ? 'is-muted' : ''}">
          <td class="nowrap">${fmtStamp(p.at)}</td>
          <td>${esc(p.buyer)}</td>
          <td><span class="atable__name">${esc(extName(p.ext))}</span><span class="atable__sub">${esc(authorOf(p.ext))}</span></td>
          <td class="nowrap">${p.what === 'dispute' || p.what === 'refund' ? `<span class="statetag is-bad">${PAY_WHAT[p.what]}</span>` : PAY_WHAT[p.what]}</td>
          <td>${PLAN[p.kind].label}</td>
          <td class="num">${fmtMoney(p.cents)}</td>
          <td class="num">${fmtMoney(Math.round(p.cents * (100 - SET_VAL.commission) / 100))}</td>
          <td class="num">${fmtMoney(Math.round(p.cents * SET_VAL.commission / 100))}</td>
          <td><code class="adm__code">${p.id}</code></td>
        </tr>`).join('') : '<tr><td colspan="9" class="atable__none">No payments match</td></tr>'}</tbody>
    </table>
  </div>`;
}

/* -------------------------------- payouts ------------------------------- */

const BATCHES = [
  { month:'2026-09', built:'2026-10-01', state:'waiting', by:null, lines:[
    { who:'ENCY SOFTWARE LTD', cents:14630, st:'ready', note:'Stripe account acct_1Ny…Q2 · CY' },
    { who:'kbelousov-ency', cents:4200, st:'ready', note:'Stripe account acct_1Pk…7m · DE' },
    { who:'hazrat', cents:2030, st:'held', note:'below the $100 threshold — waits for next month' },
    { who:'lenar-robotics', cents:12600, st:'held', note:'payouts not set up at Stripe yet' },
  ] },
  { month:'2026-08', built:'2026-09-01', state:'done', by:'renal', lines:[
    { who:'ENCY SOFTWARE LTD', cents:11270, st:'sent', note:'tr_1PzA3eK…' },
    { who:'kbelousov-ency', cents:3500, st:'sent', note:'tr_1PzA3fQ…' },
  ] },
];
const LINE_TONE = { ready:'is-ok', held:'is-wait', sent:'is-ok' };
window.payoutsWaiting = () => BATCHES.filter(b => b.state === 'waiting').length;

function acctPayouts() {
  return `
  <div class="acard">
    <p class="acard__lead">Money going out to authors, in batches: none leaves without a confirmation here. The monthly batch is
      put together on the 1st for the month before. Check who is paid and confirm — transfers leave only then. Lines held back
      say why; their money waits for the next batch.</p>
    <div class="pubcard__foot"><button class="btn-secondary" data-adm="batch-build"><svg><use href="#i-refresh"/></svg>Build last month's batch now</button></div>
  </div>
  ${BATCHES.map((b, bi) => {
    const go = b.lines.filter(l => l.st !== 'held');
    const sum = go.reduce((s, l) => s + l.cents, 0);
    return `
  <div class="acard acard--flush adm__batch">
    <div class="adm__batchhead">
      <h2 class="acard__title">Monthly ${b.month}</h2>
      <span class="statetag ${b.state === 'done' ? 'is-ok' : 'is-wait'}">${b.state === 'done' ? 'Done' : 'Waiting for confirmation'}</span>
      <span class="acct__aside">${fmtMoney(sum)} to ${go.length} author${go.length === 1 ? '' : 's'} · built ${fmtDate(b.built)}${b.by ? ` · confirmed by ${esc(b.by)}` : ''}</span>
      <span class="acct__hspacer"></span>
      ${b.state === 'waiting' ? `<button class="btn-primary" data-adm="batch-confirm" data-i="${bi}"><svg><use href="#i-send"/></svg>Confirm and send</button>` : ''}
    </div>
    <table class="atable">
      <thead><tr><th>Author</th><th class="num">Amount</th><th>Status</th><th>Why / transfer</th></tr></thead>
      <tbody>${b.lines.map(l => `
        <tr class="${l.st === 'held' ? 'is-muted' : ''}">
          <td>${esc(l.who)}</td><td class="num">${fmtMoney(l.cents)}</td>
          <td><span class="statetag ${LINE_TONE[l.st]}">${l.st}</span></td>
          <td>${l.st === 'sent' ? `<code class="adm__code">${esc(l.note)}</code>` : esc(l.note)}</td>
        </tr>`).join('')}</tbody>
    </table>
  </div>`;
  }).join('')}`;
}

/* ----------------------------- reconciliation --------------------------- */

function acctReconcile() {
  const r = ADM.reconciled;
  return `
  <div class="acard">
    <p class="acard__lead">Stripe, the store and licsys side by side, and where they part. The pass runs every night. It finishes paid
      purchases that were never fulfilled and revokes licences issued twice; everything else it only reports here and in Events.</p>
    <div class="pubcard__foot"><button class="btn-secondary ${ADM.busy === 'reconcile' ? 'is-busy' : ''}" data-adm="reconcile">
      <svg><use href="#i-refresh"/></svg>${ADM.busy === 'reconcile' ? 'Reconciling…' : 'Reconcile now'}</button></div>
  </div>
  ${!r ? '<div class="acard"><p class="acard__lead">No pass since the store last started.</p></div>' : `
  <div class="acct__grid adm__tiles">
    ${[['Stripe', '10 charges · $281'], ['Store', '10 orders · $281'], ['licsys', '8 licences']].map(([k, v]) => `
      <div class="acard"><div class="acct__aside">${k}</div><div class="adm__tile">${v}</div></div>`).join('')}
  </div>
  <h2 class="acct__subhead">Where they part · pass of ${fmtStamp(r)}</h2>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>What</th><th>Who</th><th>The pass did</th></tr></thead>
      <tbody>
        <tr><td><span class="statetag is-wait">Paid, not fulfilled</span><span class="atable__sub">Loading Game · pi_3Qa7Rm</span></td><td>mark.lee@cnctech.example</td><td>Finished: licence issued</td></tr>
        <tr><td><span class="statetag is-wait">Licence issued twice</span><span class="atable__sub">Import SVG · two orders on 21 Sep</span></td><td>anna.k@robotica.example</td><td>Revoked the second one (the order is refunded)</td></tr>
        <tr><td><span class="statetag is-off">Only in licsys</span><span class="atable__sub">Planar slicing · granted by hand</span></td><td>tom@millworks.example</td><td>Reported only</td></tr>
      </tbody>
    </table>
  </div>`}`;
}

/* ----------------------------- stripe events ---------------------------- */

const STRIPE_EVENTS = [
  { at:'2026-10-06 08:12', type:'invoice.payment_succeeded', id:'evt_1Qa81Kx2', st:'processed' },
  { at:'2026-10-06 08:12', type:'invoice.created', id:'evt_1Qa81Kw9', st:'processed' },
  { at:'2026-10-05 14:31', type:'checkout.session.completed', id:'evt_1Qa7RmT4', st:'failed', why:'licsys did not answer in 15 s — the licence was not issued' },
  { at:'2026-10-05 14:31', type:'payment_intent.succeeded', id:'evt_3Qa7RmP1', st:'processed' },
  { at:'2026-10-04 10:02', type:'customer.subscription.created', id:'evt_1Qa5TzA0', st:'processed' },
  { at:'2026-10-03 18:20', type:'billing_portal.session.created', id:'evt_1Qa4KkL3', st:'ignored', why:'nothing to do for the store' },
  { at:'2026-09-29 16:20', type:'charge.dispute.closed', id:'evt_1PzQ8nH6', st:'failed', why:'no order for charge ch_3PzQ… — bought before the store kept charge ids' },
  { at:'2026-09-29 16:19', type:'charge.dispute.funds_withdrawn', id:'evt_1PzQ8mB2', st:'processed' },
];
const EVT_TONE = { processed:'is-ok', failed:'is-bad', ignored:'is-off' };

function acctStripe() {
  const failed = STRIPE_EVENTS.filter(e => e.st === 'failed').length;
  const list = ADM.onlyFailed ? STRIPE_EVENTS.filter(e => e.st === 'failed') : STRIPE_EVENTS;
  return `
  ${caption('Every event Stripe sent the store. A failed one Stripe retries by itself for three days; Replay runs it again now, the way the webhook does. Stripe keeps events for 30 days; the charges they add up to are in Payments.')}
  <div class="acct__toolbar">
    <button class="fchip ${ADM.onlyFailed ? 'is-active' : ''}" data-adm="only-failed">Only not processed<span class="fchip__cnt">${failed}</span></button>
    <span class="acct__hspacer"></span>
    <span class="acct__aside">test mode</span>
  </div>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Received</th><th>Type</th><th>Event</th><th>State</th><th>Why</th><th></th></tr></thead>
      <tbody>${list.length ? list.map(e => `
        <tr>
          <td class="nowrap">${fmtStamp(e.at)}</td>
          <td><code class="adm__code adm__code--plain">${e.type}</code></td>
          <td><code class="adm__code">${e.id}</code></td>
          <td><span class="statetag ${EVT_TONE[e.st]}">${e.st[0].toUpperCase() + e.st.slice(1)}</span></td>
          <td class="adm__text">${esc(e.why || '')}</td>
          <td class="atable__act atable__act--wide">${e.st === 'failed' ? `<button class="btn-quiet" data-adm="replay" data-id="${e.id}"><svg><use href="#i-refresh"/></svg>Replay</button>` : ''}</td>
        </tr>`).join('') : '<tr><td colspan="6" class="atable__none">Everything Stripe sent is processed</td></tr>'}</tbody>
    </table>
  </div>`;
}

/* ---------------------------- legal documents --------------------------- */

const LEGAL_DOCS = LEGAL.flatMap(([name]) => {
  const minor = !/Schedule C|Trade Mark/.test(name);
  return minor
    ? [{ name, ver:'1.1', st:'in force', change:'minor', note:'Revised before v1.0 took effect.', file:'matches' },
       { name, ver:'1.0', st:'earlier', change:'material', note:'', file:'changed' }]
    : [{ name, ver:'1.0', st:'in force', change:'material', note:'', file:'matches' }];
});
const ACCEPTED = [
  { who:'ENCY SOFTWARE LTD', shown:'ENCY · ruslan.m · company', profile:'Free · Paid', at:'2026-07-27', ver:'1.1' },
  { who:'Konstantin Belousov', shown:'kbelousov-ency · person', profile:'Free · Paid', at:'2026-05-02', ver:'1.0' },
  { who:'Lenar Robotics LLC', shown:'lenar-robotics · company', profile:'Free · Paid asked', at:'2026-09-30', ver:'1.1' },
];

function acctLegal() {
  return `
  <div class="acct__toolbar">
    <span class="acct__aside">The documents publishers accept: the versions in force, announced and earlier.</span>
    <span class="acct__hspacer"></span>
    <button class="btn-quiet ${ADM.busy === 'legal' ? 'is-busy' : ''}" data-adm="legal-check"><svg><use href="#i-refresh"/></svg>Check the files now</button>
    <button class="btn-secondary" data-adm="legal-issue"><svg><use href="#i-plus"/></svg>Issue a new version</button>
  </div>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Document</th><th>Version</th><th>State</th><th>Change</th><th>File</th><th></th></tr></thead>
      <tbody>${LEGAL_DOCS.map(d => `
        <tr class="${d.st === 'earlier' ? 'is-muted' : ''}">
          <td><span class="atable__name">${esc(d.name)}</span>${d.name.startsWith('Schedule A') ? `<span class="atable__sub">${d.ver === '1.1' ? '19 areas, 14 open for publication' : '21 areas, 16 open for publication'}</span>` : ''}</td>
          <td class="nowrap">v${d.ver}</td>
          <td><span class="statetag ${d.st === 'in force' ? 'is-ok' : d.st === 'announced' ? 'is-wait' : 'is-off'}">${d.st}</span></td>
          <td>${d.change}${d.note ? `<span class="atable__sub">${d.note}</span>` : ''}</td>
          <td>${d.file === 'matches' ? '<span class="atable__sub atable__sub--inline">matches</span>' : '<span class="statetag is-wait">changed</span>'}</td>
          <td class="atable__act atable__act--wide"><button class="btn-quiet" data-adm="legal-open"><svg><use href="#i-ext"/></svg>File</button></td>
        </tr>`).join('')}</tbody>
    </table>
  </div>
  <h2 class="acct__subhead">Accepted by developers</h2>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Developer</th><th>Profile</th><th>Version</th><th>Accepted</th></tr></thead>
      <tbody>${ACCEPTED.map(a => `
        <tr><td><span class="atable__name">${esc(a.who)}</span><span class="atable__sub">${esc(a.shown)}</span></td>
          <td>${a.profile}</td><td>v${a.ver}</td><td class="nowrap">${fmtDate(a.at)}</td></tr>`).join('')}</tbody>
    </table>
  </div>`;
}

/* --------------------------------- health ------------------------------- */

const HEALTH = [
  ['Database', 'ok', 'answers in 1 ms'],
  ['Sign-in (Keycloak)', 'ok', 'HTTP 200 in 116 ms'],
  ['Licensing (licsys)', 'ok', 'answers, HTTP 401 in 341 ms, the client directory too'],
  ['Package feed (Nexus)', 'ok', 'answers, HTTP 200; catalog refreshed 11 min ago'],
  ['Package signing (office relay)', 'look', 'the office relay did not call for 6 min; 1 waiting for the relay — see Signing'],
  ['Payments (Stripe)', 'look', 'test key, last event 1 h ago; 2 events not processed — see Stripe events'],
  ['Reconciliation', 'ok', 'no pass since the start yet'],
  ['Seal of legal records', 'ok', 'last seal 8 h ago; 54 records wait for the next'],
  ['Upload storage', 'ok', 'uploads take 0.8 GB; 106.4 of 123.4 GB free on the disk'],
];

function acctHealth() {
  const look = HEALTH.filter(h => h[1] !== 'ok').length;
  return `
  <div class="acct__toolbar">
    <span class="sigstate ${look ? 'is-wait' : 'is-ok'}"><i></i>${look ? `${look} to look at` : 'Everything answers'}</span>
    <span class="acct__aside">asked ${fmtStamp(ADM.healthAsked)}</span>
    <span class="acct__hspacer"></span>
    <button class="btn-secondary ${ADM.busy === 'health' ? 'is-busy' : ''}" data-adm="health"><svg><use href="#i-refresh"/></svg>Ask again</button>
  </div>
  ${caption('The services the store cannot work without, and whether they answer.')}
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>What</th><th>State</th><th>Details</th></tr></thead>
      <tbody>${HEALTH.map(([what, st, det]) => `
        <tr><td class="nowrap"><span class="atable__name">${what}</span></td>
          <td><span class="statetag ${st === 'ok' ? 'is-ok' : st === 'look' ? 'is-wait' : 'is-bad'}">${st === 'ok' ? 'OK' : st === 'look' ? 'Look' : 'Down'}</span></td>
          <td class="adm__text">${det}</td></tr>`).join('')}</tbody>
    </table>
  </div>`;
}

/* --------------------------------- feeds -------------------------------- */

const FEEDS = [
  { name:'nexus', primary:true, read:'https://nexus.encycam.com/repository/ency-ext/index.json',
    push:'https://nexus.encycam.com/repository/ency-ext-hosted/', warn:'Old names NEXUS_*: move them to FEED_NEXUS_API_KEY and the rest of FEED_NEXUS_*' },
];

function acctFeeds() {
  return `
  ${caption('Where the packages live: the primary feed and its copies. The store publishes to the primary feed and builds the catalog from it. Each copy gets every catalog version from the store; a buyer is served from a copy only when the primary does not answer, and only bytes with the sum the store recorded. Feeds are read at the store\'s start: a change applies after a restart.')}
  ${FEEDS.map((f, i) => `
  <div class="acard adm__feed">
    <div class="acard__head"><svg class="acard__icon"><use href="#i-db"/></svg><h2 class="acard__title">${esc(f.name)}</h2>
      <span class="statetag ${f.primary ? 'is-ok' : 'is-off'}">${f.primary ? 'Primary' : 'Copy'}</span>
      <span class="acct__aside">${f.fresh ? 'after a restart' : 'in use'}</span></div>
    <div class="adm__form">
      ${dfield('Read from', `<input class="field" data-feed="${i}.read" value="${esc(f.read)}" placeholder="https://…/index.json">`, '', true)}
      ${dfield('Push to', `<input class="field" data-feed="${i}.push" value="${esc(f.push)}" placeholder="https://…">`, '', true)}
      ${dfield('Secrets', `<span class="dfield__fixed"><code class="adm__code">FEED_${f.name.toUpperCase()}_API_KEY</code><i>set on the server</i></span>`, '', true)}
    </div>
    ${f.warn ? `<p class="acct__warn"><svg><use href="#i-warn"/></svg>${esc(f.warn)}</p>` : ''}
    <div class="pubcard__foot"><button class="btn-primary" data-adm="feed-save" data-i="${i}">Save</button>
      ${f.primary ? '' : `<button class="btn-quiet is-danger" data-adm="feed-del" data-i="${i}">Remove</button>`}</div>
  </div>`).join('')}
  <div class="acard">
    <div class="acard__head"><h2 class="acard__title">Add a copy</h2></div>
    <div class="acct__connect adm__narrow">
      <input class="field" data-feednew placeholder="name, e.g. mirror2">
      <button class="btn-secondary" data-adm="feed-add" disabled><svg><use href="#i-plus"/></svg>Add</button>
    </div>
    <p class="acct__caption">Lower-case latin letters and digits: the names of its secrets are made of it.</p>
  </div>`;
}

/* ------------------------------ translations ---------------------------- */

const TR_CODES = ['ru', 'de', 'fr', 'es', 'it', 'pl', 'cs', 'hu', 'tr', 'pt-BR', 'pt-PT', 'ja', 'zh-Hans', 'zh-Hant'];
const TR_NEEDS = [
  { ext:'camagent', basis:"Store's own", done:[] },
  { ext:'encyextension', basis:"Store's own", done:[] },
  { ext:'helloency', basis:'Author agreed', done:['ru', 'de'] },
  { ext:'popup-example', basis:"Store's own", done:[] },
];
const TR_KEYS = [{ tail:'k3Pq', who:'ruslan.m', issued:'2026-09-02', used:'2026-10-01' }];

function acctTranslations() {
  return `
  ${caption('Machine translations of cards: what waits for one, and the keys of the developer\'s skill. The store translates a card by machine only with its author\'s consent, or when the card is the store\'s own, and only when a person asks. A reader gets an author\'s translation first, the machine one otherwise, labelled with a way back to the original.')}
  <h2 class="acct__subhead">Needs translation</h2>
  <div class="acard acard--flush">
    <table class="atable">
      <tbody>${TR_NEEDS.map((t, i) => {
        const e = EXTS.find(x => x.id === t.ext) || {};
        const running = ADM.busy === `tr${i}`;
        return `
        <tr>
          <td>${extCell(t.ext, `by ${esc(e.pub || '')}`)}</td>
          <td class="nowrap"><span class="statetag ${t.basis === "Store's own" ? 'is-off' : 'is-ok'}">${t.basis}</span></td>
          <td class="nowrap num"><b class="atable__strong">${t.done.length}/14</b></td>
          <td><span class="trlangs">${TR_CODES.map(c => `<i class="${t.done.includes(c) ? 'is-done' : ''}">${c}</i>`).join('')}</span></td>
          <td class="atable__act atable__act--wide">${t.done.length < 14
            ? `<button class="btn-secondary ${running ? 'is-busy' : ''}" data-adm="translate" data-i="${i}" ${running ? 'disabled' : ''}>
                <svg><use href="#i-globe"/></svg>${running ? 'Translating…' : 'Translate'}</button>`
            : '<span class="statetag is-ok">Done</span>'}</td>
        </tr>`;
      }).join('')}</tbody>
    </table>
  </div>
  <h2 class="acct__subhead">Keys of the store-translate skill</h2>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Key</th><th>Whose</th><th>Issued</th><th>Last used</th><th></th></tr></thead>
      <tbody>${TR_KEYS.map((k, i) => `
        <tr><td class="nowrap"><code class="adm__code">tk_…${k.tail}</code></td><td>${esc(k.who)}</td>
          <td class="nowrap">${fmtDate(k.issued)}</td><td class="nowrap">${k.used ? fmtDate(k.used) : 'never'}</td>
          <td class="atable__act"><button class="acticon" data-adm="trkey-revoke" data-i="${i}" title="Revoke"><svg><use href="#i-ban"/></svg></button></td></tr>`).join('')
        || '<tr><td colspan="5" class="atable__none">No keys</td></tr>'}</tbody>
    </table>
  </div>
  <div class="pubcard__foot"><button class="btn-secondary" data-adm="trkey-issue"><svg><use href="#i-key"/></svg>Issue a key</button></div>`;
}

/* -------------------------------- settings ------------------------------ */

/* The store's own table, in groups. Each row says when a change applies and
   what the default is; Save shows on a changed value, Back to default on one
   that is not the default. */
const SETTINGS = [
  ['Sales and licences', [
    ['trialDays', 'Trial length, days', '14', 'num', 'now', 'How long a trial of a paid extension lasts when its author set no length of their own. A running trial keeps its own.'],
    ['trialMin', 'Shortest trial an author may set, days', '14', 'num', 'now', 'An author sets the trial within these bounds.'],
    ['trialMax', 'Longest trial an author may set, days', '30', 'num', 'now', 'Not shorter than the shortest one.'],
    ['sellers', 'Who may sell and buy', '*', 'text', 'now', 'Comma-separated: * for everyone, a login, an email or *@domain, -entry to leave one out. Empty: nobody, and the storefront shows no prices.'],
    ['commission', 'Store commission, %', '30', 'num', 'now', 'The store\'s share of an order\'s price. Every order keeps the rate it was bought at.'],
    ['grace', 'Grace after a failed renewal, days', '22', 'num', 'now', 'How long a subscription licence lives after a failed charge. Stripe retries the charge for 21 days.'],
    ['dispute', 'Revoke licences on a bank dispute', 'lost', ['lost', 'opened', 'never'], 'now', 'lost: when the dispute is lost; opened: as soon as it is opened; never: the licence stays.'],
  ]],
  ['Payouts', [
    ['threshold', 'Monthly payout threshold, $', '100', 'num', 'now', 'A smaller balance waits for the next month. December pays out any balance.'],
    ['firstDelay', 'First payout delay, days', '60', 'num', 'now', 'How long after an author\'s first sale their first payout may leave: the window of a card dispute.'],
    ['countries', 'Countries authors are paid in', 'US, GB, CA, CH, EEA', 'text', 'now', 'Two-letter codes, comma-separated. Stripe Connect pays out by itself to the US, UK, EEA, Canada and Switzerland.'],
    ['cron', 'When the monthly payout is gathered', '0 0 6 1 * *', 'text', 'restart', 'Cron in UTC (second minute hour day month weekday); - turns the schedule off.'],
  ]],
  ['Publishing', [
    ['perDay', 'Publishes a day per account', '100', 'num', 'now', 'Over a rolling 24 hours; 0 removes the cap. It stops a looping workflow, not authors.'],
    ['testers', 'Testers per package', '20', 'num', 'now', 'People an author may let see a package\'s uploads before moderation, by email.'],
    ['moderate', 'Moderate before the feed', 'On', ['On', 'Off'], 'restart', 'On: a public publish ends as a submission, and the version reaches the feed only once approved.'],
    ['licAll', 'A licence for every extension', 'Off', ['On', 'Off'], 'now', 'On: every version published from now on needs a licence; a free one gives it to anybody signed in.'],
    ['trModel', 'Model of the Translate button', 'claude-opus-5-5', 'text', 'now', 'The model the router translates with. The Translate dialog shows its price before the run.'],
  ]],
  ['People', [
    ['adminsByEmail', 'Admins by email or login', 'ruslan.m, renal', 'text', 'now', 'They moderate whatever their roles on People say: the way back in when nobody with the Admin role can sign in. Keep it short.'],
    ['adminsByRole', 'Admins by Keycloak role', '', 'text', 'now', 'Realm or client roles, comma-separated. Empty: no role makes an admin.'],
    ['adminsByCompany', 'Admins by licsys company', '', 'text', 'now', 'licsys company ids, comma-separated: all their people moderate.'],
    ['team', 'Store team by email', '*@encycam.com', 'text', 'now', 'The team sees internal extensions and sells without payouts.'],
  ]],
];
const SET_VAL = {}, SET_DRAFT = {};
SETTINGS.forEach(([, rows]) => rows.forEach(([k, , def]) => { SET_VAL[k] = def; SET_DRAFT[k] = def; }));
const SETTINGS_VAL = k => SET_VAL[k];

function acctSettings() {
  return `
  ${caption('Trial length, commission, limits and the rest the store reads from its own table.')}
  ${SETTINGS.map(([group, rows]) => `
  <h2 class="acct__subhead">${group}</h2>
  <div class="acard acard--flush">${rows.map(([k, label, def, kind, when, hint]) => {
    const v = SET_DRAFT[k], dirty = v !== SET_VAL[k], off = SET_VAL[k] !== def;
    const control = Array.isArray(kind)
      ? `<div class="segmented">${kind.map(o => `<button class="${v === o ? 'is-on' : ''}" data-setpick="${k}:${o}">${o}</button>`).join('')}</div>`
      : `<input class="field ${kind === 'num' ? 'adm__num' : ''}" data-set="${k}" value="${esc(v)}" ${kind === 'num' ? 'inputmode="numeric"' : ''}>`;
    return `
    <div class="setrow ${dirty ? 'is-dirty' : ''}">
      <div class="setrow__text">
        <b>${label}</b>
        <span>${hint} Default: ${def === '' ? '(empty)' : esc(def)}.</span>
      </div>
      <div class="setrow__ctl">
        ${control}
        <span class="setrow__when ${when === 'restart' ? 'is-restart' : ''}">${when === 'restart' ? 'after a restart' : 'applies at once'}</span>
        <span class="setrow__acts">
          ${dirty ? `<button class="btn-primary" data-adm="set-save" data-k="${k}">Save</button>` : ''}
          ${off || dirty ? `<button class="btn-quiet" data-adm="set-default" data-k="${k}">Back to default</button>` : ''}
        </span>
      </div>
    </div>`;
  }).join('')}</div>`).join('')}`;
}

/* --------------------------------- phone -------------------------------- */

const PHONES = [
  { name:'Pixel 7 · renal', who:'renal', st:'connected', since:'2026-09-12 10:20' },
  { name:'Stand check · yours', who:'ruslan.m', st:'disconnected', since:'2026-08-06 12:42', off:'2026-08-06 12:42' },
];

function acctPhone() {
  return `
  <div class="acard">
    <p class="acard__lead">A moderator's phone: connect it by a QR code and get the app. The phone gets your moderator rights —
      you allow it here on the computer after it scans the QR.</p>
    <div class="pubcard__foot"><button class="btn-primary" data-adm="phone-connect"><svg><use href="#i-phone"/></svg>Connect a phone</button></div>
  </div>
  <h2 class="acct__subhead">Phones</h2>
  <div class="acard acard--flush">
    <table class="atable">
      <thead><tr><th>Phone</th><th>State</th><th>Since</th><th></th></tr></thead>
      <tbody>${PHONES.map((p, i) => `
        <tr class="${p.st === 'connected' ? '' : 'is-muted'}">
          <td><span class="atable__name">${esc(p.name)}</span><span class="atable__sub">${esc(p.who)}</span></td>
          <td><span class="statetag ${p.st === 'connected' ? 'is-ok' : 'is-off'}">${p.st === 'connected' ? 'Connected' : 'Disconnected'}</span></td>
          <td class="nowrap">connected ${fmtStamp(p.since)}${p.off ? `<span class="atable__sub">disconnected ${fmtStamp(p.off)}</span>` : ''}</td>
          <td class="atable__act atable__act--wide">${p.st === 'connected' ? `<button class="btn-quiet is-danger" data-adm="phone-off" data-i="${i}">Disconnect</button>` : ''}</td>
        </tr>`).join('')}</tbody>
    </table>
  </div>
  <h2 class="acct__subhead">The app</h2>
  <div class="acard adm__app">
    <span class="xlogo adm__applogo" style="--xc:#84ebb8"><svg><use href="#i-extstore"/></svg></span>
    <div><b>ENCY Store Admin 0.1.2</b><span>build 2 · 9.6 MB · uploaded 6 Aug 2026. A phone without the app gets it from the page the QR opens; a connected one updates itself.</span></div>
    <button class="btn-secondary" data-adm="apk"><svg><use href="#i-download"/></svg>Download APK</button>
  </div>`;
}

/* ------------------------------ registration ---------------------------- */

Object.assign(ACCT_BODY, {
  pipeline:acctPipeline, rules:acctRules, areviews:acctReviews, categories:acctCategories, tags:acctTags,
  customers:acctCustomers, admins:acctAdmins, apayments:acctAPayments, payouts:acctPayouts,
  reconcile:acctReconcile, stripe:acctStripe, legal:acctLegal, health:acctHealth, feeds:acctFeeds,
  translations:acctTranslations, settings:acctSettings, phone:acctPhone,
});
/* the wide ones: tables that need the whole width */
Object.assign(ACCT_HEAD, {
  pipeline:{ icon:'i-flow', title:'Pipeline' },
  areviews:{ icon:'i-pen', title:'Reviews', count:() => allReviews().length, dot:true },
  categories:{ icon:'i-grid-view', title:'Categories', count:() => CATS.length - 1, dot:true },
  tags:{ icon:'i-tag', title:'Tags', count:() => TAG_VOCAB.length, dot:true },
  apayments:{ icon:'i-card', title:'Payments' },
  stripe:{ icon:'i-bolt', title:'Stripe events' },
  legal:{ icon:'i-doc', title:'Legal documents' },
  translations:{ icon:'i-globe', title:'Translations' },
  customers:{ icon:'i-receipt', title:'Customers' },
});

/* --------------------------------- events -------------------------------- */

/* redraw, then put the caret back in the field typed in */
function admRedraw(el, sel) {
  const at = el?.selectionStart;
  renderAccount();
  const f = sel && $(sel);
  if (f) { f.focus(); try { f.setSelectionRange(at, at); } catch { /* not text */ } }
}
/* a busy button spins for a beat, then the work lands */
function admBusy(key, ms, done) {
  ADM.busy = key; renderAccount();
  setTimeout(() => { ADM.busy = ''; done(); renderAccount(); }, ms);
}

$('#storeBody').addEventListener('click', ev => {
  if (state.page !== 'account') return;
  let el;
  if ((el = ev.target.closest('[data-payscope]'))) { ADM.payScope = el.dataset.payscope; renderAccount(); return; }
  if ((el = ev.target.closest('[data-setpick]'))) {
    const [k, v] = el.dataset.setpick.split(':');
    SET_DRAFT[k] = v; renderAccount(); return;
  }
  if (!(el = ev.target.closest('[data-adm]'))) return;
  const a = el.dataset.adm, d = el.dataset, i = +d.i;
  const c = ADM.customer && CUSTOMERS[ADM.customer];
  switch (a) {
    case 'refresh': toast('Pipeline is up to date'); return;
    case 'rule-save': RULES[d.k].saved = RULES[d.k].text; toast(`${RULE_INFO[d.k][0]} saved — ${ruleCount(RULES[d.k].saved)} entries`); break;
    case 'rule-default': RULES[d.k].text = RULES[d.k].saved = RULE_DEFAULTS[d.k].join('\n'); toast('Back to the default list'); break;
    case 'review-hide': {
      const r = allReviews()[i].r;
      r.hidden = !r.hidden;
      toast(r.hidden ? 'Review hidden — it is off the card' : 'Review is back on the card');
      break;
    }
    case 'cat-add': ADM.catAdd = true; ADM.catEdit = null; renderAccount(); $('[data-catname]').focus(); return;
    case 'cat-edit': ADM.catEdit = d.id; ADM.catAdd = false; renderAccount(); $('[data-catname]').focus(); return;
    case 'cat-cancel': ADM.catAdd = false; ADM.catEdit = null; break;
    case 'cat-save': case 'cat-rename': {
      const name = $('[data-catname]').value.trim();
      if (!name) { toast('Give it a name'); return; }
      if (a === 'cat-save') {
        const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        if (CATS.some(x => x.id === id)) { toast(`There is a ${id} already`); return; }
        CATS.push({ id, label:name }); toast(`${name} added — the catalog filter lists it`);
      } else { CATS.find(x => x.id === d.id).label = name; toast('Renamed'); }
      ADM.catAdd = false; ADM.catEdit = null;
      break;
    }
    case 'cat-create': {
      const s = CAT_ASKED[i].spell;
      CATS.push({ id:s, label:s.replace(/-/g, ' ').replace(/^\w/, m => m.toUpperCase()) });
      CAT_ASKED.splice(i, 1); toast(`Category ${s} created — its packages move into it`);
      break;
    }
    case 'cat-point': {
      const x = CAT_ASKED.splice(i, 1)[0];
      toast(`category:${x.spell} now means ${CATS.find(cc => cc.id === x.to).label}`);
      break;
    }
    case 'tag-edit': ADM.tagEdit = i; renderAccount(); $('[data-tagalso]').focus(); return;
    case 'tag-cancel': ADM.tagEdit = null; break;
    case 'tag-save':
      TAG_VOCAB[i].also = $('[data-tagalso]').value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
      ADM.tagEdit = null; toast(`${TAG_VOCAB[i].tag} saved`);
      break;
    case 'tag-adopt':
      TAG_VOCAB.push({ tag:d.s.replace(/^\w/, m => m.toUpperCase()), also:[] });
      toast(`${d.s} is a tag now`);
      break;
    case 'cust-pick': ADM.custQuery = d.k; ADM.customer = d.k; break;
    case 'cust-find': ADM.custQuery = $('[data-custfind]').value.trim(); ADM.customer = ADM.custQuery.toLowerCase(); break;
    case 'refund': {
      const o = c.orders[i];
      ask({ title:`Refund ${fmtMoney(o.cents)}`, ok:'Refund', danger:true,
        body:`<p class="ask__lead">${esc(extName(o.ext))}, ${PLAN[o.kind].label.toLowerCase()}, paid ${fmtDate(o.at)}. Stripe returns the money
          to the card in 5–10 days; the licence bought with it ends now.</p>`,
        onOk:() => { o.st = 'refunded'; const l = c.lic.find(x => x.ext === o.ext); if (l) l.st = 'ended'; toast('Refunded'); renderAccount(); } });
      return;
    }
    case 'lic-end': {
      const l = c.lic[i];
      ask({ title:`Set an end — ${extName(l.ext)}`, ok:'Set',
        body:`<p class="ask__lead">The licence works until the end of this day, then stops.</p><input class="field" type="date" data-asktext value="2026-10-31">`,
        onOk:v => { l.until = v; toast(`Ends ${fmtDate(v)}`); renderAccount(); } });
      return;
    }
    case 'lic-revoke': {
      const l = c.lic[i];
      ask({ title:`Revoke — ${extName(l.ext)}`, ok:'Revoke', danger:true, needText:true,
        body:'<p class="ask__lead">The licence stops at once; ENCY stops running the extension on its next start. The buyer sees the reason.</p><textarea class="field mtext" data-asktext rows="3" placeholder="Why"></textarea>',
        onOk:() => { l.st = 'revoked'; toast('Licence revoked'); renderAccount(); } });
      return;
    }
    case 'grant': {
      const ext = $('[data-grantext]').value, type = $('[data-granttype]').value;
      c.lic.unshift({ ext, type, until: type === 'Perpetual' ? null : type === 'Trial' ? '2026-10-20' : '2026-11-05', st:'active' });
      toast(`${extName(ext)} granted to ${c.name}`);
      break;
    }
    case 'unadmin': {
      const p = PEOPLE.find(x => x.email === d.mail);
      ask({ title:'Take the Admin role', ok:'Take the role', danger:true,
        body:`<p class="ask__lead">${esc(p.email)} stops moderating at their next request. It shows in Events.</p>`,
        onOk:() => { p.roles = p.roles.filter(r => r !== 'admin'); toast(`${p.email} is not an admin now`); renderAccount(); } });
      return;
    }
    case 'batch-build': toast('The batch for 2026-09 is built already — confirm it below'); return;
    case 'batch-confirm': {
      const b = BATCHES[i];
      const go = b.lines.filter(l => l.st !== 'held');
      ask({ title:`Send the ${b.month} batch`, ok:'Send', body:`<p class="ask__lead">${fmtMoney(go.reduce((s, l) => s + l.cents, 0))} to
        ${go.length} authors leaves through Stripe Connect now. Held lines stay for the next batch.</p>`,
        onOk:() => {
          go.forEach(l => { l.st = 'sent'; l.note = `tr_1Qb${Math.random().toString(36).slice(2, 8)}…`; });
          b.state = 'done'; b.by = ME.username; toast('Batch sent'); renderAccount();
        } });
      return;
    }
    case 'reconcile': admBusy('reconcile', 1100, () => { ADM.reconciled = nowStamp(); toast('Reconciled: 3 differences, 2 put right'); }); return;
    case 'only-failed': ADM.onlyFailed = !ADM.onlyFailed; break;
    case 'replay': {
      const e = STRIPE_EVENTS.find(x => x.id === d.id);
      admBusy('', 700, () => { e.st = 'processed'; e.why = 'replayed by hand'; toast(`${e.id} processed`); });
      return;
    }
    case 'legal-check': admBusy('legal', 900, () => toast('Every file in force matches its record')); return;
    case 'legal-issue': toast('Issue a new version — not in this prototype'); return;
    case 'legal-open': toast('Document file — not in this prototype'); return;
    case 'health': admBusy('health', 900, () => { ADM.healthAsked = nowStamp(); HEALTH[4][1] = 'ok'; HEALTH[4][2] = 'the office relay called 2 s ago; nothing waiting'; }); return;
    case 'feed-save': toast('Saved — applies after a restart'); return;
    case 'feed-add': {
      const name = $('[data-feednew]').value.trim();
      FEEDS.push({ name, primary:false, fresh:true, read:'', push:'' });
      toast(`${name} added — it gets every catalog version after a restart`);
      break;
    }
    case 'feed-del': FEEDS.splice(i, 1); toast('Copy removed'); break;
    case 'translate': {
      const t = TR_NEEDS[i];
      ask({ title:`Translate ${extName(t.ext)}`, ok:'Translate',
        body:`<div class="reqcard__kv adm__kv">
          <span>What goes</span><b>short description, README, documentation</b>
          <span>Into</span><b>${14 - t.done.length} languages</b>
          <span>Model</span><b>${esc(SET_VAL.trModel)}</b>
          <span>Price</span><b>about $${(0.04 * (14 - t.done.length)).toFixed(2)}</b></div>
          <p class="ask__lead">The run goes in the background; a failed language has Retry.</p>`,
        onOk:() => {
          ADM.busy = `tr${i}`; renderAccount();
          const step = setInterval(() => {
            const next = TR_CODES.find(cc => !t.done.includes(cc));
            if (next) t.done.push(next);
            if (!next || t.done.length >= 14) { clearInterval(step); ADM.busy = ''; toast(`${extName(t.ext)} translated into 14 languages`); }
            if (state.acct === 'translations') renderAccount();
          }, 180);
        } });
      return;
    }
    case 'trkey-revoke': TR_KEYS.splice(i, 1); toast('Key revoked'); break;
    case 'trkey-issue': TR_KEYS.unshift({ tail:Math.random().toString(36).slice(2, 6), who:ME.username, issued:'2026-10-06', used:null }); toast('Key issued — copy it from the skill setup'); break;
    case 'set-save': SET_VAL[d.k] = SET_DRAFT[d.k]; toast('Saved'); break;
    case 'set-default': {
      const def = SETTINGS.flatMap(([, r]) => r).find(r => r[0] === d.k)[2];
      SET_VAL[d.k] = SET_DRAFT[d.k] = def; toast('Back to default');
      break;
    }
    case 'phone-connect':
      ask({ title:'Connect a phone', ok:'Allow',
        body:`<div class="qr"><svg viewBox="0 0 29 29" shape-rendering="crispEdges">${qrCells()}</svg></div>
          <p class="ask__lead">Scan it with the phone's camera. When the phone shows up here, allow it — it gets your moderator rights.</p>
          <div class="sigstate is-ok"><i></i>Pixel 8 scanned it just now</div>`,
        onOk:() => { PHONES.unshift({ name:'Pixel 8 · yours', who:ME.username, st:'connected', since:nowStamp() }); toast('Phone connected'); renderAccount(); } });
      return;
    case 'phone-off': PHONES[i].st = 'disconnected'; PHONES[i].off = nowStamp(); toast('Phone disconnected'); break;
    case 'apk': toast('APK download — not in this prototype'); return;
    default: return;
  }
  renderAccount();
});

$('#storeBody').addEventListener('input', ev => {
  if (state.page !== 'account') return;
  const t = ev.target, d = t.dataset;
  if (d.rule) { RULES[d.rule].text = t.value; admRedraw(t, `[data-rule="${d.rule}"]`); }
  if (d.set) { SET_DRAFT[d.set] = t.value; admRedraw(t, `[data-set="${d.set}"]`); }
  if ('payfind' in d) { ADM.payQuery = t.value; admRedraw(t, '[data-payfind]'); }
  if ('feednew' in d) {
    t.value = t.value.toLowerCase().replace(/[^a-z0-9]/g, '');
    $('[data-adm="feed-add"]').disabled = !t.value;
  }
});
$('#storeBody').addEventListener('change', ev => {
  const p = ev.target.dataset.catpoint;
  if (p !== undefined) { CAT_ASKED[+p].to = ev.target.value; renderAccount(); }
});
$('#storeBody').addEventListener('keydown', ev => {
  if (ev.key !== 'Enter') return;
  const d = ev.target.dataset;
  if ('custfind' in d) $('[data-adm="cust-find"]').click();
  if ('catname' in d) $('[data-adm="cat-save"], [data-adm="cat-rename"]').click();
  if ('tagalso' in d) $('[data-adm="tag-save"]').click();
});

/* a fixed, QR-looking pattern: three finder squares and seeded noise */
function qrCells() {
  let s = 7, out = '';
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const finder = (x, y) => x >= 0 && x < 7 && y >= 0 && y < 7 && (x % 6 === 0 || y % 6 === 0 || (x > 1 && x < 5 && y > 1 && y < 5));
  for (let y = 0; y < 29; y++) for (let x = 0; x < 29; x++) {
    const inF = (x < 8 && y < 8) || (x > 20 && y < 8) || (x < 8 && y > 20);
    const on = inF ? finder(x % 22, y % 22) : rnd() > .52;
    if (on) out += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return out;
}
