const splashes = [
  "Le nouvel an c'est chez Paul !",
  "RDV chez Paul le 31 !",
  "Bonne année 2027 !",
  "Merci Paul pour l'accueil !",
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

const dialogueSets = [
  [
    { who: "left", text: "On fait ça où ?", pose: "waving" },
    { who: "right", text: "Chez Paul !", pose: "jumping" },
    { who: "left", text: "T'as ramené les verres ?", pose: "look-right" },
    { who: "right", text: "Et les feux !", pose: "jumping" }
  ],
  [
    { who: "left", text: "Bonne année 2027 !", pose: "waving" },
    { who: "right", text: "T'as le champagne ?", pose: "jumping" },
    { who: "left", text: "J'ai que des blocs...", pose: "shaking" },
    { who: "right", text: "Parfait, santé !", pose: "jumping" }
  ],
  [
    { who: "right", text: "Mate les feux !", pose: "waving-right" },
    { who: "left", text: "Trop beau le ciel !", pose: "idle" },
    { who: "right", text: "On va chez Paul ?", pose: "look-left" },
    { who: "left", text: "Toujours chez Paul !", pose: "jumping" }
  ],
  [
    { who: "left", text: "3... 2... 1... !", pose: "jumping" },
    { who: "right", text: "Bonne année à tous !", pose: "waving-right" },
    { who: "left", text: "Longue vie aux portiers !", pose: "waving" },
    { who: "right", text: "Et merci Paul !", pose: "jumping" }
  ]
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
    "jumping"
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
    return Math.round(Math.max(18, w * 0.1));
  }
  return Math.round(Math.min(w * 0.27, Math.max(96, w * 0.5 - 150)));
}

function placeOffscreen() {
  actorOsamaitre.style.transition = "none";
  actorMahfaeraak.style.transition = "none";
  actorOsamaitre.style.transform = "translateX(-140px)";
  actorMahfaeraak.style.transform = "translateX(140px)";
  void actorOsamaitre.offsetWidth;
}

function runScene() {
  if (!actorOsamaitre || !actorMahfaeraak) return;

  const lines = dialogueSets[sceneIndex % dialogueSets.length];
  sceneIndex += 1;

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
      }, delay);
      delay += duration;
    });

    // 4. Silence then walk back out
    setTimeout(() => {
      setBubble(actorOsamaitre, "");
      setBubble(actorMahfaeraak, "");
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

      setTimeout(runScene, walkOutMs + 900);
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

runScene();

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
let rareActive = false;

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

// Hook shooting star & sleigh rendering into the existing fireworks loop
function drawRareCanvasEffects(dt) {
  if (!fxCtx) return;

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

const RARE_EVENTS = [
  triggerRareCreeper,
  triggerRareEnderman,
  triggerShootingStar,
  triggerRareSleigh
];

let lastRareIndex = -1;
function scheduleNextRareEvent(delayMs) {
  const wait = delayMs !== undefined ? delayMs : 14000 + Math.random() * 14000;
  setTimeout(() => {
    let idx = Math.floor(Math.random() * RARE_EVENTS.length);
    if (idx === lastRareIndex) idx = (idx + 1) % RARE_EVENTS.length;
    lastRareIndex = idx;
    RARE_EVENTS[idx]();
    scheduleNextRareEvent();
  }, wait);
}

// First surprise appears fairly soon so it's easy to spot!
scheduleNextRareEvent(7500);
