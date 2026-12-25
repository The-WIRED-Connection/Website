// The app's planet of dots: Saturn, turning slowly.
(() => {
  const canvas = document.querySelector(".planet");
  const pen = canvas && canvas.getContext("2d");
  if (!pen) return;

  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const ball = [];
  for (let row = 1; row < 46; row++) {
    const lat = (row / 46 - 0.5) * Math.PI;
    const many = Math.round(92 * Math.cos(lat));
    for (let i = 0; i < many; i++) ball.push([lat, (i / many) * 2 * Math.PI]);
  }
  const ring = [];
  while (ring.length < 2300) {
    const far = 1.32 + random() * 0.98;
    // The gap that Cassini saw.
    if (far > 1.86 && far < 1.95) continue;
    ring.push([far, random() * 2 * Math.PI, (random() - 0.5) * 0.02, 0.35 + random() * 0.65]);
  }

  const lean = 0.42;
  const roll = -0.36;
  const [sl, cl, sr, cr] = [Math.sin(lean), Math.cos(lean), Math.sin(roll), Math.cos(roll)];
  // Leaned towards the viewer, then rolled to one side.
  const place = (x, y, z) => {
    const up = y * cl - z * sl;
    return [x * cr - up * sr, x * sr + up * cr, y * sl + z * cl];
  };

  let wide = 0, high = 0;
  const fit = () => {
    const sharp = Math.min(window.devicePixelRatio || 1, 2);
    wide = canvas.clientWidth;
    high = canvas.clientHeight;
    canvas.width = wide * sharp;
    canvas.height = high * sharp;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  };

  const draw = (turn) => {
    const r = Math.min(wide / 4.5, high / 3.1);
    const dot = Math.max(0.7, r / 105);
    pen.clearRect(0, 0, wide, high);
    const put = ([x, y], size, shade) => {
      pen.globalAlpha = shade;
      pen.beginPath();
      pen.arc(wide / 2 + x * r, high / 2 + y * r, size, 0, 2 * Math.PI);
      pen.fill();
    };
    const half = (front) => {
      pen.fillStyle = "#ff91b7";
      for (const [far, at, y, shade] of ring) {
        const a = at + turn * 1.6 / Math.sqrt(far ** 3);
        const p = place(far * Math.cos(a), y, far * Math.sin(a));
        if (p[2] > 0 === front) put(p, dot * 0.85, shade * (front ? 0.95 : 0.5));
      }
    };
    half(false);
    pen.globalAlpha = 1;
    pen.fillStyle = "#18192e";
    pen.beginPath();
    pen.arc(wide / 2, high / 2, r, 0, 2 * Math.PI);
    pen.fill();
    pen.fillStyle = "#c1c5e0";
    for (const [lat, lon] of ball) {
      const a = lon + turn;
      const p = place(Math.cos(lat) * Math.cos(a), Math.sin(lat), Math.cos(lat) * Math.sin(a));
      if (p[2] <= 0) continue;
      const light = Math.max(0, -0.5 * p[0] - 0.6 * p[1] + 0.62 * p[2]);
      put(p, dot * (0.55 + 0.75 * light), 0.12 + 0.88 * light);
    }
    half(true);
  };

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let seen = true, last = 0;
  const step = (now) => {
    if (seen && !still.matches && now - last > 32) {
      last = now;
      draw(now / 14000);
    }
    requestAnimationFrame(step);
  };
  new ResizeObserver(() => { fit(); draw(last / 14000); }).observe(canvas);
  new IntersectionObserver((all) => { seen = all[0].isIntersecting; }).observe(canvas);
  requestAnimationFrame(step);
})();
