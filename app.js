import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FilesetResolver, FaceLandmarker } from './lib/mediapipe/vision_bundle.mjs';
import { CATALOG, STYLE_NAMES, buildFrame, frameWidth } from './frames.js';
import { SHAPES, classify, recommend, LLM } from './reco.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rub = (n) => n.toLocaleString('ru-RU') + ' ₽';

const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const IRIS_MM = 11.7;

const ui = {
  stage: $('#stage'), view: $('#view'), video: $('#video'), photo: $('#photo'), gl: $('#gl'), mesh: $('#mesh'),
  status: $('#status'), empty: $('#empty'), strip: $('#strip'), file: $('#file'),
};
const state = {
  mode: null, // 'camera' | 'photo'
  srcW: 1280, srcH: 720,
  frameId: 'a40922',
  showMesh: false,
  scanUntil: 0,
  samples: [],
  profile: null,
  reco: null,
  lastVideoTime: -1,
  faceSeen: false,
};

// ---------- 3D сцена ----------
const renderer = new THREE.WebGLRenderer({ canvas: ui.gl, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(0.3, 1, 1);
scene.add(sun, new THREE.AmbientLight(0xffffff, 0.35));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20000);
cam.position.z = 8000;

const rig = new THREE.Group(); // поза головы, единицы — мм
scene.add(rig);
const occluder = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshBasicMaterial({ colorWrite: false }));
occluder.renderOrder = 0;
rig.add(occluder);
const occFace = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), occluder.material);
occFace.renderOrder = 0;
rig.add(occFace);
const frames = {};
let current = null;
function setFrame(id) {
  state.frameId = id;
  if (current) rig.remove(current);
  frames[id] ??= buildFrame(CATALOG.find((f) => f.id === id));
  current = frames[id];
  rig.add(current);
  document.querySelectorAll('[data-try]').forEach((b) => b.classList.toggle('on', b.dataset.try === id));
  const f = CATALOG.find((x) => x.id === id);
  $('#cur').innerHTML = `<b>${esc(f.name)}</b> · ${esc(STYLE_NAMES[f.style])} · ${frameWidth(f)} мм · ${rub(f.price)}`;
  if (state.mode === 'photo') draw();
}

// ---------- размеры сцены ----------
function layout() {
  const box = ui.stage.getBoundingClientRect();
  const maxH = Math.min(innerHeight * 0.68, 720);
  const ar = state.srcW / state.srcH;
  let w = box.width, h = w / ar;
  if (h > maxH) { h = maxH; w = h * ar; }
  ui.view.style.width = w + 'px';
  ui.view.style.height = h + 'px';
  renderer.setSize(w, h, false);
  ui.gl.style.width = ui.mesh.style.width = w + 'px';
  ui.gl.style.height = ui.mesh.style.height = h + 'px';
  ui.mesh.width = w * devicePixelRatio; ui.mesh.height = h * devicePixelRatio;
  cam.left = -state.srcW / 2; cam.right = state.srcW / 2; cam.top = state.srcH / 2; cam.bottom = -state.srcH / 2;
  cam.updateProjectionMatrix();
}
new ResizeObserver(() => { if (state.mode) { layout(); if (state.mode === 'photo') draw(); } }).observe(ui.stage);

// ---------- ИИ-модель ----------
let landmarker = null;
let runMode = null;
const ready = (async () => {
  setStatus('Загружаем ИИ-модель…', true);
  const resp = await fetch('./models/face_landmarker.bin');
  const total = +resp.headers.get('content-length') || 3758596;
  const reader = resp.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    setStatus(`Загружаем ИИ-модель… ${Math.min(99, Math.round((got / total) * 100))}%`, true);
  }
  const buf = new Uint8Array(got);
  let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  setStatus('Запускаем нейросеть…', true);
  const fileset = await FilesetResolver.forVisionTasks(new URL('./lib/mediapipe/wasm', location.href).href.replace(/\/$/, ''));
  const opts = (delegate) => ({
    baseOptions: { modelAssetBuffer: buf, delegate },
    runningMode: 'VIDEO', numFaces: 1,
    outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false,
  });
  try { landmarker = await FaceLandmarker.createFromOptions(fileset, opts('GPU')); }
  catch { landmarker = await FaceLandmarker.createFromOptions(fileset, opts('CPU')); }
  runMode = 'VIDEO';
  setStatus('');
  document.body.classList.add('ai-ready');
})().catch((e) => { console.error(e); setStatus('Не удалось загрузить ИИ-модель. Обновите страницу.'); throw e; });

async function useMode(m) {
  if (runMode !== m) { await landmarker.setOptions({ runningMode: m }); runMode = m; }
}

function setStatus(t, busy) {
  ui.status.textContent = t;
  ui.status.hidden = !t;
  ui.status.classList.toggle('busy', !!busy);
}

// ---------- геометрия лица ----------
function toPx(lm) {
  return lm.map((p) => new THREE.Vector3((p.x - 0.5) * state.srcW, -(p.y - 0.5) * state.srcH, -p.z * state.srcW));
}
const D = (P, a, b) => P[a].distanceTo(P[b]);

function measure(P) {
  const iris = (D(P, 469, 471) + D(P, 474, 476) + D(P, 470, 472) + D(P, 475, 477)) / 4;
  const mmPerPx = IRIS_MM / iris;
  const width = D(P, 234, 454), height = D(P, 10, 152);
  return {
    pxPerMm: 1 / mmPerPx,
    width: width * mmPerPx, height: height * mmPerPx, ratio: height / width,
    jaw: D(P, 172, 397) * mmPerPx, forehead: D(P, 54, 284) * mmPerPx, chin: D(P, 176, 400) * mmPerPx,
    pd: D(P, 468, 473) * mmPerPx,
  };
}

const tmp = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion() };
const pose = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), s: 0, init: false };

function updatePose(P, m, smooth) {
  const x = tmp.x.subVectors(P[263], P[33]).normalize();
  const up = tmp.y.subVectors(P[10], P[152]);
  const y = up.addScaledVector(x, -up.dot(x)).normalize();
  const z = tmp.z.crossVectors(x, y).normalize();
  tmp.m.makeBasis(x, y, z);
  tmp.q.setFromRotationMatrix(tmp.m);
  const f = CATALOG.find((c) => c.id === state.frameId);
  const s = m.pxPerMm;
  const mid = new THREE.Vector3().addVectors(P[468], P[473]).multiplyScalar(0.5);
  // оправа сидит ~12 мм перед глазами, центр линзы чуть ниже зрачка
  const pos = mid.clone().addScaledVector(z, 12 * s).addScaledVector(y, -f.lens[1] * 0.07 * s);
  if (!smooth || !pose.init) { pose.pos.copy(pos); pose.q.copy(tmp.q); pose.s = s; pose.init = true; }
  else { pose.pos.lerp(pos, 0.55); pose.q.slerp(tmp.q, 0.5); pose.s += (s - pose.s) * 0.12; }
  rig.position.copy(pose.pos);
  rig.quaternion.copy(pose.q);
  rig.scale.setScalar(pose.s);
  const hw = state.profile ? state.profile.mm.width : m.width;
  occluder.scale.set(hw / 2 + 5, 115, 100);
  occluder.position.set(0, 10, -12 - 100);
  // плоская «маска» лица спереди: прячет заушники, которые уходят за щёки и виски
  occFace.scale.set(hw / 2 - 3, 90, 30);
  occFace.position.set(0, -5, -40);
}

function drawMesh(lm, alpha) {
  const g = ui.mesh.getContext('2d');
  const W = ui.mesh.width, H = ui.mesh.height;
  g.clearRect(0, 0, W, H);
  if (!lm || alpha <= 0) return;
  g.globalAlpha = alpha;
  g.fillStyle = '#7ff0ff';
  const r = Math.max(1, W / 500);
  for (let i = 0; i < 468; i += 2) { const p = lm[i]; g.fillRect(p.x * W - r / 2, p.y * H - r / 2, r, r); }
  g.strokeStyle = '#ff5b45'; g.lineWidth = r * 1.6;
  g.beginPath();
  FACE_OVAL.forEach((i, k) => { const p = lm[i]; k ? g.lineTo(p.x * W, p.y * H) : g.moveTo(p.x * W, p.y * H); });
  g.closePath(); g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = r;
  for (const [a, b] of [[234, 454], [10, 152], [172, 397], [54, 284], [468, 473]]) {
    g.beginPath(); g.moveTo(lm[a].x * W, lm[a].y * H); g.lineTo(lm[b].x * W, lm[b].y * H); g.stroke();
  }
  g.globalAlpha = 1;
}

function draw() { renderer.render(scene, cam); }

// ---------- профиль лица ----------
function addSample(m) {
  state.samples.push(m);
  if (state.samples.length > 40) state.samples.shift();
}
function median(arr) { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; }
function buildProfile() {
  const keys = ['width', 'height', 'ratio', 'jaw', 'forehead', 'chin', 'pd'];
  const mm = Object.fromEntries(keys.map((k) => [k, median(state.samples.map((s) => s[k]))]));
  const c = classify(mm);
  return { ...c, mm, ratio: mm.ratio };
}

function renderProfile() {
  const p = state.profile;
  const panel = $('#analysis');
  if (!p) return;
  const sh = SHAPES[p.shape];
  const bars = Object.entries(p.probs).sort((a, b) => b[1] - a[1]).map(([k, v]) =>
    `<div class="bar${k === p.shape ? ' top' : ''}"><span>${SHAPES[k].name}</span><i style="--v:${(v * 100).toFixed(0)}%"></i><b>${Math.round(v * 100)}%</b></div>`).join('');
  const mm = p.mm;
  const rows = [
    ['Межзрачковое расстояние (PD)', `${mm.pd.toFixed(1)} мм`],
    ['Ширина лица', `${Math.round(mm.width)} мм`],
    ['Ширина лба', `${Math.round(mm.forehead)} мм`],
    ['Ширина челюсти', `${Math.round(mm.jaw)} мм`],
    ['Высота / ширина', mm.ratio.toFixed(2)],
    ['Подходящая ширина оправы', `${Math.round(mm.width - 4)}–${Math.round(mm.width + 4)} мм`],
  ].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  panel.innerHTML = `
    <p class="kicker">Форма лица</p>
    <h2>${sh.name}</h2>
    <p class="muted">${sh.about}</p>
    <div class="bars">${bars}</div>
    <table class="meas">${rows}</table>
    <p class="fine">Оценка по ${state.mode === 'camera' ? state.samples.length + ' кадрам' : 'фото'}, погрешность ±2–3 мм. Для рецепта PD измеряет оптометрист.</p>
    ${state.mode === 'camera' ? '<button class="ghost" id="rescan">Пересканировать</button>' : ''}`;
  $('#rescan')?.addEventListener('click', startScan);
}

async function renderReco() {
  const p = state.profile;
  if (!p) return;
  const r = recommend(p);
  state.reco = r;
  const scoreOf = Object.fromEntries(r.all.map((x) => [x.f.id, x.score]));
  document.querySelectorAll('[data-score]').forEach((el) => { el.textContent = scoreOf[el.dataset.score] + '%'; el.hidden = false; });
  const cols = await Promise.all(r.tiers.map(async (t) => {
    const cards = await Promise.all(t.items.map(async (x) => {
      const why = await LLM.explain(x.f, p, x.why);
      return `<article class="card">
        <img src="${thumbs[x.f.id]}" alt="Оправа ${esc(x.f.name)}">
        <div class="ch"><h4>${esc(x.f.name)}</h4><span class="score" style="--v:${x.score}"><b>${x.score}</b>%</span></div>
        <p class="meta">${esc(STYLE_NAMES[x.f.style])} · ${x.f.mat === 'metal' ? 'металл' : 'ацетат'} · ${x.fw} мм</p>
        <p class="why">${esc(why)}</p>
        <div class="cf"><b>${rub(x.f.price)}</b><button data-try="${x.f.id}">Примерить</button></div>
      </article>`;
    }));
    return `<div class="tier"><h3>${t.name} <small>${t.range}</small></h3>${cards.join('')}</div>`;
  }));
  $('#tiers').innerHTML = cols.join('');
  $('#recs').classList.add('has');
  $('#recsLead').textContent = `${SHAPES[p.shape].name} лицо, ширина ≈${Math.round(p.mm.width)} мм. Лучшие варианты в каждом ценовом сегменте, с оценкой совпадения.`;
  document.querySelectorAll('#tiers [data-try]').forEach((b) => b.classList.toggle('on', b.dataset.try === state.frameId));
  // в полоске оправ сортируем по оценке
  const order = r.all.map((x) => x.f.id);
  [...ui.strip.children].sort((a, b) => order.indexOf(a.dataset.try) - order.indexOf(b.dataset.try)).forEach((el) => ui.strip.appendChild(el));
  ui.strip.scrollLeft = 0;
}

function startScan() {
  state.samples = [];
  state.profile = null;
  state.scanUntil = performance.now() + 2200;
  $('#analysis').innerHTML = '<p class="kicker">Анализ</p><h2>Сканируем лицо…</h2><p class="muted">Смотрите прямо в камеру пару секунд.</p><div class="scanbar"><i></i></div>';
}

// ---------- камера ----------
async function startCamera() {
  stopCamera();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('nomedia');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    ui.video.srcObject = stream;
    await ui.video.play();
  } catch (e) {
    console.warn(e);
    showEmpty('Камера недоступна в этом окне. Загрузите фото: всё остальное работает так же. Чтобы примерять в реальном времени, откройте демо по прямой ссылке и разрешите доступ к камере.');
    return;
  }
  await ready;
  await useMode('VIDEO');
  state.mode = 'camera';
  state.srcW = ui.video.videoWidth; state.srcH = ui.video.videoHeight;
  ui.view.classList.add('mirror', 'live');
  ui.view.classList.remove('still');
  ui.empty.hidden = true;
  layout();
  startScan();
  requestAnimationFrame(loop);
}
function stopCamera() {
  const s = ui.video.srcObject;
  if (s) { s.getTracks().forEach((t) => t.stop()); ui.video.srcObject = null; }
}

function loop() {
  if (state.mode !== 'camera') return;
  const v = ui.video;
  if (v.readyState >= 2 && v.currentTime !== state.lastVideoTime) {
    state.lastVideoTime = v.currentTime;
    if (v.videoWidth !== state.srcW) { state.srcW = v.videoWidth; state.srcH = v.videoHeight; layout(); }
    const res = landmarker.detectForVideo(v, performance.now());
    const lm = res.faceLandmarks?.[0];
    if (lm) {
      const P = toPx(lm);
      const m = measure(P);
      const now = performance.now();
      if (!state.profile) {
        // в выборку берём только кадры, где голова смотрит прямо
        const yaw = Math.abs(D(P, 1, 234) - D(P, 1, 454)) / m.width * (1 / m.pxPerMm);
        if (yaw < 0.12) addSample(m);
        if (now > state.scanUntil && state.samples.length >= 12) {
          state.profile = buildProfile();
          renderProfile();
          renderReco();
        }
      }
      updatePose(P, m, true);
      rig.visible = true;
      const scanning = !state.profile;
      drawMesh(lm, state.showMesh ? 0.8 : scanning ? 0.75 : 0);
      setStatus('');
    } else {
      rig.visible = false;
      drawMesh(null, 0);
      setStatus('Лицо не найдено: повернитесь к камере');
    }
    draw();
  }
  requestAnimationFrame(loop);
}

// ---------- фото ----------
async function loadPhoto(file) {
  if (!file) return;
  stopCamera();
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try { await img.decode(); } catch { showEmpty('Не удалось открыть файл. Попробуйте JPG или PNG.'); return; }
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const cv = ui.photo;
  cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  URL.revokeObjectURL(url);
  state.mode = 'photo';
  state.srcW = cv.width; state.srcH = cv.height;
  ui.view.classList.remove('mirror', 'live');
  ui.view.classList.add('still');
  ui.empty.hidden = true;
  layout();
  setStatus('Анализируем фото…', true);
  await ready;
  await useMode('IMAGE');
  let lm = landmarker.detect(cv).faceLandmarks?.[0];
  if (lm) {
    // кадрируем по лицу, чтобы оправу было хорошо видно
    const xs = lm.map((p) => p.x * cv.width), ys = lm.map((p) => p.y * cv.height);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const fw = x1 - x0, cxF = (x0 + x1) / 2, cyF = (y0 + y1) / 2 - (y1 - y0) * 0.05;
    const cw = Math.min(cv.width, fw * 2.3), ch = Math.min(cv.height, cw * 1.2);
    const sx = Math.max(0, Math.min(cv.width - cw, cxF - cw / 2)), sy = Math.max(0, Math.min(cv.height - ch, cyF - ch / 2));
    if (cw < cv.width * 0.85 || ch < cv.height * 0.85) {
      const kk = Math.min(1.5, 1100 / Math.max(cw, ch));
      const src = document.createElement('canvas');
      src.width = cv.width; src.height = cv.height; src.getContext('2d').drawImage(cv, 0, 0);
      cv.width = Math.round(cw * kk); cv.height = Math.round(ch * kk);
      cv.getContext('2d').drawImage(src, sx, sy, cw, ch, 0, 0, cv.width, cv.height);
      state.srcW = cv.width; state.srcH = cv.height;
      layout();
      lm = landmarker.detect(cv).faceLandmarks?.[0];
    }
  }
  if (!lm) { rig.visible = false; draw(); drawMesh(null, 0); setStatus('Лицо не найдено. Нужно фото анфас, лицо целиком и без очков.'); return; }
  setStatus('');
  const P = toPx(lm);
  const m = measure(P);
  state.samples = [m];
  state.profile = buildProfile();
  state.lastLm = lm;
  updatePose(P, m, false);
  rig.visible = true;
  // короткая анимация «сканирования»
  const t0 = performance.now();
  const anim = () => {
    const t = (performance.now() - t0) / 1400;
    drawMesh(lm, state.showMesh ? 0.8 : Math.max(0, 0.8 * (1 - t)));
    if (t < 1) requestAnimationFrame(anim);
  };
  anim();
  draw();
  renderProfile();
  renderReco();
}

function showEmpty(msg) {
  ui.empty.hidden = false;
  $('#emptyMsg').textContent = msg;
}

// ---------- снимок ----------
function snapshot() {
  if (!state.mode) return;
  draw();
  const c = document.createElement('canvas');
  c.width = state.srcW; c.height = state.srcH;
  const g = c.getContext('2d');
  if (state.mode === 'camera') { g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(ui.video, 0, 0, c.width, c.height); g.drawImage(ui.gl, 0, 0, c.width, c.height); }
  else { g.drawImage(ui.photo, 0, 0); g.drawImage(ui.gl, 0, 0, c.width, c.height); }
  $('#shotImg').src = c.toDataURL('image/jpeg', 0.9);
  $('#shot').hidden = false;
}

// ---------- превью оправ ----------
const thumbs = {};
function makeThumbs() {
  const tr = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  tr.setSize(360, 180, false);
  tr.outputColorSpace = THREE.SRGBColorSpace;
  tr.toneMapping = THREE.ACESFilmicToneMapping;
  const sc = new THREE.Scene();
  sc.environment = new THREE.PMREMGenerator(tr).fromScene(new RoomEnvironment(), 0.04).texture;
  const l = new THREE.DirectionalLight(0xffffff, 1.4); l.position.set(0.4, 1, 1);
  sc.add(l, new THREE.AmbientLight(0xffffff, 0.4));
  const pc = new THREE.PerspectiveCamera(22, 2, 1, 2000);
  for (const f of CATALOG) {
    const g = buildFrame(f);
    g.rotation.set(0.12, -0.42, 0);
    sc.add(g);
    const wd = g.userData.width;
    pc.position.set(0, 4, wd * 2.75);
    pc.lookAt(0, 0, -20);
    tr.render(sc, pc);
    thumbs[f.id] = tr.domElement.toDataURL('image/png');
    sc.remove(g);
  }
  tr.dispose();
  ui.strip.innerHTML = CATALOG.map((f) => `<button class="chip" data-try="${f.id}" aria-label="${esc(f.name)}">
    <img src="${thumbs[f.id]}" alt=""><span>${esc(f.name)}</span><small>${rub(f.price)}</small><em data-score="${f.id}" hidden></em></button>`).join('');
}

// ---------- события ----------
makeThumbs();
setFrame(state.frameId);
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-try]');
  if (t) {
    setFrame(t.dataset.try);
    if (t.closest('#tiers')) ui.stage.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  }
});
$('#btnCam').addEventListener('click', startCamera);
$('#btnCam2').addEventListener('click', startCamera);
$('#btnPhoto').addEventListener('click', () => ui.file.click());
$('#btnPhoto2').addEventListener('click', () => ui.file.click());
ui.file.addEventListener('change', () => { loadPhoto(ui.file.files[0]); ui.file.value = ''; });
$('#btnMesh').addEventListener('click', (e) => {
  state.showMesh = !state.showMesh;
  e.currentTarget.setAttribute('aria-pressed', state.showMesh);
  if (state.mode === 'photo') drawMesh(state.showMesh ? state.lastLm : null, 0.8);
});
$('#btnShot').addEventListener('click', snapshot);
$('#shotClose').addEventListener('click', () => { $('#shot').hidden = true; });
ui.stage.addEventListener('dragover', (e) => e.preventDefault());
ui.stage.addEventListener('drop', (e) => { e.preventDefault(); loadPhoto(e.dataTransfer.files[0]); });
addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea')) return;
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const ids = [...ui.strip.children].map((c) => c.dataset.try);
  const i = ids.indexOf(state.frameId);
  const n = ids[(i + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length];
  setFrame(n);
  ui.strip.querySelector(`[data-try="${n}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
});
window.__demo = { state, loadPhoto };
