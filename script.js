const splashes = [
  "lesportiers.fr !",
  "Bientôt ouvert !",
  "On garde la porte !",
  "Toc toc toc !",
  "100% cubique !",
  "Crafted with love !",
  "Mot de passe ?"
];

const replies = [
  "Toc toc... Personne ne répond encore.",
  "Les portiers préparent le site !",
  "Reviens bientôt sur lesportiers.fr.",
  "La porte est fermée à clé (pour l'instant)."
];

const splashEl = document.getElementById("splash");
const toastEl = document.getElementById("toast");
const knockBtn = document.getElementById("knockBtn");
const enterBtn = document.getElementById("enterBtn");

// Random splash message on load
splashEl.textContent = splashes[Math.floor(Math.random() * splashes.length)];

let toastTimer;
let knockCount = 0;

const UNLOCK_KNOCKS = 20;

function triggerKnock() {
  knockCount += 1;

  knockBtn.classList.remove("knock");
  // Force reflow so the animation restarts every click
  void knockBtn.offsetWidth;
  knockBtn.classList.add("knock");

  let msg;
  if (knockCount >= UNLOCK_KNOCKS) {
    msg = "La porte cède ! Bienvenue derrière...";
    setTimeout(() => {
      if (typeof window.openMiniMinecraft === "function") {
        window.openMiniMinecraft();
      }
    }, 320);
  } else if (knockCount >= 10) {
    msg = `${knockCount}/${UNLOCK_KNOCKS}... La porte tremble !`;
  } else if (knockCount >= 5) {
    msg = `${knockCount}/${UNLOCK_KNOCKS}... Continue de toquer !`;
  } else {
    msg = replies[(knockCount - 1) % replies.length];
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
    { who: "left", text: "C'est ouvert ?", pose: "waving" },
    { who: "right", text: "Non.", pose: "shaking" },
    { who: "left", text: "T'as la clé ?", pose: "look-right" },
    { who: "right", text: "J'croyais c'était toi !", pose: "jumping" }
  ],
  [
    { who: "right", text: "On garde quoi ?", pose: "waving-right" },
    { who: "left", text: "La porte.", pose: "idle" },
    { who: "right", text: "Et derrière ?", pose: "look-left" },
    { who: "left", text: "J'sais pas non plus.", pose: "shaking" }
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
