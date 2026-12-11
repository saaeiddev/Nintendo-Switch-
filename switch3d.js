import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";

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

function roundedPanel(width, height, radius, depth, material, bevel = 0.04) {
  const x = width / 2, y = height / 2;
  const r = Math.min(radius, x, y);
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSegments: 4,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 10
  });
  geometry.center();
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}
function addButton(parent, x, y, z, radius, material, depth = 0.065) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 28), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function addStick(parent, x, y, z) {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.205, 0.075, 32), new THREE.MeshStandardMaterial({ color: "#161820", roughness: 0.55, metalness: 0.22 }));
  base.rotation.x = Math.PI / 2;
  base.position.set(x, y, z);
  parent.add(base);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.145, 0.07, 32), new THREE.MeshStandardMaterial({ color: "#343943", roughness: 0.38, metalness: 0.12 }));
  cap.rotation.x = Math.PI / 2;
  cap.position.set(x, y, z + 0.065);
  parent.add(cap);
  const inset = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.008, 24), new THREE.MeshStandardMaterial({ color: "#20242c", roughness: 0.4 }));
  inset.rotation.x = Math.PI / 2;
  inset.position.set(x, y, z + 0.105);
  parent.add(inset);
}
function addDpad(parent, cx, cy, z, material) {
  const pieces = [
    [cx, cy + 0.16, 0.11, 0.15],
    [cx, cy - 0.16, 0.11, 0.15],
    [cx - 0.16, cy, 0.15, 0.11],
    [cx + 0.16, cy, 0.15, 0.11]
  ];
  for (const [x, y, w, h] of pieces) {
    const m = roundedPanel(w, h, 0.045, 0.055, material, 0.01);
    m.position.set(x, y, z);
    parent.add(m);
  }
}
function addTextBadge(parent, text, x, y, z) {
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 128;
  const c = canvas.getContext("2d");
  c.fillStyle = "#242833"; c.beginPath(); c.arc(64, 64, 56, 0, Math.PI * 2); c.fill();
  c.strokeStyle = "rgba(255,255,255,.2)"; c.lineWidth = 5; c.stroke();
  c.fillStyle = "#f4f4f6"; c.font = "bold 58px system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 64, 67);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: texture });
  const button = new THREE.Mesh(new THREE.CircleGeometry(0.105, 32), mat);
  button.position.set(x, y, z);
  parent.add(button);
}
const shellMat = new THREE.MeshStandardMaterial({ color: "#101219", roughness: 0.32, metalness: 0.38 });
const bezelMat = new THREE.MeshStandardMaterial({ color: "#050609", roughness: 0.2, metalness: 0.18 });
const blueMat = new THREE.MeshStandardMaterial({ color: "#159ee5", roughness: 0.28, metalness: 0.2 });
const redMat = new THREE.MeshStandardMaterial({ color: "#fa455b", roughness: 0.28, metalness: 0.2 });
const buttonMat = new THREE.MeshStandardMaterial({ color: "#252a32", roughness: 0.36, metalness: 0.2 });
const railMat = new THREE.MeshStandardMaterial({ color: "#b8c2ce", roughness: 0.25, metalness: 0.8 });

const centerBody = roundedPanel(5.95, 3.37, 0.22, 0.38, shellMat, 0.055);
device.add(centerBody);
const rearPanel = roundedPanel(5.68, 3.11, 0.16, 0.035, new THREE.MeshStandardMaterial({ color: "#20232a", roughness: 0.8 }), 0.025);
rearPanel.position.z = -0.205;
device.add(rearPanel);

const bezel = roundedPanel(5.47, 3.07, 0.14, 0.045, bezelMat, 0.025);
bezel.position.z = 0.205;
device.add(bezel);
const screenGeometry = new THREE.PlaneGeometry(5.12, 2.79);
const screenMaterial = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false });
const screenMesh = new THREE.Mesh(screenGeometry, screenMaterial);
screenMesh.position.z = 0.238;
device.add(screenMesh);

const leftRail = roundedPanel(0.79, 3.43, 0.14, 0.43, blueMat, 0.06);
leftRail.position.set(-3.34, 0, 0.0);
device.add(leftRail);
const rightRail = roundedPanel(0.79, 3.43, 0.14, 0.43, redMat, 0.06);
rightRail.position.set(3.34, 0, 0.0);
device.add(rightRail);

const railDetails = new THREE.MeshStandardMaterial({ color: "#dce6ee", roughness: 0.23, metalness: 0.82 });
for (const side of [-1, 1]) {
  const railX = side * 3.34;
  const pin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.93, 0.06), railMat);
  pin.position.set(railX - side * 0.34, 0, 0.245);
  device.add(pin);
  addStick(device, railX, 0.83, 0.275);
}
addDpad(device, -3.34, -0.38, 0.27, buttonMat);
addTextBadge(device, "A", 3.34, -0.53, 0.28);
addTextBadge(device, "B", 3.12, -0.30, 0.28);
addTextBadge(device, "X", 3.34, -0.08, 0.28);
addTextBadge(device, "Y", 3.56, -0.30, 0.28);

addButton(device, -2.52, -0.83, 0.26, 0.075, buttonMat, 0.04);
addButton(device, 2.52, -0.83, 0.26, 0.075, buttonMat, 0.04);
addButton(device, -2.65, 1.47, 0.25, 0.05, buttonMat, 0.035);
addButton(device, 2.65, 1.47, 0.25, 0.05, buttonMat, 0.035);
addButton(device, 0, 1.47, 0.25, 0.04, railDetails, 0.035);

// Front glass catches a soft, restrained highlight.
const glass = roundedPanel(5.39, 2.99, 0.12, 0.008, new THREE.MeshPhysicalMaterial({
  color: "#ffffff", transparent: true, opacity: 0.035, roughness: 0.13, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08
}), 0.005);
glass.position.z = 0.246;
device.add(glass);

// Fine speaker perforations on both sides of the screen.
const speakerMat = new THREE.MeshStandardMaterial({ color: "#020305", roughness: 0.85 });
for (const side of [-1, 1]) {
  for (let i = 0; i < 7; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), speakerMat);
    dot.position.set(side * 2.72, -1.12 + i * 0.075, 0.245);
    device.add(dot);
  }
}

// A subtle floating shadow below the device.
const shadow = new THREE.Mesh(new THREE.CircleGeometry(4.5, 64), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.22 }));
shadow.rotation.x = -Math.PI / 2;
shadow.scale.y = 0.38;
shadow.position.set(0, -2.15, -0.65);
scene.add(shadow);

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
  text("GAME PREVIEW", 52, 48, 16, "rgba(255,255,255,.8)", 700);
  text(game.icon, 640, 235, 116, "#ffffff", 700, "center");
  text(game.title, 640, 370, 43, "#ffffff", 700, "center");
  text(game.sub, 640, 415, 17, "rgba(255,255,255,.82)", 600, "center");
  rounded(ctx, 430, 515, 420, 75, 18, "rgba(0,0,0,.28)", "rgba(255,255,255,.35)");
  text("A  ·  BACK TO HOME MENU", 640, 553, 19, "#ffffff", 700, "center");
  text("FAN-MADE INTERACTIVE PREVIEW", 640, 650, 12, "rgba(255,255,255,.6)", 500, "center");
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
  else if (screenMode === "mini" && miniType === "xo") drawXO();
  else if (screenMode === "mini" && miniType === "memory") drawMemory();
  else if (screenMode === "mini" && miniType === "reflex") drawReflex();
  screenTexture.needsUpdate = true;
}
function loadGame(name) {
  const found = titles.findIndex(game => game.title.toLowerCase() === name.toLowerCase() || name.toLowerCase().includes(game.title.toLowerCase()) || game.title.toLowerCase().includes(name.toLowerCase()));
  selectedTitle = found >= 0 ? found : 0;
  selectedLauncher = selectedTitle;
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
  const x = u * screenCanvas.width;
  const y = (1 - v) * screenCanvas.height;
  if (screenMode === "off") return;
  if (screenMode === "boot") return;
  if (screenMode === "home") {
    if (y >= 150 && y <= 455) {
      const col = Math.max(0, Math.min(2, Math.floor((x - 52) / 397)));
      const row = y >= 313 ? 1 : 0;
      const index = row * 3 + col;
      if (x >= 52 && x <= 52 + 3 * 397) loadGame(titles[index].title);
    } else if (y >= 515 && y <= 650) {
      const index = Math.max(0, Math.min(2, Math.floor((x - 52) / 397)));
      openMiniGame(miniGames[index].id);
    }
  } else if (screenMode === "title") {
    if (y < 95 && x < 200 || y > 490) { screenMode = "home"; drawScreen(); }
  } else if (screenMode === "mini") {
    if (x < 210 && y < 130) { screenMode = "home"; drawScreen(); return; }
    if (miniType === "xo") {
      const x0 = 430, y0 = 178, cell = 140;
      const col = Math.floor((x - x0) / cell), row = Math.floor((y - y0) / cell);
      const index = row * 3 + col;
      if (col >= 0 && col < 3 && row >= 0 && row < 3 && x >= x0 && y >= y0) {
        if (getWinner(miniBoard)) resetXO();
        else if (!miniBoard[index]) {
          miniBoard[index] = "X";
          if (!getWinner(miniBoard)) computerXO();
        }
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
            miniMoves++;
            const [a, b] = miniMemoryOpen;
            if (miniMemoryDeck[a] === miniMemoryDeck[b]) miniMemoryFound.push(a, b);
            else {
              setTimeout(() => { miniMemoryOpen = []; drawScreen(); }, 650);
            }
          }
        }
        drawScreen();
      }
    } else if (miniType === "reflex") {
      if (reactionPhase === "idle" || reactionPhase === "result") {
        reactionPhase = "waiting"; drawScreen();
        clearTimeout(reactionTimer);
        reactionTimer = setTimeout(() => {
          reactionPhase = "ready"; reactionStart = performance.now(); drawScreen();
        }, 1400 + Math.random() * 2400);
      } else if (reactionPhase === "waiting") {
        clearTimeout(reactionTimer); reactionPhase = "result"; drawScreen();
      } else if (reactionPhase === "ready") {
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
    const hit = raycaster.intersectObject(screenMesh, false)[0];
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
  if (!dragging && pointerDown === null) device.rotation.y += dt * 0.075;
  renderer.render(scene, camera);
}
drawScreen();
requestAnimationFrame(animate);
setInterval(() => {
  if (screenMode === "home") drawScreen();
}, 30000);
