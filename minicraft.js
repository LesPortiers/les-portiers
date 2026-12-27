/* =========================================================
   MINI MINECRAFT 2D DEMO — Secret easter egg (20 knocks!)
   Pure HTML5 Canvas, zero external dependencies.
   ========================================================= */
(() => {
  const overlay = document.getElementById("mcGameOverlay");
  const canvas = document.getElementById("mcGameCanvas");
  const closeBtn = document.getElementById("mcGameClose");
  const skinBtn = document.getElementById("mcGameSkinBtn");
  const resetBtn = document.getElementById("mcGameResetBtn");
  const hotbarEl = document.getElementById("mcHotbar");
  const ctx = canvas ? canvas.getContext("2d") : null;

  if (!overlay || !canvas || !ctx || !hotbarEl) return;

  const TILE = 32;
  const WORLD_W = 64;
  const WORLD_H = 30;
  const REACH = 6.5;

  // Block IDs
  const AIR = 0;
  const GRASS = 1;
  const DIRT = 2;
  const STONE = 3;
  const WOOD = 4;
  const LEAVES = 5;
  const PLANKS = 6;
  const GLASS = 7;
  const DIAMOND = 8;
  const BEDROCK = 9;

  const HOTBAR = [
    { id: GRASS, name: "Herbe" },
    { id: DIRT, name: "Terre" },
    { id: STONE, name: "Pierre" },
    { id: PLANKS, name: "Planches" },
    { id: LEAVES, name: "Feuilles" },
    { id: GLASS, name: "Verre" },
    { id: DIAMOND, name: "Diamant" }
  ];

  // Crisp 16x16 procedural block textures
  const textures = {};

  function makeTexture(drawFn) {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 16;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    drawFn(g);
    return c;
  }

  function speckle(g, colors, seedOffset, alpha = 1) {
    g.globalAlpha = alpha;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const h = ((x * 73 + y * 139 + seedOffset * 37) >>> 0) % 97;
        if (h < colors.length * 14) {
          g.fillStyle = colors[h % colors.length];
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    g.globalAlpha = 1;
  }

  textures[DIRT] = makeTexture((g) => {
    g.fillStyle = "#866043";
    g.fillRect(0, 0, 16, 16);
    speckle(g, ["#755136", "#997050", "#69482f"], 2);
  });

  textures[GRASS] = makeTexture((g) => {
    g.drawImage(textures[DIRT], 0, 0);
    g.fillStyle = "#5d9b37";
    g.fillRect(0, 0, 16, 4);
    g.fillStyle = "#7ec84b";
    g.fillRect(0, 0, 16, 2);
    for (let x = 0; x < 16; x++) {
      const drip = (x * 5 + 3) % 4;
      g.fillStyle = "#467828";
      g.fillRect(x, 3, 1, 1 + (drip === 0 ? 2 : drip === 1 ? 1 : 0));
    }
  });

  textures[STONE] = makeTexture((g) => {
    g.fillStyle = "#7a7a7a";
    g.fillRect(0, 0, 16, 16);
    speckle(g, ["#686868", "#8e8e8e", "#5e5e5e"], 5);
  });

  textures[WOOD] = makeTexture((g) => {
    g.fillStyle = "#6c4e2e";
    g.fillRect(0, 0, 16, 16);
    for (let x = 0; x < 16; x += 4) {
      g.fillStyle = "#583f24";
      g.fillRect(x, 0, 1, 16);
      g.fillStyle = "#7d5b36";
      g.fillRect(x + 2, 0, 1, 16);
    }
    speckle(g, ["#4a341d", "#87653e"], 9, 0.55);
  });

  textures[LEAVES] = makeTexture((g) => {
    g.fillStyle = "#3f7d28";
    g.fillRect(0, 0, 16, 16);
    speckle(g, ["#4f9834", "#2e601d", "#63ad44"], 13);
    // Tiny air holes for Minecraft leaf vibe
    g.clearRect(3, 5, 1, 1);
    g.clearRect(11, 10, 1, 1);
    g.clearRect(7, 2, 1, 1);
  });

  textures[PLANKS] = makeTexture((g) => {
    g.fillStyle = "#b0844f";
    g.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y += 4) {
      g.fillStyle = "#8d6639";
      g.fillRect(0, y + 3, 16, 1);
      g.fillStyle = "#c49860";
      g.fillRect(0, y, 16, 1);
    }
    g.fillStyle = "#8d6639";
    g.fillRect(7, 0, 1, 4);
    g.fillRect(13, 4, 1, 4);
    g.fillRect(4, 8, 1, 4);
    g.fillRect(10, 12, 1, 4);
  });

  textures[GLASS] = makeTexture((g) => {
    g.fillStyle = "rgba(180, 230, 255, 0.25)";
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#cdeeff";
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(15, 0, 1, 16);
    g.fillStyle = "#ffffff";
    g.fillRect(3, 3, 3, 1);
    g.fillRect(3, 4, 1, 2);
    g.fillRect(10, 11, 2, 1);
    g.fillRect(11, 10, 1, 1);
  });

  textures[DIAMOND] = makeTexture((g) => {
    g.fillStyle = "#7a7a7a";
    g.fillRect(0, 0, 16, 16);
    speckle(g, ["#686868", "#8e8e8e"], 21);
    g.fillStyle = "#2ee5e0";
    g.fillRect(3, 4, 3, 3);
    g.fillRect(10, 3, 2, 3);
    g.fillRect(7, 9, 4, 3);
    g.fillRect(3, 11, 2, 2);
    g.fillStyle = "#b8ffff";
    g.fillRect(4, 5, 1, 1);
    g.fillRect(8, 10, 1, 1);
  });

  textures[BEDROCK] = makeTexture((g) => {
    g.fillStyle = "#333333";
    g.fillRect(0, 0, 16, 16);
    speckle(g, ["#1b1b1b", "#4e4e4e", "#262626", "#606060"], 31);
  });

  // Build hotbar buttons
  let selectedSlot = 0;
  function buildHotbar() {
    hotbarEl.innerHTML = "";
    HOTBAR.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mc-slot" + (idx === selectedSlot ? " active" : "");
      btn.title = `${idx + 1} — ${item.name}`;

      const icon = document.createElement("canvas");
      icon.width = 16;
      icon.height = 16;
      icon.getContext("2d").drawImage(textures[item.id], 0, 0);

      const num = document.createElement("span");
      num.className = "mc-slot-num";
      num.textContent = String(idx + 1);

      btn.appendChild(icon);
      btn.appendChild(num);
      btn.addEventListener("click", () => selectSlot(idx));
      hotbarEl.appendChild(btn);
    });
  }

  function selectSlot(idx) {
    selectedSlot = ((idx % HOTBAR.length) + HOTBAR.length) % HOTBAR.length;
    const slots = hotbarEl.querySelectorAll(".mc-slot");
    slots.forEach((s, i) => s.classList.toggle("active", i === selectedSlot));
  }

  // Player skins (reuse real downloaded skins!)
  const skins = [
    { name: "Osamaitre", src: "./assets/osamaitre.png", img: new Image() },
    { name: "Mahfaeraak", src: "./assets/mahfaeraak.png", img: new Image() }
  ];
  skins.forEach((s) => {
    s.img.src = s.src;
  });
  let currentSkinIdx = 0;

  // World state
  let world = [];
  let particles = [];
  const clouds = [
    { x: 100, y: 60, w: 120 },
    { x: 480, y: 110, w: 150 },
    { x: 900, y: 50, w: 96 },
    { x: 1280, y: 130, w: 135 }
  ];

  const player = {
    x: (WORLD_W * TILE) / 2,
    y: 0,
    w: 20,
    h: 46,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
    walkPhase: 0,
    swingTimer: 0
  };

  function generateWorld() {
    world = Array.from({ length: WORLD_H }, () => new Uint8Array(WORLD_W));
    const surfaceHeights = new Array(WORLD_W);
    const seed = Math.random() * 100;

    for (let x = 0; x < WORLD_W; x++) {
      const h =
        Math.round(
          15 +
            Math.sin((x + seed) * 0.22) * 2.1 +
            Math.cos((x + seed) * 0.09) * 1.4
        );
      surfaceHeights[x] = Math.max(10, Math.min(20, h));
      for (let y = surfaceHeights[x]; y < WORLD_H; y++) {
        if (y === WORLD_H - 1) {
          world[y][x] = BEDROCK;
        } else if (y === surfaceHeights[x]) {
          world[y][x] = GRASS;
        } else if (y <= surfaceHeights[x] + 3) {
          world[y][x] = DIRT;
        } else {
          const r = Math.random();
          world[y][x] = y > surfaceHeights[x] + 6 && r < 0.055 ? DIAMOND : STONE;
        }
      }
    }

    // Add a cute wooden house/arch in the middle ("Les Portiers"!)
    const mid = Math.floor(WORLD_W / 2);
    const base = surfaceHeights[mid];
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = 1; dy <= 5; dy++) {
        if (base - dy >= 0) world[base - dy][mid + dx] = AIR;
      }
      world[base][mid + dx] = STONE;
    }
    // Arch pillars & roof
    for (let dy = 1; dy <= 4; dy++) {
      world[base - dy][mid - 3] = PLANKS;
      world[base - dy][mid + 3] = PLANKS;
    }
    for (let dx = -4; dx <= 4; dx++) {
      world[base - 5][mid + dx] = PLANKS;
    }
    world[base - 3][mid - 3] = GLASS;
    world[base - 3][mid + 3] = GLASS;

    // Place a few oak trees away from the middle arch
    for (let x = 3; x < WORLD_W - 3; x += 6 + Math.floor(Math.random() * 4)) {
      if (Math.abs(x - mid) < 6) continue;
      const top = surfaceHeights[x] - 1;
      const trunkH = 4 + Math.floor(Math.random() * 2);
      for (let i = 0; i < trunkH; i++) {
        if (top - i >= 0) world[top - i][x] = WOOD;
      }
      const crownY = top - trunkH;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const tx = x + dx;
          const ty = crownY + dy;
          if (tx >= 0 && tx < WORLD_W && ty >= 0 && ty < WORLD_H) {
            if (Math.abs(dx) === 2 && dy === -1) continue;
            if (world[ty][tx] === AIR) world[ty][tx] = LEAVES;
          }
        }
      }
    }

    // Spawn player in front of the arch
    player.x = mid * TILE + 6;
    player.y = (base - 2) * TILE;
    player.vx = 0;
    player.vy = 0;
    particles = [];
  }

  function isSolid(tx, ty) {
    if (tx < 0 || tx >= WORLD_W || ty < 0 || ty >= WORLD_H) return ty >= WORLD_H;
    return world[ty][tx] !== AIR;
  }

  function spawnParticles(tx, ty, blockId) {
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    const colors = {
      [GRASS]: "#5d9b37",
      [DIRT]: "#866043",
      [STONE]: "#888888",
      [WOOD]: "#6c4e2e",
      [LEAVES]: "#4f9834",
      [PLANKS]: "#b0844f",
      [GLASS]: "#cdeeff",
      [DIAMOND]: "#2ee5e0"
    };
    const col = colors[blockId] || "#cccccc";
    for (let i = 0; i < 9; i++) {
      particles.push({
        x: cx + (Math.random() - 0.5) * 18,
        y: cy + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 150,
        vy: -80 - Math.random() * 140,
        size: 4 + Math.random() * 4,
        color: col,
        life: 0.45 + Math.random() * 0.25
      });
    }
  }

  // Input state
  const keys = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let running = false;
  let rafId = null;
  let lastTime = 0;
  let camX = 0;
  let camY = 0;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.imageSmoothingEnabled = false;
  }

  function getTargetTile() {
    const wx = mouseX + camX;
    const wy = mouseY + camY;
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (tx < 0 || tx >= WORLD_W || ty < 0 || ty >= WORLD_H) return null;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const dist = Math.hypot((tx + 0.5) * TILE - px, (ty + 0.5) * TILE - py) / TILE;
    if (dist > REACH) return null;
    return { tx, ty };
  }

  function breakBlock() {
    const t = getTargetTile();
    if (!t) return;
    const b = world[t.ty][t.tx];
    if (b === AIR || b === BEDROCK) return;
    world[t.ty][t.tx] = AIR;
    spawnParticles(t.tx, t.ty, b);
    player.swingTimer = 0.16;
  }

  function placeBlock() {
    const t = getTargetTile();
    if (!t) return;
    if (world[t.ty][t.tx] !== AIR) return;
    // Don't place directly inside the player
    const bx = t.tx * TILE;
    const by = t.ty * TILE;
    const overlapsPlayer =
      player.x < bx + TILE &&
      player.x + player.w > bx &&
      player.y < by + TILE &&
      player.y + player.h > by;
    if (overlapsPlayer) return;
    world[t.ty][t.tx] = HOTBAR[selectedSlot].id;
    player.swingTimer = 0.16;
  }

  function update(dt) {
    const speed = 210;
    const gravity = 1150;
    const jumpVel = -470;

    let move = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA") || keys.has("KeyQ")) move -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) move += 1;

    player.vx = move * speed;
    if (move !== 0) {
      player.facing = move;
      player.walkPhase += dt * 11;
    } else {
      player.walkPhase = 0;
    }

    const wantJump =
      keys.has("Space") || keys.has("ArrowUp") || keys.has("KeyW") || keys.has("KeyZ");
    if (wantJump && player.onGround) {
      player.vy = jumpVel;
      player.onGround = false;
    }

    // Horizontal move & collision
    player.x += player.vx * dt;
    player.x = Math.max(0, Math.min(WORLD_W * TILE - player.w, player.x));
    const topT = Math.floor((player.y + 2) / TILE);
    const botT = Math.floor((player.y + player.h - 2) / TILE);
    if (player.vx > 0) {
      const rightT = Math.floor((player.x + player.w) / TILE);
      for (let ty = topT; ty <= botT; ty++) {
        if (isSolid(rightT, ty)) {
          player.x = rightT * TILE - player.w;
          break;
        }
      }
    } else if (player.vx < 0) {
      const leftT = Math.floor(player.x / TILE);
      for (let ty = topT; ty <= botT; ty++) {
        if (isSolid(leftT, ty)) {
          player.x = (leftT + 1) * TILE;
          break;
        }
      }
    }

    // Vertical move & collision
    player.vy = Math.min(820, player.vy + gravity * dt);
    player.y += player.vy * dt;
    player.onGround = false;
    const leftT2 = Math.floor((player.x + 2) / TILE);
    const rightT2 = Math.floor((player.x + player.w - 2) / TILE);
    if (player.vy >= 0) {
      const footT = Math.floor((player.y + player.h) / TILE);
      for (let tx = leftT2; tx <= rightT2; tx++) {
        if (isSolid(tx, footT)) {
          player.y = footT * TILE - player.h;
          player.vy = 0;
          player.onGround = true;
          break;
        }
      }
    } else {
      const headT = Math.floor(player.y / TILE);
      for (let tx = leftT2; tx <= rightT2; tx++) {
        if (isSolid(tx, headT)) {
          player.y = (headT + 1) * TILE;
          player.vy = 0;
          break;
        }
      }
    }

    if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);

    // Smooth camera follow
    const targetCamX = player.x + player.w / 2 - canvas.width / 2;
    const targetCamY = player.y + player.h / 2 - canvas.height / 2;
    camX = Math.max(0, Math.min(WORLD_W * TILE - canvas.width, targetCamX));
    camY = Math.max(0, Math.min(WORLD_H * TILE - canvas.height, targetCamY));

    // Clouds drift
    clouds.forEach((c) => {
      c.x += 12 * dt;
      if (c.x > canvas.width + 220) c.x = -c.w - 60;
    });

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function drawPlayer() {
    const skin = skins[currentSkinIdx];
    const img = skin.img;
    const px = Math.round(player.x - camX);
    const py = Math.round(player.y - camY);
    const swing = player.onGround ? Math.sin(player.walkPhase) * 0.45 : 0.25;
    const armSwing = player.swingTimer > 0 ? -1.1 : -swing;

    ctx.save();
    ctx.translate(px + player.w / 2, py + player.h / 2);
    ctx.scale(player.facing, 1);

    if (img.complete && img.naturalWidth > 0) {
      const isModern = img.naturalHeight >= 64;
      // Back leg
      ctx.save();
      ctx.translate(0, 6);
      ctx.rotate(-swing);
      ctx.drawImage(img, 4, 20, 4, 12, -4, 0, 8, 17);
      ctx.restore();

      // Torso
      ctx.drawImage(img, 20, 20, 8, 12, -6, -9, 12, 17);
      if (isModern) ctx.drawImage(img, 20, 36, 8, 12, -6, -9, 12, 17);

      // Front leg
      ctx.save();
      ctx.translate(0, 6);
      ctx.rotate(swing);
      ctx.drawImage(img, 4, 20, 4, 12, -4, 0, 8, 17);
      if (isModern) ctx.drawImage(img, 4, 36, 4, 12, -4, 0, 8, 17);
      ctx.restore();

      // Front arm
      ctx.save();
      ctx.translate(0, -7);
      ctx.rotate(armSwing);
      ctx.drawImage(img, 44, 20, 4, 12, -3, 0, 6, 16);
      if (isModern) ctx.drawImage(img, 44, 36, 4, 12, -3, 0, 6, 16);
      ctx.restore();

      // Head + overlay
      ctx.drawImage(img, 8, 8, 8, 8, -8, -24, 16, 16);
      ctx.drawImage(img, 40, 8, 8, 8, -8, -24, 16, 16);
    } else {
      ctx.fillStyle = "#3b82f6";
      ctx.fillRect(-7, -9, 14, 17);
      ctx.fillStyle = "#f2c19c";
      ctx.fillRect(-8, -24, 16, 15);
    }

    ctx.restore();

    // Classic nametag above player
    ctx.save();
    ctx.font = '10px "Press Start 2P", monospace';
    const label = skin.name;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(px + player.w / 2 - tw / 2 - 4, py - 21, tw + 8, 15);
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(label, px + player.w / 2, py - 13);
    ctx.restore();
  }

  function render() {
    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, "#4b79e4");
    sky.addColorStop(0.6, "#78a7ff");
    sky.addColorStop(1, "#c9e4ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Sun
    ctx.fillStyle = "#ffe566";
    ctx.fillRect(canvas.width - 120, 44, 52, 52);
    ctx.fillStyle = "#fff9c4";
    ctx.fillRect(canvas.width - 114, 50, 40, 40);

    // Clouds
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    clouds.forEach((c) => {
      ctx.fillRect(Math.round(c.x), c.y, c.w, 18);
      ctx.fillRect(Math.round(c.x + c.w * 0.2), c.y - 10, c.w * 0.55, 12);
    });

    // Visible tiles
    const startX = Math.max(0, Math.floor(camX / TILE));
    const endX = Math.min(WORLD_W - 1, Math.ceil((camX + canvas.width) / TILE));
    const startY = Math.max(0, Math.floor(camY / TILE));
    const endY = Math.min(WORLD_H - 1, Math.ceil((camY + canvas.height) / TILE));

    ctx.imageSmoothingEnabled = false;
    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const b = world[y][x];
        if (b !== AIR && textures[b]) {
          ctx.drawImage(
            textures[b],
            Math.round(x * TILE - camX),
            Math.round(y * TILE - camY),
            TILE,
            TILE
          );
        }
      }
    }

    // Hovered block outline
    const target = getTargetTile();
    if (target) {
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.lineWidth = 2;
      ctx.strokeRect(
        Math.round(target.tx * TILE - camX) + 1,
        Math.round(target.ty * TILE - camY) + 1,
        TILE - 2,
        TILE - 2
      );
    }

    // Player
    drawPlayer();

    // Particles
    particles.forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), p.size, p.size);
    });
  }

  function loop(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
    lastTime = ts;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function openMiniMinecraft() {
    if (running) return;
    running = true;
    overlay.hidden = false;
    overlay.classList.add("open");
    resize();
    if (world.length === 0) generateWorld();
    buildHotbar();
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function closeMiniMinecraft() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    overlay.classList.remove("open");
    overlay.hidden = true;
    keys.clear();
  }

  // Events
  window.addEventListener("resize", () => {
    if (running) resize();
  });

  window.addEventListener("keydown", (e) => {
    if (!running) return;
    if (e.code === "Escape") {
      closeMiniMinecraft();
      return;
    }
    if (e.code === "KeyR") {
      generateWorld();
      return;
    }
    if (e.code === "KeyS") {
      currentSkinIdx = (currentSkinIdx + 1) % skins.length;
      if (skinBtn) skinBtn.textContent = `Skin: ${skins[currentSkinIdx].name}`;
      return;
    }
    if (e.code === "KeyE") {
      placeBlock();
      return;
    }
    if (e.key >= "1" && e.key <= String(HOTBAR.length)) {
      selectSlot(Number(e.key) - 1);
      return;
    }
    if (
      ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)
    ) {
      e.preventDefault();
    }
    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
  });

  canvas.addEventListener("mousedown", (e) => {
    if (!running) return;
    if (e.button === 0) {
      if (e.shiftKey) placeBlock();
      else breakBlock();
    } else if (e.button === 2) {
      placeBlock();
    }
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!running) return;
      e.preventDefault();
      selectSlot(selectedSlot + (e.deltaY > 0 ? 1 : -1));
    },
    { passive: false }
  );

  if (closeBtn) closeBtn.addEventListener("click", closeMiniMinecraft);
  if (resetBtn) resetBtn.addEventListener("click", generateWorld);
  if (skinBtn) {
    skinBtn.addEventListener("click", () => {
      currentSkinIdx = (currentSkinIdx + 1) % skins.length;
      skinBtn.textContent = `Skin: ${skins[currentSkinIdx].name}`;
    });
  }

  // Expose globally for the 20-knock unlock in script.js
  window.openMiniMinecraft = openMiniMinecraft;
})();
