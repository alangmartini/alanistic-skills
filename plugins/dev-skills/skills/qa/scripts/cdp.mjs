#!/usr/bin/env node
// Minimal CDP driver for QA of Electron/Chromium apps (Node 22+, no deps).
// Start the app with --remote-debugging-port=9222, then:
//   node cdp.mjs targets
//   node cdp.mjs ui                      list headings and visible controls (with centers)
//   node cdp.mjs shot out.png [selector] full page, or one element
//   node cdp.mjs click <x> <y>           real mouse click at CSS px
//   node cdp.mjs ctext "Salvar" [nth]    click the nth visible element whose text matches
//   node cdp.mjs type "texto"            insert text in the focused field
//   node cdp.mjs key Enter|Tab|Escape
//   node cdp.mjs wait "texto" [sec]      wait until text is visible (exit 1 on timeout)
//   node cdp.mjs gone "Parar" [sec]      wait until text disappears
//   node cdp.mjs dialogs on|read         auto-answer confirm/alert/prompt, record their text
//   node cdp.mjs eval "<js expr>"
// Env: CDP_PORT (9222), CDP_TARGET (substring of url/title), QA_CASE (case id), QA_LOG (qa-actions.jsonl)
import { appendFileSync, writeFileSync } from 'node:fs';

const PORT = process.env.CDP_PORT || '9222';
const [cmd, ...args] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const pages = list.filter((t) => t.type === 'page');
  const want = process.env.CDP_TARGET;
  const t = want ? pages.find((p) => p.url.includes(want) || p.title.includes(want)) : pages[0];
  if (!t) throw new Error(`no page target (have: ${pages.map((p) => p.title || p.url).join(', ')})`);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let id = 0; const wait = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
  const send = (method, params = {}) => new Promise((ok, ko) => {
    const i = ++id; wait.set(i, (d) => (d.error ? ko(new Error(`${method}: ${d.error.message}`)) : ok(d.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return { ws, send, js, target: t };
}

// Shared in-page helpers: visible elements and their centers in CSS px.
const H = `(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < innerHeight; };
  const label = (e) => (e.innerText || e.value || e.getAttribute('aria-label') || e.title || e.placeholder || '').trim().replace(/\\s+/g, ' ').slice(0, 80);
  const box = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; };
  return { vis, label, box };
})()`;

async function click(c, x, y) {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}

function log(entry) {
  const line = { ts: new Date().toISOString(), case: process.env.QA_CASE || null, ...entry };
  appendFileSync(process.env.QA_LOG || 'qa-actions.jsonl', JSON.stringify(line) + '\n');
  console.log(JSON.stringify(line));
}

async function waitText(c, text, sec, present) {
  const end = Date.now() + sec * 1000;
  while (Date.now() < end) {
    const has = await c.js(`document.body.innerText.includes(${JSON.stringify(text)})`);
    if (has === present) return true;
    await sleep(500);
  }
  return false;
}

const c = await connect();
try {
  switch (cmd) {
    case 'targets': {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      for (const t of list) console.log(`${t.type}\t${t.title}\t${t.url}`);
      break;
    }
    case 'ui': {
      const out = await c.js(`(() => { const h = ${H};
        const heads = [...document.querySelectorAll('h1,h2,h3,[role=heading],[role=dialog] [class*=title]')].filter(h.vis).map(h.label).filter(Boolean);
        const ctrls = [...document.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=tab],[role=menuitem],[role=option],[contenteditable=true]')]
          .filter(h.vis).map((e) => ({ tag: e.tagName.toLowerCase(), text: h.label(e), disabled: !!e.disabled, ...h.box(e) }));
        return { title: document.title, dpr: devicePixelRatio, viewport: [innerWidth, innerHeight], heads, ctrls };
      })()`);
      console.log(JSON.stringify(out, null, 1));
      break;
    }
    case 'shot': {
      const [file = 'shot.png', sel] = args;
      let clip;
      if (sel) {
        const r = await c.js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; })()`);
        if (!r) throw new Error(`selector not found: ${sel}`);
        clip = { ...r, scale: 1 };
      }
      const { data } = await c.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!clip, ...(clip ? { clip } : {}) });
      writeFileSync(file, Buffer.from(data, 'base64'));
      log({ action: 'shot', file, selector: sel || null });
      break;
    }
    case 'click': {
      const [x, y] = args.map(Number);
      await click(c, x, y);
      log({ action: 'click', x, y });
      break;
    }
    case 'ctext': {
      const [text, nth = '0'] = args;
      const hit = await c.js(`(() => { const h = ${H}; const t = ${JSON.stringify(text)}.toLowerCase();
        const els = [...document.querySelectorAll('button,a,[role=button],[role=tab],[role=menuitem],[role=option],label,li,span,div')]
          .filter((e) => h.vis(e) && h.label(e).toLowerCase().includes(t));
        // prefer the innermost match so we do not click a whole container
        const inner = els.filter((e) => !els.some((o) => o !== e && e.contains(o)));
        const exact = inner.filter((e) => h.label(e).toLowerCase() === t);
        const pick = (exact.length ? exact : inner)[${Number(nth)}];
        return pick ? { ...h.box(pick), label: h.label(pick), matches: inner.length } : { matches: 0 };
      })()`);
      if (!hit.x && hit.x !== 0) throw new Error(`no visible element with text "${text}"`);
      await click(c, hit.x, hit.y);
      log({ action: 'ctext', text, nth: Number(nth), clicked: hit.label, x: hit.x, y: hit.y, matches: hit.matches });
      break;
    }
    case 'type': {
      await c.send('Input.insertText', { text: args[0] ?? '' });
      log({ action: 'type', chars: (args[0] ?? '').length });
      break;
    }
    case 'key': {
      const key = args[0];
      const codes = { Enter: 13, Tab: 9, Escape: 27, Backspace: 8, ArrowDown: 40, ArrowUp: 38 };
      const base = { key, code: key, windowsVirtualKeyCode: codes[key] || 0 };
      await c.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(key === 'Enter' ? { text: '\r' } : {}) });
      await c.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      log({ action: 'key', key });
      break;
    }
    case 'wait':
    case 'gone': {
      const [text, sec = '120'] = args;
      const t0 = Date.now();
      const ok = await waitText(c, text, Number(sec), cmd === 'wait');
      log({ action: cmd, text, ok, seconds: Math.round((Date.now() - t0) / 1000) });
      if (!ok) process.exitCode = 1;
      break;
    }
    case 'dialogs': {
      if (args[0] === 'read') { console.log(JSON.stringify(await c.js('window.__qaDialogs || []'), null, 1)); break; }
      // Replace native dialogs (which block CDP input) with recorders. Answer: QA_CONFIRM=false to cancel.
      const answer = process.env.QA_CONFIRM !== 'false';
      const src = `(() => { if (window.__qaDialogsOn) return; window.__qaDialogsOn = true; window.__qaDialogs = window.__qaDialogs || [];
        const rec = (kind, msg, ret) => { window.__qaDialogs.push({ kind, msg: String(msg ?? ''), ret, at: new Date().toISOString() }); return ret; };
        window.alert = (m) => rec('alert', m, undefined);
        window.confirm = (m) => rec('confirm', m, ${answer});
        window.prompt = (m, d) => rec('prompt', m, ${answer} ? (d ?? '') : null);
      })()`;
      await c.send('Page.enable');
      await c.send('Page.addScriptToEvaluateOnNewDocument', { source: src });
      await c.js(src);
      log({ action: 'dialogs', answer });
      break;
    }
    case 'eval': {
      console.log(JSON.stringify(await c.js(args[0]), null, 1));
      break;
    }
    default:
      console.error('commands: targets ui shot click ctext type key wait gone dialogs eval');
      process.exitCode = 2;
  }
} finally {
  c.ws.close();
}
