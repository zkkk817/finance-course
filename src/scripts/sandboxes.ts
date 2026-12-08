/**
 * 5 个轻量金融交互计算器（纯前端原生 DOM + SVG，无第三方依赖）。
 * 所有算例均为教学模拟，自动适配深/浅双主题 CSS Token 与 360px/1366px/1920px 响应式布局。
 */

type SandboxKind = 'compound-pv' | 'leverage' | 'fund-dca' | 'options-payoff' | 'dcf';
type OptionType = 'call' | 'put';
type OptionSide = 'long' | 'short';
type Tone = 'neutral' | 'ok' | 'err' | 'warn';

interface SliderConfig {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  format: (v: number) => string;
}

interface KpiItem {
  id: string;
  label: string;
  value: string;
  note?: string;
  tone?: Tone;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  text?: string,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function fmtCurrency(value: number, digits = 0): string {
  return `${value.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} 元`;
}

function fmtSigned(value: number, unit = ''): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const abs = Math.abs(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${abs}${unit}`;
}

function buildSliders(
  sliders: SliderConfig[],
  state: Record<string, number>,
  onUpdate: () => void,
): { container: HTMLElement; inputs: Map<string, HTMLInputElement>; outputs: Map<string, HTMLElement> } {
  const container = el('div', 'sandbox__controls');
  const inputs = new Map<string, HTMLInputElement>();
  const outputs = new Map<string, HTMLElement>();

  for (const cfg of sliders) {
    const field = el('div', 'sandbox__field');
    const row = el('div', 'sandbox__field-head');
    const id = `sb-${cfg.key}-${Math.random().toString(36).slice(2, 7)}`;
    const label = el('label', 'sandbox__label', cfg.label);
    label.htmlFor = id;
    const valEl = el('output', 'sandbox__value', cfg.format(state[cfg.key]));
    valEl.htmlFor = id;
    row.append(label, valEl);

    const input = el('input', 'sandbox__range');
    input.id = id;
    input.type = 'range';
    input.min = String(cfg.min);
    input.max = String(cfg.max);
    input.step = String(cfg.step);
    input.value = String(state[cfg.key]);
    input.dataset.sandboxInput = cfg.key;

    input.addEventListener('input', () => {
      state[cfg.key] = Number(input.value);
      valEl.textContent = cfg.format(state[cfg.key]);
      onUpdate();
    });

    field.append(row, input);
    container.append(field);
    inputs.set(cfg.key, input);
    outputs.set(cfg.key, valEl);
  }

  return { container, inputs, outputs };
}

function buildKpiGrid(count: number): {
  grid: HTMLElement;
  update: (items: KpiItem[]) => void;
} {
  const grid = el('div', 'sandbox__kpis');
  const cards: Array<{ card: HTMLElement; label: HTMLElement; value: HTMLElement; note: HTMLElement }> = [];
  for (let i = 0; i < count; i += 1) {
    const card = el('div', 'sandbox__kpi');
    const label = el('span', 'sandbox__kpi-label');
    const value = el('strong', 'sandbox__kpi-value');
    const note = el('span', 'sandbox__kpi-note');
    card.append(label, value, note);
    grid.append(card);
    cards.push({ card, label, value, note });
  }

  const update = (items: KpiItem[]): void => {
    items.forEach((item, index) => {
      const slot = cards[index];
      if (!slot) return;
      slot.card.dataset.kpiId = item.id;
      slot.card.dataset.tone = item.tone ?? 'neutral';
      slot.label.textContent = item.label;
      slot.value.textContent = item.value;
      slot.note.textContent = item.note ?? '';
      slot.note.hidden = !item.note;
    });
  };

  return { grid, update };
}

function drawLineChart(
  svg: SVGSVGElement,
  labels: string[],
  series: Array<{ name: string; values: number[]; color: string; dash?: string }>,
  unitLabel: string,
): void {
  svg.replaceChildren();
  const width = 680;
  const height = 228;
  const pad = { top: 24, right: 20, bottom: 38, left: 66 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const allVals = series.flatMap((s) => s.values);
  const rawMin = Math.min(0, ...allVals);
  const rawMax = Math.max(...allVals, 1);
  const span = rawMax - rawMin || 1;
  const domMin = rawMin < 0 ? rawMin - span * 0.08 : 0;
  const domMax = rawMax + span * 0.1;

  const scaleX = (i: number): number =>
    labels.length <= 1 ? pad.left + innerW / 2 : pad.left + (i * innerW) / (labels.length - 1);
  const scaleY = (v: number): number => pad.top + innerH - ((v - domMin) / (domMax - domMin)) * innerH;

  const tickCount = 4;
  for (let i = 0; i <= tickCount; i += 1) {
    const val = domMin + ((domMax - domMin) * i) / tickCount;
    const y = scaleY(val);
    svg.append(
      svgEl('line', {
        x1: pad.left,
        x2: pad.left + innerW,
        y1: y.toFixed(1),
        y2: y.toFixed(1),
        class: Math.abs(val) < 1e-6 ? 'chart__grid chart__grid--zero' : 'chart__grid',
      }),
    );
    const labelText =
      Math.abs(val) >= 10000
        ? `${(val / 10000).toFixed(1).replace(/\.0$/, '')}万`
        : Math.round(val).toLocaleString('zh-CN');
    svg.append(
      svgEl(
        'text',
        { x: pad.left - 8, y: (y + 4).toFixed(1), class: 'chart__tick', 'text-anchor': 'end' },
        `${labelText}${unitLabel}`,
      ),
    );
  }

  for (const s of series) {
    const pts = s.values.map((v, i) => `${scaleX(i).toFixed(1)},${scaleY(v).toFixed(1)}`);
    const attrs: Record<string, string | number> = {
      d: `M${pts.join(' L')}`,
      fill: 'none',
      stroke: s.color,
      'stroke-width': 2.4,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    };
    if (s.dash) attrs['stroke-dasharray'] = s.dash;
    svg.append(svgEl('path', attrs));

    const lastIdx = s.values.length - 1;
    svg.append(
      svgEl('circle', {
        cx: scaleX(lastIdx).toFixed(1),
        cy: scaleY(s.values[lastIdx]).toFixed(1),
        r: 3.8,
        fill: s.color,
      }),
    );
  }

  const labelStep = Math.max(1, Math.ceil(labels.length / 6));
  labels.forEach((lbl, idx) => {
    if (idx !== 0 && idx !== labels.length - 1 && idx % labelStep !== 0) return;
    svg.append(
      svgEl(
        'text',
        { x: scaleX(idx).toFixed(1), y: pad.top + innerH + 22, class: 'chart__label', 'text-anchor': 'middle' },
        lbl,
      ),
    );
  });
}

/* ----------------------------------------------------- 1. 复利与现值计算器 */

function mountCompoundPv(root: HTMLElement, body: HTMLElement): void {
  const defaults = { principal: 10000, rate: 5, years: 10, discountRate: 6 };
  const state: Record<string, number> = { ...defaults };

  const sliders: SliderConfig[] = [
    { key: 'principal', label: '本金 / 未来金额基数', min: 1000, max: 100000, step: 1000, value: defaults.principal, format: (v) => fmtCurrency(v) },
    { key: 'rate', label: '年化收益率 r', min: 1, max: 15, step: 0.5, value: defaults.rate, format: (v) => `${v.toFixed(1)}%` },
    { key: 'years', label: '期限 n', min: 1, max: 30, step: 1, value: defaults.years, format: (v) => `${v} 年` },
    { key: 'discountRate', label: '折现率（算今日现值）', min: 1, max: 15, step: 0.5, value: defaults.discountRate, format: (v) => `${v.toFixed(1)}%` },
  ];

  const { grid, update: updateKpis } = buildKpiGrid(4);
  const legend = el('ul', 'chart__legend sandbox__legend');
  legend.innerHTML = '';
  const li1 = el('li');
  li1.append(el('span', 'sandbox__swatch sandbox__swatch--solid'), el('span', undefined, '复利终值'));
  const li2 = el('li');
  li2.append(el('span', 'sandbox__swatch sandbox__swatch--dashed'), el('span', undefined, '单利终值'));
  legend.append(li1, li2);

  const chartWrap = el('div', 'sandbox__viz');
  const svg = svgEl('svg', { class: 'sandbox__svg', viewBox: '0 0 680 228', role: 'img', 'aria-label': '复利与单利终值对比曲线' });
  chartWrap.append(legend, svg);

  const render = (): void => {
    const P = state.principal;
    const r = state.rate / 100;
    const n = state.years;
    const d = state.discountRate / 100;

    const fvCompound = P * Math.pow(1 + r, n);
    const fvSimple = P * (1 + r * n);
    const diff = fvCompound - fvSimple;
    const pvOfPrincipal = P / Math.pow(1 + d, n);

    updateKpis([
      { id: 'fv-compound', label: `${n} 年后复利终值`, value: fmtCurrency(fvCompound, 2), note: `累计倍数 ${(fvCompound / P).toFixed(2)}×`, tone: 'ok' },
      { id: 'fv-simple', label: `${n} 年后单利终值`, value: fmtCurrency(fvSimple, 2), note: '利息不参与下期计息' },
      { id: 'compound-edge', label: '复利额外增益', value: fmtCurrency(diff, 2), note: `占单利收益的 ${((diff / Math.max(1, fvSimple - P)) * 100).toFixed(1)}%`, tone: 'warn' },
      { id: 'pv-today', label: `${n} 年后收 ${fmtCurrency(P)} 的今日现值`, value: fmtCurrency(pvOfPrincipal, 2), note: `按 ${state.discountRate.toFixed(1)}% 折现` },
    ]);

    const labels = Array.from({ length: n + 1 }, (_, i) => `第${i}年`);
    const compoundSeries = Array.from({ length: n + 1 }, (_, i) => P * Math.pow(1 + r, i));
    const simpleSeries = Array.from({ length: n + 1 }, (_, i) => P * (1 + r * i));

    drawLineChart(
      svg,
      labels,
      [
        { name: '复利终值', values: compoundSeries, color: 'var(--chart-series-1)' },
        { name: '单利终值', values: simpleSeries, color: 'var(--chart-series-5)', dash: '6 4' },
      ],
      '',
    );
  };

  const { container, inputs, outputs } = buildSliders(sliders, state, render);
  body.replaceChildren(container, grid, chartWrap);
  render();

  root.querySelector('[data-sandbox-reset]')?.addEventListener('click', () => {
    for (const cfg of sliders) {
      state[cfg.key] = cfg.value;
      const inp = inputs.get(cfg.key);
      const out = outputs.get(cfg.key);
      if (inp) inp.value = String(cfg.value);
      if (out) out.textContent = cfg.format(cfg.value);
    }
    render();
  });
}

/* ----------------------------------------------------- 2. 杠杆与强平模拟器 */

function mountLeverage(root: HTMLElement, body: HTMLElement): void {
  const defaults = { margin: 20000, leverage: 5, movePct: -10, maintPct: 10 };
  const state: Record<string, number> = { ...defaults };

  const sliders: SliderConfig[] = [
    { key: 'margin', label: '初始自有保证金', min: 10000, max: 200000, step: 5000, value: defaults.margin, format: (v) => fmtCurrency(v) },
    { key: 'leverage', label: '初始杠杆倍数', min: 1, max: 10, step: 0.5, value: defaults.leverage, format: (v) => `${v.toFixed(1)} 倍` },
    { key: 'movePct', label: '标的资产涨跌幅', min: -35, max: 35, step: 1, value: defaults.movePct, format: (v) => `${v > 0 ? '+' : ''}${v}%` },
    { key: 'maintPct', label: '维持保证金率门槛', min: 5, max: 30, step: 1, value: defaults.maintPct, format: (v) => `${v}%` },
  ];

  const { grid, update: updateKpis } = buildKpiGrid(4);

  const meterWrap = el('div', 'sandbox__viz sandbox__meter-box');
  const meterHead = el('div', 'sandbox__meter-head');
  const meterTitle = el('span', 'sandbox__meter-label', '账户当前保证金率 vs 维持门槛');
  const meterBadge = el('span', 'sandbox__status-badge');
  meterHead.append(meterTitle, meterBadge);

  const track = el('div', 'sandbox__meter-track');
  const fill = el('div', 'sandbox__meter-fill');
  const thresholdMarker = el('div', 'sandbox__meter-threshold');
  const thresholdTag = el('span', 'sandbox__meter-tag');
  thresholdMarker.append(thresholdTag);
  track.append(fill, thresholdMarker);
  const meterCaption = el('p', 'sandbox__meter-caption');
  meterWrap.append(meterHead, track, meterCaption);

  const render = (): void => {
    const equity0 = state.margin;
    const L0 = state.leverage;
    const notional0 = equity0 * L0;
    const debt = notional0 - equity0;
    const p = state.movePct / 100;
    const m = state.maintPct / 100;

    const assetVal = notional0 * (1 + p);
    const equityNow = assetVal - debt;
    const equityRoi = ((equityNow - equity0) / equity0) * 100;
    const curMarginRatio = assetVal > 0 ? (equityNow / assetVal) * 100 : 0;

    const initMarginPct = (1 / L0) * 100;
    const isZeroEquity = Math.abs(equityNow) <= 1e-6;
    const isNegEquity = equityNow < -1e-6;
    const isInitBelowMaint = L0 > 1 && initMarginPct < state.maintPct - 1e-6;
    const isInitEqualMaint = L0 > 1 && Math.abs(initMarginPct - state.maintPct) <= 1e-6;

    const actualLevText = isNegEquity
      ? '已穿仓（负权益）'
      : isZeroEquity
        ? '权益归零'
        : `${(assetVal / equityNow).toFixed(2)} 倍`;

    let liqDropText = '无负债（不会触发强平）';
    let liqNote = '1 倍杠杆无借款';
    if (L0 > 1) {
      // (notional0*(1+p) - debt) / (notional0*(1+p)) = m  => 1+p = (1 - 1/L0)/(1 - m)
      const thresholdChangePct = ((1 - 1 / L0) / (1 - m) - 1) * 100;
      if (isInitBelowMaint) {
        liqDropText = '初始已低于门槛（立即触发）';
        liqNote = `初始保证金率 ${initMarginPct.toFixed(1)}% < 维持门槛 ${state.maintPct}%（需补保，或标的涨至约 ${(100 + thresholdChangePct).toFixed(1)} 方可达标）`;
      } else if (isInitEqualMaint) {
        liqDropText = '0.00%（初始即在门槛）';
        liqNote = `初始保证金率 ${initMarginPct.toFixed(1)}% 恰好等于维持门槛，下跌即触发追保`;
      } else {
        liqDropText = `${thresholdChangePct.toFixed(2)}%`;
        liqNote = `标的价跌至约 ${(100 + thresholdChangePct).toFixed(1)}（基准 100）`;
      }
    }

    let statusText = '安全缓冲充足';
    let statusTone: Tone = 'ok';
    if (isNegEquity) {
      statusText = '已穿仓（负权益）';
      statusTone = 'err';
    } else if (isZeroEquity) {
      statusText = '权益归零（已触及强平）';
      statusTone = 'err';
    } else if (isInitBelowMaint && curMarginRatio <= state.maintPct) {
      statusText = '初始保证金低于维持门槛（需补保）';
      statusTone = 'err';
    } else if (L0 > 1 && curMarginRatio <= state.maintPct) {
      statusText = '触发强平 / 追保线';
      statusTone = 'err';
    } else if (L0 > 1 && curMarginRatio <= state.maintPct + 5) {
      statusText = '接近维持门槛';
      statusTone = 'warn';
    }

    updateKpis([
      {
        id: 'notional',
        label: '建仓名义敞口 / 借款',
        value: fmtCurrency(notional0),
        note: `借款 ${fmtCurrency(debt)}`,
      },
      {
        id: 'equity-now',
        label: '当前账户净值',
        value: fmtCurrency(isZeroEquity ? 0 : equityNow, 0),
        note: `权益回报 ${equityRoi >= 0 ? '+' : ''}${equityRoi.toFixed(1)}%`,
        tone: isNegEquity || isZeroEquity ? 'err' : equityRoi < 0 ? 'warn' : 'ok',
      },
      {
        id: 'actual-lev',
        label: '当前保证金率 / 实际杠杆',
        value: `${curMarginRatio.toFixed(1)}%`,
        note: `当前实际杠杆 ${actualLevText}`,
        tone: statusTone,
      },
      {
        id: 'liq-line',
        label: '触发强平标的跌幅',
        value: liqDropText,
        note: liqNote,
        tone: statusTone === 'err' ? 'err' : 'neutral',
      },
    ]);

    meterBadge.textContent = statusText;
    meterBadge.dataset.tone = statusTone;

    const clampedCur = Math.max(0, Math.min(100, curMarginRatio));
    const clampedThresh = Math.max(0, Math.min(100, state.maintPct));
    fill.style.width = `${clampedCur.toFixed(1)}%`;
    fill.dataset.tone = statusTone;
    thresholdMarker.style.left = `${clampedThresh.toFixed(1)}%`;
    thresholdTag.textContent = `门槛 ${state.maintPct}%`;
    if (L0 <= 1) {
      meterCaption.textContent = `无杠杆状态下保证金率恒为 100%，不会因价格波动触发强平。`;
    } else if (isNegEquity) {
      meterCaption.textContent = `当前资产市值 ${fmtCurrency(assetVal)}，已低于借款 ${fmtCurrency(debt)}，账户净值为负（穿仓），真实交易还可能面临追加补缴义务。`;
    } else if (isZeroEquity) {
      meterCaption.textContent = `当前资产市值 ${fmtCurrency(assetVal)}，恰好等于借款 ${fmtCurrency(debt)}，自有权益归零（忽略利息与费用）；真实强平受跳空与滑点影响可能进一步扩大亏损。`;
    } else if (isInitBelowMaint) {
      meterCaption.textContent = `当前初始保证金率 ${initMarginPct.toFixed(1)}% 低于维持门槛 ${state.maintPct}%，该杠杆与门槛组合开仓即处于追保/不可开仓状态；当前资产市值 ${fmtCurrency(assetVal)}，净值 ${fmtCurrency(equityNow)}。`;
    } else {
      meterCaption.textContent = `当前资产市值 ${fmtCurrency(assetVal)}，扣除借款 ${fmtCurrency(debt)} 后净值 ${fmtCurrency(equityNow)}；真实强平还受跳空、滑点与停牌影响。`;
    }
  };

  const { container, inputs, outputs } = buildSliders(sliders, state, render);
  body.replaceChildren(container, grid, meterWrap);
  render();

  root.querySelector('[data-sandbox-reset]')?.addEventListener('click', () => {
    for (const cfg of sliders) {
      state[cfg.key] = cfg.value;
      const inp = inputs.get(cfg.key);
      const out = outputs.get(cfg.key);
      if (inp) inp.value = String(cfg.value);
      if (out) out.textContent = cfg.format(cfg.value);
    }
    render();
  });
}

/* ----------------------------------------------------- 3. 基金定投与费率对比 */

function mountFundDca(root: HTMLElement, body: HTMLElement): void {
  const BASE_FEE = 0.2;
  const defaults = { monthly: 2000, years: 15, grossReturn: 7.0, highFee: 1.5 };
  const state: Record<string, number> = { ...defaults };

  const sliders: SliderConfig[] = [
    { key: 'monthly', label: '每月定投金额', min: 500, max: 20000, step: 500, value: defaults.monthly, format: (v) => fmtCurrency(v) },
    { key: 'years', label: '定投持有年限', min: 3, max: 30, step: 1, value: defaults.years, format: (v) => `${v} 年` },
    { key: 'grossReturn', label: '费前假设年化收益', min: 2, max: 12, step: 0.5, value: defaults.grossReturn, format: (v) => `${v.toFixed(1)}%` },
    { key: 'highFee', label: '高费率方案年费率（对比 0.20%）', min: 0.4, max: 2.5, step: 0.1, value: defaults.highFee, format: (v) => `${v.toFixed(2)}%` },
  ];

  const { grid, update: updateKpis } = buildKpiGrid(4);
  const legend = el('ul', 'chart__legend sandbox__legend');
  const l1 = el('li');
  l1.append(el('span', 'sandbox__swatch sandbox__swatch--solid'), el('span', undefined, '低费率 0.20%'));
  const l2 = el('li');
  l2.append(el('span', 'sandbox__swatch sandbox__swatch--warn'), el('span', undefined, '高费率对比'));
  const l3 = el('li');
  l3.append(el('span', 'sandbox__swatch sandbox__swatch--dashed'), el('span', undefined, '累计投入本金'));
  legend.append(l1, l2, l3);

  const chartWrap = el('div', 'sandbox__viz');
  const svg = svgEl('svg', { class: 'sandbox__svg', viewBox: '0 0 680 228', role: 'img', 'aria-label': '基金定投与费率复利对比图' });
  chartWrap.append(legend, svg);

  const simulateSeries = (monthly: number, years: number, netAnnualPct: number): number[] => {
    const rMonthly = netAnnualPct / 100 / 12;
    let balance = 0;
    const yearly: number[] = [0];
    for (let y = 1; y <= years; y += 1) {
      for (let m = 0; m < 12; m += 1) {
        balance = (balance + monthly) * (1 + rMonthly);
      }
      yearly.push(balance);
    }
    return yearly;
  };

  const render = (): void => {
    const n = state.years;
    const principalTotal = state.monthly * 12 * n;
    const lowSeries = simulateSeries(state.monthly, n, state.grossReturn - BASE_FEE);
    const highSeries = simulateSeries(state.monthly, n, state.grossReturn - state.highFee);
    const principalSeries = Array.from({ length: n + 1 }, (_, i) => state.monthly * 12 * i);

    const lowFinal = lowSeries[n];
    const highFinal = highSeries[n];
    const feeDrag = lowFinal - highFinal;
    const lowGain = Math.max(1, lowFinal - principalTotal);

    updateKpis([
      { id: 'dca-principal', label: '累计投入本金', value: fmtCurrency(principalTotal), note: `共定投 ${n * 12} 期` },
      { id: 'dca-low', label: `低费率（${BASE_FEE.toFixed(2)}%）终值`, value: fmtCurrency(lowFinal, 0), note: `费后年化 ${(state.grossReturn - BASE_FEE).toFixed(2)}%`, tone: 'ok' },
      { id: 'dca-high', label: `高费率（${state.highFee.toFixed(2)}%）终值`, value: fmtCurrency(highFinal, 0), note: `费后年化 ${(state.grossReturn - state.highFee).toFixed(2)}%` },
      { id: 'dca-drag', label: '费率复利侵蚀差额', value: fmtCurrency(feeDrag, 0), note: `相当于少拿 ${((feeDrag / lowGain) * 100).toFixed(1)}% 净收益`, tone: 'err' },
    ]);

    const labels = Array.from({ length: n + 1 }, (_, i) => `第${i}年`);
    drawLineChart(
      svg,
      labels,
      [
        { name: '低费率净值', values: lowSeries, color: 'var(--chart-series-1)' },
        { name: '高费率净值', values: highSeries, color: 'var(--chart-series-2)' },
        { name: '累计本金', values: principalSeries, color: 'var(--chart-series-5)', dash: '6 4' },
      ],
      '',
    );
  };

  const { container, inputs, outputs } = buildSliders(sliders, state, render);
  body.replaceChildren(container, grid, chartWrap);
  render();

  root.querySelector('[data-sandbox-reset]')?.addEventListener('click', () => {
    for (const cfg of sliders) {
      state[cfg.key] = cfg.value;
      const inp = inputs.get(cfg.key);
      const out = outputs.get(cfg.key);
      if (inp) inp.value = String(cfg.value);
      if (out) out.textContent = cfg.format(cfg.value);
    }
    render();
  });
}

/* ----------------------------------------------------- 4. 期权到期损益交互图 */

function mountOptionsPayoff(root: HTMLElement, body: HTMLElement): void {
  let optType: OptionType = 'call';
  let optSide: OptionSide = 'long';
  const defaults = { strike: 100, premium: 6, spot: 120 };
  const state: Record<string, number> = { ...defaults };

  const segBar = el('div', 'sandbox__segments');

  const makeGroup = <T extends string>(
    label: string,
    options: Array<{ value: T; text: string }>,
    getVal: () => T,
    setVal: (v: T) => void,
  ): HTMLElement => {
    const group = el('div', 'sandbox__seg-group');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    const title = el('span', 'sandbox__seg-label', label);
    const btns = el('div', 'sandbox__seg-buttons');
    const buttons: HTMLButtonElement[] = [];

    const sync = (): void => {
      const cur = getVal();
      buttons.forEach((b) => {
        const active = b.dataset.segValue === cur;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    };

    for (const opt of options) {
      const btn = el('button', 'sandbox__seg-btn', opt.text);
      btn.type = 'button';
      btn.dataset.segValue = opt.value;
      btn.addEventListener('click', () => {
        setVal(opt.value);
        sync();
        render();
      });
      buttons.push(btn);
      btns.append(btn);
    }

    sync();
    group.append(title, btns);
    return group;
  };

  const sliders: SliderConfig[] = [
    { key: 'strike', label: '行权价 K', min: 60, max: 140, step: 5, value: defaults.strike, format: (v) => String(v) },
    { key: 'premium', label: '期权权利金', min: 1, max: 25, step: 1, value: defaults.premium, format: (v) => String(v) },
    { key: 'spot', label: '到期标的价格 S_T', min: 20, max: 180, step: 2, value: defaults.spot, format: (v) => String(v) },
  ];

  const { grid, update: updateKpis } = buildKpiGrid(4);
  const chartWrap = el('div', 'sandbox__viz');
  const svg = svgEl('svg', { class: 'sandbox__svg', viewBox: '0 0 680 250', role: 'img', 'aria-label': '期权到期净损益曲线图' });
  chartWrap.append(svg);

  const payoffAt = (s: number, k: number, p0: number, type: OptionType, side: OptionSide): number => {
    const intrinsic = type === 'call' ? Math.max(0, s - k) : Math.max(0, k - s);
    return side === 'long' ? intrinsic - p0 : p0 - intrinsic;
  };

  const render = (): void => {
    const K = state.strike;
    const P0 = state.premium;
    const ST = state.spot;
    const pnl = payoffAt(ST, K, P0, optType, optSide);
    const breakeven = optType === 'call' ? K + P0 : Math.max(0, K - P0);

    const maxProfitText =
      optSide === 'long'
        ? optType === 'call'
          ? '理论上无上限'
          : `最多 +${Math.max(0, K - P0).toFixed(0)}`
        : `最多 +${P0.toFixed(0)}（已收权利金）`;

    const maxLossText =
      optSide === 'long'
        ? `限于 −${P0.toFixed(0)}（已付权利金）`
        : optType === 'call'
          ? '理论上无上限（尾部极高）'
          : `最多 −${Math.max(0, K - P0).toFixed(0)}`;

    updateKpis([
      {
        id: 'opt-pnl',
        label: `到期净损益（S_T=${ST}）`,
        value: fmtSigned(pnl),
        note: `内在价值 ${optType === 'call' ? Math.max(0, ST - K) : Math.max(0, K - ST)} · 权利金 ${P0}`,
        tone: pnl > 0 ? 'ok' : pnl < 0 ? 'err' : 'neutral',
      },
      {
        id: 'opt-be',
        label: '盈亏平衡点',
        value: optType === 'put' && K - P0 <= 0 ? '无法达到' : String(breakeven),
        note: optType === 'call' ? '行权价 + 权利金' : '行权价 − 权利金',
      },
      { id: 'opt-max-profit', label: '最大盈利特征', value: maxProfitText, tone: optSide === 'long' ? 'ok' : 'neutral' },
      { id: 'opt-max-loss', label: '最大亏损特征', value: maxLossText, tone: optSide === 'short' ? 'err' : 'neutral' },
    ]);

    // Draw payoff curve
    svg.replaceChildren();
    const width = 680;
    const height = 250;
    const pad = { top: 26, right: 24, bottom: 38, left: 56 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;

    // 动态横轴范围：确保行权价、盈亏平衡点与当前标的均完整落于图内
    const hasBreakeven = !(optType === 'put' && K - P0 <= 0);
    const loRef = Math.min(40, K - 25, ST - 10, hasBreakeven ? breakeven - 20 : 40);
    const hiRef = Math.max(160, K + 25, ST + 10, hasBreakeven ? breakeven + 20 : 160);
    const minS = Math.max(0, Math.floor(loRef / 10) * 10);
    const maxS = Math.ceil(hiRef / 10) * 10;
    const xs = [minS, K, hasBreakeven ? breakeven : K, ST, maxS].filter((v) => v >= minS && v <= maxS);
    const sampleGrid: number[] = [];
    for (let s = minS; s <= maxS; s += 2) sampleGrid.push(s);
    const allX = Array.from(new Set([...sampleGrid, ...xs])).sort((a, b) => a - b);
    const ys = allX.map((s) => payoffAt(s, K, P0, optType, optSide));

    const yMinRaw = Math.min(-25, ...ys);
    const yMaxRaw = Math.max(25, ...ys);
    const ySpan = yMaxRaw - yMinRaw || 1;
    const domMin = yMinRaw - ySpan * 0.1;
    const domMax = yMaxRaw + ySpan * 0.12;

    const sx = (s: number): number => pad.left + ((s - minS) / (maxS - minS)) * innerW;
    const sy = (y: number): number => pad.top + innerH - ((y - domMin) / (domMax - domMin)) * innerH;

    // Zero grid line + Y ticks
    const yZero = sy(0);
    [domMin, 0, domMax].forEach((val) => {
      const y = sy(val);
      svg.append(
        svgEl('line', {
          x1: pad.left,
          x2: pad.left + innerW,
          y1: y.toFixed(1),
          y2: y.toFixed(1),
          class: Math.abs(val) < 1e-6 ? 'chart__grid chart__grid--zero' : 'chart__grid',
        }),
      );
      svg.append(
        svgEl(
          'text',
          { x: pad.left - 8, y: (y + 4).toFixed(1), class: 'chart__tick', 'text-anchor': 'end' },
          String(Math.round(val)),
        ),
      );
    });

    // Strike vertical dashed reference
    const kx = sx(K);
    svg.append(
      svgEl('line', {
        x1: kx.toFixed(1),
        x2: kx.toFixed(1),
        y1: pad.top,
        y2: pad.top + innerH,
        stroke: 'var(--border-control)',
        'stroke-width': 1.2,
        'stroke-dasharray': '4 4',
      }),
    );
    svg.append(
      svgEl('text', { x: kx.toFixed(1), y: pad.top - 8, class: 'chart__tick', 'text-anchor': 'middle' }, `行权价 K=${K}`),
    );

    // Draw payoff segments colored by profit/loss sign
    for (let i = 0; i < allX.length - 1; i += 1) {
      const x1 = allX[i];
      const y1 = ys[i];
      const x2 = allX[i + 1];
      const y2 = ys[i + 1];
      const midY = (y1 + y2) / 2;
      const color = midY > 0.05 ? 'var(--sem-ok)' : midY < -0.05 ? 'var(--sem-err)' : 'var(--text-secondary)';
      svg.append(
        svgEl('line', {
          x1: sx(x1).toFixed(1),
          y1: sy(y1).toFixed(1),
          x2: sx(x2).toFixed(1),
          y2: sy(y2).toFixed(1),
          stroke: color,
          'stroke-width': 2.8,
          'stroke-linecap': 'round',
        }),
      );
    }

    // Breakeven marker
    if (hasBreakeven && breakeven >= minS && breakeven <= maxS) {
      const beX = sx(breakeven);
      const alignEnd = beX > pad.left + innerW - 84;
      svg.append(
        svgEl('circle', {
          cx: beX.toFixed(1),
          cy: yZero.toFixed(1),
          r: 4,
          fill: 'var(--bg-canvas)',
          stroke: 'var(--text-primary)',
          'stroke-width': 2,
        }),
      );
      svg.append(
        svgEl(
          'text',
          {
            x: (alignEnd ? beX - 8 : beX + 8).toFixed(1),
            y: (yZero + 20).toFixed(1),
            class: 'chart__tick',
            'text-anchor': alignEnd ? 'end' : 'start',
          },
          `平衡点 ${breakeven}`,
        ),
      );
    }

    // Active spot marker
    const curDotColor = pnl > 0 ? 'var(--sem-ok)' : pnl < 0 ? 'var(--sem-err)' : 'var(--text-primary)';
    svg.append(
      svgEl('circle', {
        cx: sx(ST).toFixed(1),
        cy: sy(pnl).toFixed(1),
        r: 5.5,
        fill: curDotColor,
        stroke: 'var(--bg-canvas)',
        'stroke-width': 2,
      }),
    );

    const xTicks = Array.from({ length: 5 }, (_, idx) => Math.round(minS + ((maxS - minS) * idx) / 4));
    xTicks.forEach((tick) => {
      svg.append(
        svgEl(
          'text',
          { x: sx(tick).toFixed(1), y: pad.top + innerH + 22, class: 'chart__label', 'text-anchor': 'middle' },
          String(tick),
        ),
      );
    });
  };

  const gType = makeGroup(
    '合约类型',
    [
      { value: 'call', text: '看涨 Call' },
      { value: 'put', text: '看跌 Put' },
    ],
    () => optType,
    (v) => {
      optType = v;
    },
  );
  const gSide = makeGroup(
    '交易方向',
    [
      { value: 'long', text: '买方 Long' },
      { value: 'short', text: '卖方 Short' },
    ],
    () => optSide,
    (v) => {
      optSide = v;
    },
  );
  segBar.append(gType, gSide);

  const { container, inputs, outputs } = buildSliders(sliders, state, render);
  body.replaceChildren(segBar, container, grid, chartWrap);
  render();

  root.querySelector('[data-sandbox-reset]')?.addEventListener('click', () => {
    optType = 'call';
    optSide = 'long';
    segBar.querySelectorAll<HTMLButtonElement>('.sandbox__seg-btn').forEach((btn) => {
      const val = btn.dataset.segValue;
      const active = val === 'call' || val === 'long';
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    for (const cfg of sliders) {
      state[cfg.key] = cfg.value;
      const inp = inputs.get(cfg.key);
      const out = outputs.get(cfg.key);
      if (inp) inp.value = String(cfg.value);
      if (out) out.textContent = cfg.format(cfg.value);
    }
    render();
  });
}

/* ----------------------------------------------------- 5. DCF 估值敏感性滑块 */

function mountDcf(root: HTMLElement, body: HTMLElement): void {
  // 与 6-7-dcf.mdx 完全同口径：5 年显式 FCFF（亿元）、净债务+少数股东+优先股 = 55 亿元、股本 10.2 亿股
  const FCF = [14.4, 15.84, 17.42, 19.17, 21.08];
  const EV_BRIDGE_DEDUCT = 55;
  const SHARES = 10.2;
  const defaults = { wacc: 8.0, g: 2.5 };
  const state: Record<string, number> = { ...defaults };

  const computeDcf = (waccPct: number, gPct: number) => {
    const w = waccPct / 100;
    const g = gPct / 100;
    const spread = w - g;
    if (spread < 0.005) {
      return { valid: false as const };
    }
    const pvExplicit = FCF.reduce((acc, cf, idx) => acc + cf / Math.pow(1 + w, idx + 1), 0);
    const fcf6 = FCF[4] * (1 + g);
    const tv = fcf6 / spread;
    const pvTv = tv / Math.pow(1 + w, 5);
    const ev = pvExplicit + pvTv;
    const equityVal = ev - EV_BRIDGE_DEDUCT;
    const perShare = equityVal / SHARES;
    const tvSharePct = (pvTv / ev) * 100;
    return { valid: true as const, pvExplicit, pvTv, ev, equityVal, perShare, tvSharePct };
  };

  const baseResult = computeDcf(defaults.wacc, defaults.g);
  const basePerShare = baseResult.valid ? baseResult.perShare : 27.6;

  const sliders: SliderConfig[] = [
    { key: 'wacc', label: '加权平均资本成本 WACC', min: 6.0, max: 12.0, step: 0.25, value: defaults.wacc, format: (v) => `${v.toFixed(2)}%` },
    { key: 'g', label: '永续增长率 g（需小于 WACC）', min: 0.5, max: 4.5, step: 0.25, value: defaults.g, format: (v) => `${v.toFixed(2)}%` },
  ];

  const { grid, update: updateKpis } = buildKpiGrid(4);
  const warnBanner = el('p', 'sandbox__warn-banner');
  warnBanner.hidden = true;

  const waccGridVals = [6.5, 7.0, 8.0, 9.0, 10.0];
  const gGridVals = [1.5, 2.0, 2.5, 3.0, 3.5];

  const matrixWrap = el('div', 'sandbox__viz sandbox__table-wrap');
  const matrixTitle = el('p', 'sandbox__matrix-title', '敏感性矩阵：不同 WACC × g 下的每股价值（元/股）');
  const table = el('table', 'sandbox__matrix');
  matrixWrap.append(matrixTitle, table);

  const renderMatrix = (curWacc: number, curG: number): void => {
    table.replaceChildren();
    const thead = el('thead');
    const hrow = el('tr');
    hrow.append(el('th', undefined, 'WACC \\ g'));
    for (const gv of gGridVals) {
      hrow.append(el('th', undefined, `${gv.toFixed(1)}%`));
    }
    thead.append(hrow);

    const tbody = el('tbody');
    // Find nearest matrix cell
    let nearW = waccGridVals[0];
    let minWDiff = Infinity;
    for (const wv of waccGridVals) {
      if (Math.abs(wv - curWacc) < minWDiff) {
        minWDiff = Math.abs(wv - curWacc);
        nearW = wv;
      }
    }
    let nearG = gGridVals[0];
    let minGDiff = Infinity;
    for (const gv of gGridVals) {
      if (Math.abs(gv - curG) < minGDiff) {
        minGDiff = Math.abs(gv - curG);
        nearG = gv;
      }
    }

    for (const wv of waccGridVals) {
      const tr = el('tr');
      const rowTh = el('th', undefined, `${wv.toFixed(1)}%`);
      rowTh.scope = 'row';
      tr.append(rowTh);

      for (const gv of gGridVals) {
        const res = computeDcf(wv, gv);
        const td = el('td');
        if (!res.valid) {
          td.textContent = '—';
        } else {
          td.textContent = res.perShare.toFixed(2);
          if (wv === nearW && gv === nearG) {
            td.classList.add('is-active');
          } else if (wv === 8.0 && gv === 2.5) {
            td.classList.add('is-base');
          }
        }
        tr.append(td);
      }
      tbody.append(tr);
    }

    table.append(thead, tbody);
  };

  const render = (): void => {
    const res = computeDcf(state.wacc, state.g);
    if (!res.valid) {
      warnBanner.hidden = false;
      warnBanner.textContent = `当前 WACC（${state.wacc.toFixed(2)}%）与永续增长率 g（${state.g.toFixed(2)}%）差值不足 0.50%，Gordon 终值公式要求 WACC > g。请调高 WACC 或调低 g。`;
      updateKpis([
        { id: 'dcf-per-share', label: '每股教学参考价值', value: '口径不成立', note: 'WACC 必须大于 g', tone: 'err' },
        { id: 'dcf-ev', label: '企业价值 EV', value: '—', tone: 'err' },
        { id: 'dcf-tv-share', label: '终值占 EV 比重', value: '—' },
        { id: 'dcf-explicit', label: '5 年显式期现值', value: '—' },
      ]);
      renderMatrix(state.wacc, state.g);
      return;
    }

    warnBanner.hidden = true;
    const vsBasePct = ((res.perShare - basePerShare) / basePerShare) * 100;
    const diffLabel =
      Math.abs(vsBasePct) < 0.05
        ? '当前为课程基准情景'
        : `较基准 ${vsBasePct >= 0 ? '+' : ''}${vsBasePct.toFixed(1)}%`;

    updateKpis([
      {
        id: 'dcf-per-share',
        label: '每股教学参考价值',
        value: fmtCurrency(res.perShare, 2),
        note: diffLabel,
        tone: Math.abs(vsBasePct) < 0.05 ? 'neutral' : vsBasePct > 0 ? 'ok' : 'warn',
      },
      {
        id: 'dcf-ev',
        label: '企业价值 EV / 股权价值',
        value: `${res.ev.toFixed(2)} 亿元`,
        note: `扣除 55 亿元后股权 ${res.equityVal.toFixed(2)} 亿元`,
      },
      {
        id: 'dcf-tv-share',
        label: '终值占 EV 比重',
        value: `${res.tvSharePct.toFixed(1)}%`,
        note: `终值现值 ${res.pvTv.toFixed(2)} 亿元`,
        tone: res.tvSharePct > 80 ? 'warn' : 'neutral',
      },
      {
        id: 'dcf-explicit',
        label: '5 年显式期现值',
        value: `${res.pvExplicit.toFixed(2)} 亿元`,
        note: `占比 ${(100 - res.tvSharePct).toFixed(1)}%`,
      },
    ]);

    renderMatrix(state.wacc, state.g);
  };

  const { container, inputs, outputs } = buildSliders(sliders, state, render);
  body.replaceChildren(container, warnBanner, grid, matrixWrap);
  render();

  root.querySelector('[data-sandbox-reset]')?.addEventListener('click', () => {
    for (const cfg of sliders) {
      state[cfg.key] = cfg.value;
      const inp = inputs.get(cfg.key);
      const out = outputs.get(cfg.key);
      if (inp) inp.value = String(cfg.value);
      if (out) out.textContent = cfg.format(cfg.value);
    }
    render();
  });
}

/* ----------------------------------------------------- 挂载入口 */

const MOUNTERS: Record<SandboxKind, (root: HTMLElement, body: HTMLElement) => void> = {
  'compound-pv': mountCompoundPv,
  leverage: mountLeverage,
  'fund-dca': mountFundDca,
  'options-payoff': mountOptionsPayoff,
  dcf: mountDcf,
};

export function initSandboxes(): void {
  document.querySelectorAll<HTMLElement>('[data-sandbox]').forEach((root) => {
    const kind = root.dataset.sandbox as SandboxKind | undefined;
    const body = root.querySelector<HTMLElement>('[data-sandbox-body]');
    if (!kind || !body || !(kind in MOUNTERS)) return;
    MOUNTERS[kind](root, body);
  });
}
