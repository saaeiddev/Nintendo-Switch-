import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/loaders/GLTFLoader.js";

const stage = document.getElementById("switchScene");
const powerButton = document.getElementById("powerButton");
const powerButtonText = document.getElementById("powerButtonText");
const systemStatus = document.getElementById("systemStatus");
const statusLed = document.getElementById("statusLed");

if (!stage) throw new Error("Missing #switchScene mount point");

const screenCanvas = document.createElement("canvas");
screenCanvas.width = 1280;
screenCanvas.height = 720;
const ctx = screenCanvas.getContext("2d", { alpha: false });
const screenTexture = new THREE.CanvasTexture(screenCanvas);
screenTexture.colorSpace = THREE.SRGBColorSpace;
screenTexture.anisotropy = 8;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#101321");
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
camera.position.set(0, 0, 10.6);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
stage.appendChild(renderer.domElement);
renderer.domElement.setAttribute("aria-label", "Interactive 3D Nintendo Switch. Drag to rotate and tap the screen to play.");

scene.add(new THREE.HemisphereLight(0xc9dcff, 0x171522, 2.1));
const keyLight = new THREE.DirectionalLight(0xffffff, 3.0);
keyLight.position.set(-4, 6, 8);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x55bfff, 2.2);
rimLight.position.set(5, 1, -5);
scene.add(rimLight);
const warmLight = new THREE.PointLight(0xff5066, 24, 12);
warmLight.position.set(-4, 1, 3);
scene.add(warmLight);

const device = new THREE.Group();
scene.add(device);
const modelPose = new THREE.Group();
modelPose.rotation.set(0.16, 0, 0);
device.add(modelPose);
const screenMaterial = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false, side: THREE.DoubleSide });
let screenMesh = null;
let modelLoaded = false;

// High-quality Nintendo Switch model by gabrieljuan0322 (CC BY 4.0).
const modelLoader = new GLTFLoader();
modelLoader.setCrossOrigin("anonymous");
modelLoader.load("https://raw.githubusercontent.com/chunchen0118/NEXT_ThreeJs/c8e30357c29aa037ca41e992a064bf383f84da94/model/TV_Game/nintendo_switch/scene.gltf", (gltf) => {
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  if (!Number.isFinite(size.x) || size.x <= 0) {
    systemStatus.textContent = "3D MODEL INVALID";
    return;
  }
  model.position.sub(center);
  modelPose.scale.setScalar(6.55 / size.x);

  // The original model has a dedicated screen_19 mesh. Map the live canvas onto that real surface.
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transparent: true, opacity: 0.10,
    roughness: 0.12, metalness: 0, clearcoat: 1,
    clearcoatRoughness: 0.08, depthWrite: false,
    side: THREE.DoubleSide
  });
  model.traverse((node) => {
    if (node.name === "screen_19") {
      node.traverse((part) => {
        if (part.isMesh) {
          part.material = screenMaterial;
          part.name = "Live Interactive Console Display";
          part.renderOrder = 3;
          screenMesh = part;
        }
      });
    } else if (node.name === "Cube screen.001_20") {
      node.traverse((part) => {
        if (part.isMesh) { part.material = glassMaterial; part.renderOrder = 4; }
      });
    }
  });
  if (!screenMesh) {
    console.error("The Switch model does not contain its expected screen_19 mesh.");
    systemStatus.textContent = "DISPLAY MESH NOT FOUND";
    return;
  }
  modelPose.add(model);

  modelLoaded = true;
  const loadingOverlay = stage.querySelector(".scene-loading");
  if (loadingOverlay) loadingOverlay.remove();
  systemStatus.textContent = screenMode === "off" ? "SYSTEM OFFLINE" : screenMode === "boot" ? "STARTING SYSTEM" : "SYSTEM ONLINE";
  drawScreen();
}, undefined, (error) => {
  console.error("Nintendo Switch GLB failed to load:", error);
  const label = stage.querySelector(".scene-loading span:last-child");
  if (label) label.textContent = "3D MODEL COULD NOT LOAD — CHECK CONNECTION";
  systemStatus.textContent = "MODEL LOAD ERROR";
});

// Screen UI and game state.
const titles = [
  { title: "Mario Kart 8 Deluxe", icon: "🏁", color: "#e95746", sub: "RACING · MULTIPLAYER" },
  { title: "The Legend of Zelda", icon: "🗡️", color: "#3d9879", sub: "ADVENTURE · OPEN WORLD" },
  { title: "Super Mario Odyssey", icon: "🧢", color: "#a15cce", sub: "PLATFORMER · ADVENTURE" },
  { title: "Animal Crossing", icon: "🌴", color: "#59a995", sub: "LIFE SIM · COZY" },
  { title: "Super Smash Bros.", icon: "⚡", color: "#536dc2", sub: "FIGHTING · PARTY" },
  { title: "Pokémon Scarlet & Violet", icon: "⚡", color: "#d36f52", sub: "RPG · COLLECTION" }
];
const miniGames = [
  { id: "xo", label: "PIXEL XO", icon: "✕", color: "#df5867" },
  { id: "memory", label: "MEMORY MATCH", icon: "▦", color: "#7c69dc" },
  { id: "reflex", label: "JOY-CON REFLEX", icon: "⚡", color: "#76a94d" }
];
let screenMode = "off";
let selectedTitle = 0;
let miniType = "xo";
let miniBoard = Array(9).fill("");
let miniMemoryDeck = [];
let miniMemoryOpen = [];
let miniMemoryFound = [];
let miniMoves = 0;
let reactionPhase = "idle";
let reactionStart = 0;
let reactionTimer = null;
let reactionBest = null;
let selectedLauncher = 0;
let queuedTitle = null;
let gameScore = 0;
let gameTargetX = 640;
let gameTargetY = 340;

function rounded(c, x, y, w, h, r, fill, stroke = null) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath(); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
}
function text(str, x, y, size, color = "#f5f6fa", weight = 600, align = "left") {
  ctx.fillStyle = color; ctx.font = weight + " " + size + "px system-ui, sans-serif"; ctx.textAlign = align;
  ctx.textBaseline = "middle"; ctx.fillText(str, x, y);
}
function screenBase(title) {
  const g = ctx.createLinearGradient(0, 0, 1280, 720);
  g.addColorStop(0, "#1c2435"); g.addColorStop(1, "#10131e");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  text(title, 44, 38, 20, "#dce4f2", 700);
  text(new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date()), 1122, 38, 18, "#dce4f2", 600, "right");
  rounded(ctx, 1150, 25, 64, 25, 7, "#344151");
  rounded(ctx, 1154, 29, 55, 17, 4, "#9fe66c");
}
function drawOffScreen() {
  ctx.fillStyle = "#020306"; ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(640, 360, 28, 0, Math.PI * 2); ctx.stroke();
}
function drawBootScreen() {
  const g = ctx.createRadialGradient(640, 340, 20, 640, 360, 620);
  g.addColorStop(0, "#26324b"); g.addColorStop(1, "#070910");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  rounded(ctx, 510, 250, 260, 210, 28, "#f5f7fb");
  rounded(ctx, 535, 267, 100, 177, 42, "#e9485e");
  rounded(ctx, 645, 267, 100, 177, 42, "#319ee5");
  rounded(ctx, 570, 322, 138, 72, 12, "#121721");
  text("NINTENDO", 640, 505, 32, "#f1f3f6", 700, "center");
  text("SWITCH", 640, 544, 22, "#d0d5df", 600, "center");
  rounded(ctx, 420, 603, 440, 8, 4, "#303849");
  rounded(ctx, 420, 603, 440, 8, 4, "#c7ff60");
}
function drawHome() {
  screenBase("HOME  /  PLAYER 01");
  text("Choose your next adventure.", 52, 94, 31, "#ffffff", 700);
  text("TAP A GAME TO OPEN ITS PREVIEW", 52, 125, 13, "#a9b5c8", 500);
  titles.forEach((game, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 52 + col * 397, y = 156 + row * 157;
    const gradient = ctx.createLinearGradient(x, y, x + 350, y + 130);
    gradient.addColorStop(0, game.color); gradient.addColorStop(1, "#242b3d");
    rounded(ctx, x, y, 368, 136, 18, gradient, i === selectedLauncher ? "#c7ff60" : "rgba(255,255,255,.13)");
    text(game.icon, x + 34, y + 49, 37, "#ffffff", 700);
    text(game.title, x + 91, y + 54, 19, "#ffffff", 700);
    text(game.sub, x + 91, y + 87, 12, "rgba(255,255,255,.78)", 600);
    text(String(i + 1).padStart(2, "0"), x + 336, y + 22, 12, "rgba(255,255,255,.75)", 600, "right");
  });
  text("QUICK PLAY", 52, 492, 15, "#aab7ca", 700);
  miniGames.forEach((game, i) => {
    const x = 52 + i * 397;
    rounded(ctx, x, 520, 368, 112, 16, "#252d40", "rgba(255,255,255,.12)");
    rounded(ctx, x + 17, 541, 67, 67, 15, game.color);
    text(game.icon, x + 50, 575, 32, "#ffffff", 700, "center");
    text(game.label, x + 103, 563, 19, "#ffffff", 700);
    text("PLAY ON CONSOLE", x + 103, 592, 12, "#a9b4c6", 500);
  });
}
function drawTitlePreview() {
  const game = titles[selectedTitle];
  const g = ctx.createLinearGradient(0, 0, 1280, 720);
  g.addColorStop(0, game.color); g.addColorStop(1, "#10131d");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  text("GAME PREVIEW  /  FAN-MADE EXPERIENCE", 52, 48, 16, "rgba(255,255,255,.82)", 700);
  rounded(ctx, 40, 78, 160, 46, 12, "rgba(0,0,0,.32)", "rgba(255,255,255,.32)");
  text("← HOME", 120, 101, 16, "#ffffff", 700, "center");
  text(game.icon, 640, 228, 112, "#ffffff", 700, "center");
  text(game.title, 640, 358, 42, "#ffffff", 700, "center");
  text(game.sub, 640, 408, 17, "rgba(255,255,255,.82)", 600, "center");
  rounded(ctx, 340, 500, 600, 100, 18, "#c7ff60", "rgba(255,255,255,.6)");
  text("▶  START PLAYABLE MINI DEMO", 640, 550, 25, "#111723", 800, "center");
  text("Original commercial game files are not included.", 640, 650, 13, "rgba(255,255,255,.66)", 500, "center");
}
function drawPlayableDemo() {
  const game = titles[selectedTitle];
  const g = ctx.createLinearGradient(0, 0, 1280, 720);
  g.addColorStop(0, game.color); g.addColorStop(1, "#10131d");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  text("ARCADE CHALLENGE  /  " + game.title.toUpperCase(), 52, 48, 17, "#ffffff", 700);
  rounded(ctx, 40, 78, 160, 46, 12, "rgba(0,0,0,.32)", "rgba(255,255,255,.32)");
  text("← HOME", 120, 101, 16, "#ffffff", 700, "center");
  rounded(ctx, 1000, 78, 230, 50, 13, "rgba(0,0,0,.35)", "rgba(255,255,255,.25)");
  text("SCORE  " + String(gameScore).padStart(2, "0"), 1115, 103, 20, "#c7ff60", 800, "center");
  text("TAP THE MOVING TARGET TO SCORE", 640, 168, 18, "rgba(255,255,255,.82)", 600, "center");
  ctx.beginPath(); ctx.arc(gameTargetX, gameTargetY, 86, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; ctx.stroke();
  text(game.icon, gameTargetX, gameTargetY + 4, 72, "#ffffff", 800, "center");
  text("EACH HIT MOVES THE TARGET", 640, 640, 15, "rgba(255,255,255,.68)", 500, "center");
}
function drawMiniHeader(title) {
  screenBase("SWITCH ARCADE  /  " + title);
  rounded(ctx, 40, 75, 160, 42, 12, "#344052", "rgba(255,255,255,.18)");
  text("← HOME", 120, 96, 15, "#ffffff", 700, "center");
}
function drawXO() {
  drawMiniHeader("PIXEL XO");
  text("YOU ARE X  ·  BEAT THE CONSOLE", 640, 116, 22, "#eef2f7", 600, "center");
  const x0 = 430, y0 = 178, cell = 140;
  for (let i = 0; i < 9; i++) {
    const x = x0 + (i % 3) * cell, y = y0 + Math.floor(i / 3) * cell;
    rounded(ctx, x, y, 124, 124, 12, "#252e40", "rgba(255,255,255,.16)");
    if (miniBoard[i]) text(miniBoard[i], x + 62, y + 62, 70, miniBoard[i] === "X" ? "#ff6878" : "#62c7ff", 700, "center");
  }
  text("TAP A SQUARE TO MAKE YOUR MOVE", 640, 650, 16, "#a9b5c8", 500, "center");
  const winner = getWinner(miniBoard);
  if (winner) {
    rounded(ctx, 405, 610, 470, 52, 12, "#374a40");
    text(winner === "draw" ? "DRAW · TAP TO PLAY AGAIN" : winner === "X" ? "YOU WIN · TAP TO PLAY AGAIN" : "CONSOLE WINS · TAP TO PLAY AGAIN", 640, 636, 16, "#ffffff", 700, "center");
  }
}
function getWinner(state) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const line of lines) if (state[line[0]] && state[line[0]] === state[line[1]] && state[line[0]] === state[line[2]]) return state[line[0]];
  return state.every(Boolean) ? "draw" : null;
}
function resetXO() { miniBoard = Array(9).fill(""); }
function computerXO() {
  const open = miniBoard.map((v, i) => v ? -1 : i).filter(i => i >= 0);
  for (const mark of ["O", "X"]) for (const index of open) {
    const test = miniBoard.slice(); test[index] = mark;
    if (getWinner(test) === mark) { miniBoard[index] = "O"; return; }
  }
  const options = open.includes(4) ? [4] : open.filter(i => [0,2,6,8].includes(i));
  const pool = options.length ? options : open;
  if (pool.length) miniBoard[pool[Math.floor(Math.random() * pool.length)]] = "O";
}
function drawMemory() {
  drawMiniHeader("MEMORY MATCH");
  text("FIND ALL SIX PAIRS  ·  MOVES: " + miniMoves, 640, 118, 22, "#eef2f7", 600, "center");
  const icons = ["🍄","⭐","🍀","💎","🍒","👾"];
  for (let i = 0; i < 12; i++) {
    const x = 250 + (i % 4) * 200, y = 175 + Math.floor(i / 4) * 145;
    const open = miniMemoryOpen.includes(i) || miniMemoryFound.includes(i);
    rounded(ctx, x, y, 176, 120, 14, open ? "#38445a" : "#252e40", "rgba(255,255,255,.15)");
    text(open ? miniMemoryDeck[i] : "✳", x + 88, y + 61, 43, "#ffffff", 700, "center");
  }
  if (miniMemoryFound.length === 12) text("ALL PAIRS FOUND · TAP TO RESTART", 640, 650, 17, "#c7ff60", 700, "center");
  else text("TAP TWO CARDS TO FIND A MATCH", 640, 650, 16, "#a9b5c8", 500, "center");
}
function resetMemory() {
  const deck = ["🍄","⭐","🍀","💎","🍒","👾","🍄","⭐","🍀","💎","🍒","👾"];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  miniMemoryDeck = deck; miniMemoryOpen = []; miniMemoryFound = []; miniMoves = 0;
}
function drawReflex() {
  drawMiniHeader("JOY-CON REFLEX");
  text("WAIT FOR THE SIGNAL", 640, 155, 25, "#eef2f7", 700, "center");
  const color = reactionPhase === "ready" ? "#a5e86d" : "#fa5268";
  ctx.beginPath(); ctx.arc(640, 365, 118, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  text(reactionPhase === "ready" ? "TAP!" : reactionPhase === "waiting" ? "WAIT" : reactionPhase === "result" ? "AGAIN?" : "START", 640, 365, 43, "#10131b", 800, "center");
  text(reactionBest === null ? "BEST TIME  —" : "BEST TIME  " + reactionBest + " ms", 640, 545, 20, "#d3d9e3", 600, "center");
  text("TAP THE BIG CIRCLE WHEN IT TURNS GREEN", 640, 635, 15, "#a9b5c8", 500, "center");
}
function drawScreen() {
  if (screenMode === "off") drawOffScreen();
  else if (screenMode === "boot") drawBootScreen();
  else if (screenMode === "home") drawHome();
  else if (screenMode === "title") drawTitlePreview();
  else if (screenMode === "game") drawPlayableDemo();
  else if (screenMode === "mini" && miniType === "xo") drawXO();
  else if (screenMode === "mini" && miniType === "memory") drawMemory();
  else if (screenMode === "mini" && miniType === "reflex") drawReflex();
  screenTexture.needsUpdate = true;
}
function loadGame(name) {
  const found = titles.findIndex(game => game.title.toLowerCase() === name.toLowerCase() || name.toLowerCase().includes(game.title.toLowerCase()) || game.title.toLowerCase().includes(name.toLowerCase()));
  selectedTitle = found >= 0 ? found : 0;
  selectedLauncher = selectedTitle;
  gameScore = 0; gameTargetX = 640; gameTargetY = 340;
  screenMode = "title";
  drawScreen();
}
function openMiniGame(type) {
  miniType = ["xo", "memory", "reflex"].includes(type) ? type : "xo";
  screenMode = "mini";
  if (miniType === "xo") resetXO();
  if (miniType === "memory") resetMemory();
  if (miniType === "reflex") {
    clearTimeout(reactionTimer); reactionPhase = "idle"; reactionBest = null;
  }
  drawScreen();
}
function turnOn(gameName = null) {
  if (screenMode === "boot") { if (gameName) queuedTitle = gameName; return; }
  if (screenMode === "home" || screenMode === "title" || screenMode === "mini") {
    if (gameName) loadGame(gameName);
    return;
  }
  queuedTitle = gameName;
  screenMode = "boot";
  powerButton.disabled = true;
  powerButton.setAttribute("aria-pressed", "true");
  powerButtonText.textContent = "BOOTING...";
  systemStatus.textContent = "STARTING SYSTEM";
  statusLed.classList.add("is-on");
  drawScreen();
  setTimeout(() => {
    if (screenMode !== "boot") return;
    screenMode = "home";
    powerButton.disabled = false;
    powerButtonText.textContent = "POWER OFF";
    systemStatus.textContent = "SYSTEM ONLINE";
    drawScreen();
    if (queuedTitle) {
      const nextTitle = queuedTitle;
      queuedTitle = null;
      loadGame(nextTitle);
    }
  }, 1250);
}
function turnOff() {
  clearTimeout(reactionTimer);
  queuedTitle = null;
  screenMode = "off";
  powerButton.disabled = false;
  powerButton.setAttribute("aria-pressed", "false");
  powerButtonText.textContent = "POWER ON";
  systemStatus.textContent = "SYSTEM OFFLINE";
  statusLed.classList.remove("is-on");
  drawScreen();
}
function queueGame(name) { if (screenMode === "boot") queuedTitle = name; else loadGame(name); }
window.switchConsole = { turnOn, turnOff, loadGame, openMiniGame, queueGame, getState: () => screenMode };

function hitScreen(u, v) {
  if (!screenMesh || screenMode === "off" || screenMode === "boot") return;
  const x = THREE.MathUtils.clamp(u, 0, 1) * screenCanvas.width;
  const y = (1 - THREE.MathUtils.clamp(v, 0, 1)) * screenCanvas.height;
  if (screenMode === "home") {
    for (let i = 0; i < titles.length; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      const left = 52 + col * 397, top = 156 + row * 157;
      if (x >= left && x <= left + 368 && y >= top && y <= top + 136) { loadGame(titles[i].title); return; }
    }
    for (let i = 0; i < miniGames.length; i++) {
      const left = 52 + i * 397;
      if (x >= left && x <= left + 368 && y >= 520 && y <= 632) { openMiniGame(miniGames[i].id); return; }
    }
    return;
  }
  if (screenMode === "title") {
    if (x <= 220 && y <= 135) { screenMode = "home"; drawScreen(); return; }
    if (x >= 340 && x <= 940 && y >= 500 && y <= 600) {
      gameScore = 0; gameTargetX = 640; gameTargetY = 340; screenMode = "game"; drawScreen();
    }
    return;
  }
  if (screenMode === "game") {
    if (x <= 220 && y <= 135) { screenMode = "home"; drawScreen(); return; }
    const dx = x - gameTargetX, dy = y - gameTargetY;
    if (dx * dx + dy * dy <= 112 * 112) {
      gameScore++; gameTargetX = 150 + Math.random() * 980; gameTargetY = 235 + Math.random() * 300; drawScreen();
    }
    return;
  }
  if (screenMode === "mini") {
    if (x < 210 && y < 130) { screenMode = "home"; drawScreen(); return; }
    if (miniType === "xo") {
      const x0 = 430, y0 = 178, cell = 140;
      const col = Math.floor((x - x0) / cell), row = Math.floor((y - y0) / cell);
      const index = row * 3 + col;
      if (col >= 0 && col < 3 && row >= 0 && row < 3 && x >= x0 && y >= y0) {
        if (getWinner(miniBoard)) resetXO();
        else if (!miniBoard[index]) { miniBoard[index] = "X"; if (!getWinner(miniBoard)) computerXO(); }
        drawScreen();
      } else if (getWinner(miniBoard) && y > 590) { resetXO(); drawScreen(); }
    } else if (miniType === "memory") {
      const col = Math.floor((x - 250) / 200), row = Math.floor((y - 175) / 145);
      const index = row * 4 + col;
      if (col >= 0 && col < 4 && row >= 0 && row < 3 && x >= 250 && y >= 175) {
        if (miniMemoryFound.length === 12) resetMemory();
        else if (!miniMemoryOpen.includes(index) && !miniMemoryFound.includes(index) && miniMemoryOpen.length < 2) {
          miniMemoryOpen.push(index);
          if (miniMemoryOpen.length === 2) {
            miniMoves++; const [a, b] = miniMemoryOpen;
            if (miniMemoryDeck[a] === miniMemoryDeck[b]) miniMemoryFound.push(a, b);
            else setTimeout(() => { miniMemoryOpen = []; drawScreen(); }, 650);
          }
        }
        drawScreen();
      }
    } else if (miniType === "reflex") {
      if (reactionPhase === "idle" || reactionPhase === "result") {
        reactionPhase = "waiting"; drawScreen(); clearTimeout(reactionTimer);
        reactionTimer = setTimeout(() => { reactionPhase = "ready"; reactionStart = performance.now(); drawScreen(); }, 1400 + Math.random() * 2400);
      } else if (reactionPhase === "waiting") { clearTimeout(reactionTimer); reactionPhase = "result"; drawScreen(); }
      else if (reactionPhase === "ready") {
        const elapsed = Math.round(performance.now() - reactionStart);
        reactionBest = reactionBest === null ? elapsed : Math.min(reactionBest, elapsed);
        reactionPhase = "result"; drawScreen();
      }
    }
  }
}
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;
let dragging = false;
let lastPointer = null;
renderer.domElement.addEventListener("pointerdown", event => {
  pointerDown = { x: event.clientX, y: event.clientY, id: event.pointerId };
  lastPointer = { x: event.clientX, y: event.clientY };
  dragging = false;
  renderer.domElement.setPointerCapture?.(event.pointerId);
});
renderer.domElement.addEventListener("pointermove", event => {
  if (!pointerDown || pointerDown.id !== event.pointerId) return;
  const dx = event.clientX - lastPointer.x, dy = event.clientY - lastPointer.y;
  if (Math.abs(event.clientX - pointerDown.x) + Math.abs(event.clientY - pointerDown.y) > 5) dragging = true;
  if (dragging) {
    device.rotation.y += dx * 0.008;
    device.rotation.x = Math.max(-0.65, Math.min(0.65, device.rotation.x + dy * 0.006));
  }
  lastPointer = { x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener("pointerup", event => {
  if (!pointerDown || pointerDown.id !== event.pointerId) return;
  if (!dragging) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = screenMesh ? raycaster.intersectObject(screenMesh, false)[0] : null;
    if (hit?.uv) hitScreen(hit.uv.x, hit.uv.y);
  }
  pointerDown = null; lastPointer = null;
});
renderer.domElement.addEventListener("pointercancel", () => { pointerDown = null; lastPointer = null; dragging = false; });
renderer.domElement.addEventListener("wheel", event => {
  camera.position.z = THREE.MathUtils.clamp(camera.position.z + event.deltaY * 0.004, 7.8, 14.5);
}, { passive: true });

function resize() {
  const width = Math.max(stage.clientWidth, 1), height = Math.max(stage.clientHeight, 1);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.position.z = width < 600 ? 12.2 : 10.6;
  camera.updateProjectionMatrix();
}
const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(stage);
resize();

let lastTime = 0;
function animate(time) {
  requestAnimationFrame(animate);
  const dt = Math.min((time - lastTime) / 1000, 0.05); lastTime = time;
  if (!dragging && pointerDown === null && modelLoaded) device.rotation.y += dt * 0.075;
  renderer.render(scene, camera);
}
drawScreen();
requestAnimationFrame(animate);
setInterval(() => {
  if (screenMode === "home") drawScreen();
}, 30000);
