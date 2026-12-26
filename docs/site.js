const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const canvas = $('canvas'),
  ctx = canvas.getContext('2d');
const scrub = $('input[type=range]'),
  overlay = $('input[type=checkbox]'),
  play = $('#play');
let fighter,
  selected = 0,
  data,
  sheet,
  timer;
function draw() {
  if (!data) return;
  const { frames, origin = 273, zoom = 1 } = data.actions[selected];
  const frame = frames[Number(scrub.value) - 1];
  ctx.clearRect(0, 0, 620, 450);
  ctx.save();
  ctx.translate(origin, 407);
  ctx.scale(zoom, zoom);
  ctx.imageSmoothingEnabled = false;
  let active = false;
  for (const part of [frame, frame.projectile]) {
    if (!part) continue;
    const [x, y, w, h, a, b] = data.tiles[part.key];
    ctx.save();
    ctx.translate(part.x ?? 0, part.y ?? 0);
    ctx.drawImage(sheet, x, y, w, h, -a, -b, w, h);
    if (overlay.checked)
      for (const [kind, l, t, r, d] of part.boxes) {
        const attack = kind === 1;
        active ||= attack;
        ctx.strokeStyle = attack ? '#ff5240' : '#4fcdf9';
        ctx.lineWidth = 2 / zoom;
        ctx.fillStyle = ctx.strokeStyle + '30';
        ctx.fillRect(l, t, r - l, d - t);
        ctx.strokeRect(l, t, r - l, d - t);
      }
    ctx.restore();
  }
  ctx.restore();
  $('output').textContent = scrub.value + ' / ' + frames.length;
  $('.status').textContent = active ? 'Active hitbox' : '';
}
function pause() {
  clearInterval(timer);
  timer = null;
  play.textContent = '▶︎';
  play.setAttribute('aria-label', 'Play move');
}
function choose(i) {
  pause();
  selected = i;
  const { frames } = data.actions[i];
  scrub.max = frames.length;
  const contact = frames.findIndex((f) => f.projectile || f.boxes.some((box) => box[0] === 1));
  scrub.value = contact < 0 ? Math.ceil(frames.length * 0.6) : contact + 1;
  $$('#attacks button').forEach((btn, j) => btn.setAttribute('aria-pressed', i === j));
  draw();
}
const tabs = $$('.tabs button');
const roster = [...$$('#roster button')];
const renzo = (id) => id === 'sol' || id === 'tide';
const skeleton = $('.guard-stage svg');
const boneButton = $('.bones');
let models = false;
let request = 0;

boneButton.onclick = () => {
  const visible = skeleton.classList.toggle('visible');
  boneButton.setAttribute('aria-pressed', visible);
  boneButton.textContent = visible ? 'Hide skeleton' : 'Show skeleton';
};

async function showGuard(id, name, token) {
  const base = 'guards/' + id;
  const image = $('.guard-stage img');
  image.src = base + '.png';
  image.alt = name + ' in an illustrated guard';
  $('.guard-details h3').textContent = name;
  $('.guard-details .btn').href = base + '.obone';
  $('.guard-details .manifest').href = base + '.png';
  const summary = $('.guard-summary');
  summary.textContent = 'Loading rig…';
  boneButton.disabled = true;
  skeleton.replaceChildren();
  try {
    const [bones] = await Promise.all([fetch(base + '.json').then((r) => r.json()), image.decode()]);
    if (token !== request) return;
    skeleton.setAttribute('viewBox', [0, 0, image.naturalWidth, image.naturalHeight].join(' '));
    for (const [x, y, tx, ty] of bones) {
      const line = document.createElementNS(skeleton.namespaceURI, 'path');
      line.setAttribute('d', 'M' + x + ' ' + y + 'L' + tx + ' ' + ty);
      skeleton.append(line);
    }
    for (const [x, y] of bones) {
      const joint = document.createElementNS(skeleton.namespaceURI, 'circle');
      joint.setAttribute('cx', x);
      joint.setAttribute('cy', y);
      joint.setAttribute('r', 5);
      skeleton.append(joint);
    }
    summary.textContent = bones.length + ' layers · ' + bones.length + ' bones';
    boneButton.disabled = false;
  } catch {
    if (token === request)
      summary.textContent = 'Could not load this guard. Select the fighter to retry.';
  }
}

async function load(which) {
  const token = ++request;
  if (!renzo(which) || !renzo(fighter)) selected = 0;
  fighter = which;
  const guard = !models && !renzo(which);
  const button = roster.find((b) => b.dataset.side === which);
  const name = button.textContent.trim();
  const hero = $('.fighter');
  hero.src = button.querySelector('img').src;
  hero.alt = name + (renzo(which) ? ' throwing a straight punch' : ' in guard');
  hero.classList.toggle('guard', !renzo(which));
  hero.classList.toggle('model', models);
  $('.select strong').textContent = name;
  document.body.classList.toggle('tide', which === 'tide');
  roster.forEach((b) => b.setAttribute('aria-pressed', b === button));
  $('#guard-lab').hidden = !guard;
  $('#move-lab').hidden = guard;
  pause();
  data = null;
  ctx.clearRect(0, 0, 620, 450);
  $('#attacks').replaceChildren();
  if (guard) return showGuard(which, name, token);
  const base = models ? 'three/' + which : which;
  $('.status').textContent = 'Loading sprites…';
  play.disabled = scrub.disabled = true;
  try {
    const img = new Image();
    img.src = base + (models ? '-moves.png' : '-moves.webp');
    const [json] = await Promise.all([fetch(base + '.json').then((r) => r.json()), img.decode()]);
    if (token !== request) return;
    sheet = img;
    data = json;
    data.actions.forEach((m, i) => {
      const btn = document.createElement('button');
      for (const [tag, text] of [
        ['kbd', m.button ? 'ASDZXC'['xyzabc'.indexOf(m.button)] : m.name === 'Walk' ? '→' : '–'],
        ['span', m.name],
        ['b', m.damage],
      ]) {
        const el = document.createElement(tag);
        el.textContent = text;
        btn.append(el);
      }
      btn.onclick = () => choose(i);
      $('#attacks').append(btn);
    });
    play.disabled = scrub.disabled = false;
    choose(selected);
  } catch {
    if (token === request)
      $('.status').textContent = 'Could not load sprites. Retry with a fighter tab.';
  }
}
function setEdition(useModels) {
  if (models === useModels) return;
  models = useModels;
  tabs.forEach((b) => b.setAttribute('aria-pressed', (b.dataset.edition === 'models') === models));
  $('#roster').classList.toggle('models', models);
  $('#illustrated-pack').hidden = models;
  $('#models-pack').hidden = !models;
  for (const b of roster) {
    const id = b.dataset.side;
    if (renzo(id)) b.hidden = models;
    else if (id === 'renzo') b.hidden = !models;
    else b.querySelector('img').src = (models ? 'three/' : 'guards/') + id + '.png';
  }
  if (models && renzo(fighter)) load('renzo');
  else if (!models && fighter === 'renzo') load('sol');
  else load(fighter);
}
tabs.forEach((b) => (b.onclick = () => setEdition(b.dataset.edition === 'models')));
$$('.select button').forEach(
  (button, i) =>
    (button.onclick = () => {
      const visible = roster.filter((b) => !b.hidden);
      const at = visible.findIndex((b) => b.dataset.side === fighter);
      load(visible[(at + (i ? 1 : -1) + visible.length) % visible.length].dataset.side);
    }),
);
roster.forEach((b) => (b.onclick = () => load(b.dataset.side)));
scrub.oninput = () => {
  pause();
  draw();
};
overlay.onchange = draw;
play.onclick = () => {
  if (timer) return pause();
  scrub.value = 1;
  draw();
  play.textContent = 'Ⅱ';
  play.setAttribute('aria-label', 'Pause move');
  timer = setInterval(() => {
    scrub.value = (Number(scrub.value) % Number(scrub.max)) + 1;
    draw();
  }, 1000 / 15);
};
$$('video').forEach(
  (v) =>
    (v.onplay = () => {
      pause();
      for (const other of $$('video')) if (other !== v) other.pause();
    }),
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
const params = new URLSearchParams(location.search);
const initial = roster.find((b) => b.dataset.side === params.get('fighter') && !b.hidden);
if (params.get('view') === '3d') {
  fighter = initial?.dataset.side ?? 'bennu';
  setEdition(true);
} else load(initial?.dataset.side ?? 'bennu');

// Positions on the 402 × 392 artboard, measured from the top left.
const positions = {
  head: [192, 74],
  wrapRight: [177, 141],
  fistRight: [215, 125],
  bootRight: [10, 307],
};
const board = $('.board');
function showPart(button) {
  const img = button.querySelector('img');
  if (!img.naturalWidth) return;
  const [x, y] = positions[button.dataset.part];
  const w = img.naturalWidth / 4,
    h = img.naturalHeight / 4;
  const scale = Math.min(board.clientWidth / 402, board.clientHeight / 392);
  Object.assign($('.crop').style, {
    left: board.clientWidth / 2 + (x - 201) * scale + 'px',
    top: board.clientHeight / 2 + (y - 196) * scale + 'px',
    width: w * scale + 'px',
    height: h * scale + 'px',
  });
  $$('[data-part]').forEach((b) => b.setAttribute('aria-pressed', b === button));
  $('.measure').textContent =
    button.querySelector('code').textContent +
    ' · ' +
    img.naturalWidth +
    ' × ' +
    img.naturalHeight +
    ' px ÷ 4 = ' +
    w +
    ' × ' +
    h +
    ' units at (' +
    x +
    ', ' +
    y +
    ')';
}
const refreshPart = () => showPart($('[data-part][aria-pressed=true]'));
for (const b of $$('[data-part]')) {
  b.onclick = () => showPart(b);
  b.querySelector('img').addEventListener('load', refreshPart);
}
new ResizeObserver(refreshPart).observe(board);

// Keep the image prompt identical in the guide, skill and starter archive.
const promptGuide = $('#fighter-prompt');
const promptText = promptGuide.querySelector('textarea');
const copyPrompt = promptGuide.querySelector('button');
const promptStatus = promptGuide.querySelector('[role=status]');
async function preparePrompt() {
  try {
    const response = await fetch(promptGuide.querySelector('a').href);
    if (!response.ok) throw Error('Missing prompt');
    promptText.value = (await response.text()).trim();
    copyPrompt.hidden = promptText.hidden = false;
  } catch {
    promptStatus.textContent = 'Open the plain text link to copy the prompt.';
  }
}
copyPrompt.onclick = async () => {
  try {
    await navigator.clipboard.writeText(promptText.value);
    promptStatus.textContent = 'Prompt copied.';
  } catch {
    promptText.focus();
    promptText.select();
    promptStatus.textContent = 'Text selected. Use Copy on your device.';
  }
};
promptText.oninput = () => {
  promptStatus.textContent = '';
  copyPrompt.disabled = !promptText.value.trim();
};
if (location.hash === '#fighter-prompt') promptGuide.open = true;
preparePrompt();
