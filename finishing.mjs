import {fontOptions,bundledFaces} from './title-fonts.mjs';
const $ = (id) => document.getElementById(id),
  screen = $('screen'),
  ctx = screen.getContext('2d'),
  note = (t) => {
    $('notice').textContent = t;
  };
const assets = new Map(),
  media = new Map(),
  layers = [],
  marks = [],
  jobs = [];
let chosen = '',
  time = 0,
  playing = false,
  origin = 0,
  rendering = false,
  abort = false,
  session = '',
  postText = '',
  reference = null,
  recorder = null,
  pick = false;
let baseW = 1280,
  baseH = 720,
  audio,
  mix,
  master,
  deliveryAbort;
const current = () => layers.find((l) => l.id === chosen),
  duration = () => Math.max(0.1, ...layers.map((l) => l.at + l.length));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v)),
  id = () => crypto.randomUUID();
const props = {
  at: ['Start (s)', 0, 3600, 0.01],
  length: ['Duration (s)', 0.05, 3600, 0.01],
  offset: ['Source in (s)', 0, 3600, 0.01],
  x: ['Center X', 0, 1, 0.01],
  y: ['Center Y', 0, 1, 0.01],
  scale: ['Scale', 0.05, 4, 0.01],
  rotation: ['Rotation °', -360, 360, 1],
  opacity: ['Opacity', 0, 1, 0.01],
  speed: ['Start speed', 0.25, 4, 0.05],
  endSpeed: ['End speed', 0.25, 4, 0.05],
  fade: ['Fade in (s)', 0, 60, 0.05],
  out: ['Fade out (s)', 0, 60, 0.05],
  gain: ['Volume', 0, 3, 0.05],
  size: ['Text size (% width)', 1, 25, 0.2],
  stroke: ['Outline width', 0, 12, 1],
  shadow: ['Shadow blur', 0, 30, 1],
};
const grades = {
  red: ['Red gain', 0.3, 2, 0.01],
  green: ['Green gain', 0.3, 2, 0.01],
  blue: ['Blue gain', 0.3, 2, 0.01],
  gamma: ['Midtone curve', 0.25, 3, 0.05],
  black: ['Shadow level', 0, 0.4, 0.01],
  white: ['Highlight level', 0.6, 1, 0.01],
  maskX: ['Mask X', 0, 1, 0.01],
  maskY: ['Mask Y', 0, 1, 0.01],
  radius: ['Mask radius', 0.02, 0.5, 0.01],
};
function guarded(fn) {
  return async (e) => {
    try {
      await fn(e);
    } catch (err) {
      note(err.message);
    }
  };
}
function button(name, fn) {
  $(name).onclick = guarded(fn);
}
function engine() {
  if (audio) return;
  audio = new AudioContext();
  master = audio.createGain();
  mix = audio.createMediaStreamDestination();
  master.connect(audio.destination);
  master.connect(mix);
}
const db = await new Promise((ok, no) => {
  const r = indexedDB.open('heart-finishing', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('assets', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function libraryWrite(asset) {
  await new Promise((ok, no) => {
    const tx = db.transaction('assets', 'readwrite');
    tx.objectStore('assets').put(asset);
    tx.oncomplete = ok;
    tx.onerror = () => no(tx.error);
  });
}
function library() {
  const prev = $('library').value;
  $('library').replaceChildren();
  for (const a of assets.values())
    if (a.name.toLowerCase().includes($('search').value.toLowerCase()))
      $('library').add(new Option(a.name, a.id));
  if (assets.has(prev)) $('library').value = prev;
}
async function ingest(file, persist = true) {
  const a = { id: id(), name: file.name, blob: file };
  if (persist) await libraryWrite(a);
  assets.set(a.id, a);
  library();
  $('library').value = a.id;
  return a;
}
function defaults() {
  return {
    id: id(),
    asset: '',
    name: 'Title',
    kind: 'text',
    at: time,
    length: 3,
    offset: 0,
    x: 0.5,
    y: 0.5,
    scale: 1,
    rotation: 0,
    opacity: 1,
    speed: 1,
    endSpeed: 1,
    fade: 0,
    out: 0,
    gain: 1,
    size: 6,
    stroke: 2,
    shadow: 3,
    words: 'Title',
    font: 'Arial',
    emphasis: '',
    fill: '#ffffff',
    outline: '#151515',
    accent: '#ffcc40',
    red: 1,
    green: 1,
    blue: 1,
    gamma: 1,
    black: 0,
    white: 1,
    mask: 'None',
    maskX: 0.5,
    maskY: 0.5,
    radius: 0.15,
    keys: [],
    path: [],
    ease: true,
    clean: false,
  };
}
async function attach(l) {
  const a = assets.get(l.asset);
  if (!a) throw Error('Choose a library asset.');
  const url = URL.createObjectURL(a.blob),
    kind = a.blob.type.startsWith('image/') ? 'image' : a.blob.type.startsWith('audio/') ? 'audio' : 'video';
  const el = kind === 'image' ? new Image() : document.createElement(kind);
  el.preload = 'auto';
  el.playsInline = true;
  try {
    await new Promise((ok, no) => {
      el[kind === 'image' ? 'onload' : 'onloadeddata'] = ok;
      el.onerror = () => no(Error('Browser could not decode ' + a.name));
      el.src = url;
    });
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
  const m = { el, url };
  if (kind !== 'image') {
    engine();
    m.source = audio.createMediaElementSource(el);
    m.gain = audio.createGain();
    m.hp = audio.createBiquadFilter();
    m.hp.type = 'highpass';
    m.hp.frequency.value = 12;
    m.source.connect(m.hp);
    m.comp = audio.createDynamicsCompressor();
    m.comp.threshold.value = -18;
    m.comp.ratio.value = 1;
    m.hp.connect(m.comp);
    m.comp.connect(m.gain);
    m.gain.connect(master);
  }
  media.set(l.id, m);
  l.kind = kind;
  return el;
}
async function addAsset(a, at = time) {
  const l = { ...defaults(), at, asset: a.id, name: a.name };
  const el = await attach(l);
  if (!layers.length && (el.videoWidth || el.naturalWidth)) {
    baseW = el.videoWidth || el.naturalWidth;
    baseH = el.videoHeight || el.naturalHeight;
    canvasSize();
  }
  l.length = Number.isFinite(el.duration) ? el.duration : 3;
  layers.push(l);
  chosen = l.id;
  refresh();
  if (a.blob.type.startsWith('audio/') || a.blob.type.startsWith('video/')) void peaks(a, l.id);
  return l;
}
async function peaks(a, key) {
  if (a.blob.size > 80e6) return;
  try {
    engine();
    const buf = await audio.decodeAudioData(await a.blob.arrayBuffer()),
      s = buf.getChannelData(0),
      m = media.get(key);
    if (!m) return;
    m.beats = [];
    let old = 0,
      last = -1;
    const stride = Math.max(1, Math.floor(buf.sampleRate * 0.04));
    for (let a = 0; a < s.length; a += stride) {
      let power = 0,
        n = 0;
      for (let b = a; b < Math.min(s.length, a + stride); b += 12) {
        power += s[b] * s[b];
        n++;
      }
      power = Math.sqrt(power / Math.max(1, n));
      const at = a / buf.sampleRate;
      if (power > 0.045 && power > old * 1.65 && at - last > 0.18) {
        m.beats.push(at);
        last = at;
      }
      old = old * 0.65 + power * 0.35;
    }
    m.peaks = Array.from({ length: 200 }, (_, i) => {
      let p = 0;
      const from = Math.floor((i * s.length) / 200),
        end = Math.floor(((i + 1) * s.length) / 200);
      for (let n = from; n < end; n += 8) p = Math.max(p, Math.abs(s[n]));
      return p;
    });
    timeline();
  } catch {}
}
function canvasSize() {
  const dims = {
    'Vertical 1080×1920': [1080, 1920],
    'Landscape 1920×1080': [1920, 1080],
    'Square 1080×1080': [1080, 1080],
  };
  [screen.width, screen.height] = dims[$('format').value] || [baseW, baseH];
}
function motion(l, t) {
  const base = { at: 0, x: l.x, y: l.y, scale: l.scale, rotation: l.rotation, opacity: l.opacity };
  return interpolate([base, ...l.keys], t, l.ease);
}
function interpolate(points, t, ease) {
  let a = points[0],
    b;
  for (const p of points) {
    if (p.at <= t) a = p;
    else {
      b = p;
      break;
    }
  }
  if (!b) return a;
  let f = clamp((t - a.at) / (b.at - a.at), 0, 1);
  if (ease) f = f * f * (3 - 2 * f);
  const v = {};
  for (const k of Object.keys(a)) v[k] = a[k] + (b[k] - a[k]) * f;
  return v;
}
function sourceTime(l, t) {
  return l.offset + t * l.speed + ((l.endSpeed - l.speed) * t * t) / (2 * l.length);
}
function sync(l, t, run) {
  const m = media.get(l.id);
  if (!m?.gain) return;
  const el = m.el;
  if (t < 0 || t >= l.length) {
    if (!el.paused) el.pause();
    return;
  }
  const want = Math.min(el.duration - 0.001, sourceTime(l, t));
  if (!Number.isFinite(want)) return;
  if (!el.seeking && Math.abs(el.currentTime - want) > (run ? 0.15 : 0.012))
    el.currentTime = Math.max(0, want);
  el.playbackRate = l.speed + (l.endSpeed - l.speed) * clamp(t / l.length, 0, 1);
  m.gain.gain.value = l.gain * envelope(l, t);
  m.hp.frequency.value = l.clean ? 90 : 12;
  m.comp.ratio.value = l.clean ? 3 : 1;
  if (run && el.paused && want < el.duration - 0.02) el.play().catch(() => {});
  if (!run && !el.paused) el.pause();
}
const envelope = (l, t) => Math.min(1, l.fade ? t / l.fade : 1, l.out ? (l.length - t) / l.out : 1);
function textLayer(l, w) {
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const lines = l.words.split('\n').map((line) =>
    line.split(/(\s+)/).map((word) => {
      const key = wordKey(word),
        override = l.wordStyles?.find((item) => item.key === key);
      const style = override ? { ...l, ...override } : l;
      const font = (style.italic?'italic ':'')+(style.bold===false?'':'bold ') + (w * style.size) / 100 + 'px ' + JSON.stringify(style.font);
      ctx.font = font;
      return { word, style, font, width: ctx.measureText(word).width, key, override };
    }),
  );
  const widths = lines.map((row) => row.reduce((n, item) => n + item.width, 0)),
    longest = Math.max(1, ...widths);
  if (longest > w * 0.96) ctx.scale((w * 0.96) / longest, (w * 0.96) / longest);
  const height = w * 0.012 * Math.max(l.size, ...(l.wordStyles || []).map((item) => item.size || l.size));
  lines.forEach((row, i) => {
    let x = -widths[i] / 2;
    const y = (i - (lines.length - 1) / 2) * height;
    for (const { word, style, font, width, key, override } of row) {
      ctx.font = font;
      ctx.fillStyle = override?.fill ?? (key && key === wordKey(l.emphasis) ? l.accent : l.fill);
      ctx.strokeStyle = style.outline;
      ctx.lineWidth = style.stroke;
      ctx.shadowBlur = style.shadow;
      ctx.shadowColor = '#000';
      if (style.stroke) ctx.strokeText(word, x, y);
      ctx.fillText(word, x, y);
      x += width;
    }
  });
}
const scratch = document.createElement('canvas'),
  px = scratch.getContext('2d', { willReadFrequently: true });
function grade(l) {
  const key = [l.red, l.green, l.blue, l.gamma, l.black, l.white].join('/');
  const m = media.get(l.id);
  if (key === m.gradeKey) return m.filter;
  const ns = 'http://www.w3.org/2000/svg';
  if (!m.svg) {
    m.svg = document.createElementNS(ns, 'svg');
    m.svg.setAttribute('width', '0');
    m.svg.setAttribute('height', '0');
    document.body.append(m.svg);
  }
  const fid = 'grade-' + l.id,
    filter = document.createElementNS(ns, 'filter'),
    transfer = document.createElementNS(ns, 'feComponentTransfer');
  filter.id = fid;
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  for (const [i, ch] of ['R', 'G', 'B'].entries()) {
    const node = document.createElementNS(ns, 'feFunc' + ch);
    node.setAttribute('type', 'gamma');
    node.setAttribute('amplitude', [l.red, l.green, l.blue][i] * (l.white - l.black));
    node.setAttribute('exponent', 1 / l.gamma);
    node.setAttribute('offset', l.black);
    transfer.append(node);
  }
  filter.append(transfer);
  m.svg.replaceChildren(filter);
  m.gradeKey = key;
  m.filter =
    l.red === 1 && l.green === 1 && l.blue === 1 && l.gamma === 1 && l.black === 0 && l.white === 1
      ? 'none'
      : 'url(#' + fid + ')';
  return m.filter;
}
function draw() {
  const w = screen.width,
    h = screen.height;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  for (const l of layers) {
    const t = time - l.at;
    sync(l, t, playing);
    if (t < 0 || t >= l.length || l.kind === 'audio') continue;
    const m = motion(l, t);
    ctx.save();
    ctx.translate(w * m.x, h * m.y);
    ctx.rotate((m.rotation * Math.PI) / 180);
    ctx.scale(m.scale, m.scale);
    ctx.globalAlpha = clamp(m.opacity * envelope(l, t), 0, 1);
    if (l.kind === 'text') textLayer(l, w);
    else {
      const el = media.get(l.id)?.el,
        ew = el?.videoWidth || el?.naturalWidth,
        eh = el?.videoHeight || el?.naturalHeight;
      if (ew && eh) {
        const f = Math.min(w / ew, h / eh),
          dw = ew * f,
          dh = eh * f,
          mask = interpolate([{ at: 0, x: l.maskX, y: l.maskY }, ...l.path], t, false),
          clip = () => {
            ctx.beginPath();
            ctx.arc((mask.x - 0.5) * dw, (mask.y - 0.5) * dh, l.radius * Math.min(dw, dh), 0, 2 * Math.PI);
            ctx.clip();
          };
        ctx.filter = grade(l);
        if (l.mask === 'Circle') clip();
        ctx.drawImage(el, -dw / 2, -dh / 2, dw, dh);
        if (l.mask === 'Blur region') {
          clip();
          ctx.filter = 'blur(' + Math.max(5, w * 0.018) + 'px)';
          ctx.drawImage(el, -dw / 2, -dh / 2, dw, dh);
        }
      }
    }
    ctx.restore();
  }
  $('clock').value = time.toFixed(2) + ' s';
  const cursor = $('tracks').querySelector('.cursor');
  if (cursor) cursor.style.left = (100 * time) / duration() + '%';
}
function pause() {
  playing = false;
  for (const m of media.values()) m.el.pause?.();
  $('play').textContent = 'Play / pause';
}
function seek(t) {
  time = clamp(t, 0, duration());
  origin = performance.now() - time * 1000;
  draw();
}
async function start() {
  engine();
  await audio.resume();
  if (time >= duration() - 0.01) time = 0;
  origin = performance.now() - time * 1000;
  playing = true;
  $('play').textContent = 'Pause';
}
let lastScope = 0;
function frame(now) {
  if (playing) {
    time = Math.min(duration(), (now - origin) / 1000);
    if (time >= duration()) pause();
  }
  draw();
  if (now - lastScope > 220 && $('scope').offsetWidth) {
    scope();
    lastScope = now;
  }
  requestAnimationFrame(frame);
}
function sample(el) {
  scratch.width = 64;
  scratch.height = 36;
  px.drawImage(el, 0, 0, 64, 36);
  return px.getImageData(0, 0, 64, 36).data;
}
function scope() {
  const c = $('scope').getContext('2d'),
    s = sample(screen),
    bins = new Uint32Array(256);
  c.fillStyle = '#141414';
  c.fillRect(0, 0, 256, 80);
  c.fillStyle = '#79cfb0';
  for (let i = 0; i < s.length; i += 4) {
    const y = Math.round(0.213 * s[i] + 0.715 * s[i + 1] + 0.072 * s[i + 2]);
    bins[y]++;
    if ($('scopeMode').value === 'Waveform') c.fillRect(((i / 4) % 64) * 4, 79 - (y * 79) / 255, 2, 1);
  }
  if ($('scopeMode').value === 'Histogram') {
    const max = Math.max(...bins);
    bins.forEach((n, i) => c.fillRect(i, 80 - (n / max) * 78, 1, (n / max) * 78));
  }
}
function rgbMean(el) {
  const s = sample(el),
    v = [0, 0, 0];
  for (let i = 0; i < s.length; i += 4) for (let c = 0; c < 3; c++) v[c] += s[i + c];
  return v.map((n) => n / (s.length / 4));
}
function snap(t) {
  if (!$('snap').checked) return t;
  const points = [
    0,
    ...marks,
    ...layers.filter((l) => l.id !== chosen).flatMap((l) => [l.at, l.at + l.length]),
  ];
  const near = points.reduce((a, b) => (Math.abs(t - a) < Math.abs(t - b) ? a : b));
  return Math.abs(t - near) < 0.13 ? near : t;
}
function timeline() {
  const root = $('tracks'),
    d = duration();
  root.replaceChildren();
  root.style.width = 100 * Number($('zoom').value) + '%';
  const ruler = document.createElement('div');
  ruler.className = 'lane';
  ruler.textContent = '0 s';
  ruler.onclick = (e) => {
    const r = ruler.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * d);
  };
  root.append(ruler);
  for (const l of layers) {
    const row = document.createElement('div'),
      b = document.createElement('button');
    row.className = 'lane';
    b.className = 'clip' + (l.id === chosen ? ' active' : '');
    b.style.left = (100 * l.at) / d + '%';
    b.style.width = (100 * l.length) / d + '%';
    b.textContent = l.name;
    row.append(b);
    root.append(row);
    const data = media.get(l.id)?.peaks;
    if (data) {
      const c = document.createElement('canvas');
      c.width = 200;
      c.height = 28;
      b.append(c);
      const g = c.getContext('2d');
      g.fillStyle = 'white';
      data.forEach((p, i) => g.fillRect(i, 14 - 14 * p, 1, Math.max(1, 28 * p)));
    }
    b.onpointerdown = (e) => {
      if (rendering) return;
      const first = l.at,
        originalLength = l.length,
        x = e.clientX,
        width = root.clientWidth,
        rightEdge = b.getBoundingClientRect().right - x < 8;
      chosen = l.id;
      b.setPointerCapture(e.pointerId);
      b.onpointermove = (ev) => {
        if (rightEdge) {
          l.length = Math.max(0.05, snap(first + originalLength + ((ev.clientX - x) * d) / width) - first);
          b.style.width = (100 * l.length) / d + '%';
          return;
        }
        l.at = clamp(snap(first + ((ev.clientX - x) * d) / width), 0, 3600);
        b.style.left = (100 * l.at) / d + '%';
        $('at').value = l.at;
      };
      b.onpointerup = b.onpointercancel = () => {
        b.onpointermove = null;
        refresh();
      };
    };
  }
  for (const t of marks) {
    const line = document.createElement('i');
    line.className = 'mark';
    line.style.left = (100 * t) / d + '%';
    root.append(line);
  }
  const cursor = document.createElement('i');
  cursor.className = 'cursor';
  root.append(cursor);
}
function refresh() {
  $('selected').replaceChildren(...layers.map((l) => new Option(l.name, l.id)));
  $('selected').value = chosen;
  const l = current();
  if (l)
    for (const k of [
      ...Object.keys(props),
      ...Object.keys(grades),
      'mask',
      'words',
      'emphasis',
      'fill',
      'accent',
      'outline',
      'font',
      'ease',
      'clean',
    ]) {
      if ($(k).type === 'checkbox') $(k).checked = l[k];
      else $(k).value = l[k];
    }
  timeline();
  draw();
  if (current()) paintWordControls();
}
function field(parent, key, name, type) {
  const lab = document.createElement('label'),
    input = document.createElement('input');
  input.id = key;
  input.type = type;
  lab.append(name, input);
  $(parent).append(lab);
  return input;
}
for (const [parent, defs] of [
  ['props', props],
  ['grade', grades],
])
  for (const [key, [name, min, max, step]] of Object.entries(defs)) {
    const el = field(parent, key, name, 'number');
    Object.assign(el, { min, max, step });
    el.onchange = () => {
      const l = current();
      if (l) {
        l[key] = clamp(Number(el.value) || 0, min, max);
        refresh();
      }
    };
  }
for (const [key, name] of [
  ['fill', 'Text color'],
  ['outline', 'Outline color'],
  ['accent', 'Emphasis color'],
])
  field('colors', key, name, 'color');
for (const [key, name] of [
  ['ease', 'Ease keyframes'],
  ['clean', 'Clean dialogue (rumble + compression)'],
])
  field('props', key, name, 'checkbox');
for (const k of ['mask', 'words', 'emphasis', 'fill', 'accent', 'outline', 'font', 'ease', 'clean'])
  $(k).oninput = () => {
    const l = current();
    if (l) {
      l[k] = $(k).type === 'checkbox' ? $(k).checked : $(k).value;
      if (k === 'words') {
        l.name = l.words.slice(0, 32) || 'Title';
        timeline();
      }
    }
  };
$('files').onchange = guarded(async () => {
  for (const file of $('files').files) await ingest(file);
  $('files').value = '';
  note('Library updated. Select an asset and add it at the playhead.');
});
$('search').oninput = library;
$('selected').onchange = () => {
  chosen = $('selected').value;
  refresh();
};
$('zoom').oninput = timeline;
$('format').onchange = canvasSize;
button('add', () => {
  const asset = assets.get($('library').value);
  if (!asset) throw Error('Import an asset first.');
  return addAsset(asset);
});
button('title', () => {
  const l = defaults();
  layers.push(l);
  chosen = l.id;
  refresh();
});
button('remove', () => {
  const i = layers.indexOf(current());
  if (i < 0) return;
  const [l] = layers.splice(i, 1),
    m = media.get(l.id);
  if (m) {
    m.el.pause?.();
    m.source?.disconnect();
    m.gain?.disconnect();
    m.svg?.remove();
    URL.revokeObjectURL(m.url);
    media.delete(l.id);
  }
  chosen = layers.at(-1)?.id || '';
  refresh();
});
button('front', () => {
  const i = layers.indexOf(current());
  if (i >= 0) {
    layers.push(layers.splice(i, 1)[0]);
    refresh();
  }
});
button('play', () => (playing ? pause() : start()));
for (const [key, step] of [
  ['prev', -1],
  ['next', 1],
])
  button(key, () => {
    pause();
    seek(time + step / Number($('fps').value));
  });
button('marker', () => {
  marks.push(time);
  timeline();
});
button('key', () => {
  const l = current();
  if (!l) return;
  const at = clamp(time - l.at, 0, l.length),
    p = { at };
  for (const k of ['x', 'y', 'scale', 'rotation', 'opacity']) p[k] = l[k];
  l.keys = l.keys.filter((q) => Math.abs(q.at - at) > 0.015);
  l.keys.push(p);
  l.keys.sort((a, b) => a.at - b.at);
  note('Saved keyframe at ' + at.toFixed(2) + ' s into layer.');
});
button('removeKey', () => {
  const l = current();
  if (!l?.keys.length) return;
  const t = time - l.at,
    nearest = l.keys.reduce((a, b) => (Math.abs(a.at - t) < Math.abs(b.at - t) ? a : b));
  l.keys.splice(l.keys.indexOf(nearest), 1);
});
for (const [btn, save] of [
  ['saveStyle', true],
  ['loadStyle', false],
])
  button(btn, () => {
    const l = current();
    if (l?.kind !== 'text') throw Error('Select a text layer.');
    const key = 'heart-title-template-' + $('channel').value;
    if (save) {
      const style = {};
      for (const k of [
        'font',
        'fill',
        'accent',
        'outline',
        'size',
        'stroke',
        'shadow',
        'fade',
        'out',
        'x',
        'y',
        'scale',
        'rotation',
        'ease',
        'keys',
      ])
        style[k] = l[k];
      localStorage.setItem(key, JSON.stringify(style));
    } else {
      const s = localStorage.getItem(key);
      if (!s) throw Error('Save a template for this channel first.');
      Object.assign(l, JSON.parse(s));
      refresh();
    }
  });
$('srt').onchange = guarded(async () => {
  const raw = await $('srt').files[0].text(),
    clock = (s) =>
      s
        .replace(',', '.')
        .split(':')
        .reduce((a, b) => a * 60 + Number(b), 0);
  for (const m of raw
    .replaceAll('\r', '')
    .matchAll(/(\d+:\d+:\d+[,.]\d+) --> (\d+:\d+:\d+[,.]\d+)[^\n]*\n([\s\S]*?)(?=\n\n|$)/g)) {
    const l = defaults();
    l.at = clock(m[1]);
    l.length = clock(m[2]) - l.at;
    l.words = m[3].trim();
    l.name = l.words.slice(0, 32);
    l.y = 0.8;
    layers.push(l);
    chosen = l.id;
  }
  refresh();
});
button('ref', () => {
  reference = rgbMean(screen);
  note('Reference color sampled at playhead.');
});
button('match', () => {
  const l = current(),
    el = media.get(chosen)?.el;
  if (!reference || !el || l.kind === 'audio') throw Error('Sample a reference, then select a visual shot.');
  const v = rgbMean(el);
  for (const [i, k] of ['red', 'green', 'blue'].entries())
    l[k] = clamp(reference[i] / Math.max(1, v[i]), 0.3, 2);
  refresh();
});
button('record', async () => {
  if (recorder) {
    recorder.stop();
    return;
  }
  const at = time,
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let rec;
  try {
    rec = new MediaRecorder(stream);
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
  const parts = [];
  rec.ondataavailable = (e) => parts.push(e.data);
  rec.onstop = guarded(async () => {
    stream.getTracks().forEach((t) => t.stop());
    recorder = null;
    $('record').textContent = 'Record narration here';
    pause();
    const file = new File(parts, 'Narration ' + new Date().toLocaleTimeString(), { type: rec.mimeType });
    await addAsset(await ingest(file), at);
  });
  rec.start();
  recorder = rec;
  $('record').textContent = 'Stop narration';
  if (layers.length) await start();
});
button('track', () => {
  if (current()?.kind !== 'video') throw Error('Select a video layer.');
  pause();
  pick = true;
  note('Click the object on the monitor. Tracking samples its appearance through the selected clip.');
});
function waitSeek(el, t) {
  return new Promise((ok, no) => {
    if (Math.abs(el.currentTime - t) < 0.005) return ok();
    const timer = setTimeout(() => {
      el.onseeked = null;
      no(Error('Video seek timed out.'));
    }, 5000);
    el.onseeked = () => {
      clearTimeout(timer);
      ok();
    };
    el.currentTime = t;
  });
}
screen.onclick = guarded(async (e) => {
  if (!pick) return;
  pick = false;
  const l = current(),
    m = media.get(chosen);
  if (l?.kind !== 'video') return;
  const r = screen.getBoundingClientRect(),
    w = screen.width,
    h = screen.height,
    fit = Math.min(r.width / w, r.height / h),
    t = clamp(time - l.at, 0, l.length),
    p = motion(l, t);
  const dx = ((e.clientX - r.left - (r.width - w * fit) / 2) / fit - p.x * w) / p.scale,
    dy = ((e.clientY - r.top - (r.height - h * fit) / 2) / fit - p.y * h) / p.scale;
  const rad = (-p.rotation * Math.PI) / 180,
    k = Math.min(w / m.el.videoWidth, h / m.el.videoHeight);
  let x = clamp((dx * Math.cos(rad) - dy * Math.sin(rad)) / (k * m.el.videoWidth) + 0.5, 0, 1),
    y = clamp((dx * Math.sin(rad) + dy * Math.cos(rad)) / (k * m.el.videoHeight) + 0.5, 0, 1);
  const v = document.createElement('video');
  v.muted = true;
  v.src = m.url;
  await new Promise((ok, no) => {
    v.onloadeddata = ok;
    v.onerror = no;
  });
  const path = [{ at: t, x, y }];
  let prev = null;
  const step = Math.max(0.15, (l.length - t) / 150);
  for (let at = t; at < l.length; at += step) {
    await waitSeek(v, Math.min(v.duration - 0.01, sourceTime(l, at)));
    const frame = sample(v);
    const cx = clamp(Math.round(x * 63), 2, 61),
      cy = clamp(Math.round(y * 35), 2, 33);
    let bx = cx,
      by = cy,
      best = Infinity;
    if (prev) {
      for (let yy = Math.max(2, cy - 4); yy <= Math.min(33, cy + 4); yy++)
        for (let xx = Math.max(2, cx - 5); xx <= Math.min(61, cx + 5); xx++) {
          let diff = Math.abs(cx - xx) + Math.abs(cy - yy);
          for (let j = -2; j <= 2; j++)
            for (let i = -2; i <= 2; i++)
              for (let c = 0; c < 3; c++)
                diff += Math.abs(
                  prev[4 * ((cy + j) * 64 + cx + i) + c] - frame[4 * ((yy + j) * 64 + xx + i) + c],
                );
          if (diff < best) {
            best = diff;
            bx = xx;
            by = yy;
          }
        }
      x = bx / 63;
      y = by / 35;
      path.push({ at, x, y });
    }
    prev = frame;
  }
  l.path = path;
  l.maskX = path[0].x;
  l.maskY = path[0].y;
  if (l.mask === 'None') l.mask = 'Blur region';
  refresh();
  note('Tracking complete. Play through to check for drift.');
});
const api = 'http://127.0.0.1:8937';
async function req(route, body, signal) {
  const r = await fetch(api + route, {
    method: 'POST',
    headers: { 'x-studio-request': '1', 'x-studio-session': session },
    body,
    signal,
  });
  if (!r.ok) throw Error((await r.json()).error || 'Delivery failed');
  return r;
}
function jobsList() {
  const root = $('jobs');
  root.replaceChildren();
  for (const j of jobs) {
    const el = document.createElement(j.url ? 'a' : 'p');
    el.textContent = j.name + ' · ' + j.state;
    if (j.url) {
      el.href = j.url;
      el.download = j.name + (postText ? '.zip' : '.mp4');
    }
    root.append(el);
  }
}
button('queue', () => {
  if (!layers.length) throw Error('Add a layer first.');
  jobs.push({
    name: $('format').value.split(' ')[0] + '-' + (jobs.length + 1),
    format: $('format').value,
    fps: +$('fps').value,
    normalize: $('normalize').checked,
    state: 'Queued',
  });
  jobsList();
});
function capture(job) {
  return new Promise(async (resolve, reject) => {
    let stream, record, watch;
    try {
      pause();
      seek(0);
      for (const l of layers) {
        const m = media.get(l.id);
        if (l.at === 0 && m?.gain) await waitSeek(m.el, l.offset);
      }
      engine();
      await audio.resume();
      draw();
      stream = screen.captureStream(job.fps);
      stream.addTrack(mix.stream.getAudioTracks()[0].clone());
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4'].find(
        MediaRecorder.isTypeSupported,
      );
      if (!mime) throw Error('This browser cannot record the finishing canvas.');
      record = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16000000 });
      const parts = [];
      record.ondataavailable = (e) => parts.push(e.data);
      record.onstop = () => {
        clearInterval(watch);
        stream.getTracks().forEach((t) => t.stop());
        pause();
        abort ? reject(Error('Cancelled.')) : resolve(new Blob(parts, { type: mime }));
      };
      record.onerror = (e) => {
        clearInterval(watch);
        stream.getTracks().forEach((t) => t.stop());
        pause();
        reject(e.error || Error('Recording failed'));
      };
      record.start(500);
      await start();
      watch = setInterval(() => {
        if (abort || !playing) {
          clearInterval(watch);
          if (record.state !== 'inactive') record.stop();
        }
      }, 25);
    } catch (e) {
      clearInterval(watch);
      stream?.getTracks().forEach((t) => t.stop());
      reject(e);
    }
  });
}
button('deliver', async () => {
  if (rendering) return;
  if (!jobs.some((j) => j.state === 'Queued')) throw Error('Queue an output variant first.');
  const format = $('format').value,
    at = time;
  pause();
  rendering = true;
  abort = false;
  const locked = [...document.querySelectorAll('button,input,select,textarea,summary')].filter(
    (e) => e !== $('stop'),
  );
  locked.forEach((e) => (e.disabled = true));
  try {
    session = (await (await req('/session', '{}')).json()).id;
    for (const j of jobs.filter((j) => j.state === 'Queued')) {
      try {
        $('format').value = j.format;
        canvasSize();
        j.state = 'Recording';
        jobsList();
        const blob = await capture(j);
        deliveryAbort = new AbortController();
        j.state = 'Encoding';
        jobsList();
        const mp4 = await (
          await req('/finish-delivery?normalize=' + Number(j.normalize), blob, deliveryAbort.signal)
        ).blob();
        if (abort) throw Error('Cancelled.');
        const result = postText.trim()
          ? await (
              await req(
                '/export-package',
                JSON.stringify({ markdown: postText, finishing: true }),
                deliveryAbort.signal,
              )
            ).blob()
          : mp4;
        j.url = URL.createObjectURL(result);
        j.state = 'Download';
        jobsList();
      } catch (e) {
        j.state = abort ? 'Cancelled' : 'Failed';
        jobsList();
        throw e;
      }
    }
  } finally {
    rendering = false;
    deliveryAbort = null;
    $('format').value = format;
    canvasSize();
    seek(at);
    locked.forEach((e) => (e.disabled = false));
  }
});
button('stop', async () => {
  if (rendering) {
    abort = true;
    deliveryAbort?.abort();
    if (session) await req('/cancel', '{}');
  }
});
button('close', () => {
  pause();
  if (recorder) recorder.stop();
  parent === window ? location.assign('./') : parent.postMessage({ type: 'finish-close' }, location.origin);
});
async function initialize(data) {
  fontOptions($('font'),data.fonts||[]);
  await Promise.all((data.titles||[]).filter(t=>bundledFaces.includes(t.font)).map(t=>document.fonts.load('16px '+JSON.stringify(t.font))));
  if (data.video) {
    const file = new File([data.video], data.name || 'Studio edit.mp4', { type: 'video/mp4' });
    await addAsset(await ingest(file, false), 0);
  }
  for (const title of data.titles || []) {
    const l = { ...defaults(), ...title, id: id() };
    layers.push(l);
    chosen = l.id;
  }
  postText = data.markdown || '';
  refresh();
}
const saved = await new Promise((ok, no) => {
  const r = db.transaction('assets').objectStore('assets').getAll();
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
for (const a of saved) assets.set(a.id, a);
library();
canvasSize();
refresh();
requestAnimationFrame(frame);
window.addEventListener(
  'message',
  guarded(async (e) => {
    if (e.origin !== location.origin || e.source !== parent) return;
    if (e.data.type === 'finish-open') await initialize(e.data);
    if (e.data.type === 'finish-leave' && !rendering) $('close').click();
  }),
);
if (parent !== window) parent.postMessage({ type: 'finish-ready' }, location.origin);

button('beats', () => {
  const l = current(),
    beats = media.get(chosen)?.beats;
  if (!beats?.length) throw Error('Select a decoded audio track with detectable attacks.');
  for (const beat of beats) {
    if (beat < l.offset || beat > sourceTime(l, l.length)) continue;
    let a = 0,
      b = l.length;
    for (let i = 0; i < 18; i++) {
      const mid = (a + b) / 2;
      if (sourceTime(l, mid) < beat) a = mid;
      else b = mid;
    }
    marks.push(l.at + (a + b) / 2);
  }
  timeline();
  note('Audio attack markers added. Snap clip edges to these lines.');
});
button('dissolve', () => {
  const l = current(),
    prior = layers
      .slice(0, layers.indexOf(l))
      .filter((x) => x.kind !== 'audio')
      .at(-1);
  if (!prior) throw Error('Select a visual layer above another visual layer.');
  const fade = Math.min(0.5, l.length / 2, prior.length / 2);
  l.at = prior.at + prior.length - fade;
  l.fade = fade;
  refresh();
});
const presetKey = 'heart-output-presets';
function presets() {
  return JSON.parse(localStorage.getItem(presetKey) || '{}');
}
function listPresets() {
  $('presets').replaceChildren(...Object.keys(presets()).map((k) => new Option(k, k)));
}
button('savePreset', () => {
  const name = $('presetName').value.trim();
  if (!name) throw Error('Name this delivery preset.');
  const all = presets();
  Object.defineProperty(all, name, {
    value: { format: $('format').value, fps: $('fps').value, normalize: $('normalize').checked },
    enumerable: true,
    configurable: true,
  });
  localStorage.setItem(presetKey, JSON.stringify(all));
  listPresets();
  $('presets').value = name;
});
button('applyPreset', () => {
  const p = presets()[$('presets').value];
  if (!p) return;
  $('format').value = p.format;
  $('fps').value = p.fps;
  $('normalize').checked = p.normalize;
  canvasSize();
});
listPresets();
button('saveProject', async () => {
  for (const key of new Set(layers.map((l) => l.asset).filter(Boolean))) await libraryWrite(assets.get(key));
  localStorage.setItem(
    'heart-finishing-project',
    JSON.stringify({ layers, marks, baseW, baseH, postText, format: $('format').value, fps: $('fps').value }),
  );
  note('Saved finishing project and referenced media in this browser.');
});
button('restoreProject', async () => {
  const data = JSON.parse(localStorage.getItem('heart-finishing-project') || 'null');
  if (!data) throw Error('Save a finishing project first.');
  if (layers.length && !confirm('Replace the open finishing timeline with the saved project?')) return;
  pause();
  for (const m of media.values()) {
    m.el.pause?.();
    m.source?.disconnect();
    m.gain?.disconnect();
    m.svg?.remove();
    URL.revokeObjectURL(m.url);
  }
  media.clear();
  layers.length = 0;
  for (const savedLayer of data.layers) {
    const l = { ...defaults(), ...savedLayer };
    if (l.asset) {
      await attach(l);
      void peaks(assets.get(l.asset), l.id);
    }
    layers.push(l);
  }
  baseW = data.baseW;
  baseH = data.baseH;
  postText = data.postText;
  marks.splice(0, marks.length, ...data.marks);
  $('format').value = data.format;
  $('fps').value = data.fps;
  chosen = layers.at(-1)?.id || '';
  canvasSize();
  seek(0);
  refresh();
});

screen.onpointerdown = (e) => {
  if (pick || rendering || playing) return;
  const l = current();
  if (!l || l.kind === 'audio') return;
  const rect = screen.getBoundingClientRect(),
    scale = Math.min(rect.width / screen.width, rect.height / screen.height);
  const start = { x: e.clientX, y: e.clientY, layerX: l.x, layerY: l.y };
  screen.setPointerCapture(e.pointerId);
  const cx=rect.left+rect.width/2+(l.x-.5)*screen.width*scale,cy=rect.top+rect.height/2+(l.y-.5)*screen.height*scale;
  const angle=ev=>Math.atan2(ev.clientY-cy,ev.clientX-cx)*180/Math.PI,firstAngle=angle(e),rotation=l.rotation;
  screen.onpointermove = (ev) => {
    if(e.shiftKey){l.rotation=Math.round((rotation+angle(ev)-firstAngle+540)%360-180);$('rotation').value=l.rotation;return;}
    l.x = clamp(start.layerX + (ev.clientX - start.x) / (screen.width * scale), 0, 1);
    l.y = clamp(start.layerY + (ev.clientY - start.y) / (screen.height * scale), 0, 1);
    $('x').value = l.x.toFixed(3);
    $('y').value = l.y.toFixed(3);
  };
  screen.onpointerup = screen.onpointercancel = () => {
    screen.onpointermove = null;
  };
};
document.addEventListener(
  'keydown',
  guarded(async (e) => {
    if (
      rendering ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target.closest('input,textarea,select,button,summary')
    )
      return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (playing) pause();
      else await start();
    }
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
      pause();
      seek(time + (e.code === 'ArrowRight' ? 1 : -1) / Number($('fps').value));
    }
  }),
);

function wordKey(text) {
  return text.toLocaleLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}
const wordFields = ['font', 'size', 'stroke', 'shadow', 'fill', 'outline'];
function paintWordControls() {
  const l = current();
  if (!l) return;
  const key = wordKey(l.emphasis),
    item = $('styleTarget').value === 'word' && l.wordStyles?.find((v) => v.key === key);
  for (const name of wordFields) $(name).value = item?.[name] ?? l[name];
}
$('styleTarget').onchange = paintWordControls;
$('emphasis').addEventListener('input', paintWordControls);
for (const name of wordFields) {
  for (const event of ['input', 'change'])
    $(name).addEventListener(
      event,
      (e) => {
        const l = current();
        if (!l || $('styleTarget').value !== 'word') return;
        e.stopImmediatePropagation();
        const key = wordKey(l.emphasis);
        if (!key) {
          note('Enter the word to style first.');
          return;
        }
        l.wordStyles ||= [];
        let item = l.wordStyles.find((v) => v.key === key);
        if (!item) {
          item = { key };
          l.wordStyles.push(item);
        }
        item[name] = props[name]
          ? clamp(Number($(name).value), props[name][1], props[name][2])
          : $(name).value;
      },
      true,
    );
}
button('clearWord', () => {
  const l = current();
  if (!l) return;
  l.wordStyles = (l.wordStyles || []).filter((item) => item.key !== wordKey(l.emphasis));
  paintWordControls();
});
