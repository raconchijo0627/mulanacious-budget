/* Puppy logo whose eyes follow the cursor, also used as the tab icon. */
(() => {
  const SRC = new URL('pup-head.png', document.currentScript.src).href;
  // Eye positions on the 256 x 256 head image
  const EYES = [{ x: 120, y: 103, rx: 13.5, ry: 11.5 }, { x: 188.5, y: 102, rx: 11.5, ry: 11.5 }];
  const NS = 'http://www.w3.org/2000/svg';

  const eyeMarkup = (e, i, id) => `
    <clipPath id="${id}-${i}"><ellipse cx="${e.x}" cy="${e.y}" rx="${e.rx}" ry="${e.ry}"/></clipPath>
    <ellipse cx="${e.x}" cy="${e.y}" rx="${e.rx}" ry="${e.ry}" fill="#b8a596"/>
    <g clip-path="url(#${id}-${i})"><g class="iris">
      <circle cx="${e.x}" cy="${e.y}" r="9.8" fill="#24120c"/>
      <circle cx="${e.x - 2.8}" cy="${e.y - 3}" r="2.4" fill="#fff"/>
    </g></g>
    <ellipse cx="${e.x}" cy="${e.y}" rx="${e.rx}" ry="${e.ry}" fill="none" stroke="#1d0f0a" stroke-width="2.4"/>`;

  const logos = [...document.querySelectorAll('.mark, .brand-mark')].map((box, n) => {
    Object.assign(box.style, { background: 'none', boxShadow: 'none', width: '3.25rem', height: '3.25rem' });
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 256 244');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'width:100%;height:100%;display:block';
    svg.innerHTML = `<image href="${SRC}" width="256" height="256"/>` +
      EYES.map((e, i) => eyeMarkup(e, i, 'pup' + n)).join('');
    box.replaceChildren(svg);
    return { svg, irises: [...svg.querySelectorAll('.iris')] };
  });

  // Tab icon, redrawn on a canvas as the eyes move
  let link = document.querySelector('link[rel="icon"]');
  if (!link) link = document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' }));
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const ctx = canvas.getContext('2d');
  const photo = new Image();
  let lastKey = '', lastDraw = 0, timer;

  function drawIcon(look) {
    if (!photo.complete || !photo.naturalWidth) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 64, 64);
    ctx.setTransform(.25, 0, 0, .25, 0, 1.5);
    ctx.drawImage(photo, 0, 0, 256, 256);
    for (const e of EYES) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.rx + 2, e.ry + 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#b8a596';
      ctx.fill();
      ctx.clip();
      ctx.beginPath();
      ctx.arc(e.x + look.x * 6, e.y + look.y * 4, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#24120c';
      ctx.fill();
      ctx.restore();
    }
    try { link.type = 'image/png'; link.href = canvas.toDataURL(); } catch { /* opened as a local file */ }
  }

  function queueIcon(look) {
    const key = Math.round(look.x * 2) + ',' + Math.round(look.y * 2);
    if (key === lastKey) return;
    clearTimeout(timer);
    timer = setTimeout(() => { lastKey = key; lastDraw = Date.now(); drawIcon(look); },
      Math.max(0, 150 - (Date.now() - lastDraw)));
  }

  photo.onload = () => drawIcon({ x: 0, y: 0 });
  photo.src = SRC;

  // Direction from a screen point to the pointer, scaled to -1..1
  const aim = (x, y, px, py) => {
    const dx = px - x, dy = py - y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120) / d;
    return { x: dx * k, y: dy * k };
  };

  let pointer, frame;
  function follow() {
    frame = 0;
    logos.forEach(({ svg, irises }) => {
      const r = svg.getBoundingClientRect();
      if (!r.width) return;
      irises.forEach((iris, i) => {
        const e = EYES[i];
        const look = aim(r.left + e.x / 256 * r.width, r.top + e.y / 244 * r.height, pointer.x, pointer.y);
        iris.setAttribute('transform', `translate(${look.x * 5.5} ${look.y * 4})`);
      });
    });
    const shown = logos.find(l => l.svg.getBoundingClientRect().width);
    const r = shown?.svg.getBoundingClientRect();
    queueIcon(r ? aim(r.left + r.width / 2, r.top + r.height / 2, pointer.x, pointer.y) : { x: 0, y: 0 });
  }

  const track = event => {
    pointer = { x: event.clientX, y: event.clientY };
    frame ||= requestAnimationFrame(follow);
  };
  addEventListener('pointermove', track, { passive: true });
  addEventListener('pointerdown', track, { passive: true });
})();