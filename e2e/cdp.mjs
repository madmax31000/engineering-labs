// Minimal Chrome DevTools Protocol client (no dependency): launches a headless
// Chromium/Chrome, records exceptions, console errors and CSP violations.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const candidates = [
  process.env.CHROME,
  'chromium',
  'google-chrome',
  'google-chrome-stable',
  '/usr/bin/chromium'
];
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function launch() {
  const port = 9200 + Math.floor(Math.random() * 700);
  const bin = candidates.find(c => c && (c.includes('/') ? existsSync(c) : true));
  const child = spawn(
    bin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      `--remote-debugging-port=${port}`,
      '--window-size=1440,1000',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(
        t => t.type === 'page'
      );
    } catch {
      /* browser still starting */
    }
    await sleep(150);
  }
  if (!target) throw Error('could not start ' + bin);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const pending = {},
    problems = [],
    warnings = [],
    workers = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending[m.id]) {
      pending[m.id](m);
      delete pending[m.id];
    }
    if (m.method === 'Runtime.exceptionThrown')
      problems.push(
        'exception: ' +
          (
            m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text
          ).split('\n')[0]
      );
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
      problems.push('console.error: ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'warning')
      warnings.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Target.targetCreated' && m.params.targetInfo.type === 'worker')
      workers.push(m.params.targetInfo.url);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')
      problems.push('log: ' + m.params.entry.text);
  };
  const send = (method, params = {}) =>
    new Promise(r => {
      const i = ++id;
      pending[i] = r;
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (r.result?.exceptionDetails)
      throw Error('evaluate: ' + r.result.exceptionDetails.exception?.description);
    return r.result?.result?.value;
  };
  for (const d of ['Runtime', 'Page', 'DOM', 'Log']) await send(d + '.enable');
  await send('Target.setDiscoverTargets', { discover: true });
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source:
      "window.__csp=[];document.addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective+' '+e.blockedURI))"
  });
  // Records, from before parsing, whether the content of #app is ever replaced (a hydrated page never
  // removes its pre-rendered children; a full render does).
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source:
      "window.__appReplaced=false;new MutationObserver(ms=>{for(const m of ms)if(m.target.id==='app'&&m.removedNodes.length)window.__appReplaced=true}).observe(document,{childList:true,subtree:true})"
  });
  const open = async (url, wait = 1200) => {
    await send('Page.navigate', { url });
    await sleep(wait);
    const csp = await evaluate('window.__csp');
    for (const v of csp || []) problems.push('CSP: ' + v);
  };
  const setFile = async (selector, file) => {
    const doc = await send('DOM.getDocument');
    const q = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector });
    await send('DOM.setFileInputFiles', { nodeId: q.result.nodeId, files: [file] });
  };
  // Polls a page expression until it is truthy (or the timeout elapses).
  const until = async (expression, timeout = 8000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await evaluate(expression).catch(() => false)) return true;
      await sleep(100);
    }
    return false;
  };
  const close = () => {
    ws.close();
    child.kill();
  };
  return { send, evaluate, open, setFile, until, close, problems, warnings, workers, sleep };
}
