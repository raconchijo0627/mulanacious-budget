/* Puppy logo whose eyes follow the cursor, also used as the tab icon. */
(() => {
  const SRC = new URL('pup-head.png', document.currentScript.src).href;
  // Eye shapes on the artwork, in its original 1024 x 1024 coordinates.
  // shape = the visible eyeball, (x, y, r) = the iris that moves inside it.
  const EYES = [
    { x: 473, y: 467, r: 52, shape: [[425,457],[433,430],[455,415],[483,413],[510,422],[528,443],[540,470],[535,490],[520,510],[497,520],[467,522],[443,513],[427,490]] },
    { x: 765, y: 459, r: 46, shape: [[723,440],[735,418],[758,410],[785,412],[805,423],[817,443],[818,467],[808,487],[792,503],[768,508],[748,505],[738,493],[728,487],[722,467]] }
  ];
  const BOX = { x: 5, y: 8, size: 1010 }; // square crop around the head
  const REACH = { x: 15, y: 11 };         // how far the irises travel
  const SHRINK = .88;                     // leaves a little white to move into
  const path = pts => 'M' + pts.join('L') + 'Z';
  const NS = 'http://www.w3.org/2000/svg';
  const art = `<image href="${SRC}" width="1024" height="1024"/>`;

  const eyeMarkup = (e, i, id) => `
    <clipPath id="${id}s${i}"><path d="${path(e.shape)}"/></clipPath>
    <clipPath id="${id}i${i}"><circle cx="${e.x}" cy="${e.y}" r="${e.r}"/></clipPath>
    <path d="${path(e.shape)}" fill="#f1ebea"/>
    <g clip-path="url(#${id}s${i})"><g class="iris">
      <g transform="translate(${e.x} ${e.y}) scale(${SHRINK}) translate(${-e.x} ${-e.y})">
        <g clip-path="url(#${id}i${i})">${art}</g>
      </g>
    </g></g>
    <path d="${path(e.shape)}" fill="none" stroke="#2a1712" stroke-width="7" stroke-linejoin="round"/>`;

  const logos = [...document.querySelectorAll('.mark, .brand-mark')].map((box, n) => {
    Object.assign(box.style, { background: 'none', boxShadow: 'none', width: '3.5rem', height: '3.5rem' });
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `${BOX.x} ${BOX.y} ${BOX.size} ${BOX.size}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'width:100%;height:100%;display:block';
    svg.innerHTML = art + EYES.map((e, i) => eyeMarkup(e, i, 'pup' + n)).join('');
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
    const k = 64 / BOX.size, full = () => ctx.drawImage(photo, 0, 0, 1024, 1024);
    ctx.setTransform(k, 0, 0, k, -BOX.x * k, -BOX.y * k);
    ctx.clearRect(0, 0, 1024, 1024 + BOX.y);
    full();
    for (const e of EYES) {
      const shape = new Path2D(path(e.shape));
      ctx.save();
      ctx.fillStyle = '#f1ebea';
      ctx.fill(shape);
      ctx.clip(shape);
      ctx.translate(e.x + look.x * REACH.x, e.y + look.y * REACH.y);
      ctx.scale(SHRINK, SHRINK);
      ctx.translate(-e.x, -e.y);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.clip();
      full();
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
        const look = aim(r.left + (e.x - BOX.x) / BOX.size * r.width, r.top + (e.y - BOX.y) / BOX.size * r.height, pointer.x, pointer.y);
        iris.setAttribute('transform', `translate(${look.x * REACH.x} ${look.y * REACH.y})`);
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