import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

let rootUrl = process.env.RC_BASE_URL || 'http://localhost:3000';
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACTS = 'C:\\tmp\\autodesign-rc-smoke';

const serverOutput = [];
let server;

let chrome;
let nextId = 0;
let pipeBuffer = '';
const pending = new Map();
const browserErrors = [];

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

async function canReachServer() {
  try {
    const response = await fetch(rootUrl);
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (await canReachServer()) return;
    await delay(250);
  }
  fail(`Dev server did not start within 20 seconds.\n${serverOutput.join('').slice(-3000)}`);
}

async function ensureServer() {
  if (await canReachServer()) return;
  rootUrl = 'http://127.0.0.1:3001';
  server = spawn(process.env.ComSpec || 'C:\\Windows\\System32\\cmd.exe', ['/d', '/s', '/c', 'npm.cmd run dev -- --hostname 127.0.0.1 --port 3001'], {
    cwd: process.cwd(),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (chunk) => serverOutput.push(chunk.toString()));
  server.stderr.on('data', (chunk) => serverOutput.push(chunk.toString()));
  await waitForServer();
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

async function waitFor(sessionId, expression, message, attempts = 60) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await evaluate(expression, sessionId)) return;
    await delay(150);
  }
  fail(message);
}

async function navigate(sessionId, path) {
  await send('Page.navigate', { url: `${rootUrl}${path}` }, sessionId);
  await waitFor(sessionId, "document.readyState === 'complete'", `Timed out loading ${path}`);
  await delay(350);
}

async function clickText(sessionId, text) {
  const clicked = await evaluate(`(() => {
    const target = [...document.querySelectorAll('button,a')].find((element) =>
      element.textContent.trim().toLowerCase().includes(${JSON.stringify(text.toLowerCase())})
    );
    if (!target) return false;
    target.click();
    return true;
  })()`, sessionId);
  assert(clicked, `Could not find control containing "${text}".`);
  await delay(350);
}

async function clickSelector(sessionId, selector) {
  const clicked = await evaluate(`(() => {
    const target = document.querySelector(${JSON.stringify(selector)});
    if (!target) return false;
    target.click();
    return true;
  })()`, sessionId);
  assert(clicked, `Could not find control matching ${selector}.`);
  await delay(350);
}

async function setInput(sessionId, selector, value) {
  const updated = await evaluate(`(() => {
    const input = document.querySelector(${JSON.stringify(selector)});
    if (!input) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`, sessionId);
  assert(updated, `Could not update ${selector}.`);
}

async function capture(sessionId, name) {
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId);
  await writeFile(`${ARTIFACTS}\\${name}.png`, Buffer.from(result.data, 'base64'));
}

async function setViewport(sessionId, width, height) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 768,
  }, sessionId);
}

async function run() {
  await mkdir(ARTIFACTS, { recursive: true });
  await ensureServer();

  chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-crash-reporter',
    '--disable-breakpad',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-pipe',
    `--user-data-dir=C:\\tmp\\autodesign-rc-smoke-profile-${Date.now()}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });

  chrome.stdio[4].on('data', (chunk) => {
    pipeBuffer += chunk.toString();
    const messages = pipeBuffer.split('\0');
    pipeBuffer = messages.pop() || '';
    for (const message of messages) {
      if (!message) continue;
      const payload = JSON.parse(message);
      if (payload.method === 'Runtime.exceptionThrown') {
        const details = payload.params.exceptionDetails;
        browserErrors.push(details.exception?.description || details.text || 'Runtime exception');
      }
      if (payload.method === 'Log.entryAdded' && payload.params.entry.level === 'error') {
        browserErrors.push(payload.params.entry.text);
      }
      if (payload.method === 'Runtime.consoleAPICalled' && payload.params.type === 'error') {
        browserErrors.push(payload.params.args.map((arg) => arg.value || arg.description || '').join(' '));
      }
      if (payload.id) {
        const request = pending.get(payload.id);
        if (!request) continue;
        pending.delete(payload.id);
        if (payload.error) request.reject(new Error(payload.error.message));
        else request.resolve(payload.result);
      }
    }
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Log.enable', {}, sessionId);

  chrome.stdio[4].on('data', () => {});
  const originalSend = send;
  void originalSend;

  await setViewport(sessionId, 1440, 1000);
  await navigate(sessionId, '/');
  assert(await evaluate("document.body.innerText.includes('AutoDesign Studio')", sessionId), 'Landing page did not render.');
  await capture(sessionId, 'landing-desktop');

  await navigate(sessionId, `/dashboard?rc=${Date.now()}`);
  await waitFor(sessionId, "location.pathname === '/auth/signin'", 'Unauthenticated dashboard did not redirect to sign-in.');
  assert(await evaluate("document.body.innerText.includes('Sign in to AutoDesign Studio')", sessionId), 'Sign-in page did not render.');

  await clickText(sessionId, 'Create your studio');
  await setInput(sessionId, '#su-name', 'Release Candidate Tester');
  await setInput(sessionId, '#su-email', 'rc-tester@example.com');
  await setInput(sessionId, '#su-password', 'tester-ready');
  await setInput(sessionId, '#su-confirm', 'tester-ready');
  await clickText(sessionId, 'Create account');
  await waitFor(sessionId, "location.pathname === '/dashboard'", 'Signup did not navigate to dashboard.');
  await waitFor(sessionId, "document.body.innerText.includes('Overview')", 'Dashboard did not load after signup.');

  await evaluate(`localStorage.setItem('autodesign-setup-wizard', JSON.stringify({
    creationTypes: [],
    useCase: null,
    brandName: '',
    industry: '',
    primaryColor: '',
    logoUrl: '',
    creativeStyle: null,
    preferredFormats: [],
    soundEnabled: false,
    soundMood: null,
    completedAt: null,
    skipped: true,
    version: 1
  }))`, sessionId);
  await evaluate(`localStorage.setItem('autodesign-studio-walkthrough:rc-tester@example.com', 'skipped')`, sessionId);
  await navigate(sessionId, '/dashboard');
  await waitFor(sessionId, "document.body.innerText.includes('Overview')", 'Dashboard did not restore after refresh.');
  assert(await evaluate("document.body.innerText.includes('Studio Sound')", sessionId), 'Studio Sound is missing from the authenticated dashboard.');
  await capture(sessionId, 'dashboard-desktop');

  await setViewport(sessionId, 390, 950);
  await delay(250);
  const horizontalOverflow = await evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth', sessionId);
  assert(!horizontalOverflow, 'Dashboard overflows horizontally at 390px.');
  const mobileLayout = await evaluate(`JSON.stringify({
    shell: (() => {
      const shell = document.querySelector('[data-tour="dashboard-shell"]');
      if (!shell) return null;
      return [...shell.children].map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName,
          mobileSidebar: element.hasAttribute('data-mobile-sidebar'),
          className: element.className,
          display: getComputedStyle(element).display,
          position: getComputedStyle(element).position,
          transform: getComputedStyle(element).transform,
          left: rect.left,
          right: rect.right,
          width: rect.width
        };
      });
    })()
  })`, sessionId);
  assert(await evaluate("document.querySelector('[data-tour=\"dashboard-shell\"] > div.relative')?.getBoundingClientRect().left === 0", sessionId), `Dashboard content is offset at 390px. ${mobileLayout}`);
  await capture(sessionId, 'dashboard-mobile-390');

  const soundOverlap = await evaluate(`(() => {
    const trigger = document.querySelector('.studio-sound-trigger');
    if (!trigger) return 'missing';
    const a = trigger.getBoundingClientRect();
    return [...document.querySelectorAll('header button, .theme-toggle-button, .help-assistant-button')].some((button) => {
      if (button === trigger || button.contains(trigger) || trigger.contains(button)) return false;
      const b = button.getBoundingClientRect();
      return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    });
  })()`, sessionId);
  assert(soundOverlap === false, `Studio Sound overlaps another header control: ${soundOverlap}.`);

  await clickText(sessionId, 'Replay tour');
  await waitFor(sessionId, "document.querySelector('[role=\"dialog\"]')?.textContent.includes('Studio Walkthrough')", 'Walkthrough did not open.');
  const tourFits = await evaluate(`(() => {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
  })()`, sessionId);
  assert(tourFits, 'Walkthrough is not readable within the 390px viewport.');
  await capture(sessionId, 'tour-mobile-390');
  await clickText(sessionId, 'Stop tour');

  await clickText(sessionId, 'Design studio');
  await waitFor(sessionId, "document.body.innerText.includes('Open blank canvas')", 'Design Studio did not open.');
  await clickText(sessionId, 'Open blank canvas');
  await waitFor(sessionId, "document.body.innerText.includes('Flyer Editor')", 'Flyer editor did not open.');
  await waitFor(sessionId, "[...document.querySelectorAll('button')].some((button) => button.textContent.trim() === 'Share')", 'Editor action row did not finish loading.');
  await waitFor(sessionId, "document.querySelector('.export-preview-thumbnail')?.dataset.exportPreviewState !== 'loading'", 'Export preview thumbnail did not settle.');
  assert(await evaluate("Boolean(document.querySelector('.export-preview-thumbnail img, .export-preview-thumbnail p'))", sessionId), 'Export preview thumbnail has no rendered image or fallback.');
  assert(await evaluate("[...document.querySelectorAll('[data-tour=\"export-tools\"] button')].filter((button) => button.textContent.includes('Download')).every((button) => !button.disabled)", sessionId), 'Flyer export controls are disabled after preview recovery.');
  assert(await evaluate("document.querySelector('#flyerRef')?.dataset.textSafe === 'true'", sessionId), 'Flyer typography safety system did not settle.');

  for (const [label, width, height] of [['desktop', 1280, 900], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
    await setViewport(sessionId, width, height);
    await clickText(sessionId, 'Share');
    await waitFor(sessionId, "document.querySelector('[data-share-panel=\"editor-share-panel\"] .share-modal-card') !== null", `Share panel did not open on ${label}.`);
    const sharePanelState = await evaluate(`(() => {
      const layer = document.querySelector('[data-share-panel="editor-share-panel"]');
      const card = layer?.querySelector('.share-modal-card');
      if (!layer || !card) return null;
      const rect = card.getBoundingClientRect();
      return {
        parentIsBody: layer.parentElement === document.body,
        fitsViewport: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
        zIndex: Number(getComputedStyle(layer).zIndex),
        bodyLocked: document.body.classList.contains('share-panel-open'),
      };
    })()`, sessionId);
    assert(sharePanelState?.parentIsBody, `Share panel is not portaled to body on ${label}.`);
    assert(sharePanelState?.fitsViewport, `Share panel is outside the ${label} viewport.`);
    assert(sharePanelState?.zIndex >= 1000, `Share panel z-index is too low on ${label}: ${sharePanelState?.zIndex}.`);
    assert(sharePanelState?.bodyLocked, `Share panel did not lock background scroll on ${label}.`);
    await capture(sessionId, `share-modal-${label}-${width}`);
    await clickSelector(sessionId, '.share-modal-close');
    await waitFor(sessionId, "!document.querySelector('.share-modal-layer') && !document.body.classList.contains('share-panel-open')", `Share overlay was not cleaned up on ${label}.`);
  }
  await setViewport(sessionId, 390, 844);

  await waitFor(sessionId, "document.querySelector('[data-campaign-set-toggle]') !== null", 'Campaign set control did not load.');
  await clickSelector(sessionId, '[data-campaign-set-toggle]');
  await delay(600);
  const campaignState = await evaluate(`JSON.stringify({
    path: location.pathname,
    buttons: [...document.querySelectorAll('button')].map((button) => button.textContent.trim()).filter((text) => text.includes('campaign set')),
    cardCount: document.querySelectorAll('.campaign-stable-card').length,
    hasList: Boolean(document.querySelector('.campaign-stable-list')),
    body: document.body.innerText.slice(-500),
    browserErrors: ${JSON.stringify(browserErrors)}
  })`, sessionId);
  await waitFor(sessionId, "document.querySelectorAll('.campaign-stable-card').length > 0", `Campaign set did not expand. ${campaignState}`);
  assert(await evaluate("document.querySelectorAll('.campaign-stable-card').length >= 6", sessionId), 'Campaign set formats are missing.');
  assert(await evaluate(`['main-flyer', 'facebook-banner', 'event-ticket', 'instagram-post'].every((format) =>
    document.querySelector(\`[data-campaign-format="\${format}"] .campaign-stable-artwork\`)
  )`, sessionId), 'Flyer, banner, ticket, or social post campaign thumbnail is missing.');
  const campaignTextSafety = await evaluate(`JSON.stringify(['main-flyer', 'facebook-banner', 'event-ticket', 'instagram-post'].map((format) => {
    const card = document.querySelector(\`[data-campaign-format="\${format}"]\`);
    const texts = [...card.querySelectorAll('.campaign-safe-text')];
    return {
      format,
      count: texts.length,
      safe: texts.map((text) => text.dataset.textSafe),
      overflow: texts.map((text) => getComputedStyle(text).overflow),
      lines: texts.map((text) => text.dataset.maxLines),
      whiteSpace: texts.map((text) => getComputedStyle(text).whiteSpace),
    };
  }))`, sessionId);
  assert(JSON.parse(campaignTextSafety).every((format) =>
    format.count === 3
      && format.safe.every((value) => value === 'true')
      && format.overflow.every((value) => value !== 'hidden')
      && format.lines.join(',') === '2,3,1'
      && format.whiteSpace[2] === 'nowrap'
  ), `Campaign typography safety rules are missing or clipping text. ${campaignTextSafety}`);
  assert(await evaluate("[...document.querySelectorAll('.campaign-stable-card button')].filter((button) => button.textContent.includes('Download')).every((button) => !button.disabled)", sessionId), 'Campaign format export is blocked by preview rendering.');
  assert(await evaluate("[...document.querySelectorAll('button')].some((button) => button.textContent.includes('Download package') && !button.disabled)", sessionId), 'Campaign set package export is unavailable.');
  await evaluate("document.querySelector('.campaign-stable-card')?.scrollIntoView({ block: 'center' })", sessionId);
  await delay(250);
  await capture(sessionId, 'campaign-set-mobile-390');
  assert(await evaluate(`(() => {
    const button = [...document.querySelectorAll('.campaign-stable-card button')].find((candidate) => candidate.textContent.trim() === 'Share');
    if (!button) return false;
    button.click();
    return true;
  })()`, sessionId), 'Campaign format Share button is missing.');
  await waitFor(sessionId, "document.querySelector('[data-share-panel=\"campaign-share-panel\"] .share-modal-card') !== null", 'Campaign format Share panel did not open.');
  assert(await evaluate("document.querySelector('[data-share-panel=\"campaign-share-panel\"]')?.parentElement === document.body", sessionId), 'Campaign format Share panel is not portaled to body.');
  await clickSelector(sessionId, '.share-modal-close');
  await waitFor(sessionId, "!document.querySelector('.share-modal-layer') && !document.body.classList.contains('share-panel-open')", 'Campaign format Share overlay was not cleaned up.');

  await evaluate(`localStorage.setItem('autodesign-theme-mode', 'light')`, sessionId);
  await navigate(sessionId, '/dashboard');
  await waitFor(sessionId, "!document.body.innerText.includes('Loading your workspace...')", 'Light theme dashboard did not finish loading.');
  assert(await evaluate("document.documentElement.dataset.theme === 'light'", sessionId), 'Light theme did not restore after refresh.');
  const lightBrandAction = await evaluate(`(() => {
    const button = document.querySelector('.brand-dna-actions button:not(:disabled)');
    if (!button) return null;
    return {
      color: getComputedStyle(button).color,
      theme: document.documentElement.dataset.theme,
      matches: button.matches(':root[data-theme="light"] .brand-dna-actions button:not(:disabled)'),
      disabled: button.disabled,
      rules: [...document.styleSheets].flatMap((sheet) => {
        try {
          return [...sheet.cssRules].map((rule) => rule.cssText);
        } catch {
          return [];
        }
      }).filter((rule) => rule.includes('brand-dna-actions')).slice(-8)
    };
  })()`, sessionId);
  assert(lightBrandAction?.color === 'rgb(8, 105, 134)', `Light Brand DNA action contrast is incorrect: ${JSON.stringify(lightBrandAction)}.`);
  await capture(sessionId, 'dashboard-light-mobile-390');
  await evaluate(`localStorage.setItem('autodesign-theme-mode', 'dark')`, sessionId);
  await navigate(sessionId, '/dashboard');
  await waitFor(sessionId, "!document.body.innerText.includes('Loading your workspace...')", 'Dark theme dashboard did not finish loading.');
  assert(await evaluate("document.documentElement.dataset.theme === 'dark'", sessionId), 'Dark theme did not restore after refresh.');
  await capture(sessionId, 'dashboard-dark-mobile-390');

  const projectKey = 'ads_projects_rc-tester@example.com';
  await evaluate(`localStorage.setItem(${JSON.stringify(projectKey)}, JSON.stringify([{ id: 'rc-persisted', name: 'RC Persisted Project', updatedAt: new Date().toISOString(), snapshot: { data: { header: 'RC', headline: 'Persisted project', details: 'Refresh-safe project', cta: 'Open', imagePrompt: '' }, template: 'default', brandKit: { businessName: '', primaryColor: '#6366f1', secondaryColor: '#818cf8', accentColor: '#a5b4fc', fontStyle: 'modern' }, exportFormat: 'instagram-portrait', layout: {}, layers: {} } }]))`, sessionId);
  await navigate(sessionId, `/dashboard?persist=${Date.now()}`);
  await waitFor(sessionId, "!document.body.innerText.includes('Loading your workspace...')", 'Dashboard did not finish restoring after refresh.');
  const studioTabAvailable = await evaluate("[...document.querySelectorAll('button')].some((button) => button.textContent.toLowerCase().includes('design studio'))", sessionId);
  if (studioTabAvailable) await clickText(sessionId, 'Design studio');
  const projectStorage = await evaluate(`JSON.stringify({
    keys: Object.keys(localStorage).filter((key) => key.includes('projects')),
    stored: localStorage.getItem(${JSON.stringify(projectKey)}),
    activeMode: localStorage.getItem('autodesign-studio-active-mode:rc-tester@example.com'),
    buttons: [...document.querySelectorAll('button')].map((button) => button.textContent.trim()).filter(Boolean).slice(0, 80),
    body: document.body.innerText.slice(-1200),
    bodyHasProject: document.documentElement.textContent.includes('RC Persisted Project')
  })`, sessionId);
  await waitFor(sessionId, "document.documentElement.textContent.includes('RC Persisted Project')", `Saved project did not persist after refresh. ${projectStorage}`);
  await waitFor(sessionId, "document.querySelector('.project-card.spc') !== null", 'Saved project card did not render.');
  const savedProjectCard = await evaluate(`(() => {
    const card = document.querySelector('.project-card.spc');
    const visibleButtons = [...card.querySelectorAll('button')]
      .filter((button) => button.offsetParent !== null)
      .map((button) => button.textContent.trim() || button.getAttribute('aria-label'));
    return {
      visibleButtons,
      footerButtons: [...card.querySelectorAll('.spc-footer button')].map((button) => button.textContent.trim()),
      hasMore: Boolean(card.querySelector('.spc-more-btn[aria-label="More actions"]')),
      hasHorizontalScroll: card.scrollWidth > card.clientWidth + 1,
    };
  })()`, sessionId);
  assert(JSON.stringify(savedProjectCard.footerButtons) === JSON.stringify(['Open', 'Share']), `Saved project footer actions are incorrect: ${JSON.stringify(savedProjectCard)}.`);
  assert(savedProjectCard.hasMore, `Saved project More action is missing: ${JSON.stringify(savedProjectCard)}.`);
  assert(!savedProjectCard.visibleButtons.some((label) => ['Rename', 'Duplicate', 'Delete', 'Dupe'].includes(label)), `Saved project exposes overflow actions on the card: ${JSON.stringify(savedProjectCard)}.`);
  assert(!savedProjectCard.hasHorizontalScroll, `Saved project card scrolls horizontally: ${JSON.stringify(savedProjectCard)}.`);
  await evaluate("document.querySelector('.project-card.spc .spc-more-btn').click()", sessionId);
  await waitFor(sessionId, "document.querySelector('.project-card.spc .card-more-menu') !== null", 'Saved project More menu did not open.');
  const savedProjectMenu = await evaluate(`(() => {
    const menu = document.querySelector('.project-card.spc .card-more-menu');
    return {
      actions: [...menu.querySelectorAll('[role="menuitem"]')].map((button) => button.textContent.trim()),
      dangerAction: menu.querySelector('.card-more-item--danger')?.textContent.trim(),
    };
  })()`, sessionId);
  assert(JSON.stringify(savedProjectMenu.actions) === JSON.stringify(['Rename', 'Duplicate', 'Delete']), `Saved project More menu actions are incorrect: ${JSON.stringify(savedProjectMenu)}.`);
  assert(savedProjectMenu.dangerAction === 'Delete', `Saved project Delete action is not danger-styled: ${JSON.stringify(savedProjectMenu)}.`);
  await evaluate("document.querySelector('.project-card.spc .spc-more-btn').click()", sessionId);
  for (const [label, width, height] of [['desktop', 1280, 900], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
    await setViewport(sessionId, width, height);
    const savedProjectResponsiveState = await evaluate(`(() => {
      const card = document.querySelector('.project-card.spc');
      return {
        visibleButtons: [...card.querySelectorAll('button')]
          .filter((button) => button.offsetParent !== null)
          .map((button) => button.textContent.trim() || button.getAttribute('aria-label')),
        footerButtons: [...card.querySelectorAll('.spc-footer button')].map((button) => button.textContent.trim()),
        hasHorizontalScroll: card.scrollWidth > card.clientWidth + 1,
      };
    })()`, sessionId);
    assert(JSON.stringify(savedProjectResponsiveState.footerButtons) === JSON.stringify(['Open', 'Share']), `Saved project footer actions are incorrect at ${label} width: ${JSON.stringify(savedProjectResponsiveState)}.`);
    assert(!savedProjectResponsiveState.visibleButtons.some((action) => ['Rename', 'Duplicate', 'Delete', 'Dupe'].includes(action)), `Saved project exposes overflow actions at ${label} width: ${JSON.stringify(savedProjectResponsiveState)}.`);
    assert(!savedProjectResponsiveState.hasHorizontalScroll, `Saved project card scrolls horizontally at ${label} width: ${JSON.stringify(savedProjectResponsiveState)}.`);
  }
  await setViewport(sessionId, 1280, 900);
  await clickText(sessionId, 'Overview');
  await waitFor(sessionId, "document.body.innerText.toLowerCase().includes('opportunity radar')", 'Opportunity Radar did not render visibly.');
  await waitFor(sessionId, "document.querySelector('[data-campaign-health-score]') !== null", 'Campaign health score did not render.');
  await setViewport(sessionId, 390, 844);
  assert(await evaluate("document.body.innerText.toLowerCase().includes('opportunity radar')", sessionId), 'Opportunity Radar did not render.');
  assert(await evaluate("document.body.innerText.toLowerCase().includes('completion meter')", sessionId), 'Completion meter did not render.');
  assert(await evaluate("document.body.innerText.toLowerCase().includes('improvement suggestions')", sessionId), 'Improvement suggestions did not render.');
  const initialCampaignHealth = await evaluate("Number(document.querySelector('[data-campaign-health-score]').dataset.campaignHealthScore)", sessionId);
  await evaluate(`(() => {
    localStorage.setItem('ads_brand_dna_rc-tester@example.com', JSON.stringify({ id: 'rc-brand-dna', confidence: 100 }));
    localStorage.setItem('autodesign-content-calendar:rc-tester@example.com', JSON.stringify({
      phase: 'calendar',
      calendarData: { items: [{ id: 'rc-scheduled', status: 'planned' }] },
      selectedItemId: null,
      view: 'weekly'
    }));
    localStorage.setItem('autodesign-public-shares', JSON.stringify({
      'rc-persisted': {
        id: 'rc-persisted',
        visibility: 'public',
        title: 'RC Persisted Project',
        caption: 'Persisted project',
        sourceType: 'project',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    }));
  })()`, sessionId);
  await waitFor(sessionId, `Number(document.querySelector('[data-campaign-health-score]').dataset.campaignHealthScore) > ${initialCampaignHealth}`, 'Campaign health score did not update dynamically.');
  assert(!await evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth', sessionId), 'Opportunity Radar overflows horizontally on mobile.');

  assert(browserErrors.length === 0, `Browser console errors detected before generation validation: ${JSON.stringify(browserErrors)}`);
  const validationErrorStart = browserErrors.length;
  const apiError = await evaluate(`fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}'
  }).then(async (response) => ({ status: response.status, body: await response.text() }))`, sessionId);
  assert(apiError.status >= 400 && apiError.status < 500, `Invalid generation payload returned ${apiError.status}.`);
  assert(apiError.body.toLowerCase().includes('error'), 'Generation error response is not readable.');

  console.log(JSON.stringify({
    status: 'passed',
    artifacts: ARTIFACTS,
    checks: [
      'landing desktop',
      'signup and dashboard load',
      'refresh persistence',
      'dashboard mobile 390px',
      'Studio Sound header overlap',
      'walkthrough mobile readability',
      'Design Studio open',
      'export preview recovery',
      'share panels responsive and cleaned up',
      'campaign format share panel open',
      'campaign set thumbnails and exports',
      'campaign text safety rules',
      'light and dark theme restore',
      'saved project refresh persistence',
      'saved project card action layout desktop/tablet/mobile',
      'opportunity radar mobile layout and dynamic score',
      'generation validation error',
    ],
    browserErrors: browserErrors.slice(0, validationErrorStart),
    expectedValidationErrors: browserErrors.slice(validationErrorStart),
  }, null, 2));
}

try {
  await run();
} finally {
  chrome?.kill();
  server?.kill();
}
