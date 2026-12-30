// A static, resolution-aware field of points. Redraw only when the banner resizes.
const canvas = document.querySelector('#wave');
const ctx = canvas.getContext('2d');

function paint() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.scale(scale, scale);
  let seed = 117;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  ctx.fillStyle = '#8effd9';
  for (let i = 0; i < w * .58; i++) {
    const size = random() ** 3 * 1.8 + .3;
    ctx.globalAlpha = .08 + random() * .36;
    ctx.fillRect(random() * w, random() * h, size, size);
  }

  const rows = Math.round(h / 3.5);
  const cols = Math.round(w / 5.8);
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let i = 0; i <= cols + 14; i++) {
      const x = (i - t * 13) / cols;
      const crest = Math.exp(-(((x - .73 - .18 * t) / (.16 + .09*t)) ** 2));
      const swell = Math.sin(x * 11 + 3.8 * t - 4.2);
      const y = .54 + .29 * t - .31 * crest + .12 * swell +
        .06 * Math.cos(x * 17 - 5.1 * t) + .055 * Math.sin(x * 6 + t * 3);
      const light = .5 + .5 * Math.cos(t * 8 + x * 10 - 7);
      const size = .85 + 1.15 * light;
      ctx.globalAlpha = (.22 + .64 * light) * (1 - t ** 4) * (.8 + .2 * random());
      ctx.fillStyle = light > .8 ? '#85ffda' : '#36d5ac';
      ctx.beginPath();
      ctx.arc(x * w, y * h, size / 2, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}
if (ctx) new ResizeObserver(paint).observe(canvas);
