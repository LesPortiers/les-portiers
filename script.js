const splashes = [
  "Le nouvel an c'est chez Paul !",
  "RDV chez Paul le 31 !",
  "Bonne année 2027 !",
  "Merci Paul pour l'accueil !",
  "Elios_MC build la porte !",
  "Witus1010 a rasé la montagne !",
  "3... 2... 1... !",
  "Vive les portiers !",
  "Chez Paul c'est légendaire !",
  "Champagne cubique !",
  "On garde la porte en 2027 !",
  "Clique dans le ciel !",
  "Meilleurs vœux !"
];

const replies = [
  "Toc toc... Le nouvel an c'est chez Paul !",
  "Paul a déjà mis les verres au frais !",
  "Toc toc... Bonne année 2027 !",
  "Les portiers tirent des feux d'artifice !",
  "Même au réveillon, on garde la porte !"
];

const splashEl = document.getElementById("splash");
const toastEl = document.getElementById("toast");
const knockBtn = document.getElementById("knockBtn");
const enterBtn = document.getElementById("enterBtn");
const salvoBtn = document.getElementById("salvoBtn");
const soundBtn = document.getElementById("soundBtn");
const soundIcon = document.getElementById("soundIcon");
const soundLabel = document.getElementById("soundLabel");
const worldEl = document.querySelector(".world");

/* ---------- Festive Web Audio Synthesizer + Chiptune Music ---------- */
let audioCtx = null;
let masterGain = null;
let musicGain = null;
let sfxGain = null;
let noiseBuffer = null;
let soundEnabled = true;
let musicTimer = null;
let musicStep = 0;

// Grand 8-bit chiptune arrangement of the USSR Anthem (in C major, ~100 BPM)
// Each entry is [midiNote | 0 (rest), durationInBeats]
const MUSIC_LEAD = [
  [67, 1],
  [72, 2], [67, 1.5], [69, 0.5],
  [71, 2], [64, 1], [64, 1],
  [69, 2], [67, 1.5], [65, 0.5],
  [67, 2], [60, 1.5], [60, 0.5],
  [62, 2], [62, 1], [64, 1],
  [65, 2], [65, 1], [67, 1],
  [69, 2], [71, 1], [72, 1],
  [74, 3], [67, 1],
  [76, 2], [74, 1.5], [72, 0.5],
  [74, 2], [71, 1], [67, 1],
  [72, 2], [71, 1.5], [69, 0.5],
  [71, 2], [64, 1.5], [64, 0.5],
  [69, 2], [67, 1.5], [65, 0.5],
  [67, 2], [60, 1.5], [60, 0.5],
  [72, 2], [71, 1.5], [69, 0.5],
  [67, 3], [0, 1]
];

const MUSIC_BASS = [
  [43, 1],
  [48, 2], [43, 2],
  [40, 2], [40, 2],
  [45, 2], [41, 2],
  [43, 2], [48, 2],
  [50, 2], [43, 2],
  [41, 2], [43, 2],
  [45, 2], [48, 2],
  [43, 4],
  [48, 2], [43, 2],
  [43, 2], [43, 2],
  [45, 2], [41, 2],
  [40, 2], [40, 2],
  [45, 2], [41, 2],
  [43, 2], [48, 2],
  [45, 2], [41, 2],
  [43, 4]
];

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function ensureAudio() {
  if (!soundEnabled) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();

    // Master limiter/compressor so boosted SFX & music stay loud and punchy
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-10, audioCtx.currentTime);
    compressor.knee.setValueAtTime(16, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(6, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.14, audioCtx.currentTime);
    compressor.connect(audioCtx.destination);

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(1.15, audioCtx.currentTime);
    masterGain.connect(compressor);

    sfxGain = audioCtx.createGain();
    sfxGain.gain.setValueAtTime(1.0, audioCtx.currentTime);
    sfxGain.connect(masterGain);

    musicGain = audioCtx.createGain();
    musicGain.gain.setValueAtTime(0.28, audioCtx.currentTime);
    musicGain.connect(masterGain);

    // Create reusable 1-second white noise buffer
    const sr = audioCtx.sampleRate;
    noiseBuffer = audioCtx.createBuffer(1, sr, sr);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < sr; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  if (audioCtx.state === "running" && musicTimer === null) {
    startFestiveMusic();
  }
  return audioCtx;
}

function playMusicNote(midi, durSec, type, vol, cutoffHz) {
  if (!audioCtx || !musicGain || !soundEnabled || midi <= 0) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(midiToFreq(midi), now);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoffHz, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.08, durSec * 0.92));

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(musicGain);
  osc.start(now);
  osc.stop(now + durSec + 0.02);
}

function startFestiveMusic() {
  if (musicTimer !== null) return;
  const beatMs = 600; // ~100 BPM majestic tempo
  let bassIndex = 0;
  let nextLeadIn = 0;
  let nextBassIn = 0;

  musicTimer = setInterval(() => {
    if (!audioCtx || !soundEnabled || audioCtx.state !== "running") return;

    if (nextLeadIn <= 0) {
      const [note, beats] = MUSIC_LEAD[musicStep % MUSIC_LEAD.length];
      musicStep += 1;
      const durSec = (beats * beatMs) / 1000;
      if (note > 0) {
        // Warm chiptune bell lead + subtle octave sparkle
        playMusicNote(note, durSec, "square", 0.38, 1900);
        playMusicNote(note + 12, durSec * 0.55, "triangle", 0.14, 3200);
      }
      nextLeadIn = beats;
    }

    if (nextBassIn <= 0) {
      const [bNote, bBeats] = MUSIC_BASS[bassIndex % MUSIC_BASS.length];
      bassIndex += 1;
      const durSec = (bBeats * beatMs) / 1000;
      playMusicNote(bNote, durSec, "triangle", 0.45, 720);
      nextBassIn = bBeats;
    }

    nextLeadIn -= 0.5;
    nextBassIn -= 0.5;
  }, beatMs / 2);
}

function unlockAudioOnce() {
  const ctx = ensureAudio();
  if (ctx) {
    setTimeout(() => {
      if (soundEnabled && ctx.state === "running" && musicTimer === null) {
        startFestiveMusic();
      }
    }, 80);
  }
}

window.addEventListener("pointerdown", unlockAudioOnce, { once: true, passive: true });
window.addEventListener("keydown", unlockAudioOnce, { once: true, passive: true });

function updateSoundUi() {
  if (!soundBtn || !soundIcon || !soundLabel) return;
  soundBtn.classList.toggle("muted", !soundEnabled);
  soundBtn.setAttribute("aria-pressed", String(soundEnabled));
  soundIcon.textContent = soundEnabled ? "♪" : "✕";
  soundLabel.textContent = soundEnabled ? "Son" : "Muet";
}

function playDoorKnock() {
  const ctx = ensureAudio();
  if (!ctx || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [0, 0.11].forEach((offset) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.09);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.68, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(t);
    osc.stop(t + 0.13);
  });
}

function playUnlockFanfare() {
  const ctx = ensureAudio();
  if (!ctx || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const t = now + i * 0.085;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(t);
    osc.stop(t + 0.44);
  });
}

function playRocketLaunch(soft = false) {
  const ctx = ensureAudio();
  if (!ctx || !noiseBuffer || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const vol = soft ? 0.13 : 0.26;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.setValueAtTime(3.0, now);
  filter.frequency.setValueAtTime(520 + Math.random() * 140, now);
  filter.frequency.exponentialRampToValueAtTime(2100 + Math.random() * 400, now + 0.44);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(sfxGain);
  src.start(now);
  src.stop(now + 0.52);
}

function playFireworkBurst(kind = "sphere", soft = false) {
  const ctx = ensureAudio();
  if (!ctx || !noiseBuffer || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const vol = soft ? 0.36 : 0.62;

  // Low punch boom
  const osc = ctx.createOscillator();
  const oGain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(135 + Math.random() * 35, now);
  osc.frequency.exponentialRampToValueAtTime(32, now + 0.32);
  oGain.gain.setValueAtTime(vol * 0.78, now);
  oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
  osc.connect(oGain);
  oGain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 0.36);

  // Filtered explosion noise
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(kind === "creeper" ? 3100 : 2200, now);
  filter.frequency.exponentialRampToValueAtTime(220, now + 0.6);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.001, now);
  nGain.gain.linearRampToValueAtTime(vol, now + 0.01);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + (kind === "willow" ? 0.85 : 0.56));

  src.connect(filter);
  filter.connect(nGain);
  nGain.connect(sfxGain);
  src.start(now);
  src.stop(now + 0.88);

  // Twinkly crackle pops for willow / ring
  if (kind === "willow" || kind === "ring") {
    const pops = kind === "willow" ? 6 : 4;
    for (let i = 0; i < pops; i += 1) {
      const t = now + 0.1 + i * 0.085 + Math.random() * 0.05;
      const pSrc = ctx.createBufferSource();
      pSrc.buffer = noiseBuffer;
      const pFilter = ctx.createBiquadFilter();
      pFilter.type = "highpass";
      pFilter.frequency.setValueAtTime(2200 + Math.random() * 1400, t);
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.001, t);
      pGain.gain.linearRampToValueAtTime(vol * 0.36, t + 0.004);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      pSrc.connect(pFilter);
      pFilter.connect(pGain);
      pGain.connect(sfxGain);
      pSrc.start(t);
      pSrc.stop(t + 0.065);
    }
  }
}

if (soundBtn) {
  soundBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    soundEnabled = !soundEnabled;
    updateSoundUi();
    if (masterGain && audioCtx) {
      masterGain.gain.setTargetAtTime(soundEnabled ? 1.15 : 0.0, audioCtx.currentTime, 0.03);
    }
    if (soundEnabled) {
      ensureAudio();
      playDoorKnock();
    }
  });
}

// Random splash message on load
splashEl.textContent = splashes[Math.floor(Math.random() * splashes.length)];

let toastTimer;
let knockCount = 0;

const UNLOCK_KNOCKS = 4;

function triggerKnock() {
  knockCount += 1;
  playDoorKnock();

  knockBtn.classList.remove("knock");
  // Force reflow so the animation restarts every click
  void knockBtn.offsetWidth;
  knockBtn.classList.add("knock");

  let msg;
  if (knockCount >= UNLOCK_KNOCKS) {
    msg = "La porte cède ! Bonne année derrière...";
    playUnlockFanfare();
    triggerFireworkSalvo(7);
    setTimeout(() => {
      if (typeof window.openMiniMinecraft === "function") {
        window.openMiniMinecraft();
      }
    }, 320);
  } else if (knockCount === UNLOCK_KNOCKS - 1) {
    msg = `${knockCount}/${UNLOCK_KNOCKS}... Encore un coup !`;
    launchFireworkAtRandom(2);
  } else {
    msg = `${knockCount}/${UNLOCK_KNOCKS}... ${replies[(knockCount - 1) % replies.length]}`;
    launchFireworkAtRandom(1);
  }

  toastEl.textContent = msg;
  toastEl.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2800);

  // Little startled hop from the guards if visible
  triggerGuardHop();
}

knockBtn.addEventListener("click", triggerKnock);
enterBtn.addEventListener("click", triggerKnock);

/* ---------- Minecraft Skin Walking Characters ---------- */
const actorOsamaitre = document.getElementById("actorOsamaitre");
const actorMahfaeraak = document.getElementById("actorMahfaeraak");

function drawSkinPart(canvas, img, sx, sy, sw, sh, flipX, overlayCoords) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  const drawLayer = (lx, ly) => {
    if (flipX) {
      ctx.save();
      ctx.translate(sw, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, lx, ly, sw, sh, 0, 0, sw, sh);
      ctx.restore();
    } else {
      ctx.drawImage(img, lx, ly, sw, sh, 0, 0, sw, sh);
    }
  };

  drawLayer(sx, sy);
  if (overlayCoords) {
    drawLayer(overlayCoords[0], overlayCoords[1]);
  }
}

function renderCharacterFromSkin(actorEl) {
  if (!actorEl) return;
  const skinPath = actorEl.dataset.skin;
  const img = new Image();
  img.onload = () => {
    const isModern = img.naturalHeight >= 64;

    const head = actorEl.querySelector(".mc-head");
    const torso = actorEl.querySelector(".mc-torso");
    const armR = actorEl.querySelector(".mc-arm-r");
    const armL = actorEl.querySelector(".mc-arm-l");
    const legR = actorEl.querySelector(".mc-leg-r");
    const legL = actorEl.querySelector(".mc-leg-l");

    // Head base (8,8) + hat/glasses overlay (40,8)
    drawSkinPart(head, img, 8, 8, 8, 8, false, [40, 8]);

    // Torso front (20,20) + jacket overlay on 64x64 (20,36)
    drawSkinPart(torso, img, 20, 20, 8, 12, false, isModern ? [20, 36] : null);

    // Right arm (viewer's left) (44,20) + sleeve overlay (44,36)
    drawSkinPart(armR, img, 44, 20, 4, 12, false, isModern ? [44, 36] : null);

    // Left arm (viewer's right): 64x64 has its own at (36,52), 64x32 mirrors right arm
    if (isModern) {
      drawSkinPart(armL, img, 36, 52, 4, 12, false, [52, 52]);
    } else {
      drawSkinPart(armL, img, 44, 20, 4, 12, true, null);
    }

    // Right leg (viewer's left) (4,20) + pants overlay (4,36)
    drawSkinPart(legR, img, 4, 20, 4, 12, false, isModern ? [4, 36] : null);

    // Left leg (viewer's right): 64x64 has its own at (20,52), 64x32 mirrors right leg
    if (isModern) {
      drawSkinPart(legL, img, 20, 52, 4, 12, false, [4, 52]);
    } else {
      drawSkinPart(legL, img, 4, 20, 4, 12, true, null);
    }
  };
  img.src = skinPath;
}

renderCharacterFromSkin(actorOsamaitre);
renderCharacterFromSkin(actorMahfaeraak);

function triggerGuardHop() {
  [actorOsamaitre, actorMahfaeraak].forEach((actor) => {
    if (!actor) return;
    actor.classList.remove("jumping");
    void actor.offsetWidth;
    actor.classList.add("jumping");
    setTimeout(() => actor.classList.remove("jumping"), 450);
  });
}

// Cast roster for alternating duo dialogues!
const CAST = {
  osamaitre: { name: "Osamaitre", skin: "./assets/osamaitre.png", hat: "mc-hat-gold", prop: "redstone" },
  mahfaeraak: { name: "Mahfaeraak", skin: "./assets/mahfaeraak.png", hat: "mc-hat-ruby", prop: "beer" },
  elios: { name: "Elios_MC", skin: "./assets/elios_mc.png", hat: "mc-hat-emerald", prop: null },
  witus: { name: "Witus1010", skin: "./assets/witus1010.png", hat: "mc-hat-sapphire", prop: null }
};

function applyActorCast(actorEl, castKey) {
  const info = CAST[castKey];
  if (!actorEl || !info) return;
  actorEl.dataset.skin = info.skin;
  actorEl.dataset.name = info.name;
  const tag = actorEl.querySelector(".mc-nametag");
  if (tag) tag.textContent = info.name;

  const rig = actorEl.querySelector(".mc-rig");
  if (rig) {
    const hat = rig.querySelector(".mc-party-hat");
    if (hat) {
      hat.className = `mc-party-hat ${info.hat}`;
    }
    // Remove old props and attach the character's signature prop
    rig.querySelectorAll(".mc-prop-beer, .mc-prop-redstone").forEach((n) => n.remove());
    if (info.prop === "beer") {
      const beer = document.createElement("div");
      beer.className = "mc-prop-beer";
      beer.setAttribute("aria-hidden", "true");
      rig.appendChild(beer);
    } else if (info.prop === "redstone") {
      const torch = document.createElement("div");
      torch.className = "mc-prop-redstone";
      torch.setAttribute("aria-hidden", "true");
      rig.appendChild(torch);
    }
  }
  renderCharacterFromSkin(actorEl);
}

// Add a live visual prop right between the two characters in each dialogue scene!
let activeScenePropEl = null;

function clearSceneProp() {
  if (activeScenePropEl) {
    activeScenePropEl.remove();
    activeScenePropEl = null;
  }
}

function getScenePropStage() {
  if (!actorsLayer) return null;
  if (!activeScenePropEl) {
    activeScenePropEl = document.createElement("div");
    activeScenePropEl.className = "scene-prop-stage";
    actorsLayer.appendChild(activeScenePropEl);
  }
  return activeScenePropEl;
}

function triggerSceneAction(action) {
  const stage = getScenePropStage();
  if (!stage) return;
  const stageRect = stage.getBoundingClientRect();
  const cx = stageRect.left + stageRect.width / 2;
  const cy = stageRect.top + stageRect.height - 20;

  const addBlk = (col, row, cls, delay = 0) => {
    setTimeout(() => {
      if (!activeScenePropEl) return;
      const b = document.createElement("div");
      b.className = `rare-block ${cls}`;
      b.style.left = `${col * 16 + 16}px`;
      b.style.bottom = `${row * 16}px`;
      stage.appendChild(b);
      playBlockPlace();
    }, delay);
  };

  switch (action) {
    case "beer_barrel":
      stage.innerHTML = "";
      addBlk(1, 0, "rb-barrel", 0);
      addBlk(2, 0, "rb-barrel", 140);
      addBlk(3, 0, "rb-barrel", 280);
      addBlk(2, 1, "rb-glow", 420);
      spawnParticleBurst(cx, cy - 12, ["#ffd24d", "#fff6d6", "#e09a24"], 18, 90, 90, 4);
      break;
    case "redstone_circuit":
      stage.innerHTML = "";
      addBlk(0, 0, "rb-redstone", 0);
      addBlk(1, 0, "rb-redstone", 120);
      addBlk(2, 0, "rb-lamp", 240);
      addBlk(3, 0, "rb-redstone", 360);
      addBlk(4, 0, "rb-lamp", 480);
      spawnParticleBurst(cx, cy, ["#ff2a2a", "#ff8080", "#ffd24d"], 16, 80, 50, 4);
      break;
    case "build_roof":
      stage.innerHTML = "";
      addBlk(1, 0, "rb-planks", 0);
      addBlk(3, 0, "rb-planks", 110);
      addBlk(0, 1, "rb-copper", 220);
      addBlk(1, 1, "rb-wood", 320);
      addBlk(2, 1, "rb-glass", 420);
      addBlk(3, 1, "rb-wood", 520);
      addBlk(4, 1, "rb-copper", 620);
      addBlk(1, 2, "rb-copper", 720);
      addBlk(2, 2, "rb-copper", 820);
      addBlk(3, 2, "rb-copper", 920);
      addBlk(2, 3, "rb-glow", 1020);
      break;
    case "tavern_arch":
      stage.innerHTML = "";
      addBlk(0, 0, "rb-wood", 0);
      addBlk(1, 0, "rb-barrel", 120);
      addBlk(2, 0, "rb-barrel", 240);
      addBlk(3, 0, "rb-wood", 360);
      addBlk(0, 1, "rb-copper", 460);
      addBlk(3, 1, "rb-copper", 560);
      addBlk(1, 2, "rb-glow", 660);
      addBlk(2, 2, "rb-glow", 760);
      break;
    case "obsidian_wall":
      stage.innerHTML = "";
      addBlk(1, 0, "rb-obsidian", 0);
      addBlk(2, 0, "rb-obsidian", 100);
      addBlk(3, 0, "rb-obsidian", 200);
      addBlk(1, 1, "rb-obsidian", 300);
      addBlk(2, 1, "rb-obsidian", 400);
      addBlk(3, 1, "rb-obsidian", 500);
      break;
    case "blast_tnt":
      addBlk(2, 0, "rb-tnt", 0);
      playCreeperHiss();
      setTimeout(() => {
        playCreeperBoom();
        skyFlashAlpha = 0.24;
        skyFlashColor = "#ffd8a8";
        spawnParticleBurst(
          cx,
          cy,
          ["#ff6d00", "#ffd24d", "#7b7f8a", "#ffffff", "#e6495c"],
          44,
          190,
          170,
          6
        );
        if (stage) stage.innerHTML = "";
        triggerGuardHop();
      }, 950);
      break;
    case "crater_rubble":
      spawnParticleBurst(cx, cy, ["#656973", "#7b7f8a", "#866043", "#eef5ff"], 36, 150, 180, 5);
      playCreeperBoom();
      break;
    case "lever_flip":
      stage.innerHTML = "";
      addBlk(2, 0, "rb-cobble", 0);
      addBlk(2, 1, "rb-redstone", 160);
      spawnParticleBurst(cx, cy - 16, ["#ff2a2a", "#ffd24d", "#ffffff"], 22, 120, 60, 4);
      break;
    default:
      break;
  }
}

const dialogueSets = [
  // Osamaitre & Mahfaeraak
  {
    left: "osamaitre",
    right: "mahfaeraak",
    lines: [
      { who: "left", text: "On fait ça où ?", pose: "waving" },
      { who: "right", text: "Chez Paul !", pose: "jumping" },
      { who: "left", text: "T'as ramené les bières ?", pose: "look-right" },
      { who: "right", text: "Triple belge au frais !", pose: "serving", action: "beer_barrel" }
    ]
  },
  // Elios_MC & Witus1010
  {
    left: "elios",
    right: "witus",
    lines: [
      { who: "left", text: "J'ai mis 8h sur ce toit", pose: "building", action: "build_roof" },
      { who: "right", text: "Il manque un truc...", pose: "look-left" },
      { who: "left", text: "De la lanterne ?", pose: "waving" },
      { who: "right", text: "Non, de la TNT.", pose: "jumping", action: "blast_tnt" }
    ]
  },
  // Osamaitre & Elios_MC
  {
    left: "osamaitre",
    right: "elios",
    lines: [
      { who: "right", text: "Planque pas ta redstone", pose: "waving-right" },
      { who: "left", text: "C'est de l'art pur !", pose: "redstone", action: "redstone_circuit" },
      { who: "right", text: "C'est moche dehors...", pose: "shaking" },
      { who: "left", text: "Cache-la en steampunk !", pose: "jumping", action: "build_roof" }
    ]
  },
  // Mahfaeraak & Witus1010
  {
    left: "mahfaeraak",
    right: "witus",
    lines: [
      { who: "left", text: "T'as vidé la cave ?", pose: "serving", action: "beer_barrel" },
      { who: "right", text: "Non, la montagne !", pose: "jumping", action: "blast_tnt" },
      { who: "left", text: "Ma bière était dedans...", pose: "shaking" },
      { who: "right", text: "Oups... une tournée ?", pose: "waving-right" }
    ]
  },
  // Elios_MC & Mahfaeraak
  {
    left: "elios",
    right: "mahfaeraak",
    lines: [
      { who: "left", text: "Je te fais une auberge", pose: "building", action: "tavern_arch" },
      { who: "right", text: "En chêne et cuivre ?", pose: "serving" },
      { who: "left", text: "Avec 12 tireuses !", pose: "jumping", action: "beer_barrel" },
      { who: "right", text: "T'es mon builder d'or.", pose: "serving" }
    ]
  },
  // Osamaitre & Witus1010
  {
    left: "osamaitre",
    right: "witus",
    lines: [
      { who: "left", text: "J'ai fait un canon TNT", pose: "redstone", action: "obsidian_wall" },
      { who: "right", text: "Il vise une montagne ?", pose: "jumping" },
      { who: "left", text: "La porte de Paul !", pose: "shaking" },
      { who: "right", text: "TIRE !! (non j'rigole)", pose: "jumping", action: "blast_tnt" }
    ]
  },
  // Osamaitre & Mahfaeraak
  {
    left: "osamaitre",
    right: "mahfaeraak",
    lines: [
      { who: "left", text: "J'ai automatisé la porte !", pose: "redstone", action: "redstone_circuit" },
      { who: "right", text: "Avec 40 répéteurs ?", pose: "shaking" },
      { who: "left", text: "Seulement 38.", pose: "look-right" },
      { who: "right", text: "Bois une mousse, calme.", pose: "serving", action: "beer_barrel" }
    ]
  },
  // Elios_MC & Witus1010
  {
    left: "elios",
    right: "witus",
    lines: [
      { who: "right", text: "T'aimes mon terraforming?", pose: "jumping", action: "crater_rubble" },
      { who: "left", text: "Y'a un cratère de 80m", pose: "shaking" },
      { who: "right", text: "Ça respire la liberté !", pose: "waving-right" },
      { who: "left", text: "Passe-moi la pierre...", pose: "building", action: "build_roof" }
    ]
  },
  // Mahfaeraak & Osamaitre
  {
    left: "mahfaeraak",
    right: "osamaitre",
    lines: [
      { who: "left", text: "Goûte cette IPA houblon !", pose: "serving", action: "beer_barrel" },
      { who: "right", text: "Elle fait du 15 ticks ?", pose: "redstone", action: "redstone_circuit" },
      { who: "left", text: "Non, elle fait 8 degrés.", pose: "shaking" },
      { who: "right", text: "Validé ! Santé !", pose: "jumping" }
    ]
  },
  // Witus1010 & Elios_MC
  {
    left: "witus",
    right: "elios",
    lines: [
      { who: "left", text: "J'ai rasé le serveur 2", pose: "jumping", action: "blast_tnt" },
      { who: "right", text: "Même mon dirigeable ?", pose: "shaking" },
      { who: "left", text: "Il volait trop bas...", pose: "waving" },
      { who: "right", text: "Je change d'équipe.", pose: "building", action: "obsidian_wall" }
    ]
  },
  // Osamaitre & Mahfaeraak
  {
    left: "osamaitre",
    right: "mahfaeraak",
    lines: [
      { who: "left", text: "Touche pas ce levier !", pose: "redstone", action: "lever_flip" },
      { who: "right", text: "Ça tire une bière ?", pose: "look-left" },
      { who: "left", text: "Non, ça ouvre l'enfer.", pose: "shaking" },
      { who: "right", text: "Trop tard j'ai clic.", pose: "serving", action: "blast_tnt" }
    ]
  },
  // Mahfaeraak & Elios_MC
  {
    left: "mahfaeraak",
    right: "elios",
    lines: [
      { who: "left", text: "Bonne année 2027 !", pose: "serving", action: "beer_barrel" },
      { who: "right", text: "T'as vu les feux ?", pose: "waving-right" },
      { who: "left", text: "Plus beau qu'une stout !", pose: "serving" },
      { who: "right", text: "Merci Paul pour ce 31!", pose: "jumping", action: "tavern_arch" }
    ]
  }
];

let sceneIndex = 0;
let isOnStage = false;

function clearActorPoses(actor) {
  actor.classList.remove(
    "walking",
    "idle",
    "waving",
    "waving-right",
    "shaking",
    "talking",
    "look-left",
    "look-right",
    "jumping",
    "building",
    "serving",
    "redstone"
  );
}

function setBubble(actor, text) {
  const bubble = actor.querySelector(".mc-bubble");
  if (!bubble) return;
  if (text) {
    bubble.textContent = text;
    actor.classList.add("talking");
  } else {
    actor.classList.remove("talking");
  }
}

function getStopOffset() {
  const w = window.innerWidth;
  if (w <= 600) {
    return Math.round(Math.max(16, w * 0.08));
  }
  return Math.round(Math.min(w * 0.19, Math.max(72, w * 0.5 - 240)));
}

function placeOffscreen() {
  actorOsamaitre.style.transition = "none";
  actorMahfaeraak.style.transition = "none";
  actorOsamaitre.style.transform = "translateX(-140px)";
  actorMahfaeraak.style.transform = "translateX(140px)";
  void actorOsamaitre.offsetWidth;
}

let rareActive = false;
let sceneBusy = false;

function runScene() {
  if (!actorOsamaitre || !actorMahfaeraak) return;

  // Wait if a big rare event (Elios/Witus/Creeper) is currently occupying the stage
  if (rareActive) {
    setTimeout(runScene, 1800);
    return;
  }

  sceneBusy = true;
  const scene = dialogueSets[sceneIndex % dialogueSets.length];
  const lines = scene.lines;
  sceneIndex += 1;

  // Swap the two stage actors to match this scene's duo!
  applyActorCast(actorOsamaitre, scene.left);
  applyActorCast(actorMahfaeraak, scene.right);

  clearActorPoses(actorOsamaitre);
  clearActorPoses(actorMahfaeraak);
  setBubble(actorOsamaitre, "");
  setBubble(actorMahfaeraak, "");
  placeOffscreen();

  const walkInMs = 3200;
  const stopX = getStopOffset();

  // 1. Walk in from left & right
  actorOsamaitre.style.transition = `transform ${walkInMs}ms linear`;
  actorMahfaeraak.style.transition = `transform ${walkInMs}ms linear`;
  actorOsamaitre.classList.add("walking");
  actorMahfaeraak.classList.add("walking");
  actorOsamaitre.style.transform = `translateX(${stopX}px)`;
  actorMahfaeraak.style.transform = `translateX(${-stopX}px)`;

  // 2. Arrive & idle
  setTimeout(() => {
    isOnStage = true;
    clearActorPoses(actorOsamaitre);
    clearActorPoses(actorMahfaeraak);
    actorOsamaitre.classList.add("idle", "look-right");
    actorMahfaeraak.classList.add("idle", "look-left");

    // 3. Play short dialogue beats
    let delay = 700;
    lines.forEach((beat, idx) => {
      const duration = idx === lines.length - 1 ? 2400 : 2100;
      setTimeout(() => {
        const speaker = beat.who === "left" ? actorOsamaitre : actorMahfaeraak;
        const listener = beat.who === "left" ? actorMahfaeraak : actorOsamaitre;
        const lookClass = beat.who === "left" ? "look-right" : "look-left";
        const listenLook = beat.who === "left" ? "look-left" : "look-right";

        setBubble(listener, "");
        clearActorPoses(listener);
        listener.classList.add("idle", listenLook);

        clearActorPoses(speaker);
        speaker.classList.add("idle", lookClass);
        if (beat.pose && beat.pose !== "idle" && beat.pose !== lookClass) {
          speaker.classList.add(beat.pose);
        }
        setBubble(speaker, beat.text);
        if (beat.action) {
          triggerSceneAction(beat.action);
        }
      }, delay);
      delay += duration;
    });

    // 4. Silence then walk back out
    setTimeout(() => {
      setBubble(actorOsamaitre, "");
      setBubble(actorMahfaeraak, "");
      clearSceneProp();
      clearActorPoses(actorOsamaitre);
      clearActorPoses(actorMahfaeraak);
      actorOsamaitre.classList.add("idle");
      actorMahfaeraak.classList.add("idle");
    }, delay);

    setTimeout(() => {
      isOnStage = false;
      const walkOutMs = 3000;
      clearActorPoses(actorOsamaitre);
      clearActorPoses(actorMahfaeraak);
      actorOsamaitre.classList.add("walking");
      actorMahfaeraak.classList.add("walking");
      actorOsamaitre.style.transition = `transform ${walkOutMs}ms linear`;
      actorMahfaeraak.style.transition = `transform ${walkOutMs}ms linear`;
      actorOsamaitre.style.transform = "translateX(-140px)";
      actorMahfaeraak.style.transform = "translateX(140px)";

      setTimeout(() => {
        sceneBusy = false;
        // Alternate cleanly: dialogue scene -> big rare event -> dialogue scene!
        if (typeof triggerNextQueuedRareEvent === "function") {
          triggerNextQueuedRareEvent();
        } else {
          runScene();
        }
      }, walkOutMs + 700);
    }, delay + 900);
  }, walkInMs);
}

// Keep positions sensible if window is resized while idle
window.addEventListener("resize", () => {
  if (actorOsamaitre && actorMahfaeraak && isOnStage) {
    const stopX = getStopOffset();
    actorOsamaitre.style.transition = "transform 0.25s ease";
    actorMahfaeraak.style.transition = "transform 0.25s ease";
    actorOsamaitre.style.transform = `translateX(${stopX}px)`;
    actorMahfaeraak.style.transform = `translateX(${-stopX}px)`;
  }
});

// Startup is orchestrated cleanly by triggerNextQueuedRareEvent() below so events never overlap.

/* ---------- Twinkling Pixel Stars ---------- */
function initStars() {
  const container = document.getElementById("stars");
  if (!container) return;
  const count = window.innerWidth < 600 ? 45 : 95;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const star = document.createElement("span");
    star.className = "star";
    const size = Math.random() < 0.2 ? 4 : Math.random() < 0.55 ? 3 : 2;
    star.style.width = `${size}px`;
    star.style.height = `${size}px`;
    star.style.left = `${(Math.random() * 100).toFixed(2)}%`;
    star.style.top = `${(Math.random() * 94).toFixed(2)}%`;
    star.style.animationDuration = `${(1.2 + Math.random() * 2.6).toFixed(2)}s`;
    star.style.animationDelay = `${(-Math.random() * 3).toFixed(2)}s`;
    frag.appendChild(star);
  }
  container.appendChild(frag);
}

/* ---------- Festive Fairy Lights Garland ---------- */
function initGarland() {
  const container = document.getElementById("garland");
  if (!container) return;
  const palette = [
    ["#ffd24d", "rgba(255, 210, 77, 0.75)"],
    ["#ff5e6c", "rgba(255, 94, 108, 0.7)"],
    ["#57e389", "rgba(87, 227, 137, 0.7)"],
    ["#62c6ff", "rgba(98, 198, 255, 0.7)"],
    ["#fff3c4", "rgba(255, 243, 196, 0.75)"]
  ];
  const count = window.innerWidth < 600 ? 11 : 22;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const bulb = document.createElement("span");
    bulb.className = "garland-bulb";
    const [color, glow] = palette[i % palette.length];
    const wave = Math.round(Math.sin((i / Math.max(1, count - 1)) * Math.PI * 3) * 6);
    const drop = Math.max(6, 14 + wave);
    bulb.style.setProperty("--bulb-color", color);
    bulb.style.setProperty("--bulb-glow", glow);
    bulb.style.setProperty("--drop", `${drop}px`);
    bulb.style.setProperty("--dur", `${(1.1 + Math.random() * 1.3).toFixed(2)}s`);
    bulb.style.setProperty("--delay", `${(-Math.random() * 2).toFixed(2)}s`);
    frag.appendChild(bulb);
  }
  container.appendChild(frag);
}

/* ---------- New Year 2027 Pixel Tile Countdown ---------- */
const countdownWrap = document.getElementById("nyCountdown");
const countdownTitle = document.getElementById("nyCountdownTitle");
const tilesEl = document.getElementById("nyTiles");
const celebrateBanner = document.getElementById("nyCelebrateBanner");
const cdDays = document.getElementById("cdDays");
const cdHours = document.getElementById("cdHours");
const cdMins = document.getElementById("cdMins");
const cdSecs = document.getElementById("cdSecs");
const targetNewYear = new Date(2027, 0, 1, 0, 0, 0).getTime();

function pad2(n) {
  return String(n).padStart(2, "0");
}

function setTileValue(el, value) {
  if (!el) return;
  if (el.textContent !== value) {
    el.textContent = value;
    el.classList.remove("tick");
    void el.offsetWidth;
    el.classList.add("tick");
  }
}

function updateCountdown() {
  if (!countdownWrap) return;
  const diff = targetNewYear - Date.now();
  if (diff <= 0) {
    countdownWrap.classList.add("celebrating");
    if (tilesEl) tilesEl.hidden = true;
    if (celebrateBanner) celebrateBanner.hidden = false;
    if (countdownTitle) countdownTitle.textContent = "C'EST LA FÊTE CHEZ PAUL !";
    return;
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  countdownWrap.classList.remove("celebrating");
  if (tilesEl) tilesEl.hidden = false;
  if (celebrateBanner) celebrateBanner.hidden = true;
  setTileValue(cdDays, pad2(days));
  setTileValue(cdHours, pad2(hours));
  setTileValue(cdMins, pad2(mins));
  setTileValue(cdSecs, pad2(secs));
}

/* ---------- Interactive Pixel Fireworks & Snow Engine ---------- */
const fxCanvas = document.getElementById("fireworksCanvas");
const fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;

let fxWidth = 0;
let fxHeight = 0;
const rockets = [];
const sparks = [];
const snowFlakes = [];
let skyFlashAlpha = 0;
let skyFlashColor = "#ffd24d";

const FIREWORK_PALETTES = [
  ["#ffd24d", "#fff5b8", "#ff9f1c"], // Gold champagne
  ["#ff5e78", "#ffd1dc", "#ffbe0b"], // Ruby & gold
  ["#57f287", "#b8ffd0", "#ffd24d"], // Emerald & gold
  ["#62c6ff", "#d4f1ff", "#a78bfa"], // Sapphire & amethyst
  ["#ff99c8", "#fcf6bd", "#a9def9"], // Pastel confetti
  ["#ffffff", "#ffe680", "#8ecae6"]  // Starlight
];

// Iconic 8x8 Minecraft Creeper face matrix for special firework bursts
const CREEPER_PIXELS = [
  [1, 1, 0, 0, 0, 0, 1, 1],
  [1, 1, 0, 0, 0, 0, 1, 1],
  [0, 0, 1, 1, 1, 1, 0, 0],
  [0, 1, 1, 1, 1, 1, 1, 0],
  [0, 1, 1, 1, 1, 1, 1, 0],
  [0, 1, 0, 0, 0, 0, 1, 0],
  [0, 0, 0, 0, 0, 0, 0, 0]
];

function resizeFxCanvas() {
  if (!fxCanvas) return;
  fxWidth = window.innerWidth;
  fxHeight = window.innerHeight;
  fxCanvas.width = fxWidth;
  fxCanvas.height = fxHeight;
  if (fxCtx) fxCtx.imageSmoothingEnabled = false;
}

function initSnow() {
  snowFlakes.length = 0;
  const count = window.innerWidth < 600 ? 40 : 75;
  for (let i = 0; i < count; i += 1) {
    const isGoldConfetti = Math.random() < 0.14;
    snowFlakes.push({
      x: Math.random() * fxWidth,
      y: Math.random() * fxHeight,
      size: isGoldConfetti ? 4 : Math.random() < 0.35 ? 3 : 2,
      vy: 18 + Math.random() * 34,
      vx: -12 + Math.random() * 24,
      phase: Math.random() * Math.PI * 2,
      color: isGoldConfetti
        ? Math.random() < 0.5 ? "#ffd24d" : "#ff8fab"
        : Math.random() < 0.5 ? "rgba(255,255,255,0.85)" : "rgba(205,228,255,0.7)"
    });
  }
}

function spawnRocket(targetX, targetY, softSound = false) {
  if (!fxWidth || !fxHeight) return;
  const startX = targetX !== undefined
    ? targetX + (Math.random() - 0.5) * 80
    : fxWidth * (0.1 + Math.random() * 0.8);
  const startY = fxHeight * 0.82;
  const tx = targetX !== undefined ? targetX : startX + (Math.random() - 0.5) * 60;
  const ty = targetY !== undefined
    ? Math.min(Math.max(targetY, fxHeight * 0.08), fxHeight * 0.58)
    : fxHeight * (0.12 + Math.random() * 0.34);

  const flightTime = 0.58 + Math.random() * 0.32;
  const gravity = 280;
  const vx = (tx - startX) / flightTime;
  const vy = (ty - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;
  const palette = FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];

  rockets.push({
    x: startX,
    y: startY,
    vx,
    vy,
    gravity,
    life: flightTime,
    palette,
    trailTimer: 0,
    softSound
  });
  playRocketLaunch(softSound);
}

function launchFireworkAtRandom(count = 1) {
  for (let i = 0; i < count; i += 1) {
    setTimeout(() => spawnRocket(), i * 160);
  }
}

function triggerFireworkSalvo(count = 6) {
  for (let i = 0; i < count; i += 1) {
    setTimeout(() => {
      const tx = fxWidth * (0.12 + (i / Math.max(1, count - 1)) * 0.76 + (Math.random() - 0.5) * 0.08);
      const ty = fxHeight * (0.12 + Math.random() * 0.28);
      spawnRocket(tx, ty);
    }, i * 150);
  }
}

function explodeFirework(x, y, palette, softSound = false) {
  const roll = Math.random();
  const baseColor = palette[0];
  skyFlashAlpha = Math.max(skyFlashAlpha, 0.14);
  skyFlashColor = baseColor;

  if (roll < 0.16) {
    playFireworkBurst("creeper", softSound);
    // Minecraft Creeper face burst!
    const scale = fxWidth < 600 ? 10 : 14;
    for (let row = 0; row < CREEPER_PIXELS.length; row += 1) {
      for (let col = 0; col < CREEPER_PIXELS[row].length; col += 1) {
        if (!CREEPER_PIXELS[row][col]) continue;
        const ox = (col - 3.5) * scale;
        const oy = (row - 3) * scale;
        sparks.push({
          x,
          y,
          vx: ox * 1.45,
          vy: oy * 1.45,
          gravity: 55,
          drag: 0.96,
          life: 1.15 + Math.random() * 0.25,
          maxLife: 1.35,
          size: fxWidth < 600 ? 5 : 6,
          color: Math.random() < 0.25 ? "#c8ffd4" : "#57f287",
          twinkle: true
        });
      }
    }
    return;
  }

  if (roll < 0.42) {
    playFireworkBurst("ring", softSound);
    // Two-tone starburst ring
    const outerCount = 30;
    const innerCount = 14;
    for (let i = 0; i < outerCount; i += 1) {
      const a = (i / outerCount) * Math.PI * 2;
      const spd = 115 + Math.random() * 25;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 95,
        drag: 0.965,
        life: 0.95 + Math.random() * 0.35,
        maxLife: 1.3,
        size: 5,
        color: palette[i % palette.length],
        twinkle: false
      });
    }
    for (let i = 0; i < innerCount; i += 1) {
      const a = (i / innerCount) * Math.PI * 2 + 0.15;
      const spd = 55 + Math.random() * 18;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 75,
        drag: 0.96,
        life: 0.8 + Math.random() * 0.25,
        maxLife: 1.05,
        size: 4,
        color: "#ffffff",
        twinkle: true
      });
    }
    return;
  }

  if (roll < 0.65) {
    playFireworkBurst("willow", softSound);
    // Golden willow cascade
    const count = 42;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 125;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        gravity: 165,
        drag: 0.97,
        life: 1.25 + Math.random() * 0.55,
        maxLife: 1.8,
        size: Math.random() < 0.3 ? 5 : 4,
        color: i % 4 === 0 ? "#ffffff" : "#ffd24d",
        twinkle: true
      });
    }
    return;
  }

  // Classic colorful pixel sphere
  playFireworkBurst("sphere", softSound);
  const count = 38;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
    const spd = 50 + Math.random() * 115;
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      gravity: 115,
      drag: 0.962,
      life: 0.85 + Math.random() * 0.45,
      maxLife: 1.3,
      size: Math.random() < 0.35 ? 6 : 4,
      color: palette[Math.floor(Math.random() * palette.length)],
      twinkle: Math.random() < 0.35
    });
  }
}

let lastFxTime = performance.now();
let autoLaunchTimer = 0.6;

function tickFireworks(now) {
  const dt = Math.min(0.05, (now - lastFxTime) / 1000);
  lastFxTime = now;

  if (fxCtx) {
    fxCtx.clearRect(0, 0, fxWidth, fxHeight);

    // Subtle sky flash from recent explosion
    if (skyFlashAlpha > 0.004) {
      fxCtx.save();
      fxCtx.globalAlpha = skyFlashAlpha;
      fxCtx.fillStyle = skyFlashColor;
      fxCtx.fillRect(0, 0, fxWidth, fxHeight * 0.82);
      fxCtx.restore();
      skyFlashAlpha *= Math.pow(0.04, dt);
    }

    // Gentle snow & golden confetti
    for (let i = 0; i < snowFlakes.length; i += 1) {
      const f = snowFlakes[i];
      f.phase += dt * 1.4;
      f.x += (f.vx + Math.sin(f.phase) * 14) * dt;
      f.y += f.vy * dt;
      if (f.y > fxHeight * 0.84) {
        f.y = -6;
        f.x = Math.random() * fxWidth;
      }
      if (f.x < -8) f.x = fxWidth + 6;
      if (f.x > fxWidth + 8) f.x = -6;
      fxCtx.fillStyle = f.color;
      fxCtx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
    }

    // Auto-launch festive rockets
    autoLaunchTimer -= dt;
    if (autoLaunchTimer <= 0) {
      const burst = Math.random() < 0.35 ? 2 : 1;
      for (let i = 0; i < burst; i += 1) {
        spawnRocket(undefined, undefined, true);
      }
      autoLaunchTimer = 1.05 + Math.random() * 1.15;
    }

    // Update & draw rockets
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const r = rockets[i];
      r.life -= dt;
      r.vy += r.gravity * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;

      r.trailTimer -= dt;
      if (r.trailTimer <= 0) {
        r.trailTimer = 0.025;
        sparks.push({
          x: r.x,
          y: r.y,
          vx: (Math.random() - 0.5) * 18,
          vy: 15 + Math.random() * 20,
          gravity: 40,
          drag: 0.94,
          life: 0.28 + Math.random() * 0.12,
          maxLife: 0.4,
          size: 3,
          color: "#ffe8a3",
          twinkle: false
        });
      }

      fxCtx.fillStyle = "#ffffff";
      fxCtx.fillRect(Math.round(r.x) - 2, Math.round(r.y) - 2, 4, 4);
      fxCtx.fillStyle = r.palette[0];
      fxCtx.fillRect(Math.round(r.x) - 1, Math.round(r.y) + 2, 2, 3);

      if (r.life <= 0) {
        explodeFirework(r.x, r.y, r.palette, r.softSound);
        rockets.splice(i, 1);
      }
    }

    // Update & draw pixel sparks
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      const dragPow = Math.pow(s.drag, dt * 60);
      s.vx *= dragPow;
      s.vy = s.vy * dragPow + s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      let alpha = Math.max(0, s.life / s.maxLife);
      if (s.twinkle && Math.random() < 0.35) {
        alpha *= 0.4;
      }
      fxCtx.save();
      fxCtx.globalAlpha = alpha;
      fxCtx.fillStyle = s.color;
      const half = Math.floor(s.size / 2);
      fxCtx.fillRect(Math.round(s.x) - half, Math.round(s.y) - half, s.size, s.size);
      fxCtx.restore();
    }

    if (typeof drawRareCanvasEffects === "function") {
      drawRareCanvasEffects(dt);
    }
  }

  requestAnimationFrame(tickFireworks);
}

// Prevent accidental double-tap / pinch zoom when tapping fast on mobile
if (worldEl) {
  let lastTouchEnd = 0;
  worldEl.addEventListener(
    "touchend",
    (e) => {
      if (document.getElementById("mcGameOverlay")?.classList.contains("open")) return;
      if (e.target.closest("button")) return;
      const now = Date.now();
      if (now - lastTouchEnd <= 320) {
        e.preventDefault();
        if (e.changedTouches && e.changedTouches[0]) {
          const t = e.changedTouches[0];
          if (t.clientY <= window.innerHeight * 0.8) {
            spawnRocket(t.clientX, t.clientY);
          }
        }
      }
      lastTouchEnd = now;
    },
    { passive: false }
  );

  worldEl.addEventListener("dblclick", (e) => {
    e.preventDefault();
  });

  // iOS Safari pinch-zoom guard on the landing screen
  document.addEventListener(
    "gesturestart",
    (e) => {
      if (!document.getElementById("mcGameOverlay")?.classList.contains("open")) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // Click anywhere on the night sky to launch a firework!
  worldEl.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    if (e.clientY > window.innerHeight * 0.8) return;
    spawnRocket(e.clientX, e.clientY);
  });
}

if (salvoBtn) {
  salvoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    triggerFireworkSalvo(7);
    triggerGuardHop();
  });
}

initStars();
initGarland();
updateCountdown();
setInterval(updateCountdown, 1000);

resizeFxCanvas();
initSnow();
window.addEventListener("resize", () => {
  resizeFxCanvas();
  initSnow();
});

// Opening welcome volley so the page immediately feels alive!
triggerFireworkSalvo(3);
requestAnimationFrame(tickFireworks);

/* ---------- Rare Minecraft Surprise Events ---------- */
const actorsLayer = document.getElementById("actors");

const shootingStars = [];
let sleighObj = null;

function showRareToast(text, duration = 2200) {
  if (!toastEl || toastEl.classList.contains("show")) return;
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, duration);
}

function playCreeperHiss() {
  const ctx = ensureAudio();
  if (!ctx || !noiseBuffer || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.setValueAtTime(1750, now);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.32, now + 0.12);
  gain.gain.setValueAtTime(0.36, now + 1.0);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(sfxGain);
  src.start(now);
  src.stop(now + 1.28);
}

function playCreeperBoom() {
  const ctx = ensureAudio();
  if (!ctx || !noiseBuffer || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const oGain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(26, now + 0.5);
  oGain.gain.setValueAtTime(0.75, now);
  oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
  osc.connect(oGain);
  oGain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 0.58);

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2800, now);
  filter.frequency.exponentialRampToValueAtTime(160, now + 0.72);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.001, now);
  nGain.gain.linearRampToValueAtTime(0.78, now + 0.01);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
  src.connect(filter);
  filter.connect(nGain);
  nGain.connect(sfxGain);
  src.start(now);
  src.stop(now + 0.78);
}

function playEndermanTeleport() {
  const ctx = ensureAudio();
  if (!ctx || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
  osc.frequency.exponentialRampToValueAtTime(180, now + 0.22);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.38, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 0.26);
}

function playShootingStarChime() {
  const ctx = ensureAudio();
  if (!ctx || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [1046.5, 1318.5, 1567.98].forEach((freq, idx) => {
    const t = now + idx * 0.07;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(t);
    osc.stop(t + 0.45);
  });
}

function playSleighBells() {
  const ctx = ensureAudio();
  if (!ctx || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [0, 0.16, 0.32, 0.52, 0.68].forEach((offset, i) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(i % 2 === 0 ? 1567.98 : 2093.0, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(t);
    osc.stop(t + 0.18);
  });
}

function spawnParticleBurst(x, y, colors, count, speed = 150, gravity = 160, size = 6) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 35 + Math.random() * speed;
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 45,
      gravity,
      drag: 0.96,
      life: 0.7 + Math.random() * 0.55,
      maxLife: 1.25,
      size: Math.random() < 0.4 ? size + 2 : size,
      color: colors[Math.floor(Math.random() * colors.length)],
      twinkle: Math.random() < 0.35
    });
  }
}

function triggerRareCreeper() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const fromLeft = Math.random() < 0.5;
  const startX = fromLeft ? -48 : fxWidth + 48;
  const targetX = fromLeft
    ? Math.round(fxWidth * (0.28 + Math.random() * 0.16))
    : Math.round(fxWidth * (0.56 + Math.random() * 0.16));

  const el = document.createElement("div");
  el.className = "rare-mob rare-creeper";
  el.style.left = "0";
  el.style.setProperty("--cx", `${targetX}px`);
  el.style.transform = `translateX(${startX}px)`;
  el.innerHTML =
    '<div class="rare-creeper-head"></div>' +
    '<div class="rare-creeper-body"></div>' +
    '<div class="rare-creeper-feet"></div>';
  actorsLayer.appendChild(el);

  void el.offsetWidth;
  el.style.transform = `translateX(${targetX}px)`;

  // Arrive, hiss, swell & flash, then BOOM!
  setTimeout(() => {
    el.classList.add("priming");
    playCreeperHiss();
    showRareToast("Tsssss... Un Creeper !", 1600);
  }, 2600);

  setTimeout(() => {
    const rect = el.getBoundingClientRect();
    const bx = rect.left + rect.width / 2;
    const by = rect.top + rect.height / 2;
    el.remove();

    playCreeperBoom();
    skyFlashAlpha = 0.28;
    skyFlashColor = "#d9ffdc";
    spawnParticleBurst(
      bx,
      by,
      ["#57f287", "#3d9e3f", "#ffffff", "#d9ffdc", "#ffd24d"],
      54,
      200,
      190,
      6
    );

    if (worldEl) {
      worldEl.classList.remove("boom");
      void worldEl.offsetWidth;
      worldEl.classList.add("boom");
      setTimeout(() => worldEl.classList.remove("boom"), 450);
    }
    triggerGuardHop();
    showRareToast("BOOM ! Bonne année le Creeper !", 2200);
    rareActive = false;
  }, 3900);
}

function triggerRareEnderman() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const posX = Math.round(fxWidth * (0.18 + Math.random() * 0.64));
  const el = document.createElement("div");
  el.className = "rare-mob rare-enderman";
  el.style.left = `${posX}px`;
  el.innerHTML =
    '<div class="rare-enderman-head"></div>' +
    '<div class="rare-enderman-body"><div class="rare-enderman-gift"></div></div>' +
    '<div class="rare-enderman-legs"></div>';
  actorsLayer.appendChild(el);

  const rect = el.getBoundingClientRect();
  const px = rect.left + rect.width / 2;
  const py = rect.top + rect.height / 2;
  playEndermanTeleport();
  spawnParticleBurst(px, py, ["#d87bff", "#9b5de5", "#f15bb5", "#ffffff"], 24, 95, 35, 4);
  showRareToast("Un Enderman a ramené un cadeau !", 2400);

  setTimeout(() => {
    const r = el.getBoundingClientRect();
    playEndermanTeleport();
    spawnParticleBurst(
      r.left + r.width / 2,
      r.top + r.height / 2,
      ["#d87bff", "#9b5de5", "#ffffff"],
      28,
      110,
      30,
      4
    );
    el.remove();
    rareActive = false;
  }, 3200);
}

function triggerShootingStar() {
  const fromLeft = Math.random() < 0.7;
  shootingStars.push({
    x: fromLeft ? -40 : fxWidth + 40,
    y: fxHeight * (0.08 + Math.random() * 0.22),
    vx: (fromLeft ? 1 : -1) * (460 + Math.random() * 140),
    vy: 135 + Math.random() * 65,
    life: 1.7,
    trailTimer: 0
  });
  playShootingStarChime();
  showRareToast("Fais un vœu pour 2027 ! ★", 2200);
}

function triggerRareSleigh() {
  if (sleighObj) return;
  sleighObj = {
    x: -110,
    y: fxHeight * (0.14 + Math.random() * 0.14),
    vx: Math.max(150, fxWidth * 0.19),
    trailTimer: 0
  };
  playSleighBells();
  showRareToast("Ho ho ho ! En retard pour 2027 !", 2600);
}

// Hook shooting star, sleigh & mushroom cloud rendering into the fireworks loop
function drawRareCanvasEffects(dt) {
  if (!fxCtx) return;

  // Realistic animated atomic mushroom clouds!
  for (let i = mushroomClouds.length - 1; i >= 0; i -= 1) {
    const c = mushroomClouds[i];
    c.age += dt;
    if (c.age >= c.maxAge) {
      mushroomClouds.splice(i, 1);
      continue;
    }

    const p = Math.min(1, c.age / 2.2); // Growth progress 0 -> 1
    const fade = c.age > 3.5 ? Math.max(0, 1 - (c.age - 3.5) / (c.maxAge - 3.5)) : 1;
    const easeOut = 1 - Math.pow(1 - p, 3);

    const maxStemH = Math.min(fxHeight * 0.56, 360);
    const stemH = maxStemH * easeOut;
    const capY = c.groundY - stemH;
    const capRadiusX = (fxWidth < 600 ? 120 : 195) * (0.25 + easeOut * 0.85);
    const capRadiusY = (fxWidth < 600 ? 54 : 84) * (0.3 + easeOut * 0.78);
    const stemW = (fxWidth < 600 ? 44 : 68) * (0.45 + easeOut * 0.65);

    // Emit rising incandescent embers & billowing dark smoke puffs
    c.emitTimer -= dt;
    if (c.emitTimer <= 0 && c.age < 4.2) {
      c.emitTimer = 0.04;
      const firePalette = ["#fff8cc", "#ffd54f", "#ff8f00", "#e65100", "#b71c1c"];
      const smokePalette = ["#3d3430", "#4f433e", "#2b2421", "#6b5a52", "#8d6e63"];

      // Stem column puffs
      for (let k = 0; k < 2; k += 1) {
        c.puffs.push({
          x: c.x + (Math.random() - 0.5) * stemW * 0.9,
          y: c.groundY - Math.random() * stemH * 0.95,
          vx: (Math.random() - 0.5) * 28,
          vy: -42 - Math.random() * 55,
          size: 16 + Math.random() * 18,
          life: 1.1 + Math.random() * 0.9,
          maxLife: 2.0,
          color: Math.random() < 0.52 ? firePalette[Math.floor(Math.random() * firePalette.length)] : smokePalette[Math.floor(Math.random() * smokePalette.length)]
        });
      }

      // Billowing mushroom cap puffs
      for (let k = 0; k < 4; k += 1) {
        const ang = Math.random() * Math.PI * 2;
        const rx = Math.cos(ang) * capRadiusX * (0.35 + Math.random() * 0.65);
        const ry = Math.sin(ang) * capRadiusY * (0.35 + Math.random() * 0.65);
        const isInner = Math.abs(rx) < capRadiusX * 0.5 && ry > -capRadiusY * 0.35;
        c.puffs.push({
          x: c.x + rx,
          y: capY + ry,
          vx: Math.sign(rx) * (18 + Math.random() * 34),
          vy: -14 - Math.random() * 24 + (ry > 0 ? 12 : -8),
          size: 22 + Math.random() * 26,
          life: 1.4 + Math.random() * 1.1,
          maxLife: 2.5,
          color: isInner && Math.random() < 0.72
            ? firePalette[Math.floor(Math.random() * firePalette.length)]
            : smokePalette[Math.floor(Math.random() * smokePalette.length)]
        });
      }
    }

    // 1. Expanding ground shockwave ring (onde de choc)
    if (c.age < 1.55) {
      const sp = c.age / 1.55;
      const ringW = (fxWidth * 0.58) * (0.12 + sp * 0.98);
      const ringH = 18 + sp * 28;
      fxCtx.save();
      fxCtx.globalAlpha = (1 - sp) * 0.65;
      fxCtx.strokeStyle = "#fff5d6";
      fxCtx.lineWidth = Math.max(2, Math.round(10 * (1 - sp)));
      fxCtx.beginPath();
      fxCtx.ellipse(c.x, c.groundY - 8, ringW, ringH, 0, 0, Math.PI * 2);
      fxCtx.stroke();
      fxCtx.restore();
    }

    // 2. Wilson condensation ring midway up the stem
    if (c.age > 0.35 && c.age < 3.6) {
      const wp = (c.age - 0.35) / 3.25;
      const wRingX = stemW * 1.15 + wp * (fxWidth < 600 ? 75 : 135);
      const wRingY = 10 + wp * 12;
      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, (1 - wp) * 0.55);
      fxCtx.strokeStyle = "#eef5ff";
      fxCtx.lineWidth = Math.max(2, Math.round(8 * (1 - wp)));
      fxCtx.beginPath();
      fxCtx.ellipse(c.x, c.groundY - stemH * 0.58, wRingX, wRingY, 0, 0, Math.PI * 2);
      fxCtx.stroke();
      fxCtx.restore();
    }

    // 3. Soft warm ambient glow radiating from the atomic fireball
    fxCtx.save();
    fxCtx.globalAlpha = fade * 0.42;
    const grad = fxCtx.createRadialGradient(c.x, capY, 12, c.x, capY, capRadiusX * 1.4);
    grad.addColorStop(0, "#fff2a6");
    grad.addColorStop(0.42, "rgba(255, 130, 0, 0.55)");
    grad.addColorStop(1, "rgba(255, 70, 0, 0)");
    fxCtx.fillStyle = grad;
    fxCtx.beginPath();
    fxCtx.arc(c.x, capY, capRadiusX * 1.4, 0, Math.PI * 2);
    fxCtx.fill();
    fxCtx.restore();

    // 4. Base ground dust skirt
    fxCtx.save();
    fxCtx.globalAlpha = fade * 0.72;
    fxCtx.fillStyle = "#5c4d45";
    fxCtx.fillRect(Math.round(c.x - stemW * 1.4), Math.round(c.groundY - 22), Math.round(stemW * 2.8), 22);
    fxCtx.fillStyle = "#ff8f00";
    fxCtx.fillRect(Math.round(c.x - stemW * 0.65), Math.round(c.groundY - 16), Math.round(stemW * 1.3), 16);
    fxCtx.restore();

    // 5. Render & update all volumetric pixel smoke/fire puffs
    for (let j = c.puffs.length - 1; j >= 0; j -= 1) {
      const pf = c.puffs[j];
      pf.life -= dt;
      if (pf.life <= 0) {
        c.puffs.splice(j, 1);
        continue;
      }
      pf.x += pf.vx * dt;
      pf.y += pf.vy * dt;
      pf.size += dt * 10;
      const alpha = Math.max(0, (pf.life / pf.maxLife) * fade * 0.92);
      const half = Math.round(pf.size / 2);
      fxCtx.save();
      fxCtx.globalAlpha = alpha;
      fxCtx.fillStyle = pf.color;
      fxCtx.fillRect(Math.round(pf.x) - half, Math.round(pf.y) - half, Math.round(pf.size), Math.round(pf.size));
      fxCtx.restore();
    }
  }

  // Steampunk Airship sailing majestically across the starry sky!
  if (airshipObj) {
    const a = airshipObj;
    a.phase += dt * 2.1;
    a.propAngle += dt * 18;
    if (a.x < a.targetX) {
      a.x = Math.min(a.targetX, a.x + a.vx * dt);
    } else {
      a.x += Math.sin(a.phase * 0.45) * 18 * dt;
    }
    const ay = Math.round(a.y + Math.sin(a.phase) * 7);
    const ax = Math.round(a.x);
    const s = fxWidth < 600 ? 0.72 : 1;

    // Gentle steam puffs from brass smokestack
    a.steamTimer -= dt;
    if (a.steamTimer <= 0) {
      a.steamTimer = 0.08;
      sparks.push({
        x: ax - 18 * s,
        y: ay + 34 * s,
        vx: -26 + (Math.random() - 0.5) * 12,
        vy: -22 - Math.random() * 14,
        gravity: -10,
        drag: 0.96,
        life: 0.85,
        maxLife: 0.85,
        size: 6,
        color: Math.random() < 0.5 ? "rgba(235, 240, 250, 0.78)" : "rgba(200, 210, 225, 0.65)",
        twinkle: false
      });
    }

    fxCtx.save();
    fxCtx.translate(ax, ay);
    fxCtx.scale(s, s);

    // Tail fins (brass & crimson)
    fxCtx.fillStyle = "#b53c3c";
    fxCtx.fillRect(-86, -24, 24, 14);
    fxCtx.fillRect(-86, 10, 24, 14);
    fxCtx.fillStyle = "#ffd24d";
    fxCtx.fillRect(-88, -24, 4, 48);

    // Main steampunk balloon envelope (cream/parchment + copper stripes)
    fxCtx.fillStyle = "#f2dfc0";
    fxCtx.fillRect(-68, -26, 136, 52);
    fxCtx.fillStyle = "#e0c59b";
    fxCtx.fillRect(-74, -18, 148, 36);
    fxCtx.fillStyle = "#fff5e0";
    fxCtx.fillRect(-58, -28, 116, 10);

    // Copper/brass riveted straps
    fxCtx.fillStyle = "#b86b35";
    [-46, -16, 14, 44].forEach((bx) => {
      fxCtx.fillRect(bx, -28, 6, 56);
    });
    fxCtx.fillStyle = "#ffd24d";
    fxCtx.fillRect(-72, -2, 144, 5);
    fxCtx.fillRect(68, -10, 12, 20); // brass nose cone
    fxCtx.fillStyle = "#fff3b0";
    fxCtx.fillRect(78, -4, 5, 8);

    // Rigging ropes down to gondola
    fxCtx.fillStyle = "#6e4e2e";
    fxCtx.fillRect(-34, 26, 3, 20);
    fxCtx.fillRect(30, 26, 3, 20);
    fxCtx.fillRect(-14, 26, 2, 20);
    fxCtx.fillRect(14, 26, 2, 20);

    // Wooden steampunk gondola hull
    fxCtx.fillStyle = "#7a4b2a";
    fxCtx.fillRect(-44, 44, 88, 18);
    fxCtx.fillStyle = "#59351c";
    fxCtx.fillRect(-38, 60, 76, 6);
    fxCtx.fillStyle = "#ffd24d";
    fxCtx.fillRect(-44, 44, 88, 3);

    // Glowing amber portholes
    [-26, -6, 14, 30].forEach((px) => {
      fxCtx.fillStyle = "#ffe075";
      fxCtx.fillRect(px, 49, 7, 7);
    });

    // Smokestack
    fxCtx.fillStyle = "#4d4d59";
    fxCtx.fillRect(-24, 30, 8, 14);
    fxCtx.fillStyle = "#ffd24d";
    fxCtx.fillRect(-26, 28, 12, 4);

    // Spinning brass stern propeller
    const propH = Math.round(6 + Math.abs(Math.sin(a.propAngle)) * 18);
    fxCtx.fillStyle = "#ffd24d";
    fxCtx.fillRect(-52, 52 - Math.floor(propH / 2), 6, propH);

    // Dangling golden lantern at bow
    fxCtx.fillStyle = "#ffe075";
    fxCtx.fillRect(46, 56, 6, 8);
    fxCtx.fillStyle = "rgba(255, 224, 117, 0.35)";
    fxCtx.fillRect(42, 52, 14, 16);

    fxCtx.restore();
  }

  // Falling Tactical Nuke missile streaking from orbit!
  if (nukeMissileObj) {
    const m = nukeMissileObj;
    m.t += dt / m.duration;
    const p = Math.min(1, m.t);
    m.x = m.startX + (m.targetX - m.startX) * p;
    m.y = m.startY + (m.targetY - m.startY) * p;

    // Blazing contrail sparks
    for (let k = 0; k < 3; k += 1) {
      sparks.push({
        x: m.x + (Math.random() - 0.5) * 10,
        y: m.y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 35,
        vy: -20 - Math.random() * 40,
        gravity: 20,
        drag: 0.94,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
        size: 6 + Math.floor(Math.random() * 6),
        color: Math.random() < 0.45 ? "#fff7cc" : Math.random() < 0.7 ? "#ff9100" : "#ff3b30",
        twinkle: false
      });
    }

    const ang = Math.atan2(m.targetY - m.startY, m.targetX - m.startX);
    fxCtx.save();
    fxCtx.translate(Math.round(m.x), Math.round(m.y));
    fxCtx.rotate(ang);
    // Missile body
    fxCtx.fillStyle = "#3b3e47";
    fxCtx.fillRect(-18, -7, 34, 14);
    fxCtx.fillStyle = "#e6495c";
    fxCtx.fillRect(10, -7, 10, 14); // red warhead nose
    fxCtx.fillStyle = "#ffd24d";
    fxCtx.fillRect(-2, -7, 5, 14); // caution stripe
    // Glowing rocket thruster
    fxCtx.fillStyle = "#ffffff";
    fxCtx.fillRect(-28, -5, 12, 10);
    fxCtx.restore();
  }

  // Shooting stars
  for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
    const s = shootingStars[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.trailTimer -= dt;
    if (s.trailTimer <= 0) {
      s.trailTimer = 0.018;
      sparks.push({
        x: s.x,
        y: s.y,
        vx: -s.vx * 0.08 + (Math.random() - 0.5) * 20,
        vy: -s.vy * 0.08 + (Math.random() - 0.5) * 20,
        gravity: 25,
        drag: 0.94,
        life: 0.55 + Math.random() * 0.2,
        maxLife: 0.75,
        size: Math.random() < 0.4 ? 5 : 3,
        color: Math.random() < 0.5 ? "#fff6b3" : "#8ce6ff",
        twinkle: true
      });
    }
    fxCtx.fillStyle = "#ffffff";
    fxCtx.fillRect(Math.round(s.x) - 4, Math.round(s.y) - 4, 8, 8);
    fxCtx.fillStyle = "#ffe680";
    fxCtx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4);

    if (s.life <= 0 || s.x < -80 || s.x > fxWidth + 80) {
      shootingStars.splice(i, 1);
    }
  }

  // Pixel Santa sleigh & reindeer gliding across the sky
  if (sleighObj) {
    const sl = sleighObj;
    sl.x += sl.vx * dt;
    const bobY = sl.y + Math.sin(sl.x * 0.03) * 8;
    const x = Math.round(sl.x);
    const y = Math.round(bobY);

    sl.trailTimer -= dt;
    if (sl.trailTimer <= 0) {
      sl.trailTimer = 0.045;
      sparks.push({
        x: x - 4,
        y: y + 12,
        vx: -24 + (Math.random() - 0.5) * 18,
        vy: 18 + Math.random() * 24,
        gravity: 55,
        drag: 0.96,
        life: 0.75,
        maxLife: 0.75,
        size: 3,
        color: Math.random() < 0.5 ? "#ffd24d" : "#ffffff",
        twinkle: true
      });
    }

    // Sleigh body
    fxCtx.fillStyle = "#c93b49";
    fxCtx.fillRect(x, y + 6, 22, 10);
    fxCtx.fillStyle = "#ffd24d";
    fxCtx.fillRect(x - 2, y + 16, 26, 3);
    // Tiny Santa hat
    fxCtx.fillStyle = "#fff";
    fxCtx.fillRect(x + 8, y + 1, 6, 5);
    fxCtx.fillStyle = "#e6495c";
    fxCtx.fillRect(x + 7, y - 3, 7, 4);
    fxCtx.fillStyle = "#fff";
    fxCtx.fillRect(x + 5, y - 4, 3, 3);
    // Harness line
    fxCtx.fillStyle = "#ffd24d";
    fxCtx.fillRect(x + 22, y + 10, 26, 2);
    // Pixel Reindeer 1 & 2
    [32, 50].forEach((dx, idx) => {
      fxCtx.fillStyle = "#9b6b43";
      fxCtx.fillRect(x + dx, y + 6, 12, 8);
      fxCtx.fillRect(x + dx + 8, y + 1, 6, 7);
      fxCtx.fillStyle = "#e6d2b5";
      fxCtx.fillRect(x + dx + 10, y - 4, 2, 5);
      if (idx === 1) {
        // Rudolph's glowing red nose!
        fxCtx.fillStyle = "#ff4d5a";
        fxCtx.fillRect(x + dx + 14, y + 3, 3, 3);
      }
    });

    if (sl.x > fxWidth + 120) {
      sleighObj = null;
    }
  }
}

function playBlockPlace() {
  const ctx = ensureAudio();
  if (!ctx || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(240 + Math.random() * 80, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.065);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.45, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 0.085);
}

function createSkinActorElement(name, skinPath, hatClass) {
  const el = document.createElement("div");
  el.className = "mc-actor";
  el.dataset.skin = skinPath;
  el.dataset.name = name;
  el.style.left = "0";
  el.innerHTML =
    '<div class="mc-bubble"></div>' +
    `<div class="mc-nametag">${name}</div>` +
    '<div class="mc-rig">' +
    `<div class="mc-party-hat ${hatClass}" aria-hidden="true"></div>` +
    '<canvas class="mc-part mc-head" width="8" height="8"></canvas>' +
    '<div class="mc-body-row">' +
    '<canvas class="mc-part mc-arm mc-arm-r" width="4" height="12"></canvas>' +
    '<canvas class="mc-part mc-torso" width="8" height="12"></canvas>' +
    '<canvas class="mc-part mc-arm mc-arm-l" width="4" height="12"></canvas>' +
    "</div>" +
    '<div class="mc-legs-row">' +
    '<canvas class="mc-part mc-leg mc-leg-r" width="4" height="12"></canvas>' +
    '<canvas class="mc-part mc-leg mc-leg-l" width="4" height="12"></canvas>' +
    "</div></div>";
  renderCharacterFromSkin(el);
  return el;
}

// Elios_MC arrives and builds a cute little snow-capped tower block by block!
function triggerEliosBuild() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const stopX = Math.round(fxWidth * (fxWidth < 600 ? 0.16 : 0.2));
  const buildX = stopX + (fxWidth < 600 ? 48 : 66);

  const elios = createSkinActorElement("Elios_MC", "./assets/elios_mc.png", "mc-hat-emerald");
  elios.style.transition = "none";
  elios.style.transform = "translateX(-120px)";
  actorsLayer.appendChild(elios);

  const buildStage = document.createElement("div");
  buildStage.className = "rare-build-stage";
  buildStage.style.left = `${buildX}px`;
  actorsLayer.appendChild(buildStage);

  void elios.offsetWidth;
  elios.style.transition = "transform 2.2s linear";
  elios.classList.add("walking");
  elios.style.transform = `translateX(${stopX}px)`;

  // Cozy 3x4 pixel cottage/tower blueprint [col, rowFromBottom, class]
  const blueprint = [
    [0, 0, "rb-cobble"], [1, 0, "rb-wood"], [2, 0, "rb-cobble"],
    [0, 1, "rb-planks"], [1, 1, "rb-glow"], [2, 1, "rb-planks"],
    [0, 2, "rb-planks"], [1, 2, "rb-glass"], [2, 2, "rb-planks"],
    [0, 3, "rb-snow"], [1, 3, "rb-snow"], [2, 3, "rb-snow"],
    [1, 4, "rb-glow"]
  ];

  // Start building!
  setTimeout(() => {
    clearActorPoses(elios);
    elios.classList.add("idle", "look-right", "building");
    setBubble(elios, "J'build un truc vite fait !");

    blueprint.forEach(([col, row, cls], idx) => {
      setTimeout(() => {
        const blk = document.createElement("div");
        blk.className = `rare-block ${cls}`;
        blk.style.left = `${col * 16}px`;
        blk.style.bottom = `${row * 16}px`;
        buildStage.appendChild(blk);
        playBlockPlace();
      }, idx * 185);
    });
  }, 2250);

  // Admire finished build
  const doneTime = 2250 + blueprint.length * 185 + 250;
  setTimeout(() => {
    clearActorPoses(elios);
    elios.classList.add("idle", "look-right", "jumping");
    setBubble(elios, "Stylé non ?!");
  }, doneTime);

  // Walk away & poof blocks into golden sparkles
  setTimeout(() => {
    setBubble(elios, "");
    clearActorPoses(elios);
    elios.classList.add("walking");
    elios.style.transition = "transform 2.2s linear";
    elios.style.transform = "translateX(-140px)";

    const rect = buildStage.getBoundingClientRect();
    spawnParticleBurst(
      rect.left + 24,
      rect.top - 32,
      ["#eef5ff", "#ffd24d", "#b5844e", "#57e389"],
      24,
      110,
      80,
      5
    );
    buildStage.remove();

    setTimeout(() => {
      elios.remove();
      rareActive = false;
    }, 2300);
  }, doneTime + 2400);
}

// Witus1010 arrives, plants 6 TNT, and triggers a COLOSSAL mountain + MUSHROOM CLOUD!
const mushroomClouds = [];

function spawnMushroomCloud(x, groundY) {
  mushroomClouds.push({
    x,
    groundY,
    age: 0,
    maxAge: 5.8,
    emitTimer: 0,
    puffs: []
  });

  // Seed instant hot core fireball puffs
  const coreColors = ["#ffffff", "#fff9c4", "#ffd54f", "#ff9100", "#ff5252"];
  for (let i = 0; i < 42; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 25 + Math.random() * 145;
    sparks.push({
      x: x + (Math.random() - 0.5) * 32,
      y: groundY - 24 - Math.random() * 24,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.6 - 75,
      gravity: 35,
      drag: 0.94,
      life: 1.1 + Math.random() * 0.7,
      maxLife: 1.8,
      size: 10 + Math.floor(Math.random() * 10),
      color: coreColors[Math.floor(Math.random() * coreColors.length)],
      twinkle: false
    });
  }
}

function playNuclearBoom() {
  const ctx = ensureAudio();
  if (!ctx || !noiseBuffer || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;

  // Massive sub-bass seismic drop
  const sub = ctx.createOscillator();
  const sGain = ctx.createGain();
  sub.type = "sine";
  sub.frequency.setValueAtTime(115, now);
  sub.frequency.exponentialRampToValueAtTime(20, now + 1.45);
  sGain.gain.setValueAtTime(0.95, now);
  sGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
  sub.connect(sGain);
  sGain.connect(sfxGain);
  sub.start(now);
  sub.stop(now + 1.6);

  // Rolling thunderous shockwave noise
  [0, 0.18, 0.42].forEach((delay, idx) => {
    const t = now + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(idx === 0 ? 3200 : 1200, t);
    filter.frequency.exponentialRampToValueAtTime(95, t + 1.8);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, t);
    nGain.gain.linearRampToValueAtTime(idx === 0 ? 0.9 : 0.48, t + 0.025);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 1.85);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(sfxGain);
    src.start(t);
    src.stop(t + 1.9);
  });
}

function triggerWitusMountain() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const isMobile = fxWidth < 600;
  const mountainWidth = isMobile ? 206 : 304;
  const mountainX = Math.max(
    Math.round(fxWidth * 0.34),
    Math.round(fxWidth - mountainWidth - (isMobile ? 4 : 20))
  );
  const witusStopX = Math.max(18, mountainX - (isMobile ? 46 : 78));

  // Spawn GIGANTIC 14-row x 19-col snowy Minecraft mountain!
  const mountain = document.createElement("div");
  mountain.className = "rare-mountain";
  mountain.style.left = `${mountainX}px`;

  const rows = 14;
  const cols = 19;
  for (let row = 0; row < rows; row += 1) {
    const inset = Math.floor(row * 0.65);
    const startCol = Math.max(0, inset);
    const endCol = Math.min(cols - 1, cols - 1 - inset);
    for (let col = startCol; col <= endCol; col += 1) {
      let cls = "rb-stone";
      const isOuter = col === startCol || col === endCol;
      if (row >= rows - 3 || (row >= 6 && isOuter)) {
        cls = "rb-snow";
      } else if (row === 0) {
        cls = Math.random() < 0.45 ? "rb-bedrock" : "rb-cobble";
      } else if (row < 4) {
        cls = Math.random() < 0.14 ? "rb-ore-diamond" : "rb-cobble";
      } else if (row < 8 && Math.random() < 0.08) {
        cls = "rb-ore-diamond";
      }
      const blk = document.createElement("div");
      blk.className = `rare-block ${cls}`;
      blk.style.left = `${col * 16}px`;
      blk.style.bottom = `${row * 16}px`;
      mountain.appendChild(blk);
    }
  }
  actorsLayer.appendChild(mountain);

  const witus = createSkinActorElement("Witus1010", "./assets/witus1010.png", "mc-hat-sapphire");
  witus.style.transition = "none";
  witus.style.transform = `translateX(${fxWidth + 120}px)`;
  actorsLayer.appendChild(witus);

  void witus.offsetWidth;
  witus.style.transition = "transform 2.2s linear";
  witus.classList.add("walking");
  witus.style.transform = `translateX(${witusStopX}px)`;

  // Arrive and inspect the colossal mountain
  setTimeout(() => {
    clearActorPoses(witus);
    witus.classList.add("idle", "look-right", "building");
    setBubble(witus, "Elle gêne là.");

    // Plant 6 flashing TNT blocks along the massive base!
    [16, 56, 96, 144, 192, 240].forEach((tx, idx) => {
      setTimeout(() => {
        const tnt = document.createElement("div");
        tnt.className = "rare-block rb-tnt";
        tnt.style.left = `${tx}px`;
        tnt.style.bottom = "0px";
        mountain.appendChild(tnt);
        playBlockPlace();
      }, idx * 145);
    });
  }, 2250);

  // Back up + hiss!
  setTimeout(() => {
    clearActorPoses(witus);
    witus.classList.add("idle", "jumping");
    setBubble(witus, "ABRI !!");
    witus.style.transition = "transform 0.6s ease-out";
    witus.style.transform = `translateX(${Math.max(10, witusStopX - 88)}px)`;
    playCreeperHiss();
    triggerGuardHop();
  }, 3350);

  // ATOMIC KABOOM!! Mushroom cloud + shockwave + rock shower!
  setTimeout(() => {
    const rect = mountain.getBoundingClientRect();
    const bx = rect.left + rect.width / 2;
    const groundY = rect.bottom;
    const by = rect.top + rect.height / 2;
    mountain.remove();

    playNuclearBoom();
    skyFlashAlpha = 0.85;
    skyFlashColor = "#fffbe0";

    // Launch realistic pixel-art mushroom cloud!
    spawnMushroomCloud(bx, groundY);

    // Huge flying rock / snow / diamond / fire debris shower
    spawnParticleBurst(
      bx,
      by,
      ["#7b7f8a", "#5c6370", "#eef5ff", "#ffd24d", "#ff6d00", "#5be5ff", "#34363d", "#ffffff"],
      180,
      400,
      230,
      8
    );

    if (worldEl) {
      worldEl.classList.remove("mega-boom");
      void worldEl.offsetWidth;
      worldEl.classList.add("mega-boom");
      setTimeout(() => worldEl.classList.remove("mega-boom"), 1200);
    }

    clearActorPoses(witus);
    witus.classList.add("idle", "jumping");
    setBubble(witus, "Nickel, tout plat !");
    triggerGuardHop();
    showRareToast("☢ Witus1010 a rasé la montagne !", 3000);
  }, 4650);

  // Walk offscreen happily after admiring the mushroom cloud
  setTimeout(() => {
    setBubble(witus, "");
    clearActorPoses(witus);
    witus.classList.add("walking");
    witus.style.transition = "transform 2.2s linear";
    witus.style.transform = `translateX(${fxWidth + 160}px)`;
    setTimeout(() => {
      witus.remove();
      rareActive = false;
    }, 2350);
  }, 8400);
}

// Steampunk Airship & Tactical Nuke state
let airshipObj = null;
let nukeMissileObj = null;

function playNukeSiren() {
  const ctx = ensureAudio();
  if (!ctx || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [0, 0.58, 1.16].forEach((offset) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.linearRampToValueAtTime(920, t + 0.28);
    osc.frequency.linearRampToValueAtTime(520, t + 0.54);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(t);
    osc.stop(t + 0.56);
  });
}

function playMissileWhistle() {
  const ctx = ensureAudio();
  if (!ctx || !sfxGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(1650, now);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.95);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 1.0);
}

// EPIC CROSSOVER: Elios_MC brings his Steampunk Airship -> Witus1010 accidentally calls a TACTICAL NUKE!
function triggerSteampunkAirshipNuke() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const isMobile = fxWidth < 600;
  const eliosStopX = Math.round(fxWidth * (isMobile ? 0.12 : 0.22));
  const witusStopX = Math.round(fxWidth * (isMobile ? 0.72 : 0.68));
  const airshipY = Math.round(fxHeight * (isMobile ? 0.22 : 0.24));

  // Spawn Elios_MC proudly introducing his Steampunk Airship
  const elios = createSkinActorElement("Elios_MC", "./assets/elios_mc.png", "mc-hat-emerald");
  elios.style.transition = "none";
  elios.style.transform = "translateX(-120px)";
  actorsLayer.appendChild(elios);

  void elios.offsetWidth;
  elios.style.transition = "transform 1.8s linear";
  elios.classList.add("walking");
  elios.style.transform = `translateX(${eliosStopX}px)`;

  // Launch the detailed Steampunk Airship drifting in from the left!
  airshipObj = {
    x: -220,
    y: airshipY,
    targetX: Math.round(fxWidth * 0.5),
    vx: 110,
    phase: 0,
    propAngle: 0,
    steamTimer: 0,
    alive: true
  };

  setTimeout(() => {
    clearActorPoses(elios);
    elios.classList.add("idle", "look-right", "waving");
    setBubble(elios, "Mon dirigeable steampunk !");
  }, 1850);

  // Witus1010 walks in from the right and accidentally calls a Tactical Nuke!
  const witus = createSkinActorElement("Witus1010", "./assets/witus1010.png", "mc-hat-sapphire");
  witus.style.transition = "none";
  witus.style.transform = `translateX(${fxWidth + 120}px)`;
  actorsLayer.appendChild(witus);

  setTimeout(() => {
    void witus.offsetWidth;
    witus.style.transition = "transform 1.8s linear";
    witus.classList.add("walking");
    witus.style.transform = `translateX(${witusStopX}px)`;
  }, 2600);

  setTimeout(() => {
    clearActorPoses(witus);
    witus.classList.add("idle", "look-left", "building");
    setBubble(witus, "Oups... mauvaise touche !");
    playBlockPlace();
  }, 4450);

  // TACTICAL NUKE INCOMING alarm + red banner + countdown!
  let alertBanner = null;
  setTimeout(() => {
    playNukeSiren();
    if (worldEl) worldEl.classList.add("nuke-alarm");
    alertBanner = document.createElement("div");
    alertBanner.className = "nuke-alert-banner";
    alertBanner.textContent = "⚠ TACTICAL NUKE INCOMING · 3 ⚠";
    document.body.appendChild(alertBanner);
    setTimeout(() => {
      if (alertBanner) alertBanner.textContent = "⚠ TACTICAL NUKE INCOMING · 2 ⚠";
    }, 620);
    setTimeout(() => {
      if (alertBanner) alertBanner.textContent = "⚠ TACTICAL NUKE INCOMING · 1 ⚠";
    }, 1240);

    setBubble(elios, "ATTENDS QUOI ?!");
    clearActorPoses(elios);
    elios.classList.add("idle", "jumping");
    triggerGuardHop();
  }, 5300);

  // Launch the falling Tactical Nuke missile from orbit directly toward the airship!
  setTimeout(() => {
    playMissileWhistle();
    const targetX = airshipObj ? airshipObj.x : fxWidth * 0.5;
    const targetY = airshipObj ? airshipObj.y : fxHeight * 0.24;
    nukeMissileObj = {
      x: targetX + (isMobile ? 90 : 180),
      y: -90,
      startX: targetX + (isMobile ? 90 : 180),
      startY: -90,
      targetX,
      targetY,
      t: 0,
      duration: 0.92
    };
  }, 6300);

  // FULL-SCREEN TACTICAL NUKE IMPACT ON THE STEAMPUNK AIRSHIP!!
  setTimeout(() => {
    if (alertBanner) {
      alertBanner.remove();
      alertBanner = null;
    }
    if (worldEl) worldEl.classList.remove("nuke-alarm");

    const impactX = airshipObj ? airshipObj.x : fxWidth * 0.5;
    const impactY = airshipObj ? airshipObj.y : fxHeight * 0.24;
    airshipObj = null;
    nukeMissileObj = null;

    // Blinding full-screen whiteout flash!
    const whiteout = document.createElement("div");
    whiteout.className = "nuke-whiteout";
    document.body.appendChild(whiteout);
    setTimeout(() => whiteout.remove(), 1700);

    playNuclearBoom();
    setTimeout(() => playNuclearBoom(), 220);

    // GIGANTIC double mushroom cloud filling the sky!
    spawnMushroomCloud(impactX, fxHeight * 0.82);
    spawnMushroomCloud(impactX + (Math.random() - 0.5) * 80, impactY + 40);

    // Massive steampunk airship debris shower (copper, brass, wood, ember, smoke)!
    spawnParticleBurst(
      impactX,
      impactY,
      ["#d48a4b", "#ffd24d", "#8a5a32", "#f4e1c1", "#ff6d00", "#ff3b30", "#3d3430", "#ffffff"],
      220,
      460,
      195,
      9
    );

    if (worldEl) {
      worldEl.classList.remove("mega-boom");
      void worldEl.offsetWidth;
      worldEl.classList.add("mega-boom");
      setTimeout(() => worldEl.classList.remove("mega-boom"), 1200);
    }

    clearActorPoses(elios);
    elios.classList.add("idle", "jumping");
    setBubble(elios, "MON DIRIGEABLE !!");

    clearActorPoses(witus);
    witus.classList.add("idle", "shaking");
    setBubble(witus, "Désolé... j'ai glissé.");

    triggerGuardHop();
    showRareToast("☢ Tactical Nuke par Witus1010 !", 3400);
  }, 7240);

  // Wrap up & stroll offstage
  setTimeout(() => {
    setBubble(elios, "");
    setBubble(witus, "");
    clearActorPoses(elios);
    clearActorPoses(witus);
    elios.classList.add("walking");
    witus.classList.add("walking");
    elios.style.transition = "transform 2.2s linear";
    witus.style.transition = "transform 2.2s linear";
    elios.style.transform = "translateX(-140px)";
    witus.style.transform = `translateX(${fxWidth + 160}px)`;

    setTimeout(() => {
      elios.remove();
      witus.remove();
      rareActive = false;
    }, 2300);
  }, 11100);
}

// Mini redstone test between Osamaitre & Witus1010!
function triggerRedstoneTest() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const isMobile = fxWidth < 600;
  const osaX = Math.round(fxWidth * (isMobile ? 0.2 : 0.28));
  const witusX = Math.round(fxWidth * (isMobile ? 0.62 : 0.6));

  const osa = createSkinActorElement("Osamaitre", "./assets/osamaitre.png", "mc-hat-gold");
  osa.querySelector(".mc-rig")?.appendChild(
    Object.assign(document.createElement("div"), { className: "mc-prop-redstone" })
  );
  osa.style.transition = "none";
  osa.style.transform = "translateX(-120px)";
  actorsLayer.appendChild(osa);

  const witus = createSkinActorElement("Witus1010", "./assets/witus1010.png", "mc-hat-sapphire");
  witus.style.transition = "none";
  witus.style.transform = `translateX(${fxWidth + 120}px)`;
  actorsLayer.appendChild(witus);

  void osa.offsetWidth;
  osa.style.transition = "transform 1.8s linear";
  witus.style.transition = "transform 1.8s linear";
  osa.classList.add("walking");
  witus.classList.add("walking");
  osa.style.transform = `translateX(${osaX}px)`;
  witus.style.transform = `translateX(${witusX}px)`;

  setTimeout(() => {
    clearActorPoses(osa);
    osa.classList.add("idle", "look-right", "redstone");
    setBubble(osa, "Touche PAS ce bouton !");
    clearActorPoses(witus);
    witus.classList.add("idle", "look-left");
  }, 1900);

  setTimeout(() => {
    setBubble(osa, "");
    clearActorPoses(witus);
    witus.classList.add("idle", "look-left", "jumping");
    setBubble(witus, "J'ai appuyé !");
    playDoorKnock();
    playCreeperHiss();
  }, 3600);

  setTimeout(() => {
    const r = osa.getBoundingClientRect();
    playCreeperBoom();
    skyFlashAlpha = 0.28;
    skyFlashColor = "#ff4a4a";
    spawnParticleBurst(
      r.left + r.width / 2 + 24,
      r.top + r.height / 2,
      ["#ff2a2a", "#ff8c00", "#ffd24d", "#ffffff", "#4d4d4d"],
      64,
      210,
      160,
      6
    );
    clearActorPoses(osa);
    osa.classList.add("idle", "jumping");
    setBubble(osa, "MON CIRCUIT !!");
    clearActorPoses(witus);
    witus.classList.add("idle", "shaking");
    setBubble(witus, "Ça marche fort !");
  }, 4750);

  setTimeout(() => {
    setBubble(osa, "");
    setBubble(witus, "");
    clearActorPoses(osa);
    clearActorPoses(witus);
    osa.classList.add("walking");
    witus.classList.add("walking");
    osa.style.transition = "transform 2s linear";
    witus.style.transition = "transform 2s linear";
    osa.style.transform = "translateX(-140px)";
    witus.style.transform = `translateX(${fxWidth + 140}px)`;
    setTimeout(() => {
      osa.remove();
      witus.remove();
      rareActive = false;
    }, 2100);
  }, 7000);
}

// Mini tavern cheers between Elios_MC & Mahfaeraak!
function triggerTavernBuild() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const isMobile = fxWidth < 600;
  const eliosX = Math.round(fxWidth * (isMobile ? 0.14 : 0.22));
  const barX = eliosX + (isMobile ? 46 : 64);
  const mahX = barX + (isMobile ? 64 : 84);

  const elios = createSkinActorElement("Elios_MC", "./assets/elios_mc.png", "mc-hat-emerald");
  elios.style.transition = "none";
  elios.style.transform = "translateX(-120px)";
  actorsLayer.appendChild(elios);

  const barStage = document.createElement("div");
  barStage.className = "rare-build-stage";
  barStage.style.left = `${barX}px`;
  actorsLayer.appendChild(barStage);

  const mah = createSkinActorElement("Mahfaeraak", "./assets/mahfaeraak.png", "mc-hat-ruby");
  mah.querySelector(".mc-rig")?.appendChild(
    Object.assign(document.createElement("div"), { className: "mc-prop-beer" })
  );
  mah.style.transition = "none";
  mah.style.transform = `translateX(${fxWidth + 120}px)`;
  actorsLayer.appendChild(mah);

  void elios.offsetWidth;
  elios.style.transition = "transform 1.9s linear";
  mah.style.transition = "transform 2.1s linear";
  elios.classList.add("walking");
  mah.classList.add("walking");
  elios.style.transform = `translateX(${eliosX}px)`;
  mah.style.transform = `translateX(${mahX}px)`;

  const counterBlocks = [
    [0, 0, "rb-wood"], [1, 0, "rb-wood"], [2, 0, "rb-wood"],
    [0, 1, "rb-planks"], [1, 1, "rb-glow"], [2, 1, "rb-planks"]
  ];

  setTimeout(() => {
    clearActorPoses(elios);
    elios.classList.add("idle", "look-right", "building");
    setBubble(elios, "Tiens, un bar express !");
    counterBlocks.forEach(([col, row, cls], idx) => {
      setTimeout(() => {
        const blk = document.createElement("div");
        blk.className = `rare-block ${cls}`;
        blk.style.left = `${col * 16}px`;
        blk.style.bottom = `${row * 16}px`;
        barStage.appendChild(blk);
        playBlockPlace();
      }, idx * 170);
    });
  }, 1950);

  setTimeout(() => {
    clearActorPoses(elios);
    elios.classList.add("idle", "look-right");
    setBubble(elios, "Tu valides chef ?");
    clearActorPoses(mah);
    mah.classList.add("idle", "look-left", "serving");
    setBubble(mah, "10/10 ! Pinte offerte !");
    triggerGuardHop();
  }, 3400);

  setTimeout(() => {
    setBubble(elios, "");
    setBubble(mah, "");
    clearActorPoses(elios);
    clearActorPoses(mah);
    elios.classList.add("walking");
    mah.classList.add("walking");
    elios.style.transition = "transform 2s linear";
    mah.style.transition = "transform 2s linear";
    elios.style.transform = "translateX(-140px)";
    mah.style.transform = `translateX(${fxWidth + 140}px)`;
    const rect = barStage.getBoundingClientRect();
    spawnParticleBurst(rect.left + 24, rect.top - 16, ["#ffd24d", "#fff3b0", "#b5844e"], 22, 95, 70, 5);
    barStage.remove();
    setTimeout(() => {
      elios.remove();
      mah.remove();
      rareActive = false;
    }, 2100);
  }, 6000);
}

// Witus1010 builds a GRANDIOSE medieval wall & castle (no TNT this time!)
function triggerWitusCastle() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const isMobile = fxWidth < 600;
  const castleWidth = 176; // 11 cols * 16px
  const castleX = Math.max(
    Math.round(fxWidth * 0.44),
    Math.round(fxWidth - castleWidth - (isMobile ? 12 : 44))
  );
  const witusStopX = Math.max(18, castleX - (isMobile ? 48 : 74));

  const castle = document.createElement("div");
  castle.className = "rare-build-stage";
  castle.style.left = `${castleX}px`;
  castle.style.width = `${castleWidth}px`;
  if (isMobile) castle.style.transform = "scale(0.76)";
  castle.style.transformOrigin = "bottom center";
  actorsLayer.appendChild(castle);

  const witus = createSkinActorElement("Witus1010", "./assets/witus1010.png", "mc-hat-sapphire");
  witus.style.transition = "none";
  witus.style.transform = `translateX(${fxWidth + 120}px)`;
  actorsLayer.appendChild(witus);

  void witus.offsetWidth;
  witus.style.transition = "transform 2.0s linear";
  witus.classList.add("walking");
  witus.style.transform = `translateX(${witusStopX}px)`;

  // 11-col x 8-row grandiose castle + crenelated battlement wall!
  const blocks = [];
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col <= 10; col += 1) {
      let cls = row === 0 ? "rb-cobble" : "rb-stone";
      // Gatehouse arch in the center
      if (row <= 1 && (col === 4 || col === 5 || col === 6)) cls = "rb-wood";
      if (row === 2 && col === 5) cls = "rb-iron";
      if (row === 3 && (col === 2 || col === 8)) cls = "rb-glow";
      blocks.push([col, row, cls]);
    }
  }
  // Crenelations across the wall
  [0, 2, 4, 6, 8, 10].forEach((col) => blocks.push([col, 4, "rb-stone"]));
  // Twin corner watchtowers
  [0, 1, 9, 10].forEach((col) => {
    blocks.push([col, 4, "rb-stone"]);
    blocks.push([col, 5, col === 0 || col === 10 ? "rb-stone" : "rb-glow"]);
    blocks.push([col, 6, "rb-snow"]);
  });
  // Central keep tower + royal banners!
  for (let col = 4; col <= 6; col += 1) {
    blocks.push([col, 4, "rb-stone"]);
    blocks.push([col, 5, col === 5 ? "rb-glass" : "rb-stone"]);
    blocks.push([col, 6, "rb-stone"]);
  }
  blocks.push([4, 7, "rb-banner"], [5, 7, "rb-glow"], [6, 7, "rb-banner"]);
  blocks.push([5, 8, "rb-banner"]);

  setTimeout(() => {
    clearActorPoses(witus);
    witus.classList.add("idle", "look-right", "building");
    setBubble(witus, "Cette fois je casse rien !");

    // Build fast & dramatically layer by layer!
    blocks.forEach(([col, row, cls], idx) => {
      setTimeout(() => {
        if (!castle.isConnected) return;
        const blk = document.createElement("div");
        blk.className = `rare-block ${cls}`;
        blk.style.left = `${col * 16}px`;
        blk.style.bottom = `${row * 16}px`;
        castle.appendChild(blk);
        if (idx % 3 === 0) playBlockPlace();
      }, idx * 45);
    });
  }, 2050);

  const builtAt = 2050 + blocks.length * 45 + 250;
  setTimeout(() => {
    clearActorPoses(witus);
    witus.classList.add("idle", "look-right", "jumping");
    setBubble(witus, "Une vraie muraille !");
    triggerGuardHop();
    const r = castle.getBoundingClientRect();
    spawnParticleBurst(
      r.left + r.width / 2,
      r.top - 40,
      ["#ffd24d", "#5cb8ff", "#eef5ff", "#ffffff"],
      32,
      140,
      70,
      5
    );
  }, builtAt);

  setTimeout(() => {
    setBubble(witus, "");
    clearActorPoses(witus);
    witus.classList.add("walking");
    witus.style.transition = "transform 2.2s linear";
    witus.style.transform = `translateX(${fxWidth + 160}px)`;
    const r = castle.getBoundingClientRect();
    spawnParticleBurst(
      r.left + r.width / 2,
      r.top - 40,
      ["#7b7f8a", "#ffd24d", "#3d85d6", "#eef5ff"],
      38,
      160,
      90,
      6
    );
    castle.remove();
    setTimeout(() => {
      witus.remove();
      rareActive = false;
    }, 2300);
  }, builtAt + 2600);
}

// Full 4-player squad helper: spawn all 4 legends spaced neatly across the ground!
function spawnAllFourSquad() {
  const isMobile = fxWidth < 600;
  const slots = isMobile
    ? [0.06, 0.28, 0.56, 0.78]
    : [0.16, 0.36, 0.56, 0.76];
  const entries = [
    { key: "osamaitre", from: -120, slot: slots[0] },
    { key: "elios", from: -200, slot: slots[1] },
    { key: "mahfaeraak", from: fxWidth + 120, slot: slots[2] },
    { key: "witus", from: fxWidth + 200, slot: slots[3] }
  ];

  return entries.map((e) => {
    const info = CAST[e.key];
    const el = createSkinActorElement(info.name, info.skin, info.hat);
    if (info.prop === "beer") {
      el.querySelector(".mc-rig")?.appendChild(
        Object.assign(document.createElement("div"), { className: "mc-prop-beer" })
      );
    } else if (info.prop === "redstone") {
      el.querySelector(".mc-rig")?.appendChild(
        Object.assign(document.createElement("div"), { className: "mc-prop-redstone" })
      );
    }
    el.style.transition = "none";
    el.style.transform = `translateX(${e.from}px)`;
    actorsLayer.appendChild(el);
    return { key: e.key, el, targetX: Math.round(fxWidth * e.slot), from: e.from };
  });
}

// 4-PLAYER SCENE 1: La Photo de Groupe 2027!
function triggerSquadPhoto2027() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const squad = spawnAllFourSquad();
  const byKey = Object.fromEntries(squad.map((s) => [s.key, s.el]));

  void actorsLayer.offsetWidth;
  squad.forEach((s) => {
    s.el.style.transition = "transform 2.2s linear";
    s.el.classList.add("walking");
    s.el.style.transform = `translateX(${s.targetX}px)`;
  });

  // Everyone arrives & poses (some silent, some talking!)
  setTimeout(() => {
    clearActorPoses(byKey.osamaitre);
    byKey.osamaitre.classList.add("idle", "redstone");

    clearActorPoses(byKey.elios);
    byKey.elios.classList.add("idle", "waving");

    clearActorPoses(byKey.mahfaeraak);
    byKey.mahfaeraak.classList.add("idle", "serving");
    setBubble(byKey.mahfaeraak, "Photo de groupe !");

    clearActorPoses(byKey.witus);
    byKey.witus.classList.add("idle", "waving-right");
  }, 2250);

  setTimeout(() => {
    setBubble(byKey.mahfaeraak, "");
    setBubble(byKey.witus, "Souriez les cubes !");
    byKey.witus.classList.add("jumping");
  }, 3800);

  // Camera flash + fireworks salvo behind the whole squad!
  setTimeout(() => {
    playUnlockFanfare();
    skyFlashAlpha = 0.65;
    skyFlashColor = "#ffffff";
    triggerFireworkSalvo(6);
    squad.forEach((s) => {
      s.el.classList.remove("jumping");
      void s.el.offsetWidth;
      s.el.classList.add("jumping");
    });
    setBubble(byKey.witus, "");
    setBubble(byKey.elios, "Bonne année 2027 !");
    showRareToast("Les 4 Portiers réunis pour 2027 !", 2800);
  }, 4850);

  // Walk happily offstage
  setTimeout(() => {
    squad.forEach((s) => {
      setBubble(s.el, "");
      clearActorPoses(s.el);
      s.el.classList.add("walking");
      s.el.style.transition = "transform 2.2s linear";
      s.el.style.transform = `translateX(${s.from}px)`;
    });
    setTimeout(() => {
      squad.forEach((s) => s.el.remove());
      rareActive = false;
    }, 2350);
  }, 7500);
}

// 4-PLAYER SCENE 2: Tournée générale chez Paul!
function triggerSquadToast() {
  if (!actorsLayer || rareActive) return;
  rareActive = true;

  const squad = spawnAllFourSquad();
  const byKey = Object.fromEntries(squad.map((s) => [s.key, s.el]));

  const centerStage = document.createElement("div");
  centerStage.className = "scene-prop-stage";
  actorsLayer.appendChild(centerStage);

  void actorsLayer.offsetWidth;
  squad.forEach((s) => {
    s.el.style.transition = "transform 2.1s linear";
    s.el.classList.add("walking");
    s.el.style.transform = `translateX(${s.targetX}px)`;
  });

  // Drop beer barrel & lantern right in the center!
  setTimeout(() => {
    [
      [1, 0, "rb-barrel"],
      [2, 0, "rb-barrel"],
      [3, 0, "rb-barrel"],
      [2, 1, "rb-glow"]
    ].forEach(([c, r, cls], idx) => {
      setTimeout(() => {
        if (!centerStage.isConnected) return;
        const b = document.createElement("div");
        b.className = `rare-block ${cls}`;
        b.style.left = `${c * 16 + 16}px`;
        b.style.bottom = `${r * 16}px`;
        centerStage.appendChild(b);
        playBlockPlace();
      }, idx * 140);
    });

    clearActorPoses(byKey.osamaitre);
    byKey.osamaitre.classList.add("idle", "redstone");
    clearActorPoses(byKey.elios);
    byKey.elios.classList.add("idle", "building");
    clearActorPoses(byKey.mahfaeraak);
    byKey.mahfaeraak.classList.add("idle", "serving");
    setBubble(byKey.mahfaeraak, "Tournée chez Paul !");
    clearActorPoses(byKey.witus);
    byKey.witus.classList.add("idle", "look-left");
  }, 2150);

  setTimeout(() => {
    setBubble(byKey.mahfaeraak, "");
    setBubble(byKey.witus, "J'fais rien péter promis");
    byKey.witus.classList.add("jumping");
  }, 3950);

  setTimeout(() => {
    setBubble(byKey.witus, "");
    setBubble(byKey.mahfaeraak, "SANTÉ 2027 !!");
    triggerFireworkSalvo(5);
    const rect = centerStage.getBoundingClientRect();
    spawnParticleBurst(
      rect.left + rect.width / 2,
      rect.top + rect.height - 24,
      ["#ffd24d", "#fff6d6", "#ff8fab", "#57e389"],
      34,
      140,
      90,
      5
    );
    squad.forEach((s) => s.el.classList.add("jumping"));
  }, 5450);

  setTimeout(() => {
    const rect = centerStage.getBoundingClientRect();
    spawnParticleBurst(
      rect.left + rect.width / 2,
      rect.top + rect.height - 20,
      ["#ffd24d", "#e09a24", "#eef5ff"],
      20,
      90,
      80,
      4
    );
    centerStage.remove();
    squad.forEach((s) => {
      setBubble(s.el, "");
      clearActorPoses(s.el);
      s.el.classList.add("walking");
      s.el.style.transition = "transform 2.2s linear";
      s.el.style.transform = `translateX(${s.from}px)`;
    });
    setTimeout(() => {
      squad.forEach((s) => s.el.remove());
      rareActive = false;
    }, 2350);
  }, 7700);
}

const GROUND_RARE_EVENTS = [
  triggerSquadPhoto2027,
  triggerWitusCastle,
  triggerWitusMountain,
  triggerSteampunkAirshipNuke,
  triggerSquadToast,
  triggerEliosBuild,
  triggerTavernBuild,
  triggerRedstoneTest,
  triggerRareCreeper,
  triggerRareEnderman
];

const SKY_RARE_EVENTS = [
  triggerShootingStar,
  triggerRareSleigh
];

let rareQueueIndex = 0;
function triggerNextQueuedRareEvent() {
  if (rareActive) {
    setTimeout(runScene, 1200);
    return;
  }
  const fn = GROUND_RARE_EVENTS[rareQueueIndex % GROUND_RARE_EVENTS.length];
  rareQueueIndex += 1;
  fn();
  // Poll cleanly until the rare event releases rareActive, then launch the next dialogue duo!
  const waitDone = setInterval(() => {
    if (!rareActive) {
      clearInterval(waitDone);
      setTimeout(runScene, 900);
    }
  }, 450);
}

// Sky-only surprises (Shooting Star / Santa Sleigh) float freely across the sky!
function scheduleSkySurprise(delayMs) {
  const wait = delayMs !== undefined ? delayMs : 12000 + Math.random() * 14000;
  setTimeout(() => {
    const fn = SKY_RARE_EVENTS[Math.floor(Math.random() * SKY_RARE_EVENTS.length)];
    fn();
    scheduleSkySurprise();
  }, wait);
}

// Start with a snappy dialogue scene OR epic event? Start with Steampunk Airship x Tactical Nuke right away!
setTimeout(triggerNextQueuedRareEvent, 1600);
scheduleSkySurprise(9000);
