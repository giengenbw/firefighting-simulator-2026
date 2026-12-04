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
  async key(key, down) {
    const upper = key.toUpperCase();
    const code = key === ' ' ? 'Space' : `Key${upper}`;
    const virtualKey = key === ' ' ? 32 : upper.charCodeAt(0);
    return this.send('Input.dispatchKeyEvent', {
      type: down ? 'keyDown' : 'keyUp', key, code,
      windowsVirtualKeyCode: virtualKey, nativeVirtualKeyCode: virtualKey,
      ...(down && key.length === 1 ? { text: key } : {})
    });
  }
  async tap(key) { await this.key(key, true); await this.key(key, false); }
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
  await client.send('Log.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await client.send('Page.navigate', { url: `http://127.0.0.1:${serverPort}/?harness=1&fresh=${Date.now()}` });
  await client.evaluate('new Promise(resolve => { const check = () => window.__FS26_TEST__ ? resolve(true) : setTimeout(check, 50); check(); })');
  await client.evaluate("new Promise((resolve,reject)=>{let n=0;const poll=()=>{const s=window.__FS26_3D__?.snapshot();if(s?.ready)resolve(true);else if(n++>100)reject(new Error('WebGL scene did not become ready: '+window.FS26_3D_ERROR));else setTimeout(poll,100)};poll()})");
  const initial = await client.evaluate(`(() => {
    const c=document.querySelector('#world3d'),gl=c.getContext('webgl2'),s=window.__FS26_3D__.snapshot();
    const colors=new Set(),pixel=new Uint8Array(4);
    for(let y=12;y<c.height;y+=Math.max(1,Math.floor(c.height/28)))for(let x=12;x<c.width;x+=Math.max(1,Math.floor(c.width/36))){gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);colors.add((pixel[0]<<16)|(pixel[1]<<8)|pixel[2])}
    return {...s,width:c.width,height:c.height,sampledColors:colors.size};
  })()`);
  assert.ok(initial.width > 600 && initial.height > 400, 'game canvas has a usable resolution');
  assert.ok(initial.webgl.includes('WebGL 2'), `real WebGL 2 context is active, got ${initial.webgl}`);
  assert.ok(initial.triangles > 30000 && initial.calls > 100, `3D terrain and models rendered (${initial.triangles} triangles, ${initial.calls} draws)`);
  assert.equal(initial.vehicleType, 'HLF 20', 'HLF 20 is the starting 3D vehicle');
  assert.ok(initial.vehicleMeshes > 150, `HLF 20 detail meshes rendered, got ${initial.vehicleMeshes}`);
  assert.deepEqual(initial.vehicleSpecs, { width: 2.6, length: 8, height: 3.3, mass: 12800, power: 320, waterLitres: 1600 }, 'HLF 20 model uses reference vehicle dimensions and specifications');
  assert.ok(initial.buildings >= 14, 'German town and industrial district are in the scene');
  assert.ok(initial.sampledColors > 30, `3D framebuffer has visible detail, got ${initial.sampledColors} colors`);
  console.log(`PASS WebGL 3D scene: ${initial.width}x${initial.height}, ${initial.triangles} triangles, ${initial.calls} draw calls, HLF 20 ${initial.vehicleMeshes} meshes, ${initial.sampledColors} sampled colors`);

  const exceptions = client.events.filter(event => event.method === 'Runtime.exceptionThrown');
  assert.equal(exceptions.length, 0, 'no browser exception during initial scene render');
  await client.evaluate("window.dispatchEvent(new ErrorEvent('error',{message:'simulated 3D load failure',filename:location.href+'scene3d.js'}))");
  await delay(80);
  const fallback = await client.evaluate("({enabled:document.querySelector('#world').style.opacity,colors:(()=>{const c=document.querySelector('#world'),x=c.getContext('2d'),p=new Set();for(let y=10;y<c.height;y+=Math.max(1,Math.floor(c.height/20)))for(let x0=10;x0<c.width;x0+=Math.max(1,Math.floor(c.width/30))){const d=x.getImageData(x0,y,1,1).data;p.add((d[0]<<16)|(d[1]<<8)|d[2])}return p.size})()})");
  assert.equal(fallback.enabled,'1','2D scene fallback becomes visible when a 3D module fails');
  assert.ok(fallback.colors>30,`3D failure fallback renders a detailed scene (${fallback.colors} colors)`);
  await client.evaluate("window.FS26_3D_ACTIVE=true;document.querySelector('#world').style.opacity='0';window.FS26_3D_ERROR=null");
  console.log('PASS visible world fallback after simulated 3D load error');
  await client.evaluate("localStorage.setItem('fs26-save',JSON.stringify({activeCall:true,fire:.7}));window.__FS26_TEST__.reload()");
  const recoveredSave = await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.equal(recoveredSave.activeCall, false, 'legacy save with missing incident data safely returns to standby');
  assert.equal(recoveredSave.incident, null, 'invalid persisted call data is cleared');
  assert.equal(await client.evaluate('document.querySelector("#timer").textContent'), '08:42', 'old save cannot produce a NaN dispatch timer');
  assert.equal(await client.evaluate('window.FS26_3D_ACTIVE'), true, 'recovering a legacy save leaves the 3D world running');
  await client.evaluate("localStorage.removeItem('fs26-save')");
  console.log('PASS recovery from incomplete legacy dispatch save');
  await mkdir(artifacts, { recursive: true });
  const walkBefore = await client.evaluate('window.__FS26_TEST__.snapshot()');
  const sceneBeforeWalk = await client.evaluate('window.__FS26_3D__.snapshot()');
  await client.key('w', true);
  await delay(350);
  await client.key('w', false);
  const walkAfter = await client.evaluate('window.__FS26_TEST__.snapshot()');
  const sceneAfterWalk = await client.evaluate('window.__FS26_3D__.snapshot()');
  assert.equal(walkAfter.started, true, 'W starts play when the title screen is still open');
  assert.equal(await client.evaluate('document.activeElement === document.querySelector("#game")'), true, 'game area receives keyboard focus after start');
  assert.ok(Math.abs(walkAfter.x-walkBefore.x)>2 || Math.abs(walkAfter.y-walkBefore.y)>2, 'real W key input moves the on-foot player');
  assert.equal(sceneAfterWalk.playerVisible, true, 'on-foot firefighter model is visible');
  assert.notDeepEqual(sceneAfterWalk.playerPosition, sceneBeforeWalk.playerPosition, 'visible firefighter model changes position while walking');
  assert.deepEqual(sceneAfterWalk.vehiclePosition, sceneBeforeWalk.vehiclePosition, 'parked HLF stays in place while firefighter walks');
  await delay(150);
  const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path.join(artifacts, 'fs26-playability.png'), Buffer.from(shot.data, 'base64'));
  const angleBefore = walkAfter.angle;
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 900, y: 700 });
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1040, y: 700 });
  const angleAfter = await client.evaluate('window.__FS26_TEST__.snapshot().angle');
  assert.notEqual(angleAfter, angleBefore, 'mouse movement turns the view/map');
  const walkAfterMouse = await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.equal(walkAfterMouse.x, walkAfter.x, 'on-foot mouse look does not translate the firefighter');
  assert.equal(walkAfterMouse.y, walkAfter.y, 'on-foot mouse look does not translate the firefighter');
  const zoomBefore = walkAfterMouse.zoom;
  const cameraBeforeZoom = await client.evaluate('window.__FS26_3D__.snapshot().cameraPosition');
  await client.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 460, deltaY: -120, deltaX: 0 });
  await client.evaluate("document.querySelector('#world').dispatchEvent(new WheelEvent('wheel',{deltaY:-120,bubbles:true,cancelable:true}))");
  const zoomAfter = await client.evaluate('window.__FS26_TEST__.snapshot().zoom');
  assert.ok(zoomAfter > zoomBefore, `mouse wheel zooms the camera in (${zoomBefore} → ${zoomAfter})`);
  await delay(80);
  const cameraZoomed = await client.evaluate('window.__FS26_3D__.snapshot().cameraPosition');
  assert.ok(cameraZoomed.some((value,index)=>Math.abs(value-cameraBeforeZoom[index])>.1), '3D chase camera distance changes after zoom input');
  assert.equal(await client.evaluate('window.__FS26_TEST__.collision(127,228,2)'), true, 'building footprint blocks the player');
  assert.equal(await client.evaluate('window.__FS26_TEST__.collision(127,228,30)'), true, 'building footprint blocks the truck');
  assert.equal(await client.evaluate('window.__FS26_TEST__.collision(-8,230,2)'), false, 'clear station turnout remains traversable');
  await client.evaluate(`window.__FS26_TEST__.teleport(-8,230)`);
  console.log('PASS on-foot WASD and mouse camera control');
  await client.evaluate(`document.querySelector('#call-btn').click()`);
  assert.equal(await client.evaluate(`document.querySelector('#dispatch-title').textContent`), 'EINSATZ LÄUFT', 'alarm button dispatches a call');
  assert.equal((await client.evaluate('window.__FS26_TEST__.snapshot()')).activeCall, true, 'call enters active state');
  await client.evaluate("document.querySelector('#save-btn').click()");
  const persistedCall=await client.evaluate("JSON.parse(localStorage.getItem('fs26-save'))");
  assert.ok(persistedCall.incident&&Number.isFinite(persistedCall.callTime), 'active dispatch saves its incident and countdown');
  await client.evaluate('window.__FS26_TEST__.reload()');
  const restoredCall=await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.equal(restoredCall.activeCall,true,'complete saved dispatch resumes after reload');
  assert.equal(restoredCall.incident.name,persistedCall.incident.name,'restored dispatch preserves the incident report');
  console.log('PASS start and random incident dispatch');

  await client.tap('e');
  assert.equal((await client.evaluate('window.__FS26_TEST__.snapshot()')).mode, 'drive', 'E boards the HLF');
  const before = await client.evaluate('window.__FS26_TEST__.snapshot()');
  const wheelBefore = await client.evaluate('window.__FS26_3D__.snapshot().wheelRotation');
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1180, y: 700 });
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1240, y: 700 });
  const afterMouseInTruck = await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.notEqual(afterMouseInTruck.angle, before.angle, 'mouse movement changes the in-cab view');
  assert.equal(afterMouseInTruck.vehicleAngle, before.vehicleAngle, 'mouse look cannot steer the fire truck');
  assert.equal(afterMouseInTruck.x, before.x, 'mouse look cannot move the fire truck');
  assert.equal(afterMouseInTruck.y, before.y, 'mouse look cannot move the fire truck');
  await client.key('w', true);
  await delay(650);
  await client.key('w', false);
  const after = await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.ok(Math.abs(after.x - before.x) > 2 || Math.abs(after.y - before.y) > 2, 'WASD changes vehicle position');
  assert.ok(after.y < before.y, `W drives forward along truck heading (${before.y} → ${after.y})`);
  const wheelAfter = await client.evaluate('window.__FS26_3D__.snapshot().wheelRotation');
  assert.notEqual(wheelAfter, wheelBefore, 'HLF 20 wheel assemblies rotate while driving');
  const headingBeforeTurn = after.vehicleAngle;
  await client.key('a', true);
  await delay(300);
  const turning = await client.evaluate('window.__FS26_TEST__.snapshot()');
  const frontWheelSteer = await client.evaluate('window.__FS26_3D__.snapshot().frontWheelSteer');
  await client.key('a', false);
  assert.notEqual(turning.vehicleAngle, headingBeforeTurn, 'A/D steers the truck independently of the mouse');
  assert.notEqual(frontWheelSteer, 0, 'front wheels visibly steer with A/D');
  const beforeReverse=await client.evaluate('window.__FS26_TEST__.snapshot()');
  await client.key('s',true); await delay(1450); await client.key('s',false);
  const afterReverse=await client.evaluate('window.__FS26_TEST__.snapshot()');
  const reverseDot=(afterReverse.x-beforeReverse.x)*-Math.sin(beforeReverse.vehicleAngle)+(afterReverse.y-beforeReverse.y)*Math.cos(beforeReverse.vehicleAngle);
  assert.ok(reverseDot>0,`S moves backward against the current heading (${reverseDot.toFixed(2)})`);
  await client.tap('e');
  const walking = await client.evaluate('window.__FS26_TEST__.snapshot()');
  assert.equal(walking.mode, 'walk', 'E exits the vehicle');
  await client.evaluate(`window.__FS26_TEST__.teleport(window.__FS26_TEST__.snapshot().incident.x+18,window.__FS26_TEST__.snapshot().incident.y+18)`);
  await client.tap('f');
  await client.tap('f');
  for (let i = 0; i < 12; i++) await client.tap('f');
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
  await client.evaluate(`document.querySelector('#fleet-mode').click()`);
  const freeFleet = await client.evaluate(`({snapshot:window.__FS26_TEST__.snapshot(),buyButtons:document.querySelectorAll('[data-buy]').length,selectButtons:document.querySelectorAll('[data-select]').length})`);
  assert.equal(freeFleet.snapshot.allVehiclesMode, true, 'free fleet mode can be enabled');
  assert.equal(freeFleet.buyButtons, 0, 'all vehicles are free in free fleet mode');
  assert.equal(freeFleet.selectButtons, 6, 'every vehicle can be selected in free fleet mode');
  await client.evaluate(`document.querySelector('[data-select="TLF 3000"]').click()`);
  assert.equal((await client.evaluate('window.__FS26_TEST__.snapshot()')).selectedVehicle, 'TLF 3000', 'free vehicle selection updates the active vehicle');
  assert.ok(await client.evaluate(`localStorage.getItem('fs26-save') !== null`), 'garage action keeps a saved career');
  await client.evaluate(`document.querySelector('#close-modal').click()`);
  console.log('PASS garage purchase, all-vehicle free mode and fleet selection');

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
