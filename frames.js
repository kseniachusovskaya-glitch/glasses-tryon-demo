// Процедурные 3D-оправы. Все размеры в миллиметрах.
// Начало координат — середина между центрами линз; ось Z смотрит от лица к камере.
import * as THREE from 'three';

// Каталог демо-магазина «Ясно». Модели, названия и цены условные.
// lens: [ширина линзы A, высота B], bridge: ширина переносицы DBL (мм)
export const CATALOG = [
  { id: 'orbita', name: 'Орбита', style: 'round', mat: 'metal', color: 'silver', lens: [47, 44], bridge: 20, price: 4900, tags: ['лёгкая', 'металл'] },
  { id: 'kvadra', name: 'Квадра', style: 'rect', mat: 'acetate', color: 'black', lens: [53, 36], bridge: 18, price: 5900, tags: ['классика', 'ацетат'] },
  { id: 'kaplya', name: 'Капля', style: 'oval', mat: 'acetate', color: 'crystal', lens: [51, 38], bridge: 18, price: 5600, tags: ['прозрачная', 'минимализм'] },
  { id: 'iris', name: 'Ирис', style: 'cat', mat: 'acetate', color: 'rose', lens: [51, 40], bridge: 17, price: 4500, tags: ['кошачий глаз', 'ацетат'] },
  { id: 'kampus', name: 'Кампус', style: 'brow', mat: 'acetate', color: 'black', lens: [50, 41], bridge: 19, price: 5400, tags: ['броулайн', 'ретро'] },

  { id: 'vega', name: 'Вега', style: 'wayf', mat: 'acetate', color: 'black', lens: [52, 41], bridge: 19, price: 7900, tags: ['трапеция', 'универсальная'] },
  { id: 'luna', name: 'Луна', style: 'round', mat: 'acetate', color: 'tortoise', lens: [48, 45], bridge: 21, price: 9800, tags: ['черепаховый', 'ретро'] },
  { id: 'pilot', name: 'Пилот', style: 'avi', mat: 'metal', color: 'gold', lens: [56, 48], bridge: 16, price: 8700, tags: ['авиатор', 'металл'] },
  { id: 'grafit', name: 'Графит', style: 'rect', mat: 'metal', color: 'gunmetal', lens: [54, 35], bridge: 18, price: 11400, tags: ['деловая', 'металл'] },
  { id: 'mia', name: 'Мия', style: 'cat', mat: 'acetate', color: 'burgundy', lens: [52, 41], bridge: 17, price: 12600, tags: ['кошачий глаз', 'акцент'] },
  { id: 'professor', name: 'Профессор', style: 'brow', mat: 'acetate', color: 'tortoise', lens: [51, 42], bridge: 20, price: 12900, tags: ['броулайн', 'черепаховый'] },

  { id: 'atlas', name: 'Атлас Ti', style: 'round', mat: 'metal', color: 'gold', lens: [49, 46], bridge: 21, price: 18500, tags: ['титан', 'ультралёгкая'] },
  { id: 'vega-x', name: 'Вега X', style: 'wayf', mat: 'acetate', color: 'tortoise', lens: [54, 43], bridge: 19, price: 16900, tags: ['итальянский ацетат', 'трапеция'] },
  { id: 'pilot-ti', name: 'Пилот Ti', style: 'avi', mat: 'metal', color: 'silver', lens: [58, 50], bridge: 16, price: 21000, tags: ['титан', 'авиатор'] },
  { id: 'nord', name: 'Норд', style: 'oval', mat: 'acetate', color: 'navy', lens: [53, 40], bridge: 19, price: 14800, tags: ['оверсайз', 'ацетат'] },
  { id: 'a40922', name: 'Арт. 40922', style: 'round', shape: 'panto', build: 'semirim', mat: 'metal', color: 'gold', lens: [52, 44], bridge: 17, temple: 140, price: 21000, real: true, tags: ['полуободковая', 'модель из каталога'] },
  { id: 'mia-lux', name: 'Мия Люкс', style: 'cat', mat: 'acetate', color: 'black', lens: [54, 43], bridge: 17, price: 19500, tags: ['ручная полировка', 'кошачий глаз'] },
];

export const STYLE_NAMES = {
  round: 'круглая', oval: 'овальная', rect: 'прямоугольная', wayf: 'трапеция',
  avi: 'авиатор', cat: 'кошачий глаз', brow: 'броулайн',
};

// Ширина оправы по фронту (мм): 2 линзы + переносица + ободок и заушники
export function frameWidth(f) {
  const rim = f.mat === 'metal' ? 3 : 9;
  return Math.round(f.lens[0] * 2 + f.bridge + rim * 2);
}

// ---------- материалы ----------
function tortoiseTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#7a3e12';
  g.fillRect(0, 0, 256, 256);
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cols = ['#2a1206', '#3b1a08', '#c07a2c', '#9a5a1c', '#1c0c04', '#d9963d'];
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 4 + rnd() * 22;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const col = cols[Math.floor(rnd() * cols.length)];
    grad.addColorStop(0, col + 'ee');
    grad.addColorStop(1, col + '00');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, r * 1.6, r, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 45, 1 / 45);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let _tort;
export function makeMaterials(kind, color) {
  const metalCols = { silver: 0xd8dade, gold: 0xd9b26a, gunmetal: 0x5a5e66 };
  const acetCols = { black: 0x141416, burgundy: 0x6d1626, navy: 0x1b2a55, rose: 0xe9a3a8 };
  const lens = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.14,
    envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide,
  });
  const pad = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.45 });
  const metal = (c) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.22, envMapIntensity: 1.3 });
  let frame;
  if (kind === 'metal') {
    frame = metal(metalCols[color] ?? metalCols.silver);
  } else if (color === 'tortoise') {
    _tort ??= tortoiseTexture();
    frame = new THREE.MeshPhysicalMaterial({ map: _tort, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 });
  } else if (color === 'crystal') {
    frame = new THREE.MeshPhysicalMaterial({ color: 0x8d99a3, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.72 });
  } else {
    frame = new THREE.MeshPhysicalMaterial({ color: acetCols[color] ?? acetCols.black, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  }
  return { frame, lens, pad, hinge: metal(metalCols.silver), gold: metal(metalCols.gold) };
}

// ---------- контур линзы ----------
// Контур правой (по картинке) линзы, центр в 0,0; +x — наружу (к виску). Против часовой стрелки.
function outline(style, w, h, n = 120) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    const se = (e) => [Math.sign(c) * Math.abs(c) ** (2 / e) * w / 2, Math.sign(s) * Math.abs(s) ** (2 / e) * h / 2];
    let x, y;
    const ox = (v) => Math.max(0, v / (w / 2)); // 0..1 к внешнему краю
    switch (style) {
      case 'round': [x, y] = se(2.05); break;
      case 'oval': [x, y] = se(2.4); break;
      case 'rect': [x, y] = se(5.5); break;
      case 'wayf':
        [x, y] = se(4.2);
        x *= 1 - 0.15 * (0.5 - y / h);
        if (y > 0) y += 0.1 * h * ox(x) ** 2;
        break;
      case 'avi':
        [x, y] = se(2.3);
        if (y > 0) y *= 0.82;
        else y *= 1 + 0.32 * Math.max(0, -x / (w / 2) + 0.35);
        break;
      case 'cat':
        [x, y] = se(2.7);
        if (y > 0) { y += 0.3 * h * ox(x) ** 1.4 * (0.4 + 0.6 * s); x *= 1 + 0.08 * (y / h); }
        else x *= 1 - 0.08 * (-y / h);
        break;
      case 'brow':
        [x, y] = se(3.2);
        x *= 1 - 0.12 * (0.5 - y / h);
        break;
      case 'panto':
        if (s > 0) { [x, y] = se(3.4); y *= 0.88; y += 0.05 * h * ox(x) ** 3; }
        else [x, y] = se(2.1);
        if (s <= 0) x *= 1 - 0.05 * (-y / h);
        break;
      default: [x, y] = se(2);
    }
    pts.push(new THREE.Vector2(x, y));
  }
  return pts;
}

function offset(pts, thick) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const d = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    const nrm = new THREE.Vector2(d.y, -d.x); // наружу для CCW
    return p.clone().addScaledVector(nrm, thick(p));
  });
}

const shift = (pts, dx, mirror) => {
  const r = pts.map((p) => new THREE.Vector2(mirror ? -p.x - dx : p.x + dx, p.y));
  return mirror ? r.reverse() : r;
};

function extrudeRing(outer, inner, depth) {
  const sh = new THREE.Shape(outer);
  sh.holes.push(new THREE.Path(inner));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

function tube(points, r, closed = false, seg = 64) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  return new THREE.TubeGeometry(curve, seg, r, 10, closed);
}

const v3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// ---------- сборка оправы ----------
export function buildFrame(f) {
  if (f.build === 'semirim') return buildSemiRim(f);
  const [w, h] = f.lens;
  const b = f.bridge;
  const cx = b / 2 + w / 2;
  const metal = f.mat === 'metal';
  const m = makeMaterials(f.mat, f.color);
  const root = new THREE.Group();
  const front = new THREE.Group();
  root.add(front);

  const base = outline(f.style, w, h);
  const topBoost = { wayf: 2.2, cat: 2.6, brow: 0, rect: 0.6 }[f.style] ?? 0;
  const thick = (p) => 4.2 + topBoost * Math.max(0, p.y / (h / 2));
  let outerX = 0;

  for (const mirror of [false, true]) {
    const inner = shift(base, cx, mirror);
    // линза
    const lensShape = new THREE.Shape(shift(offset(base, () => 0.8), cx, mirror));
    const lens = new THREE.Mesh(new THREE.ShapeGeometry(lensShape), m.lens);
    lens.position.z = -0.4;
    lens.renderOrder = 3;
    front.add(lens);

    if (metal || f.style === 'brow') {
      const ring = tube(inner.map((p) => v3(p.x, p.y, 0)), metal ? 0.95 : 0.7, true, 160);
      front.add(new THREE.Mesh(ring, metal ? m.frame : m.gold));
    }
    if (!metal) {
      if (f.style === 'brow') {
        // верхняя «бровь» из ацетата
        const top = base.filter((p) => p.y > h * 0.06);
        top.sort((p, q) => Math.atan2(p.y, p.x) - Math.atan2(q.y, q.x));
        const outer = top.map((p) => p.clone().addScaledVector(p.clone().normalize(), 5.5 * Math.min(1, (p.y / (h / 2)) * 1.6)));
        const poly = [...outer, ...top.slice().reverse()];
        const sh = new THREE.Shape(shift(poly, cx, mirror));
        const g = new THREE.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.5, bevelSegments: 2 });
        g.translate(0, 0, -2);
        front.add(new THREE.Mesh(g, m.frame));
      } else {
        const outer = shift(offset(base, thick), cx, mirror);
        front.add(new THREE.Mesh(extrudeRing(outer, inner, 4.6), m.frame));
      }
    }
    const xs = shift(offset(base, metal ? () => 1 : thick), cx, mirror).map((p) => Math.abs(p.x));
    outerX = Math.max(outerX, ...xs);
  }

  // переносица
  const yB = h * (metal ? 0.18 : 0.26);
  if (metal || f.style === 'brow') {
    const g = tube([v3(-b / 2 - 1.5, yB, 0), v3(0, yB + 3.5, 1.2), v3(b / 2 + 1.5, yB, 0)], metal ? 1.0 : 0.8, false, 32);
    front.add(new THREE.Mesh(g, metal ? m.frame : m.gold));
    if (f.style === 'avi') {
      const yT = h * 0.41 + 1;
      const g2 = tube([v3(-b / 2 - w * 0.35, yT, 0), v3(0, yT + 0.6, 0.8), v3(b / 2 + w * 0.35, yT, 0)], 0.9, false, 48);
      front.add(new THREE.Mesh(g2, m.frame));
    }
  } else {
    const sh = new THREE.Shape();
    const x0 = b / 2 + 3;
    sh.moveTo(-x0, yB + 5.5);
    sh.lineTo(x0, yB + 5.5);
    sh.lineTo(x0, yB - 2);
    sh.quadraticCurveTo(0, yB + 2.5, -x0, yB - 2);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 4.6, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 2 });
    g.translate(0, 0, -2.3);
    front.add(new THREE.Mesh(g, m.frame));
  }

  // носоупоры у металлических и броулайн
  if (metal || f.style === 'brow') {
    for (const s of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), m.pad);
      pad.scale.set(2.6, 5.2, 1.1);
      pad.position.set(s * (b / 2 - 0.5), -h * 0.12, -7);
      pad.rotation.set(0, s * 0.7, s * 0.25);
      front.add(pad);
      const arm = tube([v3(s * (b / 2 + 1), yB - 1, 0), v3(s * (b / 2 + 1.5), -h * 0.02, -3.5), v3(s * (b / 2 - 0.2), -h * 0.1, -6.4)], 0.45, false, 16);
      front.add(new THREE.Mesh(arm, m.frame.metalness ? m.frame : m.gold));
    }
  }

  // заушники и шарниры
  const yH = h * (f.style === 'cat' ? 0.34 : 0.24);
  const xe = outerX - (metal ? 0.5 : 2.2);
  const temMat = metal ? m.frame : m.frame;
  for (const s of [-1, 1]) {
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(metal ? 2.2 : 4.2, metal ? 2.6 : 5.6, 9), metal ? m.frame : m.frame);
    hinge.position.set(s * (xe + (metal ? 0.6 : 0)), yH, -5);
    front.add(hinge);
    const pts = [v3(s * xe, yH, -8), v3(s * (xe + 2), yH, -40), v3(s * (xe + 3.5), yH - 1.5, -92), v3(s * (xe + 3), yH - 11, -110), v3(s * (xe + 1.5), yH - 24, -117)];
    root.add(new THREE.Mesh(tube(pts, metal ? 0.9 : 1.7, false, 48), temMat));
    if (metal) {
      const tip = tube(pts.slice(2).map((p) => p.clone()), 1.6, false, 24);
      root.add(new THREE.Mesh(tip, new THREE.MeshPhysicalMaterial({ color: 0x222226, roughness: 0.35, clearcoat: 1 })));
    }
  }

  // пантоскопический наклон
  front.rotation.x = 0.13;
  root.traverse((o) => { if (o.isMesh && o.renderOrder === 0) o.renderOrder = 2; });
  root.userData = { width: outerX * 2, lensH: h };
  return root;
}

// ---------- детальная модель: полуободковая оправа (арт. 40922, 52-17-140) ----------
// Верх: золотой металлический ободок под чёрной ацетатной накладкой, низ: прозрачная леска.
// Мост и носоупоры золотые, заушник: золотой металл у шарнира, дальше чёрный ацетат с золотой вставкой.
function buildSemiRim(f) {
  const [w, h] = f.lens;
  const b = f.bridge;
  const cx = b / 2 + w / 2;
  const gold = new THREE.MeshStandardMaterial({ color: 0xe3c27e, metalness: 1, roughness: 0.18, envMapIntensity: 1.4 });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 });
  const nylon = new THREE.MeshPhysicalMaterial({ color: 0xd0d4da, roughness: 0.1, transparent: true, opacity: 0.6 });
  const pad = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.15, transparent: true, opacity: 0.55, clearcoat: 1 });
  const lensM = makeMaterials('metal', 'gold').lens;
  const inlay = new THREE.MeshStandardMaterial({ map: inlayTexture(), metalness: 1, roughness: 0.3 });
  const root = new THREE.Group();
  const front = new THREE.Group();
  root.add(front);
  const base = outline('panto', w, h, 160);
  const n = base.length;
  const nrm = base.map((p, i) => {
    const a = base[(i - 1 + n) % n], c = base[(i + 1) % n];
    const d = new THREE.Vector2(c.x - a.x, c.y - a.y).normalize();
    return new THREE.Vector2(d.y, -d.x);
  });
  const isTop = (p) => p.y > h * 0.16 - h * 0.1 * Math.max(0, p.x / (w / 2));
  let outerX = 0, hingeY = h * 0.25;
  for (const mirror of [false, true]) {
    const sx = mirror ? -1 : 1;
    const P = (p, dz = 0) => v3(sx * (p.x + cx), p.y, dz);
    // линза (демо-линза)
    const lens = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shift(base, cx, mirror))), lensM);
    lens.position.z = -0.3; lens.renderOrder = 3;
    front.add(lens);
    // индексы верхней дуги по порядку (против часовой: от внешнего края через верх к внутреннему)
    const idx = [];
    for (let k = 0; k < n; k++) if (isTop(base[k])) idx.push(k);
    // упорядочим непрерывно, начиная с точки после разрыва
    let start = idx.findIndex((k, j) => j > 0 && k !== idx[j - 1] + 1);
    const arc = start > 0 ? [...idx.slice(start), ...idx.slice(0, start)] : idx;
    const top = arc.map((k) => base[k]);
    // золотой ободок по верху
    front.add(new THREE.Mesh(tube(top.map((p) => P(p, 0.4)), 0.75, false, 120), gold));
    // чёрная накладка: тоньше у переносицы, толще к виску
    const th = (p) => 1.3 + 1.6 * Math.max(0, p.x / (w / 2)) ** 3;
    const outerPts = arc.map((k) => base[k].clone().addScaledVector(nrm[k], 0.9 + th(base[k])));
    const innerPts = arc.map((k) => base[k].clone().addScaledVector(nrm[k], 0.9));
    const poly = [...outerPts, ...innerPts.reverse()];
    const sh = new THREE.Shape(shift(poly, cx, mirror));
    const g = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.4, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, -1.2);
    front.add(new THREE.Mesh(g, black));
    // леска по низу
    const ends = [];
    for (let k = arc[arc.length - 1]; ; k = (k + 1) % n) { ends.push(base[k]); if (k === arc[0]) break; }
    front.add(new THREE.Mesh(tube(ends.map((p) => P(p, 0)), 0.28, false, 120), nylon));
    // чёрный торец у шарнира (выступ вниз, как на фото)
    const outerK = arc[0];
    const op = base[outerK];
    const endShape = new THREE.Shape([
      new THREE.Vector2(op.x - 1.5, op.y + 3.2), new THREE.Vector2(op.x + 3.2, op.y + 3.6),
      new THREE.Vector2(op.x + 3.4, op.y - 2.5), new THREE.Vector2(op.x + 1.6, op.y - 6.5), new THREE.Vector2(op.x - 0.6, op.y - 1.5),
    ].map((p) => new THREE.Vector2(mirror ? -(p.x + cx) : p.x + cx, p.y)));
    const eg = new THREE.ExtrudeGeometry(endShape, { depth: 3.2, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 2 });
    eg.translate(0, 0, -1.4);
    front.add(new THREE.Mesh(eg, black));
    outerX = Math.max(outerX, op.x + cx + 3.4);
    hingeY = op.y + 1.5;
    // носоупор
    const pd = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), pad);
    pd.scale.set(2.8, 5.4, 1.2);
    pd.position.set(sx * (b / 2 - 0.2), -h * 0.06, -7.5);
    pd.rotation.set(0, sx * 0.75, sx * 0.2);
    front.add(pd);
    const inner = top[top.length - 1];
    front.add(new THREE.Mesh(tube([P(inner, 0), v3(sx * (b / 2 + 2.2), h * 0.05, -3), v3(sx * (b / 2 + 0.6), -h * 0.04, -6.8)], 0.45, false, 24), gold));
  }
  // мост: золотой, чуть выгнутый
  const topInnerY = h * 0.36;
  front.add(new THREE.Mesh(tube([v3(-b / 2 - 2, topInnerY, 0.3), v3(0, topInnerY + 1.6, 1.4), v3(b / 2 + 2, topInnerY, 0.3)], 1.05, false, 40), gold));
  // заушники
  const L = f.temple || 140;
  const yH = hingeY;
  const xe = outerX - 1.2;
  for (const s of [-1, 1]) {
    front.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 6), gold).translateX(s * xe).translateY(yH).translateZ(-4));
    const pts = [v3(s * xe, yH, -6), v3(s * (xe + 1.5), yH + 0.4, -35), v3(s * (xe + 3), yH, -L * 0.68), v3(s * (xe + 3.5), yH - 3, -L * 0.8), v3(s * (xe + 2.5), yH - 16, -L * 0.9), v3(s * (xe + 1), yH - 26, -L * 0.94)];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const sub = (a, c, r, mat) => {
      const pp = [];
      for (let i = 0; i <= 24; i++) pp.push(curve.getPoint(a + ((c - a) * i) / 24));
      root.add(new THREE.Mesh(tube(pp, r, false, 48), mat));
    };
    sub(0, 0.05, 0.9, gold); // металл у шарнира
    sub(0.045, 1, 1.4, black); // ацетат
    sub(0.07, 0.085, 1.6, gold); // золотое кольцо
    sub(0.085, 0.3, 1.5, inlay); // декоративная металлическая вставка
  }
  front.rotation.x = 0.12;
  root.traverse((o) => { if (o.isMesh && o.renderOrder === 0) o.renderOrder = 2; });
  root.userData = { width: outerX * 2, lensH: h };
  return root;
}

// гравировка вставки: простой геометрический орнамент
let _inlay;
function inlayTexture() {
  if (_inlay) return _inlay;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#cdb27a'; g.fillRect(0, 0, 256, 32);
  g.strokeStyle = '#3a3226'; g.lineWidth = 3;
  for (let x = 0; x < 256; x += 16) { g.strokeRect(x + 3, 7, 10, 18); g.beginPath(); g.moveTo(x + 8, 7); g.lineTo(x + 8, 18); g.stroke(); }
  _inlay = new THREE.CanvasTexture(c);
  _inlay.colorSpace = THREE.SRGBColorSpace;
  _inlay.wrapS = _inlay.wrapT = THREE.RepeatWrapping;
  _inlay.repeat.set(6, 1);
  return _inlay;
}
