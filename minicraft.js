/* =========================================================
   MINI MINECRAFT 3D DEMO — Secret easter egg (20 knocks!)
   Three.js voxel sandbox with crisp pixel textures & item counter.
   ========================================================= */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const overlay = document.getElementById("mcGameOverlay");
const container = document.getElementById("mcGameCanvasWrap");
const closeBtn = document.getElementById("mcGameClose");
const resetBtn = document.getElementById("mcGameResetBtn");
const hotbarEl = document.getElementById("mcHotbar");
const statsEl = document.getElementById("mcStats");
const pauseOverlay = document.getElementById("mcPauseOverlay");
const resumeBtn = document.getElementById("mcResumeBtn");
const quitBtn = document.getElementById("mcQuitBtn");

if (!overlay || !container || !hotbarEl) {
  throw new Error("Mini Minecraft overlay elements missing");
}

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

const HOTBAR_ITEMS = [
  { id: GRASS, name: "Herbe", start: 6 },
  { id: DIRT, name: "Terre", start: 16 },
  { id: STONE, name: "Pierre", start: 12 },
  { id: PLANKS, name: "Planches", start: 12 },
  { id: LEAVES, name: "Feuilles", start: 8 },
  { id: GLASS, name: "Verre", start: 8 },
  { id: DIAMOND, name: "Diamant", start: 2 }
];

const WORLD_X = 26;
const WORLD_Z = 26;
const WORLD_Y = 20;
const REACH = 6.5;
const EYE_HEIGHT = 1.62;
const PLAYER_RADIUS = 0.28;
const PLAYER_HEIGHT = 1.8;

// ---------- Procedural 16x16 Crisp Pixel Textures ----------
function makePixelCanvas(drawFn) {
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

function toThreeTex(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  return tex;
}

const canvasTex = {};
canvasTex.dirt = makePixelCanvas((g) => {
  g.fillStyle = "#866043";
  g.fillRect(0, 0, 16, 16);
  speckle(g, ["#755136", "#997050", "#69482f"], 2);
});

canvasTex.grassTop = makePixelCanvas((g) => {
  g.fillStyle = "#5d9b37";
  g.fillRect(0, 0, 16, 16);
  speckle(g, ["#6ab13f", "#4d832c", "#7ec84b"], 7);
});

canvasTex.grassSide = makePixelCanvas((g) => {
  g.drawImage(canvasTex.dirt, 0, 0);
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

canvasTex.stone = makePixelCanvas((g) => {
  g.fillStyle = "#7a7a7a";
  g.fillRect(0, 0, 16, 16);
  speckle(g, ["#686868", "#8e8e8e", "#5e5e5e"], 5);
});

canvasTex.woodSide = makePixelCanvas((g) => {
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

canvasTex.woodTop = makePixelCanvas((g) => {
  g.fillStyle = "#6c4e2e";
  g.fillRect(0, 0, 16, 16);
  g.fillStyle = "#b08b57";
  g.fillRect(2, 2, 12, 12);
  g.fillStyle = "#947040";
  g.fillRect(4, 4, 8, 8);
  g.fillStyle = "#b08b57";
  g.fillRect(6, 6, 4, 4);
});

canvasTex.leaves = makePixelCanvas((g) => {
  g.fillStyle = "#3f7d28";
  g.fillRect(0, 0, 16, 16);
  speckle(g, ["#4f9834", "#2e601d", "#63ad44"], 13);
});

canvasTex.planks = makePixelCanvas((g) => {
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

canvasTex.glass = makePixelCanvas((g) => {
  g.fillStyle = "rgba(180, 230, 255, 0.24)";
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

canvasTex.diamond = makePixelCanvas((g) => {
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

canvasTex.bedrock = makePixelCanvas((g) => {
  g.fillStyle = "#333333";
  g.fillRect(0, 0, 16, 16);
  speckle(g, ["#1b1b1b", "#4e4e4e", "#262626", "#606060"], 31);
});

const iconCanvasById = {
  [GRASS]: canvasTex.grassSide,
  [DIRT]: canvasTex.dirt,
  [STONE]: canvasTex.stone,
  [WOOD]: canvasTex.woodSide,
  [LEAVES]: canvasTex.leaves,
  [PLANKS]: canvasTex.planks,
  [GLASS]: canvasTex.glass,
  [DIAMOND]: canvasTex.diamond
};

const particleColorById = {
  [GRASS]: 0x5d9b37,
  [DIRT]: 0x866043,
  [STONE]: 0x888888,
  [WOOD]: 0x6c4e2e,
  [LEAVES]: 0x4f9834,
  [PLANKS]: 0xb0844f,
  [GLASS]: 0xcdeeff,
  [DIAMOND]: 0x2ee5e0
};

const leafUniforms = { uTime: { value: 0 } };

// Build Three.js materials (shared across all blocks)
function buildMaterials() {
  const matDirt = new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.dirt) });
  const matGrassSide = new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.grassSide) });
  const matGrassTop = new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.grassTop) });
  const matWoodSide = new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.woodSide) });
  const matWoodTop = new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.woodTop) });

  const matLeaves = new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.leaves) });
  matLeaves.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = leafUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 worldPosTmp = modelMatrix * vec4(transformed, 1.0);
         float sway = sin(uTime * 1.9 + worldPosTmp.x * 0.9 + worldPosTmp.z * 0.7) * 0.045;
         transformed.x += sway;
         transformed.z += sway * 0.6;`
      );
  };

  return {
    // BoxGeometry material order: +x, -x, +y, -y, +z, -z
    [GRASS]: [matGrassSide, matGrassSide, matGrassTop, matDirt, matGrassSide, matGrassSide],
    [DIRT]: matDirt,
    [STONE]: new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.stone) }),
    [WOOD]: [matWoodSide, matWoodSide, matWoodTop, matWoodTop, matWoodSide, matWoodSide],
    [LEAVES]: matLeaves,
    [PLANKS]: new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.planks) }),
    [GLASS]: new THREE.MeshLambertMaterial({
      map: toThreeTex(canvasTex.glass),
      transparent: true,
      opacity: 0.78
    }),
    [DIAMOND]: new THREE.MeshStandardMaterial({
      map: toThreeTex(canvasTex.diamond),
      roughness: 0.35,
      metalness: 0.35,
      emissive: new THREE.Color(0x0b3a3a),
      emissiveIntensity: 0.45
    }),
    [BEDROCK]: new THREE.MeshLambertMaterial({ map: toThreeTex(canvasTex.bedrock) })
  };
}

// ---------- State ----------
let scene;
let camera;
let renderer;
let materials;
let boxGeo;
let particleGeo;
let highlightMesh;
let blockMeshes = new Map();
let cloudGroup;
let particles = [];
let worldData = new Uint8Array(WORLD_X * WORLD_Y * WORLD_Z);

let inventory = {};
let selectedSlot = 0;
let brokenCount = 0;
let placedCount = 0;

let running = false;
let rafId = null;
let lastTime = 0;
let pointerLocked = false;
let initialized = false;

const keys = new Set();
const yawObj = { yaw: 0, pitch: 0 };
const playerPos = new THREE.Vector3(WORLD_X / 2, 12, WORLD_Z / 2 + 5);
const playerVel = new THREE.Vector3(0, 0, 0);
let onGround = false;

const raycaster = new THREE.Raycaster();
raycaster.far = REACH;
const centerVec = new THREE.Vector2(0, 0);

function idx(x, y, z) {
  return x + WORLD_X * (z + WORLD_Z * y);
}

function key(x, y, z) {
  return `${x},${y},${z}`;
}

function inBounds(x, y, z) {
  return x >= 0 && x < WORLD_X && y >= 0 && y < WORLD_Y && z >= 0 && z < WORLD_Z;
}

function getBlock(x, y, z) {
  if (!inBounds(x, y, z)) return AIR;
  return worldData[idx(x, y, z)];
}

function isExposed(x, y, z) {
  if (getBlock(x, y, z) === AIR) return false;
  const dirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1]
  ];
  for (const [dx, dy, dz] of dirs) {
    const nb = getBlock(x + dx, y + dy, z + dz);
    if (nb === AIR || nb === GLASS) return true;
  }
  return false;
}

function syncBlockMesh(x, y, z) {
  const k = key(x, y, z);
  const existing = blockMeshes.get(k);
  const b = getBlock(x, y, z);
  const show = b !== AIR && (b === GLASS || isExposed(x, y, z));

  if (!show) {
    if (existing) {
      scene.remove(existing);
      blockMeshes.delete(k);
    }
    return;
  }

  if (existing) {
    if (existing.userData.blockId !== b) {
      existing.material = materials[b];
      existing.userData.blockId = b;
    }
    return;
  }

  const mesh = new THREE.Mesh(boxGeo, materials[b]);
  mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
  mesh.castShadow = b !== GLASS;
  mesh.receiveShadow = b !== GLASS;
  mesh.userData = { x, y, z, blockId: b };
  scene.add(mesh);
  blockMeshes.set(k, mesh);
}

function setBlock(x, y, z, id, updateNeighbors = true) {
  if (!inBounds(x, y, z)) return;
  worldData[idx(x, y, z)] = id;
  if (!updateNeighbors) return;
  syncBlockMesh(x, y, z);
  syncBlockMesh(x + 1, y, z);
  syncBlockMesh(x - 1, y, z);
  syncBlockMesh(x, y + 1, z);
  syncBlockMesh(x, y - 1, z);
  syncBlockMesh(x, y, z + 1);
  syncBlockMesh(x, y, z - 1);
}

function clearAllBlockMeshes() {
  for (const mesh of blockMeshes.values()) {
    scene.remove(mesh);
  }
  blockMeshes.clear();
}

function resetInventory() {
  inventory = {};
  HOTBAR_ITEMS.forEach((item) => {
    inventory[item.id] = item.start;
  });
  inventory[WOOD] = 0;
  brokenCount = 0;
  placedCount = 0;
  updateHud();
}

function updateHud() {
  if (statsEl) {
    statsEl.textContent = `Cassés: ${brokenCount}  ·  Posés: ${placedCount}`;
  }
  const slots = hotbarEl.querySelectorAll(".mc-slot");
  slots.forEach((slotEl, i) => {
    const item = HOTBAR_ITEMS[i];
    const countEl = slotEl.querySelector(".mc-slot-count");
    if (countEl) {
      const c = inventory[item.id] || 0;
      countEl.textContent = String(c);
      slotEl.classList.toggle("empty", c <= 0);
    }
    slotEl.classList.toggle("active", i === selectedSlot);
  });
}

function buildHotbar() {
  hotbarEl.innerHTML = "";
  HOTBAR_ITEMS.forEach((item, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mc-slot" + (i === selectedSlot ? " active" : "");
    btn.title = `${i + 1} — ${item.name}`;

    const icon = document.createElement("canvas");
    icon.width = 16;
    icon.height = 16;
    icon.getContext("2d").drawImage(iconCanvasById[item.id], 0, 0);

    const num = document.createElement("span");
    num.className = "mc-slot-num";
    num.textContent = String(i + 1);

    const count = document.createElement("span");
    count.className = "mc-slot-count";
    count.textContent = String(inventory[item.id] || 0);

    btn.appendChild(icon);
    btn.appendChild(num);
    btn.appendChild(count);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      selectSlot(i);
    });
    hotbarEl.appendChild(btn);
  });
  updateHud();
}

function selectSlot(i) {
  selectedSlot = ((i % HOTBAR_ITEMS.length) + HOTBAR_ITEMS.length) % HOTBAR_ITEMS.length;
  updateHud();
}

function generateWorld() {
  clearAllBlockMeshes();
  worldData.fill(AIR);

  const seed = Math.random() * 50;
  const heights = Array.from({ length: WORLD_X }, () => new Int16Array(WORLD_Z));
  const midX = Math.floor(WORLD_X / 2);
  const midZ = Math.floor(WORLD_Z / 2);

  for (let x = 0; x < WORLD_X; x++) {
    for (let z = 0; z < WORLD_Z; z++) {
      const distMid = Math.hypot(x - midX, z - midZ);
      let h = Math.round(
        5 +
          Math.sin((x + seed) * 0.25) * 1.4 +
          Math.cos((z + seed) * 0.25) * 1.4
      );
      if (distMid < 6) h = 5; // Flat plateau for the gate & spawn
      h = Math.max(3, Math.min(9, h));
      heights[x][z] = h;

      for (let y = 0; y <= h; y++) {
        if (y === 0) {
          worldData[idx(x, y, z)] = BEDROCK;
        } else if (y === h) {
          worldData[idx(x, y, z)] = GRASS;
        } else if (y >= h - 2) {
          worldData[idx(x, y, z)] = DIRT;
        } else {
          const r = Math.random();
          worldData[idx(x, y, z)] = y <= 2 && r < 0.08 ? DIAMOND : STONE;
        }
      }
    }
  }

  // Build the "Les Portiers" wooden/stone arch right in front of spawn
  const gy = 5;
  for (let dx = -3; dx <= 3; dx++) {
    worldData[idx(midX + dx, gy, midZ)] = STONE;
  }
  for (let dy = 1; dy <= 4; dy++) {
    worldData[idx(midX - 2, gy + dy, midZ)] = PLANKS;
    worldData[idx(midX + 2, gy + dy, midZ)] = PLANKS;
  }
  for (let dx = -3; dx <= 3; dx++) {
    worldData[idx(midX + dx, gy + 5, midZ)] = PLANKS;
  }
  worldData[idx(midX - 2, gy + 3, midZ)] = GLASS;
  worldData[idx(midX + 2, gy + 3, midZ)] = GLASS;

  // A few blocky oak trees around the plateau
  const treeSpots = [
    [4, 5],
    [20, 6],
    [5, 20],
    [21, 19],
    [13, 3]
  ];
  for (const [tx, tz] of treeSpots) {
    const base = heights[tx][tz];
    const trunkH = 4;
    for (let dy = 1; dy <= trunkH; dy++) {
      if (inBounds(tx, base + dy, tz)) worldData[idx(tx, base + dy, tz)] = WOOD;
    }
    const cy = base + trunkH;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && dy >= 0) continue;
          const lx = tx + dx;
          const ly = cy + dy;
          const lz = tz + dz;
          if (inBounds(lx, ly, lz) && worldData[idx(lx, ly, lz)] === AIR) {
            worldData[idx(lx, ly, lz)] = LEAVES;
          }
        }
      }
    }
  }

  // Create meshes only for exposed blocks
  for (let x = 0; x < WORLD_X; x++) {
    for (let y = 0; y < WORLD_Y; y++) {
      for (let z = 0; z < WORLD_Z; z++) {
        syncBlockMesh(x, y, z);
      }
    }
  }

  // Spawn player looking right at the Les Portiers arch
  playerPos.set(midX + 0.5, gy + 1.05, midZ + 6.5);
  playerVel.set(0, 0, 0);
  yawObj.yaw = 0;
  yawObj.pitch = -0.06;
  onGround = false;

  resetInventory();
}

function initThree() {
  if (initialized) return;
  initialized = true;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xa7ccff, 0.021);

  camera = new THREE.PerspectiveCamera(
    72,
    window.innerWidth / window.innerHeight,
    0.1,
    140
  );
  camera.rotation.order = "YXZ";

  renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  // Atmospheric GLSL Sky Dome Shader with Sun Halo
  const sunDir = new THREE.Vector3(18, 28, 12).normalize();
  const skyGeo = new THREE.SphereGeometry(95, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: sunDir },
      uTopColor: { value: new THREE.Color(0x3a6fe0) },
      uHorizonColor: { value: new THREE.Color(0xcce4ff) },
      uSunColor: { value: new THREE.Color(0xfff6c2) }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 1.15 + 0.08, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.58));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * 0.42;
        col += vec3(1.0, 0.99, 0.88) * smoothstep(0.996, 0.9985, sunAmt);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Warm sun + hemisphere bounce lighting with soft PCF shadows
  const hemi = new THREE.HemisphereLight(0xdff0ff, 0x5c7a49, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2c6, 1.15);
  sun.position.set(WORLD_X / 2 + 16, 26, WORLD_Z / 2 + 10);
  sun.target.position.set(WORLD_X / 2, 4, WORLD_Z / 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 65;
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22;
  sun.shadow.camera.bottom = -22;
  sun.shadow.bias = -0.0015;
  scene.add(sun);
  scene.add(sun.target);

  // Blocky clouds
  cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.86
  });
  for (let i = 0; i < 8; i++) {
    const cg = new THREE.BoxGeometry(3 + Math.random() * 4, 0.8, 2 + Math.random() * 3);
    const cm = new THREE.Mesh(cg, cloudMat);
    cm.position.set(
      (Math.random() - 0.5) * 44 + WORLD_X / 2,
      15.5 + Math.random() * 2.5,
      (Math.random() - 0.5) * 44 + WORLD_Z / 2
    );
    cloudGroup.add(cm);
  }
  scene.add(cloudGroup);

  // Shared geometries & materials
  boxGeo = new THREE.BoxGeometry(1, 1, 1);
  particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  materials = buildMaterials();

  // Wireframe target highlight
  const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.015, 1.015, 1.015));
  const hlMat = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.85 });
  highlightMesh = new THREE.LineSegments(hlGeo, hlMat);
  highlightMesh.visible = false;
  scene.add(highlightMesh);

  generateWorld();
  buildHotbar();

  // Pointer lock click handler
  renderer.domElement.addEventListener("mousedown", onMouseDown);
  renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());
}

function spawnParticles(x, y, z, blockId) {
  const mat = new THREE.MeshBasicMaterial({ color: particleColorById[blockId] || 0xcccccc });
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(particleGeo, mat);
    m.position.set(
      x + 0.5 + (Math.random() - 0.5) * 0.6,
      y + 0.5 + (Math.random() - 0.5) * 0.6,
      z + 0.5 + (Math.random() - 0.5) * 0.6
    );
    scene.add(m);
    particles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 4.5,
      vy: 1.5 + Math.random() * 3.2,
      vz: (Math.random() - 0.5) * 4.5,
      life: 0.45 + Math.random() * 0.25
    });
  }
}

function getHit() {
  raycaster.setFromCamera(centerVec, camera);
  const targets = Array.from(blockMeshes.values());
  const hits = raycaster.intersectObjects(targets, false);
  return hits.length > 0 ? hits[0] : null;
}

const mouseButtonsDown = new Set();
let actionCooldown = 0;
let shiftHeld = false;
const PLACE_REPEAT_DELAY = 0.18;
const BREAK_REPEAT_DELAY = 0.22;

function performBreak() {
  const hit = getHit();
  if (!hit) return false;
  const { x, y, z, blockId } = hit.object.userData;
  if (blockId === BEDROCK) return false;
  setBlock(x, y, z, AIR);
  spawnParticles(x, y, z, blockId);
  brokenCount += 1;
  // Map wood logs to planks if broken so player can always place them
  const creditId = blockId === WOOD ? PLANKS : blockId;
  inventory[creditId] = (inventory[creditId] || 0) + 1;
  updateHud();
  return true;
}

function performPlace() {
  const hit = getHit();
  if (!hit) return false;
  const { x, y, z } = hit.object.userData;

  const selectedItem = HOTBAR_ITEMS[selectedSlot];
  const have = inventory[selectedItem.id] || 0;
  if (have <= 0) return false;

  const n = hit.face.normal;
  const nx = x + Math.round(n.x);
  const ny = y + Math.round(n.y);
  const nz = z + Math.round(n.z);
  if (!inBounds(nx, ny, nz) || getBlock(nx, ny, nz) !== AIR) return false;

  // Check horizontal/vertical overlap with player
  const eps = 0.06;
  const horizOverlap =
    playerPos.x + PLAYER_RADIUS - eps > nx &&
    playerPos.x - PLAYER_RADIUS + eps < nx + 1 &&
    playerPos.z + PLAYER_RADIUS - eps > nz &&
    playerPos.z - PLAYER_RADIUS + eps < nz + 1;
  const vertOverlap =
    playerPos.y + PLAYER_HEIGHT - eps > ny &&
    playerPos.y + eps < ny + 1;

  if (horizOverlap && vertOverlap) {
    // Allow effortless jump-pillaring: as long as the block is at foot/knee level
    // and there is headroom above it, lift the player cleanly on top.
    const isFootLevel = ny <= Math.floor(playerPos.y + 1.0);
    const stepY = ny + 1.001;
    if (isFootLevel && !collidesAt(playerPos.x, stepY, playerPos.z)) {
      playerPos.y = stepY;
      // Keep vertical velocity smooth so block #1 feels identical to blocks #2, #3, #4
      if (playerVel.y < 0) {
        playerVel.y = 0;
        onGround = true;
      } else {
        playerVel.y = Math.min(playerVel.y, 3.2);
        onGround = false;
      }
      camera.position.set(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z);
      camera.updateMatrixWorld();
    } else {
      return false;
    }
  }

  setBlock(nx, ny, nz, selectedItem.id);
  inventory[selectedItem.id] = have - 1;
  placedCount += 1;
  updateHud();
  return true;
}

function onMouseDown(e) {
  if (!running) return;
  if (!pointerLocked) {
    renderer.domElement.requestPointerLock?.();
    return;
  }

  shiftHeld = e.shiftKey;
  mouseButtonsDown.add(e.button);

  if (e.button === 2 || (e.button === 0 && e.shiftKey)) {
    performPlace();
    actionCooldown = PLACE_REPEAT_DELAY;
  } else if (e.button === 0) {
    performBreak();
    actionCooldown = BREAK_REPEAT_DELAY;
  }
}

function collidesAt(px, py, pz) {
  const minX = Math.floor(px - PLAYER_RADIUS);
  const maxX = Math.floor(px + PLAYER_RADIUS);
  const minY = Math.floor(py);
  const maxY = Math.floor(py + PLAYER_HEIGHT - 0.05);
  const minZ = Math.floor(pz - PLAYER_RADIUS);
  const maxZ = Math.floor(pz + PLAYER_RADIUS);

  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        if (getBlock(x, y, z) !== AIR) return true;
      }
    }
  }
  return false;
}

function update(dt) {
  // Move using e.code so both AZERTY (ZQSD) and QWERTY (WASD) work seamlessly
  let forward = 0;
  let strafe = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) forward += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) forward -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) strafe += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) strafe -= 1;

  const speed = 5.4;
  const sinY = Math.sin(yawObj.yaw);
  const cosY = Math.cos(yawObj.yaw);
  let moveX = (-sinY * forward + cosY * strafe);
  let moveZ = (-cosY * forward - sinY * strafe);
  const len = Math.hypot(moveX, moveZ);
  if (len > 0) {
    moveX = (moveX / len) * speed;
    moveZ = (moveZ / len) * speed;
  }

  // Horizontal X
  const nextX = Math.max(0.4, Math.min(WORLD_X - 0.4, playerPos.x + moveX * dt));
  if (!collidesAt(nextX, playerPos.y, playerPos.z)) {
    playerPos.x = nextX;
  }

  // Horizontal Z
  const nextZ = Math.max(0.4, Math.min(WORLD_Z - 0.4, playerPos.z + moveZ * dt));
  if (!collidesAt(playerPos.x, playerPos.y, nextZ)) {
    playerPos.z = nextZ;
  }

  // Jump & gravity
  if (keys.has("Space") && onGround) {
    playerVel.y = 7.4;
    onGround = false;
  }
  playerVel.y = Math.max(-22, playerVel.y - 20.0 * dt);
  const nextY = playerPos.y + playerVel.y * dt;
  if (collidesAt(playerPos.x, nextY, playerPos.z)) {
    if (playerVel.y < 0) {
      onGround = true;
      // Snap cleanly onto block top so placing under feet never gets stuck by float drift
      playerPos.y = Math.floor(playerPos.y + 0.001);
    }
    playerVel.y = 0;
  } else {
    playerPos.y = nextY;
    onGround = false;
  }

  // Respawn if somehow fallen out
  if (playerPos.y < -6) {
    playerPos.set(WORLD_X / 2 + 0.5, 9, WORLD_Z / 2 + 6.5);
    playerVel.set(0, 0, 0);
  }

  camera.position.set(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z);
  camera.rotation.y = yawObj.yaw;
  camera.rotation.x = yawObj.pitch;

  // Target block highlight
  if (pointerLocked) {
    const hit = getHit();
    if (hit) {
      const { x, y, z } = hit.object.userData;
      highlightMesh.position.set(x + 0.5, y + 0.5, z + 0.5);
      highlightMesh.visible = true;
    } else {
      highlightMesh.visible = false;
    }
  } else {
    highlightMesh.visible = false;
  }

  // Hold-to-repeat place/break while mouse button is held down
  if (actionCooldown > 0) {
    actionCooldown = Math.max(0, actionCooldown - dt);
  }
  if (pointerLocked && actionCooldown <= 0) {
    if (mouseButtonsDown.has(2) || (mouseButtonsDown.has(0) && shiftHeld)) {
      if (performPlace()) actionCooldown = PLACE_REPEAT_DELAY;
      else actionCooldown = 0.05;
    } else if (mouseButtonsDown.has(0)) {
      if (performBreak()) actionCooldown = BREAK_REPEAT_DELAY;
      else actionCooldown = 0.05;
    }
  }

  // Animate GLSL waving leaves shader
  leafUniforms.uTime.value += dt;

  // Clouds drift
  if (cloudGroup) {
    cloudGroup.position.x += dt * 0.45;
    if (cloudGroup.position.x > 16) cloudGroup.position.x = -16;
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
      continue;
    }
    p.vy -= 14 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.mesh.rotation.x += dt * 4;
    p.mesh.rotation.y += dt * 3;
  }
}

function loop(ts) {
  if (!running) return;
  const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
  lastTime = ts;
  if (pointerLocked) {
    update(dt);
  } else if (cloudGroup) {
    // Gentle sky life even when paused
    cloudGroup.position.x += dt * 0.25;
    camera.position.set(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z);
    camera.rotation.y = yawObj.yaw;
    camera.rotation.x = yawObj.pitch;
  }
  renderer.render(scene, camera);
  rafId = requestAnimationFrame(loop);
}

function openMiniMinecraft() {
  if (running) return;
  running = true;
  overlay.hidden = false;
  overlay.classList.add("open");
  initThree();
  onResize();
  if (pauseOverlay) pauseOverlay.hidden = false;
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);
}

function closeMiniMinecraft() {
  running = false;
  if (rafId) cancelAnimationFrame(rafId);
  if (document.pointerLockElement) {
    document.exitPointerLock?.();
  }
  keys.clear();
  overlay.classList.remove("open");
  overlay.hidden = true;
}

function onResize() {
  if (!initialized || !renderer || !camera) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// Global listeners
window.addEventListener("resize", onResize);

document.addEventListener("pointerlockchange", () => {
  pointerLocked = Boolean(renderer && document.pointerLockElement === renderer.domElement);
  if (pauseOverlay) {
    pauseOverlay.hidden = !running || pointerLocked;
  }
  if (!pointerLocked) {
    keys.clear();
    mouseButtonsDown.clear();
    shiftHeld = false;
  }
});

window.addEventListener("mouseup", (e) => {
  mouseButtonsDown.delete(e.button);
});

window.addEventListener("blur", () => {
  keys.clear();
  mouseButtonsDown.clear();
  shiftHeld = false;
});

document.addEventListener("mousemove", (e) => {
  if (!running || !pointerLocked) return;
  const sens = 0.0022;
  yawObj.yaw -= e.movementX * sens;
  yawObj.pitch = Math.max(
    -Math.PI / 2 + 0.04,
    Math.min(Math.PI / 2 - 0.04, yawObj.pitch - e.movementY * sens)
  );
});

window.addEventListener("keydown", (e) => {
  if (!running) return;
  if (e.key === "Shift") shiftHeld = true;
  if (e.code === "KeyR" && pointerLocked) {
    generateWorld();
    return;
  }
  if (e.code && (e.code.startsWith("Digit") || e.code.startsWith("Numpad"))) {
    const n = Number(e.code.slice(-1));
    if (n >= 1 && n <= HOTBAR_ITEMS.length) {
      e.preventDefault();
      selectSlot(n - 1);
      return;
    }
  }
  if (e.key >= "1" && e.key <= String(HOTBAR_ITEMS.length)) {
    e.preventDefault();
    selectSlot(Number(e.key) - 1);
    return;
  }
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
});

window.addEventListener("keyup", (e) => {
  if (e.key === "Shift") shiftHeld = false;
  keys.delete(e.code);
});

window.addEventListener(
  "wheel",
  (e) => {
    if (!running || !pointerLocked) return;
    e.preventDefault();
    selectSlot(selectedSlot + (e.deltaY > 0 ? 1 : -1));
  },
  { passive: false }
);

if (resumeBtn) {
  resumeBtn.addEventListener("click", () => {
    if (renderer) renderer.domElement.requestPointerLock?.();
  });
}
if (quitBtn) quitBtn.addEventListener("click", closeMiniMinecraft);
if (closeBtn) closeBtn.addEventListener("click", closeMiniMinecraft);
if (resetBtn) {
  resetBtn.addEventListener("click", () => {
    generateWorld();
    if (renderer && !pointerLocked) {
      renderer.domElement.requestPointerLock?.();
    }
  });
}

// Expose globally for script.js (20-knock unlock)
window.openMiniMinecraft = openMiniMinecraft;
