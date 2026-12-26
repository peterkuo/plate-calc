'use strict';

const el = id => document.getElementById(id);
const STORAGE_LANG_KEY = 'plate-calc.language';
const STORAGE_STATE_KEY = 'plate-calc.state.v1';
const SVG_NS = 'http://www.w3.org/2000/svg';

const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const toastUndo = el('toastUndo');

let toastTimer = 0;
let undoHandler = null;
let count = 0; // kept for compatibility with template site.js update guard semantics

function showToast(message, durationMs = 1800, undoLabel = '', onUndo = null) {
  if (!toast || !toastText) return;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (onUndo && undoLabel) {
    undoHandler = onUndo;
    toastUndo.textContent = undoLabel;
    toastUndo.hidden = false;
  } else {
    undoHandler = null;
    toastUndo.hidden = true;
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    undoHandler = null;
    toastUndo.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

toastUndo.onclick = () => {
  const fn = undoHandler;
  undoHandler = null;
  toastUndo.hidden = true;
  clearTimeout(toastTimer);
  toast.classList.remove('show');
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
  if (typeof fn === 'function') fn();
};

// Global unexpected error recovery escape hatch.
function reportFatal() {
  const t = currentMessages();
  showToast(t.errorRecovery, 6000, t.resetPlates, () => {
    state = PlateEngine.createDefaultState();
    saveState();
    render();
  });
}
window.addEventListener('error', reportFatal);
window.addEventListener('unhandledrejection', reportFatal);

// Language selection
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(STORAGE_LANG_KEY)); } catch {}
el('version').textContent = RELEASE + ' · Beta';
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function currentMessages() {
  return messages[currentLang()] || messages.en;
}

function fmt(tpl, vars = {}) {
  return String(tpl ?? '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
}

// Persistent state with schemaVersion + safe self-healing on corrupt JSON.
function loadState() {
  let state = PlateEngine.createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state = PlateEngine.sanitizeState(parsed);
      }
    }
  } catch {
    state = PlateEngine.createDefaultState();
  }
  const fromHash = PlateEngine.parseHash(location.hash);
  if (fromHash) {
    if (fromHash.unit) {
      state.unit = fromHash.unit;
      state.step = fromHash.unit === 'kg' ? 2.5 : 5;
    }
    if (typeof fromHash.target === 'number') state.target = fromHash.target;
    if (typeof fromHash.barWeight === 'number') {
      state.barWeight = fromHash.barWeight;
      state.barId = fromHash.barId || 'custom';
    }
    if (typeof fromHash.collarEach === 'number') state.collarEach = fromHash.collarEach;
  }
  return state;
}

let state = loadState();
let lastSummaryText = '';

function saveState() {
  try {
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
  } catch {}
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function renderBarbellSvg(load, t) {
  const svg = el('barbellSvg');
  svg.replaceChildren();

  const W = 420;
  const H = 176;
  const cy = H / 2;

  // Soft floor shadow baseline
  svg.append(svgEl('rect', { x: 18, y: H - 14, width: W - 36, height: 3, rx: 1.5, fill: '#dfddd3' }));

  // Expand combo into individual plates ordered heaviest (innermost) to lightest (outermost).
  const expanded = [];
  for (const item of load.plates) {
    for (let i = 0; i < item.count; i++) expanded.push(item);
  }

  // Sleeve geometry
  const shaftLeft = 10;
  const collarX = 88;
  const collarW = 18;
  const loadStart = collarX + collarW + 2;
  const maxLoadSpan = 266;
  const collarEndSpace = load.collarPair > 0 ? 22 : 0;
  const availSpan = maxLoadSpan - collarEndSpace;

  const rawWidth = expanded.reduce((s, p) => s + (p.t || 14) + 3, 0);
  const scaleX = rawWidth > availSpan ? availSpan / rawWidth : 1;

  // Knurled main shaft
  svg.append(svgEl('rect', { x: shaftLeft, y: cy - 8, width: 78, height: 16, rx: 3, fill: '#c8c6bd', stroke: '#929088', 'stroke-width': 1 }));
  for (let kx = 18; kx < 82; kx += 7) {
    svg.append(svgEl('line', { x1: kx, y1: cy - 6, x2: kx + 2, y2: cy + 6, stroke: '#9a988f', 'stroke-width': 0.9, opacity: 0.7 }));
  }

  // Inner bar flange / collar stop
  svg.append(svgEl('rect', { x: collarX, y: cy - 21, width: collarW, height: 42, rx: 3, fill: '#9ca3a8', stroke: '#6d747a', 'stroke-width': 1.2 }));
  svg.append(svgEl('rect', { x: collarX + 3, y: cy - 19, width: 5, height: 38, rx: 1.5, fill: '#d6dade', opacity: 0.55 }));

  // Chrome loading sleeve extending past plates
  const sleeveWidth = Math.max(240, rawWidth * scaleX + collarEndSpace + 42);
  const sleeveEnd = Math.min(W - 14, loadStart + sleeveWidth);
  svg.append(svgEl('rect', { x: loadStart, y: cy - 12, width: sleeveEnd - loadStart, height: 24, rx: 3, fill: '#d6d9dc', stroke: '#8c9399', 'stroke-width': 1.1 }));
  svg.append(svgEl('rect', { x: loadStart + 2, y: cy - 8, width: sleeveEnd - loadStart - 4, height: 6, rx: 2, fill: '#f2f4f5', opacity: 0.75 }));

  // Render stacked plates
  let cursorX = loadStart + 1;
  const maxPlateHalfH = 68;
  for (const p of expanded) {
    const pw = Math.max(8, (p.t || 14) * scaleX);
    const ph = Math.max(40, Math.round((p.h || 0.6) * maxPlateHalfH * 2));
    const py = cy - ph / 2;

    svg.append(svgEl('rect', {
      x: cursorX.toFixed(1), y: py.toFixed(1), width: pw.toFixed(1), height: ph.toFixed(1),
      rx: Math.min(5, pw * 0.25).toFixed(1), fill: p.color, stroke: p.rim, 'stroke-width': 1.3
    }));

    // Subtle sheen highlight strip
    svg.append(svgEl('rect', {
      x: (cursorX + pw * 0.18).toFixed(1), y: (py + 4).toFixed(1),
      width: Math.max(1.5, pw * 0.16).toFixed(1), height: (ph - 8).toFixed(1),
      rx: 1, fill: '#ffffff', opacity: 0.18
    }));

    // Embossed plate weight text (rotated if narrow, horizontal if wide)
    const labelStr = PlateEngine.formatWeight(p.w);
    if (pw >= 12) {
      const txt = svgEl('text', {
        x: (cursorX + pw / 2).toFixed(1),
        y: (cy + 1).toFixed(1),
        fill: p.text,
        'font-size': pw >= 19 ? (labelStr.length >= 4 ? '9.5' : '11') : '9',
        'font-weight': '700',
        'text-anchor': 'middle',
        'dominant-baseline': 'middle',
        'font-family': 'system-ui, sans-serif'
      });
      if (pw < 17 || labelStr.length >= 3) {
        txt.setAttribute('transform', `rotate(-90 ${(cursorX + pw / 2).toFixed(1)} ${cy})`);
      }
      txt.textContent = labelStr;
      svg.append(txt);
    }

    cursorX += pw + 2.5 * scaleX;
  }

  // Optional end competition collar clamp
  if (load.collarPair > 0) {
    const cx = Math.min(sleeveEnd - 18, cursorX + 2);
    svg.append(svgEl('rect', { x: cx.toFixed(1), y: cy - 22, width: 16, height: 44, rx: 3, fill: '#5d656c', stroke: '#343a40', 'stroke-width': 1.2 }));
    svg.append(svgEl('rect', { x: (cx + 4).toFixed(1), y: cy - 28, width: 8, height: 7, rx: 2, fill: '#343a40' }));
  }

  svg.setAttribute('aria-label', fmt(t.diagramLabel, { w: PlateEngine.formatWeight(load.perSideWeight), u: state.unit }));
}

function makePlateChip(item, unit, t, clickable = false) {
  const chip = document.createElement(clickable ? 'button' : 'span');
  if (clickable) chip.type = 'button';
  chip.className = 'plate-chip';
  chip.setAttribute('role', 'listitem');
  const dot = document.createElement('span');
  dot.className = 'chip-dot';
  dot.style.backgroundColor = item.color;
  const label = document.createElement('span');
  label.textContent = item.count > 1
    ? `${fmt(t.pairCountFmt, { n: item.count })} ${PlateEngine.formatWeight(item.w)} ${unit}`
    : `${PlateEngine.formatWeight(item.w)} ${unit}`;
  chip.append(dot, label);
  return chip;
}

function renderBarAndCollarOptions(t) {
  const barSelect = el('barSelect');
  const prevBar = state.barId;
  barSelect.replaceChildren();
  for (const preset of PlateEngine.BAR_PRESETS[state.unit]) {
    const opt = new Option(fmt(t[preset.key], { w: `${PlateEngine.formatWeight(preset.w)} ${state.unit}` }), preset.id);
    barSelect.add(opt);
  }
  barSelect.add(new Option(t.barCustom, 'custom'));
  barSelect.value = prevBar === 'custom' || !PlateEngine.BAR_PRESETS[state.unit].some(p => p.id === prevBar) ? 'custom' : prevBar;
  el('customBarWrap').hidden = barSelect.value !== 'custom';
  el('customBarWeight').max = String(PlateEngine.MAX_BAR[state.unit]);
  if (document.activeElement !== el('customBarWeight')) {
    el('customBarWeight').value = PlateEngine.formatWeight(state.barWeight);
  }

  const collarSelect = el('collarSelect');
  collarSelect.replaceChildren();
  for (const cw of PlateEngine.COLLAR_PRESETS[state.unit]) {
    const label = cw === 0 ? t.noCollars : fmt(t.collarPairFmt, { w: `${PlateEngine.formatWeight(cw * 2)} ${state.unit}` });
    collarSelect.add(new Option(label, String(cw)));
  }
  collarSelect.value = PlateEngine.COLLAR_PRESETS[state.unit].some(v => Math.abs(v - state.collarEach) < 0.001)
    ? String(PlateEngine.COLLAR_PRESETS[state.unit].find(v => Math.abs(v - state.collarEach) < 0.001))
    : '0';
}

function renderQuickChips(t) {
  const row = el('quickChips');
  row.replaceChildren();
  const steps = PlateEngine.QUICK_STEPS[state.unit];
  for (const s of steps) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quick-chip';
    btn.textContent = `+${PlateEngine.formatWeight(s)}`;
    btn.setAttribute('aria-label', fmt(t.increaseBy, { w: `${PlateEngine.formatWeight(s)} ${state.unit}` }));
    btn.onclick = () => {
      state.step = s;
      setTargetWeight(state.target + s);
    };
    row.append(btn);
  }
}

function renderWarmupList(t) {
  const list = el('warmupList');
  list.replaceChildren();
  const rows = PlateEngine.generateWarmups(state.target, state.barWeight, state.collarEach, state.plates[state.unit], state.unit);
  for (const r of rows) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'warmup-row' + (Math.abs(r.weight - state.target) < 0.001 ? ' active' : '');

    const pct = document.createElement('span');
    pct.className = 'wu-pct';
    pct.textContent = r.isBar ? t.barTag : r.label;

    const wt = document.createElement('span');
    wt.className = 'wu-weight';
    wt.dir = 'ltr';
    wt.textContent = `${PlateEngine.formatWeight(r.weight)} ${state.unit}`;

    const reps = document.createElement('span');
    reps.className = 'wu-reps';
    reps.textContent = r.isWork ? t.workSet : r.reps;

    const platesBox = document.createElement('span');
    platesBox.className = 'wu-plates';
    platesBox.dir = 'ltr';
    if (!r.load.plates.length) {
      const empty = document.createElement('span');
      empty.className = 'empty-chip';
      empty.textContent = t.emptyBar;
      platesBox.append(empty);
    } else {
      for (const p of r.load.plates) {
        for (let i = 0; i < p.count; i++) {
          const badge = document.createElement('span');
          badge.className = 'mini-plate';
          badge.style.backgroundColor = p.color;
          badge.style.color = p.text;
          badge.style.borderColor = p.rim;
          badge.textContent = PlateEngine.formatWeight(p.w);
          platesBox.append(badge);
        }
      }
    }

    btn.append(pct, wt, reps, platesBox);
    btn.onclick = () => {
      // Load preview directly onto the hero barbell without changing the working set? Keep UX simple: set target.
      setTargetWeight(r.weight);
    };
    li.append(btn);
    list.append(li);
  }
}

function renderReversePanel(t) {
  const inv = state.plates[state.unit];
  const palette = el('reversePalette');
  palette.replaceChildren();
  for (const p of inv) {
    if (!p.enabled && !state.reverseStack.includes(p.w)) continue;
    const pad = document.createElement('button');
    pad.type = 'button';
    pad.className = 'plate-pad';
    pad.style.backgroundColor = p.color;
    pad.style.color = p.text;
    pad.style.borderColor = p.rim;
    pad.textContent = `+${PlateEngine.formatWeight(p.w)}`;
    pad.setAttribute('aria-label', fmt(t.increaseBy, { w: `${PlateEngine.formatWeight(p.w)} ${state.unit}` }));
    pad.onclick = () => {
      if (state.reverseStack.length >= PlateEngine.MAX_PLATES_PER_SIDE * 2) return;
      state.reverseStack.push(p.w);
      saveState();
      renderReversePanel(currentMessages());
    };
    palette.append(pad);
  }

  const rev = PlateEngine.reverseSummary(state.reverseStack, state.barWeight, state.collarEach, inv);
  el('reverseTotal').textContent = `${PlateEngine.formatWeight(rev.actual)} ${state.unit}`;
  const altUnit = state.unit === 'kg' ? 'lb' : 'kg';
  const altVal = PlateEngine.convertWeight(rev.actual, state.unit, altUnit);
  el('reverseAlt').textContent = `≈ ${PlateEngine.formatWeight(altVal)} ${altUnit}`;

  const chips = el('reverseStackChips');
  chips.replaceChildren();
  if (!rev.ordered.length) {
    const empty = document.createElement('span');
    empty.className = 'empty-chip';
    empty.textContent = t.emptyBar;
    chips.append(empty);
  } else {
    rev.ordered.forEach((p, idx) => {
      const btn = makePlateChip(p, state.unit, t, true);
      btn.setAttribute('aria-label', `${fmt(t.decreaseBy, { w: PlateEngine.formatWeight(p.w) })} ${state.unit}`);
      btn.onclick = () => {
        state.reverseStack.splice(idx, 1);
        saveState();
        renderReversePanel(currentMessages());
      };
      chips.append(btn);
    });
  }

  el('reverseUndo').disabled = state.reverseStack.length === 0;
  el('reverseClear').disabled = state.reverseStack.length === 0;
}

function renderInventoryPanel(t) {
  const list = el('inventoryList');
  list.replaceChildren();
  const inv = state.plates[state.unit];
  const defaultWeights = new Set(PlateEngine.DEFAULT_PLATES[state.unit].map(p => PlateEngine.toMilli(p.w)));

  inv.forEach((p, idx) => {
    const li = document.createElement('li');
    li.className = 'inv-row' + (p.enabled ? '' : ' disabled');

    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.className = 'inv-toggle';
    toggle.checked = p.enabled;
    toggle.setAttribute('aria-label', `${PlateEngine.formatWeight(p.w)} ${state.unit}`);
    toggle.onchange = () => {
      p.enabled = toggle.checked;
      saveState();
      render();
    };

    const wt = document.createElement('div');
    wt.className = 'inv-weight';
    wt.dir = 'ltr';
    const dot = document.createElement('span');
    dot.className = 'chip-dot';
    dot.style.backgroundColor = p.color;
    const text = document.createElement('span');
    text.textContent = `${PlateEngine.formatWeight(p.w)} ${state.unit}`;
    wt.append(dot, text);

    const pairsBox = document.createElement('div');
    pairsBox.className = 'inv-pairs';
    pairsBox.dir = 'ltr';
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'pair-btn';
    minus.textContent = '−';
    minus.setAttribute('aria-label', fmt(t.decreaseBy, { w: '1' }));
    minus.onclick = () => {
      p.pairs = Math.max(0, p.pairs - 1);
      if (p.pairs === 0) p.enabled = false;
      saveState();
      render();
    };
    const num = document.createElement('span');
    num.textContent = String(p.pairs);
    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'pair-btn';
    plus.textContent = '+';
    plus.setAttribute('aria-label', fmt(t.increaseBy, { w: '1' }));
    plus.onclick = () => {
      p.pairs = Math.min(PlateEngine.MAX_PAIRS, p.pairs + 1);
      if (p.pairs > 0) p.enabled = true;
      saveState();
      render();
    };
    pairsBox.append(minus, num, plus);

    li.append(toggle, wt, pairsBox);

    if (!defaultWeights.has(PlateEngine.toMilli(p.w))) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'del-btn';
      del.textContent = '×';
      del.setAttribute('aria-label', `${t.clear} ${PlateEngine.formatWeight(p.w)}`);
      del.onclick = () => {
        inv.splice(idx, 1);
        saveState();
        render();
      };
      li.append(del);
    } else {
      const spacer = document.createElement('span');
      spacer.setAttribute('aria-hidden', 'true');
      li.append(spacer);
    }

    list.append(li);
  });
}

function buildSummaryText(load, t) {
  const altUnit = state.unit === 'kg' ? 'lb' : 'kg';
  const altVal = PlateEngine.convertWeight(load.actual, state.unit, altUnit);
  const sideText = load.plates.length
    ? load.plates.map(p => (p.count > 1 ? `${p.count}×${PlateEngine.formatWeight(p.w)}` : PlateEngine.formatWeight(p.w))).join(' + ') + ' ' + state.unit
    : t.emptyBar;
  return `${PlateEngine.formatWeight(load.actual)} ${state.unit} (≈ ${PlateEngine.formatWeight(altVal)} ${altUnit}) · ${fmt(t.formulaBar, { w: `${PlateEngine.formatWeight(load.bar)} ${state.unit}` })} · ${t.perSideLabel}: ${sideText}`;
}

function renderTabs() {
  const map = {
    warmup: ['tabWarmup', 'panelWarmup'],
    reverse: ['tabReverse', 'panelReverse'],
    inventory: ['tabInventory', 'panelInventory']
  };
  for (const [key, [tabId, panelId]] of Object.entries(map)) {
    const active = state.tab === key;
    const tabBtn = el(tabId);
    tabBtn.classList.toggle('active', active);
    tabBtn.setAttribute('aria-selected', String(active));
    el(panelId).hidden = !active;
  }
}

function render() {
  const t = currentMessages();
  const load = PlateEngine.calculateLoad(state.target, state.barWeight, state.collarEach, state.plates[state.unit]);
  const altUnit = state.unit === 'kg' ? 'lb' : 'kg';
  const altVal = PlateEngine.convertWeight(load.actual, state.unit, altUnit);

  el('totalValue').textContent = PlateEngine.formatWeight(load.actual);
  el('totalUnit').textContent = state.unit;
  el('inputUnit').textContent = state.unit;
  el('altConversion').textContent = `≈ ${PlateEngine.formatWeight(altVal)} ${altUnit}`;

  el('unitKg').classList.toggle('active', state.unit === 'kg');
  el('unitKg').setAttribute('aria-pressed', String(state.unit === 'kg'));
  el('unitLb').classList.toggle('active', state.unit === 'lb');
  el('unitLb').setAttribute('aria-pressed', String(state.unit === 'lb'));

  const stepLabel = PlateEngine.formatWeight(state.step);
  el('stepDown').textContent = `−${stepLabel}`;
  el('stepUp').textContent = `+${stepLabel}`;
  el('stepDown').setAttribute('aria-label', fmt(t.decreaseBy, { w: `${stepLabel} ${state.unit}` }));
  el('stepUp').setAttribute('aria-label', fmt(t.increaseBy, { w: `${stepLabel} ${state.unit}` }));

  if (document.activeElement !== el('targetWeight')) {
    el('targetWeight').value = PlateEngine.formatWeight(state.target);
  }

  // Load status banner (non-exact / min / max / sleeve hint)
  const statusEl = el('loadStatus');
  statusEl.replaceChildren();
  let statusMsg = '';
  let applyTarget = null;
  if (load.belowMin) {
    statusMsg = fmt(t.belowMinFmt, { w: PlateEngine.formatWeight(load.minLoadable), u: state.unit });
    applyTarget = load.minLoadable;
  } else if (load.aboveMax) {
    statusMsg = fmt(t.overMaxFmt, { w: PlateEngine.formatWeight(load.maxLoadable), u: state.unit });
    applyTarget = load.actual;
  } else if (!load.exact) {
    const sign = load.delta >= 0 ? '+' : '';
    statusMsg = fmt(t.nearestFmt, {
      w: PlateEngine.formatWeight(load.actual),
      u: state.unit,
      d: `${sign}${PlateEngine.formatWeight(load.delta)} ${state.unit}`
    });
    applyTarget = load.actual;
  } else if (load.overSleeve) {
    statusMsg = fmt(t.overSleeveWarn, { n: load.plateCountPerSide });
  }
  if (statusMsg) {
    const msgSpan = document.createElement('span');
    msgSpan.textContent = statusMsg;
    statusEl.append(msgSpan);
    if (applyTarget !== null && Math.abs(applyTarget - state.target) > 0.001) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'status-apply';
      btn.textContent = t.applyBtn;
      btn.onclick = () => setTargetWeight(applyTarget);
      statusEl.append(btn);
    }
    statusEl.hidden = false;
  } else {
    statusEl.hidden = true;
  }

  renderBarbellSvg(load, t);

  el('perSideTotal').textContent = `${PlateEngine.formatWeight(load.perSideWeight)} ${state.unit}`;
  const chips = el('plateChips');
  chips.replaceChildren();
  if (!load.plates.length) {
    const empty = document.createElement('span');
    empty.className = 'empty-chip';
    empty.textContent = t.emptyBar;
    chips.append(empty);
  } else {
    for (const p of load.plates) chips.append(makePlateChip(p, state.unit, t));
  }

  const parts = [fmt(t.formulaBar, { w: `${PlateEngine.formatWeight(load.bar)} ${state.unit}` })];
  if (load.collarPair > 0) parts.push(fmt(t.formulaCollars, { w: `${PlateEngine.formatWeight(load.collarPair)} ${state.unit}` }));
  if (load.perSideWeight > 0) parts.push(fmt(t.formulaSide, { w: `${PlateEngine.formatWeight(load.perSideWeight)} ${state.unit}` }));
  el('formulaLine').textContent = parts.join(' + ');

  lastSummaryText = buildSummaryText(load, t);

  renderBarAndCollarOptions(t);
  renderQuickChips(t);
  renderTabs();
  renderWarmupList(t);
  renderReversePanel(t);
  renderInventoryPanel(t);
}

function setTargetWeight(next) {
  const max = PlateEngine.MAX_TARGET[state.unit];
  const clamped = Math.max(0, Math.min(max, Math.round((Number(next) || 0) * 100) / 100));
  state.target = clamped;
  saveState();
  render();
}

function switchUnit(nextUnit) {
  if (state.unit === nextUnit) return;
  const prev = { ...state, reverseStack: [...state.reverseStack] };
  const oldUnit = state.unit;
  state.unit = nextUnit;
  state.target = Math.min(PlateEngine.MAX_TARGET[nextUnit], Math.max(0, PlateEngine.convertWeight(state.target, oldUnit, nextUnit)));
  const presetMatch = PlateEngine.BAR_PRESETS[nextUnit].find(p => p.id === state.barId);
  if (presetMatch) state.barWeight = presetMatch.w;
  else state.barWeight = PlateEngine.convertWeight(state.barWeight, oldUnit, nextUnit);
  state.collarEach = 0;
  state.step = nextUnit === 'kg' ? 2.5 : 5;
  state.reverseStack = [];
  saveState();
  render();
  const t = currentMessages();
  showToast(fmt(t.switchUnitToast, { u: nextUnit }), 3500, t.undo, () => {
    state = prev;
    saveState();
    render();
  });
}

function translate() {
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const val = t[node.dataset.text];
    if (val !== undefined) node.textContent = val;
  }
  for (const node of document.querySelectorAll('[data-aria]')) {
    const val = t[node.dataset.aria];
    if (val !== undefined) node.setAttribute('aria-label', val);
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'plate-calc', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  render();
}

async function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function shareUrl() {
  if (location.protocol === 'file:') return '';
  const base = location.origin + location.pathname;
  return base + PlateEngine.encodeHash(state);
}

// Event wiring
language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(STORAGE_LANG_KEY, choice);
    else localStorage.removeItem(STORAGE_LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });

el('help').onclick = () => dialog.showModal();

el('unitKg').onclick = () => switchUnit('kg');
el('unitLb').onclick = () => switchUnit('lb');

el('stepDown').onclick = () => setTargetWeight(state.target - state.step);
el('stepUp').onclick = () => setTargetWeight(state.target + state.step);

const targetInput = el('targetWeight');
targetInput.addEventListener('input', () => {
  const cleaned = targetInput.value.replace(',', '.').replace(/[^\d.]/g, '');
  const val = parseFloat(cleaned);
  if (Number.isFinite(val)) {
    state.target = Math.max(0, Math.min(PlateEngine.MAX_TARGET[state.unit], Math.round(val * 100) / 100));
    saveState();
    render();
  }
});
targetInput.addEventListener('blur', () => {
  targetInput.value = PlateEngine.formatWeight(state.target);
});
targetInput.addEventListener('keydown', event => {
  if (event.key === 'ArrowUp') { event.preventDefault(); setTargetWeight(state.target + state.step); }
  else if (event.key === 'ArrowDown') { event.preventDefault(); setTargetWeight(state.target - state.step); }
  else if (event.key === 'Enter') { targetInput.blur(); }
});

el('barSelect').onchange = () => {
  const val = el('barSelect').value;
  state.barId = val;
  if (val !== 'custom') {
    const preset = PlateEngine.BAR_PRESETS[state.unit].find(p => p.id === val);
    if (preset) state.barWeight = preset.w;
  }
  saveState();
  render();
};

el('customBarWeight').addEventListener('input', () => {
  const val = parseFloat(el('customBarWeight').value);
  if (Number.isFinite(val) && val >= 0) {
    state.barWeight = Math.min(PlateEngine.MAX_BAR[state.unit], Math.round(val * 100) / 100);
    state.barId = 'custom';
    saveState();
    render();
  }
});

el('collarSelect').onchange = () => {
  const val = parseFloat(el('collarSelect').value);
  state.collarEach = Number.isFinite(val) && val >= 0 ? val : 0;
  saveState();
  render();
};

el('copyLoad').onclick = async () => {
  const t = currentMessages();
  const ok = await copyText(lastSummaryText);
  showToast(ok ? t.copied : t.copyFailed);
};

el('shareBtn').onclick = async () => {
  const t = currentMessages();
  const link = shareUrl();
  const text = link ? `${lastSummaryText}\n${link}` : lastSummaryText;
  if (navigator.share) {
    try {
      await navigator.share({ title: t.appTitle, text: lastSummaryText, ...(link ? { url: link } : {}) });
      showToast(t.shared);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  const ok = await copyText(text);
  showToast(ok ? t.copied : t.copyFailed);
};

el('tabWarmup').onclick = () => { state.tab = 'warmup'; saveState(); renderTabs(); };
el('tabReverse').onclick = () => { state.tab = 'reverse'; saveState(); renderTabs(); };
el('tabInventory').onclick = () => { state.tab = 'inventory'; saveState(); renderTabs(); };

el('reverseUndo').onclick = () => {
  if (!state.reverseStack.length) return;
  state.reverseStack.pop();
  saveState();
  renderReversePanel(currentMessages());
};

el('reverseClear').onclick = () => {
  if (!state.reverseStack.length) return;
  const prev = [...state.reverseStack];
  state.reverseStack = [];
  saveState();
  renderReversePanel(currentMessages());
  const t = currentMessages();
  showToast(t.clearedDone, 4000, t.undo, () => {
    state.reverseStack = prev;
    saveState();
    renderReversePanel(currentMessages());
  });
};

el('reverseApply').onclick = () => {
  const rev = PlateEngine.reverseSummary(state.reverseStack, state.barWeight, state.collarEach, state.plates[state.unit]);
  setTargetWeight(rev.actual);
  state.tab = 'warmup';
  saveState();
  renderTabs();
};

el('customPlateForm').onsubmit = event => {
  event.preventDefault();
  const t = currentMessages();
  const raw = parseFloat(el('customPlateWeight').value);
  if (!Number.isFinite(raw) || raw <= 0 || raw > PlateEngine.MAX_BAR[state.unit] * 2) {
    showToast(t.plateInvalid);
    return;
  }
  const m = PlateEngine.toMilli(raw);
  const inv = state.plates[state.unit];
  const existing = inv.find(p => PlateEngine.toMilli(p.w) === m);
  if (existing) {
    existing.enabled = true;
    existing.pairs = Math.min(PlateEngine.MAX_PAIRS, existing.pairs + 1);
  } else {
    inv.push({
      w: PlateEngine.fromMilli(m),
      pairs: 2,
      enabled: true,
      color: '#5c6b73',
      rim: '#3d494f',
      text: '#fffdf9',
      h: Math.max(0.36, Math.min(0.95, 0.34 + (raw / (state.unit === 'kg' ? 35 : 75)))),
      t: 13
    });
    inv.sort((a, b) => b.w - a.w);
  }
  el('customPlateWeight').value = '';
  saveState();
  render();
  showToast(t.plateAdded);
};

el('resetInventory').onclick = () => {
  const prev = state.plates[state.unit].map(p => ({ ...p }));
  state.plates[state.unit] = PlateEngine.clonePlates(state.unit);
  saveState();
  render();
  const t = currentMessages();
  showToast(t.resetDone, 4000, t.undo, () => {
    state.plates[state.unit] = prev;
    saveState();
    render();
  });
};

el('exportJson').onclick = () => {
  const t = currentMessages();
  const payload = JSON.stringify({ app: 'plate-calc', version: RELEASE, exportedAt: new Date().toISOString(), state }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = `plate-calc-backup-${RELEASE}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(t.exportedDone);
};

el('importJsonInput').onchange = async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  const t = currentMessages();
  try {
    const parsed = JSON.parse(await file.text());
    const nextRaw = parsed && typeof parsed === 'object' && parsed.state ? parsed.state : parsed;
    if (!nextRaw || typeof nextRaw !== 'object' || !('plates' in nextRaw || 'target' in nextRaw)) {
      throw Error('Invalid schema');
    }
    state = PlateEngine.sanitizeState(nextRaw);
    saveState();
    render();
    showToast(t.importedDone);
  } catch {
    showToast(t.importFailed);
  }
};

// Keyboard shortcuts: '?' opens help, Esc closes dialog
document.addEventListener('keydown', event => {
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!dialog.open) {
      event.preventDefault();
      dialog.showModal();
    }
  }
});

translate();
