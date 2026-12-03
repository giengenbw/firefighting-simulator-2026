import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const edge = process.env.FS26_BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const artifacts = path.join(root, '.harness-artifacts');

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

class CDP {
  nextId = 0;
  pending = new Map();
  events = [];
  constructor(ws) {
    this.ws = ws;
    ws.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const request = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) request.reject(new Error(message.error.message)); else request.resolve(message.result);
      } else this.events.push(message);
    });
  }
  send(method, params = {}) {
    const id = ++this.nextId;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'Browser evaluation failed');
    return result.result.value;
  }
}

let server, browser, client, profile;
try {
  const serverPort = await freePort();
  const debugPort = await freePort();
  profile = await mkdtemp(path.join(tmpdir(), 'fs26-edge-'));
  server = spawn(process.execPath, [path.join(root, 'serve.js')], { cwd: root, env: { ...process.env, PORT: String(serverPort) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://127.0.0.1:${serverPort}/`)).ok) break; } catch {}
    await delay(100);
  }
  const browserPath = edge;
  browser = spawn(browserPath, [
    '--headless=new', '--disable-gpu-sandbox', '--no-first-run', '--no-default-browser-check',
    `--remote-debugging-port=${debugPort}`, '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profile}`, '--window-size=1440,900',
    `http://127.0.0.1:${serverPort}/?harness=1`
  ], { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 80; i++) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      page = tabs.find(tab => tab.type === 'page');
      if (page?.webSocketDebuggerUrl) break;
    } catch {}
    await delay(150);
  }
  assert.ok(page?.webSocketDebuggerUrl, 'Edge started with its DevTools endpoint');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  client = new CDP(ws);
  await client.send('Runtime.enable');
  await client.send('Page.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await client.evaluate('new Promise(resolve => { const check = () => window.__FS26_TEST__ ? resolve(true) : setTimeout(check, 50); check(); })');

  const initial = await client.evaluate(`(() => {
    const c=document.querySelector('#world'),x=c.getContext('2d'),im=x.getImageData(0,0,c.width,c.height).data;
    const colors=new Set();let visible=0;for(let i=0;i<im.length;i+=Math.max(4,Math.floor(im.length/18000/4)*4)){const k=(im[i]<<16)|(im[i+1]<<8)|im[i+2];colors.add(k);if(k!==0)visible++}
    return {width:c.width,height:c.height,colors:colors.size,visible,hasStation:document.querySelector('#vehicle-name').textContent==='HLF 20'};
  })()`);
  assert.ok(initial.width > 600 && initial.height > 400, 'game canvas has a usable resolution');
  assert.ok(initial.colors > 70 && initial.visible > 100, `world has rendered detail, got ${initial.colors} sampled colors`);
  assert.ok(initial.hasStation, 'HLF 20 is the available starting vehicle');
  console.log(`PASS world render: ${initial.width}x${initial.height}, ${initial.colors} sampled colors`);

  const exceptions = client.events.filter(event => event.method === 'Runtime.exceptionThrown');
  assert.equal(exceptions.length, 0, 'no browser exception during initial scene render');
  await mkdir(artifacts, { recursive: true });
  await client.evaluate(`document.querySelector('#start-btn').click()`);
  await delay(150);
  const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path.join(artifacts, 'fs26-playability.png'), Buffer.from(shot.data, 'base64'));
  await client.evaluate(`document.querySelector('#call-btn').click()`);
  assert.equal(await client.evaluate(`document.querySelector('#dispatch-title').textContent`), 'EINSATZ LÄUFT', 'alarm button dispatches a call');
  assert.equal((await client.evaluate('window.__FS26_TEST__.snapshot()')).activeCall, true, 'call enters active state');
  console.log('PASS start and random incident dispatch');

  await client.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true}))`);
  assert.equal((await client.evaluate('window.__FS26_TEST__.snapshot()')).mode, 'drive', 'E boards the HLF');
  const before = await client.evaluate('window.__FS26_TEST__.snapshot()');
  await client.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true}))`);
  await delay(650);
  await client.evaluate(`document.dispatchEvent(new KeyboardEvent('keyup',{key:'w',bubbles:true}))`);
  const after = await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.ok(Math.abs(after.x - before.x) > 2 || Math.abs(after.y - before.y) > 2, 'WASD changes vehicle position');
  await client.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true}))`);
  const walking = await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.equal(walking.mode, 'walk', 'E exits the vehicle');
  await client.evaluate(`window.__FS26_TEST__.teleport(window.__FS26_TEST__.snapshot().incident.x+18,window.__FS26_TEST__.snapshot().incident.y+18)`);
  await client.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'f',bubbles:true}))`);
  await client.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'f',bubbles:true}))`);
  for (let i = 0; i < 12; i++) await client.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'f',bubbles:true}))`);
  const finished = await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.equal(finished.activeCall, false, 'water stream can extinguish the active fire');
  assert.equal(finished.completed, 1, 'extinguishing completes the incident');
  assert.ok(finished.money > 48500, 'mission reward increases funds');
  assert.ok(finished.reputation > 0, 'mission reward increases reputation');
  assert.ok(await client.evaluate(`localStorage.getItem('fs26-save') !== null`), 'mission completion persists a save');
  console.log(`PASS drive, exit, extinguish, reward and save: €${finished.money}`);

  await client.evaluate(`document.querySelector('#menu-btn').click(); document.querySelector('[data-menu="garage"]').click()`);
  await client.evaluate(`document.querySelector('[data-buy="LF 10"]').click()`);
  assert.equal((await client.evaluate('window.__FS26_TEST__.snapshot()')).money, finished.money - 32500, 'garage purchase deducts the correct price');
  assert.ok(await client.evaluate(`localStorage.getItem('fs26-save') !== null`), 'garage action keeps a saved career');
  await client.evaluate(`document.querySelector('#close-modal').click()`);
  console.log('PASS garage purchase and fleet funds');

  const lateExceptions = client.events.filter(event => event.method === 'Runtime.exceptionThrown');
  if(lateExceptions.length)console.error('runtime exceptions',JSON.stringify(lateExceptions)); assert.equal(lateExceptions.length, 0, 'no browser exception during gameplay');
  console.log(`PASS visual artifact: ${path.join(artifacts, 'fs26-playability.png')}`);
} catch (error) {
  console.error(`FAIL FS26 playability harness: ${error.stack || error}`);
  process.exitCode = 1;
} finally {
  try { client?.ws.close(); } catch {}
  for (const child of [browser, server]) if (child && child.exitCode === null) child.kill();
  if (profile) { await delay(700); try { await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} }
}
