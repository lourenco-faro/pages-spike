'use strict';
const BUILD = 1;
const PHOTO = 'https://images.unsplash.com/photo-1598720290281-9f26ae6d6f81?ixid=M3wxMTM4MDM0fDB8MXxzZWFyY2h8MXx8cGFzdGF8ZW58MHwwfHx8MTc5NTAzMTQ0N3ww&ixlib=rb-4.1.0';
const $ = (id) => document.getElementById(id);
const home = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const report = { build: BUILD, home, width: screen.width, height: screen.height, dpr: devicePixelRatio, agent: navigator.userAgent, calls: {}, photos: {}, cspBlocked: [] };
const show = () => { $('log').textContent = JSON.stringify(report, null, 1); };

addEventListener('securitypolicyviolation', (e) => { report.cspBlocked.push(e.violatedDirective); show(); });

function stored() {
  const raw = localStorage.getItem('spike.stored');
  report.storedDays = raw ? Math.round((Date.now() - Number(raw)) / 8640000) / 10 : null;
  $('stored').textContent = raw ? `Stored value is here, ${report.storedDays} days old.` : 'No stored value.';
}

async function call(url, fn) {
  const started = performance.now();
  try {
    const res = await fetch(url, fn === 'get'
      ? { credentials: 'omit' }
      : { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ fn }) });
    const text = await res.text();
    let body = null;
    try { body = JSON.parse(text); } catch { /* an HTML error page */ }
    return { ms: Math.round(performance.now() - started), status: res.status, redirected: res.redirected, host: new URL(res.url).host, type: res.headers.get('content-type'), body };
  } catch (error) {
    return { ms: Math.round(performance.now() - started), error: String(error) };
  }
}

$('run').onclick = async () => {
  const url = $('url').value.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) { report.calls = { error: 'Paste the PHONE URL first' }; show(); return; }
  localStorage.setItem('spike.url', url);
  report.calls = {};
  for (const fn of ['info', 'get', 'refused', 'throw']) { report.calls[fn] = await call(url, fn); show(); }
  const times = [];
  for (let i = 0; i < 10; i += 1) { const r = await call(url, 'info'); times.push(r.error ? -1 : r.ms); report.roundTrips = times; show(); }
  const sorted = [...times].sort((a, b) => a - b);
  report.median = Math.round((sorted[4] + sorted[5]) / 2);
  report.worst = sorted[9];
  show();
};

$('store').onclick = () => { localStorage.setItem('spike.stored', String(Date.now())); stored(); show(); };
$('copy').onclick = async () => {
  show();
  try { await navigator.clipboard.writeText($('log').textContent); $('copy').textContent = 'Copied'; }
  catch { $('copy').textContent = 'Copy failed: select the text below'; }
};

for (const button of document.querySelectorAll('[data-photo]')) {
  button.onclick = () => {
    const kind = button.dataset.photo;
    const w = Math.round(screen.width * devicePixelRatio);
    const h = Math.round(screen.height * devicePixelRatio * (kind === 'top' ? 0.6 : 1));
    const src = kind === 'stored' ? `${PHOTO}&w=1080&q=80&fm=jpg` : `${PHOTO}&w=${w}&h=${h}&fit=crop&crop=entropy&q=80&auto=format`;
    $('photo').onload = () => { report.photos[kind] = `${$('photo').naturalWidth}x${$('photo').naturalHeight}`; show(); };
    $('photo').src = src;
    $('viewer').className = kind === 'top' ? 'top' : '';
    $('viewer').hidden = false;
  };
}
$('viewer').onclick = () => { $('viewer').hidden = true; };

$('build').textContent = `v${BUILD}`;
$('where').textContent = home ? 'Running from the home screen.' : 'Running in the browser.';
$('url').value = localStorage.getItem('spike.url') || '';
stored();
show();
