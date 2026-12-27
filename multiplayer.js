/* =========================================================
   MINI MULTIPLAYER — PeerJS (WebRTC P2P) for Les Portiers 3D
   Zero backend needed on Vercel! Works across tabs & internet.
   ========================================================= */

const PEER_PREFIX = "lesportiers-mc-";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeCode(len = 4) {
  let out = "";
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function encodeWorldRLE(arr) {
  // Compact run-length encoding: [val, count, val, count, ...]
  // Shrinks 13,520 blocks down to ~500-900 bytes for rock-solid WebRTC delivery!
  const out = [];
  if (!arr || arr.length === 0) return out;
  let cur = arr[0];
  let count = 1;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] === cur && count < 65535) {
      count++;
    } else {
      out.push(cur, count);
      cur = arr[i];
      count = 1;
    }
  }
  out.push(cur, count);
  return out;
}

function decodeWorldRLE(rle) {
  const out = [];
  for (let i = 0; i + 1 < rle.length; i += 2) {
    const val = rle[i];
    const count = rle[i + 1];
    for (let k = 0; k < count; k++) out.push(val);
  }
  return out;
}

export class MiniMultiplayer {
  constructor(callbacks) {
    this.cb = callbacks; // { onStatus, onWorld, onBlock, onPlayerMove, onPlayerLeave, onPlayersChange, getWorldSnapshot, getSelfState }
    this.peer = null;
    this.PeerClass = null;
    this.isHost = false;
    this.roomCode = "";
    this.myId = "";
    this.hostConn = null;
    this.clients = new Map(); // peerId -> DataConnection (host only)
    this.remoteIds = new Set(); // active remote peer IDs
    this.sendTimer = null;
    this.status = "idle"; // idle | connecting | hosting | connected | error
  }

  async loadPeerJS() {
    if (this.PeerClass) return this.PeerClass;
    const mod = await import("https://esm.sh/peerjs@1.5.4");
    this.PeerClass = mod.Peer || mod.default;
    return this.PeerClass;
  }

  setStatus(status, message) {
    this.status = status;
    this.cb.onStatus?.(status, message, this.roomCode, this.getPlayerCount());
  }

  getPlayerCount() {
    return this.status === "hosting" || this.status === "connected"
      ? 1 + this.remoteIds.size
      : 1;
  }

  notifyPlayersChange() {
    this.cb.onPlayersChange?.(this.getPlayerCount(), this.roomCode);
  }

  async host(preferredCode = "") {
    this.disconnect(false);
    this.setStatus("connecting", "Création du salon...");
    try {
      const Peer = await this.loadPeerJS();
      const code = (preferredCode || makeCode(4)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || makeCode(4);
      this.roomCode = code;
      this.isHost = true;

      const peer = new Peer(PEER_PREFIX + code, {
        debug: 0
      });
      this.peer = peer;

      peer.on("open", (id) => {
        this.myId = id;
        this.setStatus("hosting", `Salon ouvert : ${code}`);
        this.startSyncLoop();
        this.notifyPlayersChange();
      });

      peer.on("connection", (conn) => {
        this.setupHostClient(conn);
      });

      peer.on("error", (err) => {
        if (err?.type === "unavailable-id") {
          // Retry with a fresh code
          this.host(makeCode(4));
          return;
        }
        this.setStatus("error", `Erreur réseau (${err?.type || "inconnue"})`);
      });
    } catch {
      this.setStatus("error", "Impossible de charger PeerJS.");
    }
  }

  setupHostClient(conn) {
    const sendWelcome = () => {
      if (!conn.open) return;
      const snap = this.cb.getWorldSnapshot();
      conn.send({
        type: "welcome",
        rle: encodeWorldRLE(snap),
        from: this.myId,
        self: this.cb.getSelfState?.() || null
      });
    };

    conn.on("open", () => {
      this.clients.set(conn.peer, conn);
      this.remoteIds.add(conn.peer);
      sendWelcome();
      this.notifyPlayersChange();
    });

    conn.on("data", (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "request-world") {
        // Explicit handshake from guest ensures late-arriving listeners never miss the world!
        this.clients.set(conn.peer, conn);
        this.remoteIds.add(conn.peer);
        sendWelcome();
        this.notifyPlayersChange();
      } else if (msg.type === "block") {
        this.cb.onBlock?.(msg.x, msg.y, msg.z, msg.id);
        this.broadcast(msg, conn.peer);
      } else if (msg.type === "move") {
        const packet = { ...msg, id: conn.peer };
        this.cb.onPlayerMove?.(packet);
        this.broadcast(packet, conn.peer);
      }
    });

    const cleanup = () => {
      this.clients.delete(conn.peer);
      this.remoteIds.delete(conn.peer);
      this.cb.onPlayerLeave?.(conn.peer);
      this.broadcast({ type: "leave", id: conn.peer });
      this.notifyPlayersChange();
    };

    conn.on("close", cleanup);
    conn.on("error", cleanup);
  }

  async join(rawCode) {
    const code = (rawCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length < 3) {
      this.setStatus("error", "Entre un code de salon valide.");
      return;
    }

    this.disconnect(false);
    this.roomCode = code;
    this.isHost = false;
    this.setStatus("connecting", `Connexion à ${code}...`);

    try {
      const Peer = await this.loadPeerJS();
      const peer = new Peer({ debug: 0 });
      this.peer = peer;

      peer.on("open", (id) => {
        this.myId = id;
        const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
        this.hostConn = conn;

        const timeout = setTimeout(() => {
          if (this.status === "connecting") {
            this.setStatus("error", `Salon ${code} introuvable.`);
          }
        }, 9000);

        conn.on("open", () => {
          clearTimeout(timeout);
          this.setStatus("connected", `Connecté au salon ${code}`);
          // Explicitly request the host's current world snapshot (eliminates open/data race!)
          conn.send({ type: "request-world" });
          this.startSyncLoop();
          this.sendMove();
          this.notifyPlayersChange();
        });

        conn.on("data", (msg) => {
          if (!msg || typeof msg !== "object") return;
          if (msg.type === "welcome") {
            if (Array.isArray(msg.rle)) {
              this.cb.onWorld?.(decodeWorldRLE(msg.rle));
            } else if (Array.isArray(msg.world)) {
              this.cb.onWorld?.(msg.world);
            }
            if (msg.from && msg.self) {
              this.remoteIds.add(msg.from);
              this.cb.onPlayerMove?.({ ...msg.self, id: msg.from });
            }
            this.notifyPlayersChange();
          } else if (msg.type === "world") {
            if (Array.isArray(msg.rle)) {
              this.cb.onWorld?.(decodeWorldRLE(msg.rle));
            } else if (Array.isArray(msg.world)) {
              this.cb.onWorld?.(msg.world);
            }
          } else if (msg.type === "block") {
            this.cb.onBlock?.(msg.x, msg.y, msg.z, msg.id);
          } else if (msg.type === "move") {
            if (msg.id && msg.id !== this.myId) {
              this.remoteIds.add(msg.id);
              this.cb.onPlayerMove?.(msg);
              this.notifyPlayersChange();
            }
          } else if (msg.type === "leave") {
            this.remoteIds.delete(msg.id);
            this.cb.onPlayerLeave?.(msg.id);
            this.notifyPlayersChange();
          }
        });

        const onLost = () => {
          clearTimeout(timeout);
          this.disconnect(false);
          this.setStatus("error", "Connexion perdue.");
        };
        conn.on("close", onLost);
        conn.on("error", onLost);
      });

      peer.on("error", (err) => {
        if (err?.type === "peer-unavailable") {
          this.setStatus("error", `Salon ${code} introuvable.`);
        } else {
          this.setStatus("error", `Erreur réseau (${err?.type || "inconnue"})`);
        }
      });
    } catch {
      this.setStatus("error", "Impossible de charger PeerJS.");
    }
  }

  broadcast(msg, excludeId = null) {
    if (this.isHost) {
      for (const [peerId, conn] of this.clients.entries()) {
        if (peerId !== excludeId && conn.open) {
          conn.send(msg);
        }
      }
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send(msg);
    }
  }

  sendBlock(x, y, z, id) {
    if (this.status !== "hosting" && this.status !== "connected") return;
    this.broadcast({ type: "block", x, y, z, id });
  }

  sendWorld(worldArray) {
    if (!this.isHost || this.status !== "hosting") return;
    this.broadcast({ type: "world", rle: encodeWorldRLE(worldArray) });
  }

  sendMove() {
    if (this.status !== "hosting" && this.status !== "connected") return;
    const state = this.cb.getSelfState?.();
    if (!state) return;
    this.broadcast({ type: "move", id: this.myId, ...state });
  }

  startSyncLoop() {
    if (this.sendTimer) clearInterval(this.sendTimer);
    this.sendTimer = setInterval(() => this.sendMove(), 65);
  }

  disconnect(emitIdle = true) {
    if (this.sendTimer) {
      clearInterval(this.sendTimer);
      this.sendTimer = null;
    }
    for (const id of this.remoteIds) {
      this.cb.onPlayerLeave?.(id);
    }
    this.remoteIds.clear();
    this.clients.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.isHost = false;
    this.roomCode = "";
    this.myId = "";
    if (emitIdle) {
      this.setStatus("idle", "Solo (hors ligne)");
    }
    this.notifyPlayersChange();
  }
}
