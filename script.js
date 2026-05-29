(function () {
  "use strict";

  const canvas = document.getElementById("orbitCanvas");
  const ctx = canvas.getContext("2d");
  const graphCanvas = document.getElementById("graphCanvas");
  const gctx = graphCanvas.getContext("2d");

  const colors = ["#818cf8", "#f59e0b", "#34d399", "#f43f5e", "#06b6d4"];
  const names = ["Меркурий", "Венера", "Земля", "Марс", "Юпитер"];

  const state = {
    time: 0,
    playing: false,
    lastTs: 0,
    starMass: 1,
    animSpeed: 1,
    showTrails: true,
    showLabels: true,
    showLawText: true,
    canvasCss: { w: 1500, h: 820 },
    graphCss: { w: 760, h: 480 },
    bgStars: [],
    graphStars: [],
    planets: [
      { name: "Меркурий", a: 0.75, angle: 0, color: colors[0], trail: [], enabled: true },
      { name: "Венера", a: 1.05, angle: 0, color: colors[1], trail: [], enabled: true },
      { name: "Земля", a: 1.45, angle: 0, color: colors[2], trail: [], enabled: true },
      { name: "Марс", a: 2.05, angle: 0, color: colors[3], trail: [], enabled: true }
    ]
  };

  const $ = (id) => document.getElementById(id);
  const activePlanets = () => state.planets.filter((p) => p.enabled !== false);
  const period = (a) => Math.sqrt((a ** 3) / state.starMass);
  const aCube = (a) => a ** 3;
  const tSquared = (a) => period(a) ** 2;
  const ratio = () => 1 / state.starMass;
  const format = (n, digits = 2) => Number(n).toFixed(digits);

  function generateStars(count, w, h) {
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.4 + 0.3,
        brightness: Math.random() * 0.6 + 0.2,
        twinkleSpeed: Math.random() * 2 + 1
      });
    }
    return stars;
  }

  function planetStyle(name) {
    return {
      "Меркурий": { base: "#9ca3af", dark: "#4b5563", light: "#e5e7eb", bands: [] },
      "Венера": { base: "#d6a15a", dark: "#9a6a34", light: "#fff0c2", bands: ["#c78a3d", "#f2c078"] },
      "Земля": { base: "#2563eb", dark: "#0f766e", light: "#bfdbfe", bands: ["#16a34a", "#0ea5e9"] },
      "Марс": { base: "#c2410c", dark: "#7c2d12", light: "#fed7aa", bands: ["#ea580c", "#9a3412"] },
      "Юпитер": { base: "#d6a15a", dark: "#7c4a1f", light: "#fff7cc", bands: ["#f1c27d", "#9a5b2e", "#e7b56b"] }
    }[name] || { base: "#94a3b8", dark: "#475569", light: "#ffffff", bands: [] };
  }

  function drawMiniPlanet(context, x, y, radius, planet) {
    const st = planetStyle(planet.name);
    context.save();
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.clip();

    const grad = context.createRadialGradient(x - radius * 0.35, y - radius * 0.35, radius * 0.08, x, y, radius);
    grad.addColorStop(0, st.light);
    grad.addColorStop(0.36, st.base);
    grad.addColorStop(1, st.dark);
    context.fillStyle = grad;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);

    if (planet.name === "Земля") {
      context.fillStyle = "rgba(22, 163, 74, .86)";
      context.beginPath();
      context.ellipse(x - radius * 0.18, y - radius * 0.05, radius * 0.38, radius * 0.18, -0.5, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(x + radius * 0.28, y + radius * 0.23, radius * 0.28, radius * 0.13, 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "rgba(255,255,255,.50)";
      context.beginPath();
      context.ellipse(x + radius * 0.12, y - radius * 0.36, radius * 0.45, radius * 0.08, 0.2, 0, Math.PI * 2);
      context.fill();
    } else if (planet.name === "Юпитер" || planet.name === "Венера") {
      for (let i = -3; i <= 3; i++) {
        context.fillStyle = st.bands[(i + 3) % st.bands.length] || st.base;
        context.globalAlpha = planet.name === "Юпитер" ? 0.5 : 0.26;
        context.fillRect(x - radius, y + i * radius * 0.27, radius * 2, radius * 0.13);
      }
      if (planet.name === "Юпитер") {
        context.globalAlpha = 0.8;
        context.fillStyle = "#b45309";
        context.beginPath();
        context.ellipse(x + radius * 0.25, y + radius * 0.16, radius * 0.22, radius * 0.12, -0.15, 0, Math.PI * 2);
        context.fill();
      }
    } else if (planet.name === "Марс") {
      context.fillStyle = "rgba(254, 215, 170, .34)";
      context.beginPath();
      context.ellipse(x - radius * 0.25, y + radius * 0.15, radius * 0.28, radius * 0.1, 0.5, 0, Math.PI * 2);
      context.fill();
    } else if (planet.name === "Меркурий") {
      context.fillStyle = "rgba(200,200,210,.25)";
      for (let i = 0; i < 5; i++) {
        context.beginPath();
        context.arc(x + Math.sin(i * 2.1) * radius * 0.45, y + Math.cos(i * 1.7) * radius * 0.45, radius * 0.07, 0, Math.PI * 2);
        context.fill();
      }
    }

    context.restore();
    context.save();
    context.strokeStyle = "rgba(255,255,255,.65)";
    context.lineWidth = Math.max(1, radius * 0.08);
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  function resizeCanvas(canvasEl, context, target) {
    const rect = canvasEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = rect.width || canvasEl.width;
    const h = rect.height || (w * canvasEl.height) / canvasEl.width;
    target.w = w;
    target.h = h;
    canvasEl.width = Math.floor(w * dpr);
    canvasEl.height = Math.floor(h * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resizeAll() {
    resizeCanvas(canvas, ctx, state.canvasCss);
    resizeCanvas(graphCanvas, gctx, state.graphCss);
    state.bgStars = generateStars(220, state.canvasCss.w, state.canvasCss.h);
    state.graphStars = generateStars(80, state.graphCss.w, state.graphCss.h);
    draw();
    drawGraph();
  }

  function clearTrails() {
    state.planets.forEach((p) => (p.trail = []));
  }

  function resetToOneLine() {
    state.time = 0;
    state.planets.forEach((p) => {
      p.angle = 0;
      p.trail = [];
    });
    updateAll();
  }

  function planetPosition(planet, cx, cy, scale) {
    const orbitR = planet.a * scale;
    const ellipse = 0.58;
    return {
      x: cx + Math.cos(planet.angle) * orbitR,
      y: cy + Math.sin(planet.angle) * orbitR * ellipse,
      r: orbitR,
      ellipse
    };
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function drawBackground(w, h, cx, cy) {
    ctx.clearRect(0, 0, w, h);

    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.8);
    bg.addColorStop(0, "#0e1338");
    bg.addColorStop(0.4, "#0a0e27");
    bg.addColorStop(1, "#060a1e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const nebula1 = ctx.createRadialGradient(w * 0.3, h * 0.25, 0, w * 0.3, h * 0.25, w * 0.5);
    nebula1.addColorStop(0, "rgba(124, 58, 237, 0.05)");
    nebula1.addColorStop(0.5, "rgba(124, 58, 237, 0.02)");
    nebula1.addColorStop(1, "transparent");
    ctx.fillStyle = nebula1;
    ctx.fillRect(0, 0, w, h);

    const nebula2 = ctx.createRadialGradient(w * 0.75, h * 0.7, 0, w * 0.75, h * 0.7, w * 0.4);
    nebula2.addColorStop(0, "rgba(6, 182, 212, 0.03)");
    nebula2.addColorStop(0.6, "rgba(6, 182, 212, 0.01)");
    nebula2.addColorStop(1, "transparent");
    ctx.fillStyle = nebula2;
    ctx.fillRect(0, 0, w, h);

    const t = state.time * 0.3;
    state.bgStars.forEach((s) => {
      const twinkle = 0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.x);
      const alpha = s.brightness * twinkle;
      ctx.fillStyle = `rgba(200, 210, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawOrbit(planet, cx, cy, scale) {
    const r = planet.a * scale;
    const ellipse = 0.58;
    ctx.save();
    ctx.strokeStyle = hexToRgba(planet.color, 0.12);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * ellipse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(planet.color, 0.28);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * ellipse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawTrail(planet) {
    if (!state.showTrails || planet.trail.length < 2) return;
    ctx.save();
    for (let i = 1; i < planet.trail.length; i++) {
      const alpha = (i / planet.trail.length) * 0.6;
      ctx.strokeStyle = hexToRgba(planet.color, alpha);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(planet.trail[i - 1].x, planet.trail[i - 1].y);
      ctx.lineTo(planet.trail[i].x, planet.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlanet(planet, cx, cy, scale, index) {
    const pos = planetPosition(planet, cx, cy, scale);
    const planetRadius = Math.max(6, 11 - index * 0.35);
    if (state.showTrails) {
      planet.trail.push({ x: pos.x, y: pos.y });
      if (planet.trail.length > 150) planet.trail.shift();
    } else {
      planet.trail = [];
    }
    drawTrail(planet);

    ctx.save();
    const glow = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, planetRadius * 5);
    glow.addColorStop(0, hexToRgba(planet.color, 0.40));
    glow.addColorStop(0.4, hexToRgba(planet.color, 0.10));
    glow.addColorStop(1, hexToRgba(planet.color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, planetRadius * 5, 0, Math.PI * 2);
    ctx.fill();

    drawMiniPlanet(ctx, pos.x, pos.y, planetRadius * 1.35, planet);

    if (state.showLabels) {
      ctx.font = "500 12px 'Exo 2', sans-serif";
      ctx.fillStyle = "rgba(226, 224, 240, 0.88)";
      ctx.textAlign = "left";
      ctx.fillText(`${planet.name}: T=${format(period(planet.a), 2)}`, pos.x + 16, pos.y - 10);
    }
    ctx.restore();
  }

  function drawStar(cx, cy) {
    const size = 24 + state.starMass * 8;
    ctx.save();

    const outerGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 6);
    outerGlow.addColorStop(0, "rgba(255, 245, 190, 0.28)");
    outerGlow.addColorStop(0.15, "rgba(251, 191, 36, 0.16)");
    outerGlow.addColorStop(0.4, "rgba(245, 158, 11, 0.05)");
    outerGlow.addColorStop(1, "transparent");
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 6, 0, Math.PI * 2);
    ctx.fill();

    const innerGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 2.5);
    innerGlow.addColorStop(0, "rgba(255, 250, 220, 0.45)");
    innerGlow.addColorStop(0.5, "rgba(251, 191, 36, 0.12)");
    innerGlow.addColorStop(1, "transparent");
    ctx.fillStyle = innerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 2.5, 0, Math.PI * 2);
    ctx.fill();

    const star = ctx.createRadialGradient(cx - 6, cy - 7, 2, cx, cy, size);
    star.addColorStop(0, "#fffef0");
    star.addColorStop(0.25, "#fde68a");
    star.addColorStop(0.6, "#f59e0b");
    star.addColorStop(0.85, "#ea580c");
    star.addColorStop(1, "#dc2626");
    ctx.fillStyle = star;
    ctx.beginPath();
    ctx.arc(cx, cy, size, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "500 12px 'Exo 2', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(226, 224, 240, 0.80)";
    ctx.fillText(`M = ${format(state.starMass, 2)}`, cx, cy + size + 22);
    ctx.restore();
  }

  function drawLawLabel(cx, cy) {
    if (!state.showLawText) return;
    ctx.save();
    ctx.font = "600 14px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(52, 211, 153, 0.88)";
    ctx.fillText(`T²/a³ = ${format(ratio(), 3)}`, cx, cy - 85);
    ctx.font = "400 11px 'Exo 2', sans-serif";
    ctx.fillStyle = "rgba(200, 200, 230, 0.55)";
    ctx.fillText("постоянная зависит от массы звезды", cx, cy - 66);
    ctx.restore();
  }

  function draw() {
    const { w, h } = state.canvasCss;
    const cx = w * 0.5;
    const cy = h * 0.53;
    const active = activePlanets();
    const maxA = Math.max(2.2, ...active.map((p) => p.a));
    const scale = Math.min(w * 0.43, h * 0.68) / maxA;

    drawBackground(w, h, cx, cy);
    active.forEach((p) => drawOrbit(p, cx, cy, scale));
    drawLawLabel(cx, cy);
    drawStar(cx, cy);

    if (active.length === 0) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "600 16px 'Exo 2', sans-serif";
      ctx.fillStyle = "rgba(226, 224, 240, 0.50)";
      ctx.fillText("Включите хотя бы одну планету", cx, cy + 70);
      ctx.restore();
      return;
    }

    [...active]
      .sort((a, b) => Math.sin(a.angle) - Math.sin(b.angle))
      .forEach((p) => drawPlanet(p, cx, cy, scale, state.planets.indexOf(p)));
  }

  function drawGraph() {
    const { w, h } = state.graphCss;
    const padL = 65, padR = 28, padT = 30, padB = 56;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const points = activePlanets().map((p) => ({ x: aCube(p.a), y: tSquared(p.a), color: p.color, name: p.name }));
    const maxX = Math.max(1, ...points.map((p) => p.x)) * 1.14;
    const maxY = Math.max(1, ...points.map((p) => p.y)) * 1.14;

    gctx.clearRect(0, 0, w, h);
    const bg = gctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#0c1030");
    bg.addColorStop(1, "#060a1e");
    gctx.fillStyle = bg;
    gctx.fillRect(0, 0, w, h);

    state.graphStars.forEach((s) => {
      gctx.fillStyle = `rgba(200, 210, 255, ${s.brightness * 0.4})`;
      gctx.beginPath();
      gctx.arc(s.x, s.y, s.r * 0.6, 0, Math.PI * 2);
      gctx.fill();
    });

    const tx = (x) => padL + (x / maxX) * plotW;
    const ty = (y) => padT + (1 - y / maxY) * plotH;

    gctx.strokeStyle = "rgba(124, 58, 237, 0.10)";
    gctx.lineWidth = 1;
    gctx.font = "11px 'Exo 2', sans-serif";
    gctx.fillStyle = "rgba(200, 200, 230, 0.50)";
    for (let i = 0; i <= 5; i++) {
      const x = padL + (i / 5) * plotW;
      const y = padT + (i / 5) * plotH;
      gctx.beginPath(); gctx.moveTo(x, padT); gctx.lineTo(x, padT + plotH); gctx.stroke();
      gctx.beginPath(); gctx.moveTo(padL, y); gctx.lineTo(padL + plotW, y); gctx.stroke();
      gctx.textAlign = "right"; gctx.textBaseline = "middle";
      gctx.fillText(format(maxY * (1 - i / 5), 1), padL - 10, y);
      gctx.textAlign = "center"; gctx.textBaseline = "top";
      gctx.fillText(format(maxX * (i / 5), 1), x, padT + plotH + 10);
    }

    gctx.strokeStyle = "rgba(124, 58, 237, 0.22)";
    gctx.lineWidth = 1;
    gctx.strokeRect(padL, padT, plotW, plotH);

    const slope = ratio();
    const lineEndX = Math.min(maxX, maxY / slope);
    gctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
    gctx.lineWidth = 2;
    gctx.setLineDash([6, 6]);
    gctx.beginPath();
    gctx.moveTo(tx(0), ty(0));
    gctx.lineTo(tx(lineEndX), ty(lineEndX * slope));
    gctx.stroke();
    gctx.setLineDash([]);

    points.forEach((p) => {
      const planet = state.planets.find((item) => item.name === p.name) || { name: p.name, color: p.color };
      gctx.save();
      const glow = gctx.createRadialGradient(tx(p.x), ty(p.y), 0, tx(p.x), ty(p.y), 14);
      glow.addColorStop(0, hexToRgba(p.color, 0.28));
      glow.addColorStop(1, "transparent");
      gctx.fillStyle = glow;
      gctx.beginPath();
      gctx.arc(tx(p.x), ty(p.y), 14, 0, Math.PI * 2);
      gctx.fill();
      gctx.restore();

      drawMiniPlanet(gctx, tx(p.x), ty(p.y), 7, planet);
      gctx.font = "600 11px 'Exo 2', sans-serif";
      gctx.fillStyle = "rgba(226, 224, 240, 0.82)";
      gctx.textAlign = "left";
      gctx.textBaseline = "bottom";
      gctx.fillText(p.name, tx(p.x) + 11, ty(p.y) - 6);
    });

    gctx.font = "600 12px 'Exo 2', sans-serif";
    gctx.fillStyle = "rgba(226, 224, 240, 0.75)";
    gctx.textAlign = "center";
    gctx.textBaseline = "bottom";
    gctx.fillText("a³", padL + plotW / 2, h - 10);
    gctx.save();
    gctx.translate(18, padT + plotH / 2);
    gctx.rotate(-Math.PI / 2);
    gctx.fillText("T²", 0, 0);
    gctx.restore();

    gctx.font = "500 11px 'Exo 2', sans-serif";
    gctx.fillStyle = "rgba(52, 211, 153, 0.80)";
    gctx.textAlign = "right";
    gctx.fillText(`T² = ${format(slope, 3)} · a³`, padL + plotW - 10, padT + 18);
  }

  function updatePlanetControls() {
    const root = $("planetControls");
    root.innerHTML = "";
    state.planets.forEach((planet) => {
      const item = document.createElement("div");
      item.className = "planet-control";
      item.classList.toggle("is-disabled", planet.enabled === false);
      item.innerHTML = `
        <div class="planet-control__top">
          <label class="planet-switch">
            <input class="planet-enabled" type="checkbox" ${planet.enabled === false ? "" : "checked"} aria-label="Показать или скрыть ${planet.name}" />
            <span class="planet-switch__ui"></span>
            <span class="planet-name"><i class="planet-color" style="background:${planet.color}; color:${planet.color}"></i>${planet.name}</span>
          </label>
          <span class="planet-value">a = ${format(planet.a, 2)}</span>
        </div>
        <input class="planet-a" type="range" min="0.55" max="3.20" step="0.01" value="${planet.a}" aria-label="Большая полуось ${planet.name}" />
      `;
      const checkbox = item.querySelector(".planet-enabled");
      const input = item.querySelector(".planet-a");
      checkbox.addEventListener("change", () => {
        planet.enabled = checkbox.checked;
        planet.trail = [];
        item.classList.toggle("is-disabled", !planet.enabled);
        updateAll();
      });
      input.addEventListener("input", () => {
        planet.a = Number(input.value);
        item.querySelector(".planet-value").textContent = `a = ${format(planet.a, 2)}`;
        planet.trail = [];
        updateAll();
      });
      root.appendChild(item);
    });
  }

  function updateTable() {
    const body = $("dataTable");
    body.innerHTML = "";
    activePlanets().forEach((p) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td><span style="color:${p.color}; text-shadow: 0 0 5px ${p.color}">●</span> ${p.name}</td>
        <td>${format(p.a, 2)}</td>
        <td>${format(period(p.a), 3)}</td>
        <td>${format(tSquared(p.a), 3)}</td>
        <td>${format(aCube(p.a), 3)}</td>
        <td>${format(tSquared(p.a) / aCube(p.a), 3)}</td>
      `;
      body.appendChild(row);
    });
    if (!activePlanets().length) {
      const row = document.createElement("tr");
      row.innerHTML = `<td colspan="6" style="text-align:center;color:#6e6b8a">Нет активных планет</td>`;
      body.appendChild(row);
    }
  }

  function updateHint() {
    const law = `T²/a³ = ${format(ratio(), 3)} = 1/M`;
    $("lawBadge").textContent = law;
  }

  function updateLabels() {
    $("massLabel").textContent = format(state.starMass, 2);
    $("animSpeedLabel").textContent = format(state.animSpeed, 1);
    $("speedValue").textContent = format(state.animSpeed, 1);
    $("timeValue").textContent = format(state.time, 2);
    $("playState").textContent = state.playing ? "Симуляция" : "Пауза";
    $("playPause").textContent = state.playing ? "❚❚" : "▶";
  }

  function updateAll() {
    updateLabels();
    updateTable();
    updateHint();
    draw();
    drawGraph();
  }

  function tick(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;
    if (state.playing) {
      state.time += dt * state.animSpeed;
      activePlanets().forEach((p) => {
        const omega = (Math.PI * 2) / period(p.a);
        p.angle = (p.angle + omega * dt * state.animSpeed) % (Math.PI * 2);
      });
    }
    updateLabels();
    draw();
    requestAnimationFrame(tick);
  }

  function addPlanet() {
    if (state.planets.length >= 5) return;
    const i = state.planets.length;
    state.planets.push({ name: names[i], a: 0.8 + i * 0.55, angle: 0, color: colors[i], trail: [], enabled: true });
    updatePlanetControls();
    updateAll();
  }

  function removePlanet() {
    if (state.planets.length <= 3) return;
    state.planets.pop();
    updatePlanetControls();
    updateAll();
  }

  $("playPause").addEventListener("click", () => {
    state.playing = !state.playing;
    updateAll();
  });
  $("resetTime").addEventListener("click", resetToOneLine);
  $("alignRay").addEventListener("click", resetToOneLine);
  $("addPlanet").addEventListener("click", addPlanet);
  $("removePlanet").addEventListener("click", removePlanet);
  $("starMass").addEventListener("input", (e) => { state.starMass = Number(e.target.value); clearTrails(); updateAll(); });
  $("animSpeed").addEventListener("input", (e) => { state.animSpeed = Number(e.target.value); updateAll(); });
  $("showTrails").addEventListener("change", (e) => { state.showTrails = e.target.checked; clearTrails(); updateAll(); });
  $("showLabels").addEventListener("change", (e) => { state.showLabels = e.target.checked; updateAll(); });
  $("showLawText").addEventListener("change", (e) => { state.showLawText = e.target.checked; updateAll(); });
  $("scrollToSim").addEventListener("click", () => $("simulation").scrollIntoView({ behavior: "smooth" }));
  $("scrollToTheory").addEventListener("click", () => $("theory").scrollIntoView({ behavior: "smooth" }));
  window.addEventListener("resize", resizeAll);

  updatePlanetControls();
  resizeAll();
  updateAll();
  requestAnimationFrame(tick);
})();
