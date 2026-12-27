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

function triggerKnock() {
  knockCount += 1;

  knockBtn.classList.remove("knock");
  // Force reflow so the animation restarts every click
  void knockBtn.offsetWidth;
  knockBtn.classList.add("knock");

  const msg = replies[(knockCount - 1) % replies.length];
  toastEl.textContent = msg;
  toastEl.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2800);
}

knockBtn.addEventListener("click", triggerKnock);
enterBtn.addEventListener("click", triggerKnock);
