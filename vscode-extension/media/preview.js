// The SVG preview tab: icon toolbar, zoom (pinch, ⌘/Ctrl-scroll, keys), pan (drag, scroll),
// fit on resize until the user zooms, background choice. Draws the SVG as <img>, sized in CSS
// pixels at the zoom level, so it stays sharp.
(function () {
  const vscode = acquireVsCodeApi();
  const saved = vscode.getState() || {};
  const BACKDROPS = [
    { id: 'checker', name: 'Checkered' },
    { id: 'light', name: 'White' },
    { id: 'dark', name: 'Dark' },
  ];
  const MAX_SIDE = 16000;
  let backdrop = BACKDROPS.some((b) => b.id === saved.backdrop) ? saved.backdrop : 'checker';
  let scale = 1;
  let x = 0;
  let y = 0;
  let autoFit = true;
  let natural = null;

  // 16×16 stroke icons.
  const ICONS = {
    zoomOut: 'M7 12.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM11 11l3.5 3.5M4.5 7h5',
    zoomIn: 'M7 12.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM11 11l3.5 3.5M4.5 7h5M7 4.5v5',
    fit: 'M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4',
    actual: 'M2.5 2.5h11v11h-11zM5.5 6v4.5M10.5 6v4.5M8 6.75v.01M8 9.75v.01',
    background: 'M2.5 2.5h11v11h-11zM2.5 8h11M8 2.5v11M2.5 2.5l5.5 5.5M8 8l5.5 5.5',
    copy: 'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3',
    code: 'M5.5 4 1.5 8l4 4M10.5 4l4 4-4 4',
  };

  function icon(d) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  }

  /** An icon button whose name shows on hover and focus. */
  function button(iconName, name, onClick) {
    const b = document.createElement('button');
    b.className = 'icon';
    b.dataset.tip = name;
    b.setAttribute('aria-label', name);
    b.append(icon(ICONS[iconName]));
    b.addEventListener('click', onClick);
    return b;
  }

  function group(...items) {
    const g = document.createElement('div');
    g.className = 'group';
    g.append(...items);
    return g;
  }

  const toolbar = document.createElement('div');
  toolbar.className = 'toolbar';
  const info = document.createElement('div');
  info.className = 'info';
  const fileName = document.createElement('span');
  fileName.className = 'file';
  const details = document.createElement('span');
  details.className = 'muted details';
  info.append(fileName, details);

  const zoomLabel = document.createElement('button');
  zoomLabel.className = 'icon zoom';
  zoomLabel.dataset.tip = 'Fit to window (0)';
  zoomLabel.setAttribute('aria-label', 'Zoom level. Click to fit');
  zoomLabel.addEventListener('click', fit);

  const backgroundButton = button('background', '', cycleBackdrop);
  const copyButton = button('copy', 'Copy SVG code', () => vscode.postMessage({ type: 'copy' }));

  toolbar.append(
    info,
    group(
      button('zoomOut', 'Zoom out (−)', () => zoomBy(1 / 1.25)),
      zoomLabel,
      button('zoomIn', 'Zoom in (+)', () => zoomBy(1.25))
    ),
    group(
      button('fit', 'Fit to window (0)', fit),
      button('actual', 'Actual size (1)', actualSize),
      backgroundButton
    ),
    group(
      copyButton,
      button('code', 'Open SVG code', () => vscode.postMessage({ type: 'code' }))
    )
  );

  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.tabIndex = 0;
  stage.setAttribute('aria-label', 'SVG preview. Drag to move, pinch to zoom.');
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  const message = document.createElement('div');
  message.className = 'message muted';
  message.textContent = 'Loading…';
  const hint = document.createElement('div');
  hint.className = 'hint muted';
  hint.textContent = 'Pinch or ⌘/Ctrl + scroll to zoom · drag to move · double-click to fit';
  stage.append(img, message, hint);
  document.body.append(toolbar, stage);

  function showBackdrop() {
    stage.dataset.backdrop = backdrop;
    const current = BACKDROPS.find((b) => b.id === backdrop);
    backgroundButton.dataset.tip = `Background: ${current.name} (B)`;
    backgroundButton.setAttribute('aria-label', `Background: ${current.name}. Click to change`);
  }

  function cycleBackdrop() {
    const i = BACKDROPS.findIndex((b) => b.id === backdrop);
    backdrop = BACKDROPS[(i + 1) % BACKDROPS.length].id;
    vscode.setState({ backdrop });
    showBackdrop();
  }

  function maxScale() {
    return natural ? Math.min(64, MAX_SIDE / Math.max(natural.w, natural.h)) : 64;
  }

  function apply() {
    if (!natural) return;
    img.style.width = `${natural.w * scale}px`;
    img.style.height = `${natural.h * scale}px`;
    img.style.left = `${x}px`;
    img.style.top = `${y}px`;
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  }

  function center() {
    const r = stage.getBoundingClientRect();
    x = Math.round((r.width - natural.w * scale) / 2);
    y = Math.round((r.height - natural.h * scale) / 2);
    apply();
  }

  function fit() {
    if (!natural) return;
    const r = stage.getBoundingClientRect();
    const pad = r.width < 400 ? 16 : 40;
    scale = Math.min((r.width - pad * 2) / natural.w, (r.height - pad * 2) / natural.h, maxScale());
    scale = Math.max(scale, 0.01);
    autoFit = true;
    center();
  }

  function actualSize() {
    if (!natural) return;
    scale = 1;
    autoFit = false;
    center();
  }

  /** Zooms by `factor` around a point in the stage, the centre by default. */
  function zoomBy(factor, px, py) {
    if (!natural) return;
    const r = stage.getBoundingClientRect();
    const cx = px ?? r.width / 2;
    const cy = py ?? r.height / 2;
    const next = Math.min(maxScale(), Math.max(0.01, scale * factor));
    x = cx - ((cx - x) * next) / scale;
    y = cy - ((cy - y) * next) / scale;
    scale = next;
    autoFit = false;
    apply();
  }

  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // Trackpad pinch arrives as ctrl + wheel.
        const r = stage.getBoundingClientRect();
        zoomBy(Math.exp(-e.deltaY / 120), e.clientX - r.left, e.clientY - r.top);
      } else {
        x -= e.deltaX;
        y -= e.deltaY;
        autoFit = false;
        apply();
      }
    },
    { passive: false }
  );

  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    drag = { sx: e.clientX - x, sy: e.clientY - y };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    x = e.clientX - drag.sx;
    y = e.clientY - drag.sy;
    autoFit = false;
    apply();
  });
  const endDrag = () => {
    drag = null;
    stage.classList.remove('dragging');
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('dblclick', fit);

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') zoomBy(1.25);
    else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.25);
    else if (e.key === '0') fit();
    else if (e.key === '1') actualSize();
    else if (e.key === 'b' || e.key === 'B') cycleBackdrop();
    else return;
    e.preventDefault();
  });

  // Fit again when the tab changes size, until the user zooms or moves the picture.
  new ResizeObserver(() => {
    if (!natural) return;
    if (autoFit) fit();
    else apply();
  }).observe(stage);

  /** The size an SVG declares: width and height, else its viewBox. Null when it says neither. */
  function declaredSize(text) {
    const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (!root || root.nodeName !== 'svg') return null;
    const px = (v) => (v && /^[\d.]+(px)?$/.test(v.trim()) ? parseFloat(v) : NaN);
    const w = px(root.getAttribute('width'));
    const h = px(root.getAttribute('height'));
    if (w > 0 && h > 0) return { w, h };
    const box = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (box.length === 4 && box[2] > 0 && box[3] > 0) return { w: box[2], h: box[3] };
    return null;
  }

  function formatSize(bytes) {
    return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
  }

  window.addEventListener('message', (event) => {
    const m = event.data;
    if (m.type === 'copied') {
      copyButton.dataset.tip = 'Copied';
      setTimeout(() => (copyButton.dataset.tip = 'Copy SVG code'), 1500);
      return;
    }
    if (m.type === 'missing') {
      fileName.textContent = m.name;
      details.textContent = '';
      message.textContent = 'This file was not found.';
      message.hidden = false;
      img.hidden = true;
      return;
    }
    if (m.type !== 'svg') return;
    fileName.textContent = m.name;
    const firstLoad = !natural;
    img.onload = () => {
      natural = declaredSize(m.svg) || { w: img.naturalWidth || 300, h: img.naturalHeight || 300 };
      details.textContent = `${Math.round(natural.w)} × ${Math.round(natural.h)} · ${formatSize(m.size)}`;
      message.hidden = true;
      img.hidden = false;
      if (firstLoad || autoFit) fit();
      else apply();
    };
    img.onerror = () => {
      details.textContent = formatSize(m.size);
      message.textContent = 'This SVG could not be drawn. Open the code to check it.';
      message.hidden = false;
      img.hidden = true;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(m.svg)}`;
  });

  showBackdrop();
  vscode.postMessage({ type: 'ready' });
})();
