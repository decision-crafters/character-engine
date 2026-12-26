const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const canvas = $('canvas'),
  ctx = canvas.getContext('2d');
const scrub = $('input[type=range]'),
  overlay = $('input[type=checkbox]'),
  play = $('#play');
let side = 'sol',
  fighter,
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
async function load(which) {
  const isRenzo = (id) => id === 'sol' || id === 'tide';
  if (!isRenzo(which) || !isRenzo(fighter)) selected = 0;
  fighter = which;
  const base = isRenzo(which) ? which : 'three/' + which;
  if (isRenzo(which)) {
    side = which;
    const name = side === 'sol' ? 'Renzo Sol' : 'Renzo Tide';
    document.body.classList.toggle('tide', side === 'tide');
    $('.fighter').src = side + '.webp';
    $('.fighter').alt = name + ' throwing a straight punch';
    $('.select strong').textContent = name;
  }
  $$('[data-side]').forEach((b) => b.setAttribute('aria-pressed', fighter === b.dataset.side));
  pause();
  data = null;
  ctx.clearRect(0, 0, 620, 450);
  $('#attacks').replaceChildren();
  $('.status').textContent = 'Loading sprites…';
  play.disabled = scrub.disabled = true;
  try {
    const img = new Image();
    img.src = base + (isRenzo(which) ? '-moves.webp' : '-moves.png');
    const [json] = await Promise.all([fetch(base + '.json').then((r) => r.json()), img.decode()]);
    if (fighter !== which) return;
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
    if (fighter === which)
      $('.status').textContent = 'Could not load sprites. Retry with a fighter tab.';
  }
}
$$('.select button').forEach((b) => (b.onclick = () => load(side === 'sol' ? 'tide' : 'sol')));
$$('[data-side]').forEach((b) => (b.onclick = () => load(b.dataset.side)));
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
load(location.hash === '#roster' ? 'bennu' : 'sol');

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
