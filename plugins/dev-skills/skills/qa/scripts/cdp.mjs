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
//   node cdp.mjs fold [WxH]               inputs/buttons of panels, popovers and dialogs visible without scrolling
//                                        at 911x459 (1366x768 at 150% zoom) by default; exit 1 when something is off-screen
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

// "Main action visible without scrolling": in a sticky/fixed region (or [data-keep-in-view]) every input
// and button sits inside the window with the screen at its opening scroll position; in a dialog in the
// page flow, its inputs and buttons fit the window together. Controls inside a list that scrolls within
// the region are skipped. Selector clicks scroll by themselves, so screenshots alone never catch this.
function keepInViewProblems() {
    const problems = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const shown = (element) => {
        if (!element.getClientRects().length)
            return false;
        // checkVisibility também vê o conteúdo de um <details> fechado.
        const check = element.checkVisibility;
        if (check && !check.call(element, { contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true }))
            return false;
        const style = getComputedStyle(element);
        return style.visibility !== 'hidden' && Number(style.opacity) > 0.01;
    };
    const scrolls = (element) => {
        const style = getComputedStyle(element);
        return (/(auto|scroll|overlay)/.test(style.overflowY) && element.scrollHeight - element.clientHeight > 1)
            || (/(auto|scroll|overlay)/.test(style.overflowX) && element.scrollWidth - element.clientWidth > 1);
    };
    const describe = (element) => {
        const html = element;
        const label = (html.getAttribute('aria-label') || html.placeholder || html.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        const id = html.id ? `#${html.id}` : '';
        const cls = !id && typeof html.className === 'string' && html.className.trim() ? `.${html.className.trim().split(/\s+/)[0]}` : '';
        return `${element.tagName.toLowerCase()}${id}${cls}${label ? ` "${label}"` : ''}`;
    };
    // O pedaço da janela que o ancestral deixa ver na vertical.
    const visibleBand = (element) => {
        let top = 0, bottom = vh;
        for (let node = element.parentElement; node && node !== document.documentElement; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (style.overflowY !== 'visible') {
                const clip = node.getBoundingClientRect();
                top = Math.max(top, clip.top);
                bottom = Math.min(bottom, clip.bottom);
            }
            // Camada fixa ou de cima (modal, popover): os ancestrais não a cortam.
            if (style.position === 'fixed' || node.matches(':modal, :popover-open'))
                break;
        }
        return { top, bottom };
    };
    // Fixas: grudam (sticky), não rolam (fixed) ou foram marcadas. Soltas:
    // diálogos no meio da página, que a pessoa rola até ver.
    const pinned = new Set(document.querySelectorAll('[data-keep-in-view]'));
    for (const element of document.querySelectorAll('body *')) {
        const position = getComputedStyle(element).position;
        if (position === 'sticky' || position === 'fixed')
            pinned.add(element);
    }
    const loose = new Set([...document.querySelectorAll('dialog[open], [role="dialog"], [role="alertdialog"]')].filter((element) => !pinned.has(element)));
    const isRegion = (element) => pinned.has(element) || loose.has(element);
    // Cada campo ou botão pertence à região mais próxima que o contém, e fica
    // de fora quando mora numa lista que rola dentro dela.
    const byRegion = new Map();
    for (const control of document.querySelectorAll('textarea, input:not([type="hidden"]), select, button, [role="button"], [contenteditable="true"]')) {
        if (!shown(control) || control.closest('[aria-hidden="true"], [inert]'))
            continue;
        let region = null;
        let inner = false;
        for (let node = control.parentElement; node; node = node.parentElement) {
            if (isRegion(node)) {
                region = node;
                break;
            }
            if (scrolls(node))
                inner = true;
        }
        if (!region || inner || !shown(region))
            continue;
        if (!byRegion.has(region))
            byRegion.set(region, []);
        byRegion.get(region).push(control);
    }
    const report = (region, controls, detail) => {
        const names = controls.slice(0, 4).map(describe).join(', ') + (controls.length > 4 ? ` e mais ${controls.length - 4}` : '');
        problems.push({ kind: 'fora da tela sem rolar', element: describe(region), detail: `${names}: ${detail}` });
    };
    for (const [region, controls] of byRegion) {
        if (pinned.has(region)) {
            // A posição em que a tela abre: os contêineres que rolam em volta da
            // região vão para o topo, mede e volta. Síncrono: nada disso é pintado.
            const saved = [];
            for (let node = region.parentElement; node; node = node.parentElement) {
                if (node.scrollTop)
                    saved.push([node, node.scrollTop]);
            }
            if (document.scrollingElement?.scrollTop)
                saved.push([document.scrollingElement, document.scrollingElement.scrollTop]);
            for (const [node] of saved)
                node.scrollTop = 0;
            try {
                const box = region.getBoundingClientRect();
                // Uma região que nem começa na janela é rolagem normal da página.
                if (box.top >= vh - 1 || box.bottom <= 0 || box.left >= vw - 1 || box.right <= 0)
                    continue;
                const out = controls.filter((control) => {
                    const rect = control.getBoundingClientRect();
                    const band = visibleBand(control);
                    return rect.bottom > band.bottom + 1 || rect.top < band.top - 1 || rect.right > vw + 1 || rect.left < -1;
                });
                if (out.length) {
                    const lowest = Math.max(...out.map((control) => control.getBoundingClientRect().bottom));
                    report(region, out, `fora do que se vê numa janela de ${vw}x${vh} sem rolar (até ${Math.round(lowest - vh)}px abaixo da borda)`);
                }
            }
            finally {
                for (const [node, top] of saved)
                    node.scrollTop = top;
            }
        }
        else {
            // Solta: rolar até ela é normal, mas o campo e o botão têm que caber
            // juntos no pedaço visível de quem a contém.
            const rects = controls.map((control) => control.getBoundingClientRect());
            const span = Math.max(...rects.map((rect) => rect.bottom)) - Math.min(...rects.map((rect) => rect.top));
            const band = visibleBand(region);
            const room = band.bottom - band.top;
            if (span > room + 1)
                report(region, controls, `ocupam ${Math.round(span)}px de altura e só cabem ${Math.round(room)}px numa janela de ${vw}x${vh}: não dá para ver todos sem rolar`);
        }
    }
    return problems;
}
const FOLD = `(${keepInViewProblems.toString()})()`;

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
    case 'fold': {
      const [width, height] = (args[0] || '911x459').split('x').map(Number);
      await c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 0, mobile: false });
      try {
        await c.js('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
        const problems = await c.js(FOLD);
        log({ action: 'fold', viewport: `${width}x${height}`, problems: problems.length });
        for (const p of problems) console.log(`${p.element}: ${p.detail}`);
        if (problems.length) process.exitCode = 1;
      } finally {
        await c.send('Emulation.clearDeviceMetricsOverride');
      }
      break;
    }
    case 'eval': {
      console.log(JSON.stringify(await c.js(args[0]), null, 1));
      break;
    }
    default:
      console.error('commands: targets ui shot click ctext type key wait gone dialogs fold eval');
      process.exitCode = 2;
  }
} finally {
  c.ws.close();
}
