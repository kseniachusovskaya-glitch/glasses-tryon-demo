// Анализ лица и подбор оправ. Работает только с числами (координатами точек лица), фото не нужно.
import { CATALOG, STYLE_NAMES, frameWidth } from './frames.js';

export const SHAPES = {
  oval: { name: 'Овальное', about: 'Сбалансированные пропорции: лоб чуть шире подбородка, линии мягкие.' },
  round: { name: 'Круглое', about: 'Ширина и высота близки, скулы самая широкая часть, линия челюсти мягкая.' },
  square: { name: 'Квадратное', about: 'Широкая выраженная челюсть, лоб и скулы примерно одной ширины.' },
  oblong: { name: 'Вытянутое', about: 'Лицо заметно длиннее, чем шире, ширина лба, скул и челюсти близка.' },
  heart: { name: 'Сердечком', about: 'Широкий лоб и скулы, узкий подбородок.' },
  diamond: { name: 'Ромбовидное', about: 'Скулы самая широкая часть, лоб и челюсть уже.' },
};

// Прототипы признаков: [высота/ширина, челюсть/ширина, лоб/ширина, подбородок/челюсть]
const PROTO = {
  oval: [1.30, 0.79, 0.85, 0.45],
  round: [1.16, 0.84, 0.86, 0.51],
  square: [1.18, 0.90, 0.89, 0.51],
  oblong: [1.42, 0.81, 0.86, 0.46],
  heart: [1.28, 0.74, 0.91, 0.40],
  diamond: [1.31, 0.73, 0.78, 0.42],
};
const SPREAD = [0.08, 0.045, 0.045, 0.05];

export function classify(feat) {
  const f = [feat.ratio, feat.jaw / feat.width, feat.forehead / feat.width, feat.chin / feat.jaw];
  const raw = {};
  let sum = 0;
  for (const [k, p] of Object.entries(PROTO)) {
    let d = 0;
    for (let i = 0; i < 4; i++) d += ((f[i] - p[i]) / SPREAD[i]) ** 2;
    raw[k] = Math.exp(-d / 2);
    sum += raw[k];
  }
  const probs = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, sum ? v / sum : 1 / 6]));
  const shape = Object.entries(probs).sort((a, b) => b[1] - a[1])[0][0];
  return { shape, probs, vec: f };
}

// Насколько стиль оправы подходит форме лица (оптометрические рекомендации)
const AFFINITY = {
  oval: { wayf: 1, rect: 0.9, avi: 0.9, brow: 0.9, cat: 0.85, round: 0.8, oval: 0.75 },
  round: { rect: 1, wayf: 0.95, brow: 0.9, cat: 0.75, avi: 0.6, oval: 0.45, round: 0.25 },
  square: { round: 1, oval: 0.95, avi: 0.9, cat: 0.8, brow: 0.55, wayf: 0.45, rect: 0.2 },
  oblong: { avi: 0.95, wayf: 0.9, round: 0.8, oval: 0.75, brow: 0.7, cat: 0.65, rect: 0.4 },
  heart: { avi: 1, oval: 0.9, round: 0.85, rect: 0.7, wayf: 0.6, brow: 0.45, cat: 0.4 },
  diamond: { cat: 1, oval: 0.9, brow: 0.9, round: 0.7, wayf: 0.7, rect: 0.6, avi: 0.55 },
};

const WHY = {
  oval: {
    wayf: 'Трапеция — беспроигрышный вариант для овального лица: сохраняет баланс пропорций и добавляет характер.',
    rect: 'Прямые линии оправы дают лёгкий контраст с мягким овалом и не нарушают пропорций.',
    avi: 'Авиатор повторяет естественную линию бровей и подчёркивает сбалансированные черты.',
    brow: 'Выраженная верхняя линия подчёркивает брови, а овал лица остаётся в балансе.',
    cat: 'Приподнятые внешние уголки добавляют выразительности, овальное лицо это легко «держит».',
    round: 'Круглая оправа на овальном лице смотрится гармонично, если ширина подобрана точно.',
    oval: 'Мягкая форма повторяет контур лица, вариант спокойный и универсальный.',
  },
  round: {
    rect: 'Чёткие прямые углы создают контраст с мягкими линиями и визуально вытягивают лицо.',
    wayf: 'Угловатая трапеция добавляет структуры и делает черты чётче.',
    brow: 'Акцентная верхняя линия поднимает взгляд вверх и зрительно удлиняет лицо.',
    cat: 'Приподнятые уголки уводят линию вверх и делают лицо визуально уже.',
    avi: 'Каплевидная форма с прямой верхней линией немного вытягивает пропорции.',
    oval: 'Мягкий овал повторяет форму лица, поэтому эффект нейтральный.',
    round: 'Круглая оправа повторяет круглое лицо и подчёркивает его округлость.',
  },
  square: {
    round: 'Круглые линзы смягчают выраженную линию челюсти: классический приём для квадратного лица.',
    oval: 'Плавные контуры уравновешивают угловатые черты.',
    avi: 'Каплевидные линзы с мягким низом смягчают нижнюю часть лица.',
    cat: 'Приподнятые уголки переводят внимание вверх, к глазам, от широкой челюсти.',
    brow: 'Броулайн добавляет горизонталей, лицо с ним выглядит строже.',
    wayf: 'Трапеция повторяет углы лица, эффект скорее усиливающий.',
    rect: 'Прямоугольник повторяет квадратные черты и делает их тяжелее.',
  },
  oblong: {
    avi: 'Высокие линзы авиатора заполняют середину лица и уменьшают визуальную длину.',
    wayf: 'Массивная трапеция с высокой линзой зрительно «укорачивает» лицо.',
    round: 'Крупные круглые линзы добавляют ширины и мягкости.',
    oval: 'Широкий овал добавляет горизонтали.',
    brow: 'Выраженная горизонталь сверху немного уравновешивает длину.',
    cat: 'Работает, если оправа достаточно высокая.',
    rect: 'Узкие прямоугольные линзы ещё сильнее вытягивают лицо.',
  },
  heart: {
    avi: 'Каплевидная форма шире внизу и уравновешивает широкий лоб и узкий подбородок.',
    oval: 'Мягкий овал без тяжёлого верха балансирует пропорции.',
    round: 'Лёгкие круглые линзы смягчают переход от лба к подбородку.',
    rect: 'Тонкая прямоугольная оправа подходит, если верх не массивный.',
    wayf: 'Трапеция утяжеляет верхнюю часть лица, вариант на любителя.',
    brow: 'Акцент сверху делает лоб визуально шире.',
    cat: 'Приподнятый верх ещё больше расширяет верхнюю часть лица.',
  },
  diamond: {
    cat: 'Кошачий глаз расширяет линию лба и подчёркивает скулы: идеально для ромба.',
    oval: 'Мягкий овал не спорит с выразительными скулами.',
    brow: 'Верхняя линия визуально расширяет лоб и уравновешивает скулы.',
    round: 'Круглые линзы смягчают острые линии скул.',
    wayf: 'Трапеция добавляет ширины на уровне бровей.',
    rect: 'Прямые линии подчёркивают угловатость, нужна аккуратная ширина.',
    avi: 'Авиатор сужает верх, поэтому скулы кажутся шире.',
  },
};

export const TIERS = [
  { id: 'eco', name: 'Эконом', range: 'до 6 000 ₽', test: (p) => p < 6000 },
  { id: 'mid', name: 'Средний', range: '6 000–15 000 ₽', test: (p) => p >= 6000 && p < 15000 },
  { id: 'prem', name: 'Премиум', range: 'от 15 000 ₽', test: (p) => p >= 15000 },
];

export function scoreFrame(f, prof) {
  const aff = AFFINITY[prof.shape][f.style] ?? 0.6;
  // смешиваем с вероятностями других форм, чтобы неуверенный анализ не давал крайних оценок
  let affMix = 0;
  for (const [k, p] of Object.entries(prof.probs)) affMix += p * (AFFINITY[k][f.style] ?? 0.6);
  const style = 0.6 * aff + 0.4 * affMix;
  const fw = frameWidth(f);
  const dw = fw - prof.mm.width;
  const widthFit = Math.exp(-((dw / 9) ** 2));
  const framePD = f.lens[0] + f.bridge;
  const dpd = framePD - prof.mm.pd;
  const pdFit = Math.exp(-(((dpd - 6) / 10) ** 2));
  let bonus = pdFit;
  if (prof.shape === 'oblong' && f.lens[1] >= 42) bonus = Math.min(1, bonus + 0.25);
  if (prof.shape === 'heart' && f.mat === 'metal') bonus = Math.min(1, bonus + 0.2);
  const score = Math.round(100 * (0.55 * style + 0.3 * widthFit + 0.15 * bonus));
  return { score, fw, dw, framePD, style };
}

export function explain(f, prof, s) {
  const why = WHY[prof.shape][f.style];
  const w = Math.round(prof.mm.width);
  let fit;
  if (Math.abs(s.dw) <= 5) fit = `Ширина оправы ${s.fw} мм почти совпадает с шириной лица (≈${w} мм), оправа не будет давить и не съедет.`;
  else if (s.dw > 5) fit = `Оправа ${s.fw} мм шире лица (≈${w} мм) на ${Math.round(s.dw)} мм, для эффекта оверсайз подойдёт, но может сползать.`;
  else fit = `Оправа ${s.fw} мм уже лица (≈${w} мм) на ${Math.round(-s.dw)} мм, заушники могут давить на виски.`;
  return `${why} ${fit}`;
}

export function recommend(prof) {
  const all = CATALOG.map((f) => {
    const s = scoreFrame(f, prof);
    return { f, ...s, why: explain(f, prof, s) };
  }).sort((a, b) => b.score - a.score);
  const tiers = TIERS.map((t) => ({ ...t, items: all.filter((x) => t.test(x.f.price)).slice(0, 2) }));
  return { all, tiers };
}

// Необязательный LLM-слой. Отправляет только обезличенные числа, никогда не фото.
export const LLM = {
  endpoint: '', // например, свой сервер-прокси к YandexGPT / GigaChat
  async explain(frame, prof, fallback) {
    if (!this.endpoint) return fallback;
    try {
      const r = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          face: { shape: prof.shape, pd_mm: Math.round(prof.mm.pd), width_mm: Math.round(prof.mm.width), ratio: +prof.ratio.toFixed(2) },
          frame: { name: frame.name, style: STYLE_NAMES[frame.style], material: frame.mat, width_mm: frameWidth(frame), lens: frame.lens, bridge: frame.bridge },
        }),
      });
      const j = await r.json();
      return j.text || fallback;
    } catch {
      return fallback;
    }
  },
};
