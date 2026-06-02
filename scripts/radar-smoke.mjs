import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const rootUrl = process.env.RADAR_BASE_URL || 'http://127.0.0.1:3001';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
let chrome;
let nextId = 0;
let pipeBuffer = '';
const pending = new Map();

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function send(method, params = {}, sessionId) {
  const id = ++nextId;
  const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    chrome.stdio[3].write(`${JSON.stringify(payload)}\0`);
  });
}

function evaluate(expression, sessionId) {
  return send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)
    .then((result) => {
      if (result.exceptionDetails) fail(result.exceptionDetails.text || `Evaluation failed: ${expression}`);
      return result.result.value;
    });
}

async function waitFor(sessionId, expression, message, attempts = 80) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await evaluate(expression, sessionId)) return;
    await delay(150);
  }
  fail(message);
}

async function navigate(sessionId, path) {
  await send('Page.navigate', { url: `${rootUrl}${path}` }, sessionId);
  await waitFor(sessionId, "document.readyState === 'complete'", `Timed out loading ${path}`);
  await delay(250);
}

async function run() {
  const response = await fetch(rootUrl);
  assert(response.ok, `Radar smoke server is unavailable at ${rootUrl}.`);

  chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-crash-reporter',
    '--disable-breakpad',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-pipe',
    `--user-data-dir=C:\\tmp\\autodesign-radar-smoke-${Date.now()}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });

  chrome.stdio[4].on('data', (chunk) => {
    pipeBuffer += chunk.toString();
    const messages = pipeBuffer.split('\0');
    pipeBuffer = messages.pop() || '';
    for (const message of messages) {
      if (!message) continue;
      const payload = JSON.parse(message);
      if (!payload.id) continue;
      const request = pending.get(payload.id);
      if (!request) continue;
      pending.delete(payload.id);
      if (payload.error) request.reject(new Error(payload.error.message));
      else request.resolve(payload.result);
    }
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  }, sessionId);

  await navigate(sessionId, '/');
  await evaluate(`(() => {
    localStorage.setItem('ads_user', JSON.stringify({
      name: 'Radar Tester',
      email: 'radar-tester@example.com',
      createdAt: new Date().toISOString(),
      isDemo: true
    }));
    localStorage.setItem('autodesign-setup-wizard', JSON.stringify({ skipped: true, version: 1 }));
    localStorage.setItem('autodesign-studio-walkthrough:radar-tester@example.com', 'skipped');
    localStorage.setItem('ads_projects_radar-tester@example.com', JSON.stringify([{
      id: 'radar-project',
      name: 'Radar Project',
      userEmail: 'radar-tester@example.com',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      snapshot: {
        data: { header: 'Radar', headline: 'Campaign headline', details: 'Campaign caption', cta: 'Learn more' },
        template: 'default',
        brandKit: { businessName: 'Radar Brand', primaryColor: '#0f172a', secondaryColor: '#334155', accentColor: '#38bdf8', fontStyle: 'modern' },
        exportFormat: 'instagram-portrait',
        layout: {},
        layers: {}
      }
    }]));
    localStorage.removeItem('ads_brand_dna_radar-tester@example.com');
    localStorage.removeItem('autodesign-content-calendar:radar-tester@example.com');
    localStorage.removeItem('autodesign-public-shares');
  })()`, sessionId);
  await navigate(sessionId, '/dashboard');
  const dashboardDebug = await evaluate(`JSON.stringify({
    path: location.pathname,
    body: document.body.innerText.slice(0, 1200),
    hasOverviewNode: Boolean(document.querySelector('[data-tour="overview-dashboard"]'))
  })`, sessionId);
  await waitFor(sessionId, "document.body.innerText.toLowerCase().includes('opportunity radar')", `Opportunity Radar is not visible. ${dashboardDebug}`);
  await waitFor(sessionId, "document.querySelector('[data-campaign-health-score]') !== null", 'Campaign health score is missing.');

  const initial = await evaluate(`(() => ({
    score: Number(document.querySelector('[data-campaign-health-score]').dataset.campaignHealthScore),
    recommendationCount: document.querySelectorAll('.radar-recommendation').length,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    hasCompletion: document.body.innerText.toLowerCase().includes('completion meter'),
    hasSuggestions: document.body.innerText.toLowerCase().includes('improvement suggestions')
  }))()`, sessionId);
  assert(initial.recommendationCount <= 3, `Opportunity Radar rendered ${initial.recommendationCount} recommendations.`);
  assert(!initial.overflow, 'Opportunity Radar overflows horizontally on mobile.');
  assert(initial.hasCompletion, 'Completion meter is missing.');
  assert(initial.hasSuggestions, 'Improvement suggestions are missing.');

  await evaluate(`(() => {
    localStorage.setItem('ads_brand_dna_radar-tester@example.com', JSON.stringify({ id: 'radar-brand-dna' }));
    localStorage.setItem('autodesign-content-calendar:radar-tester@example.com', JSON.stringify({
      phase: 'calendar',
      calendarData: { items: [{ id: 'radar-scheduled', status: 'planned' }] },
      selectedItemId: null,
      view: 'weekly'
    }));
    localStorage.setItem('autodesign-public-shares', JSON.stringify({
      'radar-project': {
        id: 'radar-project',
        visibility: 'public',
        title: 'Radar Project',
        caption: 'Campaign caption',
        sourceType: 'project',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    }));
  })()`, sessionId);
  await waitFor(
    sessionId,
    `Number(document.querySelector('[data-campaign-health-score]').dataset.campaignHealthScore) > ${initial.score}`,
    'Campaign health score did not increase after workspace readiness improved.',
  );
  const updatedScore = await evaluate("Number(document.querySelector('[data-campaign-health-score]').dataset.campaignHealthScore)", sessionId);

  console.log(JSON.stringify({
    status: 'passed',
    initialScore: initial.score,
    updatedScore,
    recommendationCount: initial.recommendationCount,
    mobileOverflow: initial.overflow,
  }, null, 2));
}

try {
  await run();
} finally {
  chrome?.kill();
}
