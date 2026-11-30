import * as amplitude from '@amplitude/analytics-browser';

const CLICKED = '[Amplitude] Element Clicked';
const CELL_PROPS = [
  '[Amplitude] Element Click Cell',
  '[Amplitude] Element Click Cell Min Size',
  '[Amplitude] Element Click Cell Max Per Axis',
];

const params = new URLSearchParams(window.location.search);
const apiKey = params.get('apiKey') || __AMPLITUDE_API_KEY__;
const serverZone = (params.get('serverZone') || __AMPLITUDE_SERVER_ZONE__).toUpperCase();
const localClickCell = params.get('clickCell');

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const setStatus = (text, warn) => {
  $('status').textContent = text;
  $('status').classList.toggle('warn', Boolean(warn));
};

const network = [];
const renderSummary = (extra = '') => {
  $('config-summary').innerHTML = `<table>
    <tr><td>SDK</td><td>${esc(__SDK_SOURCE__)}</td></tr>
    <tr><td>Server zone</td><td>${esc(serverZone)}</td></tr>
    <tr><td>API key</td><td>${apiKey ? esc(apiKey.slice(0, 4) + '...' + apiKey.slice(-2)) : 'NOT SET'}</td></tr>
    <tr><td>Local clickCell option</td><td>${localClickCell === null ? '(not set: defaults, or remote config)' : esc(localClickCell)}</td></tr>
    ${extra}
    ${network.map((n) => `<tr><td>${esc(n.label)}</td><td>${esc(n.value)}</td></tr>`).join('')}
  </table>`;
};

// Surface the remote config response and event uploads on the page.
const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input.url;
  const response = await originalFetch(input, init);
  if (url.includes('sr-client-cfg')) {
    const body = await response.clone().text();
    console.log('[click-cell-test-app] remote config', response.status, body);
    network.push({ label: 'Remote config', value: `${response.status} ${body.slice(0, 300)}` });
    renderSummary();
  } else if (/amplitude\.com\/(2\/httpapi|batch)/.test(url) && init && init.body) {
    console.log('[click-cell-test-app] upload', response.status, url);
    network.push({ label: 'Event upload', value: `${response.status} ${url}` });
    renderSummary();
  }
  return response;
};

const cellPlugin = {
  name: 'click-cell-test-app-viewer',
  type: 'destination',
  async setup() {},
  async execute(context) {
    show(context);
    return { event: context, code: 200, message: 'viewed' };
  },
};

function show(event) {
  const isClick = event.event_type === CLICKED;
  const props = event.event_properties || {};
  const rows = CELL_PROPS.map(
    (name) => `<tr><td>${esc(name)}</td><td>${name in props ? esc(JSON.stringify(props[name])) : '<i>absent</i>'}</td></tr>`,
  ).join('');
  const el = document.createElement('div');
  el.className = 'ev';
  el.innerHTML = `<h3>${esc(event.event_type)} (${new Date().toLocaleTimeString()})</h3>
    ${isClick ? `<table class="cell">${rows}</table>
    <div>element: <code>${esc(props['[Amplitude] Element Tag'] || '')}#${esc(props['[Amplitude] Element ID'] || '')}</code></div>` : ''}
    <details ${isClick ? 'open' : ''}><summary>payload</summary><pre>${esc(JSON.stringify(event, null, 2))}</pre></details>`;
  $('events').prepend(el);
  console.log(`[click-cell-test-app] ${event.event_type}`, JSON.parse(JSON.stringify(event)));
  window.__events = window.__events || [];
  window.__events.push(JSON.parse(JSON.stringify(event)));
}

$('clear').addEventListener('click', () => {
  $('events').innerHTML = '';
});

function init() {
  renderSummary();
  if (!apiKey) {
    setStatus('No API key. Set AMPLITUDE_API_KEY (see README) or open with ?apiKey=...', true);
    return;
  }
  const elementInteractions = {};
  if (localClickCell !== null) {
    elementInteractions.clickCell = JSON.parse(localClickCell);
  }
  amplitude.add(cellPlugin);
  const result = amplitude.init(apiKey, undefined, {
    serverZone,
    fetchRemoteConfig: true,
    autocapture: {
      elementInteractions: Object.keys(elementInteractions).length ? elementInteractions : true,
    },
  });
  result.promise.then(() => {
    renderSummary(`<tr><td>Device ID</td><td>${esc(amplitude.getDeviceId())}</td></tr>`);
    window.__amplitudeReady = true;
    setStatus('Ready. Click the green elements.');
  });
  window.amplitude = amplitude;
}

init();
