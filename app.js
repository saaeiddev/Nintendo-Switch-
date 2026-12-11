const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

$("#year").textContent = new Date().getFullYear();

const menuToggle = $("#menuToggle");
const nav = $(".main-nav");
menuToggle.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  menuToggle.setAttribute("aria-expanded", String(open));
});
$$(".main-nav a").forEach((link) => link.addEventListener("click", () => {
  nav.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
}));

// Console power sequence and home interface.
const powerButton = $("#powerButton");
const powerButtonText = $("#powerButtonText");
const powerOffButton = $("#powerOffButton");
const bootPanel = $("#bootPanel");
const bootScreen = $("#bootScreen");
const osScreen = $("#osScreen");
const bootProgress = $("#bootProgress");
const bootMessage = $("#bootMessage");
const systemStatus = $("#systemStatus");
const statusLed = $("#statusLed");
const osClock = $("#osClock");
let consoleState = "off";
let queuedGame = null;
let bootTimer = null;
let clockTimer = null;

function updateClock() {
  osClock.textContent = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date());
}

function powerOn() {
  if (consoleState === "booting") return;
  if (consoleState === "on") return;
  consoleState = "booting";
  powerButton.disabled = true;
  powerButton.setAttribute("aria-pressed", "true");
  powerButtonText.textContent = "BOOTING...";
  systemStatus.textContent = "INITIALIZING SYSTEM";
  statusLed.classList.add("is-on");
  bootPanel.hidden = false;
  bootScreen.hidden = false;
  osScreen.hidden = true;
  bootProgress.style.width = "0";
  bootMessage.textContent = "INITIALIZING SYSTEM...";
  window.clearTimeout(bootTimer);
  requestAnimationFrame(() => { bootProgress.style.width = "100%"; });
  bootTimer = window.setTimeout(() => {
    consoleState = "on";
    bootScreen.hidden = true;
    osScreen.hidden = false;
    powerButton.disabled = false;
    powerButtonText.textContent = "SYSTEM ONLINE";
    systemStatus.textContent = "SYSTEM ONLINE";
    updateClock();
    window.clearInterval(clockTimer);
    clockTimer = window.setInterval(updateClock, 30000);
    if (queuedGame) { const nextGame = queuedGame; queuedGame = null; selectGame(nextGame); }
    bootPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, 2250);
}
function powerOff() {
  window.clearTimeout(bootTimer);
  window.clearInterval(clockTimer);
  consoleState = "off";
  powerButton.disabled = false;
  powerButton.setAttribute("aria-pressed", "false");
  powerButtonText.textContent = "POWER ON";
  systemStatus.textContent = "SYSTEM OFFLINE";
  statusLed.classList.remove("is-on");
  bootPanel.hidden = true;
  bootProgress.style.width = "0";
  $$(".launcher-tile").forEach((tile) => tile.classList.remove("is-selected"));
  $("#osSelection").textContent = "SELECT A GAME TO LAUNCH";
}
powerButton.addEventListener("click", powerOn);
powerOffButton.addEventListener("click", powerOff);

function selectGame(name) {
  if (consoleState !== "on") {
    queuedGame = name;
    powerOn();
    return;
  }
  $$(".launcher-tile").forEach((tile) => tile.classList.toggle("is-selected", tile.dataset.launch === name));
  $("#osSelection").textContent = "READY TO PLAY: " + name.toUpperCase();
}
$$(".launcher-tile").forEach((tile) => tile.addEventListener("click", () => selectGame(tile.dataset.launch)));

$$(".game-card").forEach((card) => {
  card.addEventListener("click", () => {
    const title = card.dataset.game;
    $$(".game-card").forEach((item) => item.classList.toggle("is-selected", item === card));
    selectGame(title);
    if (consoleState === "on") $("#bootPanel").scrollIntoView({ behavior: "smooth", block: "center" });
    else $("#console").scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

// Pixel XO: player X against a lightweight computer opponent.
const winningLines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const tttCells = $$(".ttt-cell");
const tttStatus = $("#tttStatus");
let board = Array(9).fill("");
let tttLocked = false;

function getWinner(state) {
  for (const line of winningLines) {
    const a = line[0], b = line[1], c = line[2];
    if (state[a] && state[a] === state[b] && state[a] === state[c]) return { mark: state[a], line };
  }
  return state.every(Boolean) ? { mark: "draw", line: [] } : null;
}
function renderBoard(winningLine = []) {
  tttCells.forEach((cell, index) => {
    cell.textContent = board[index];
    cell.classList.toggle("is-x", board[index] === "X");
    cell.classList.toggle("is-o", board[index] === "O");
    cell.classList.toggle("is-win", winningLine.includes(index));
    cell.disabled = Boolean(board[index]) || tttLocked || Boolean(getWinner(board));
  });
}
function finishRound(result) {
  if (!result) return false;
  tttLocked = true;
  if (result.mark === "draw") tttStatus.textContent = "DRAW GAME · TRY AGAIN";
  else tttStatus.textContent = result.mark === "X" ? "YOU WIN · NICE MOVE!" : "SYSTEM WINS · AGAIN?";
  renderBoard(result.line);
  return true;
}
function computerMove() {
  if (getWinner(board)) return;
  const open = board.map((value, index) => value ? -1 : index).filter((index) => index >= 0);
  if (!open.length) return;
  // Win if possible, otherwise block the player's immediate win.
  let choice = null;
  for (const mark of ["O", "X"]) {
    for (const index of open) {
      const trial = board.slice();
      trial[index] = mark;
      const result = getWinner(trial);
      if (result && result.mark === mark) { choice = index; break; }
    }
    if (choice !== null) break;
  }
  if (choice === null && open.includes(4)) choice = 4;
  if (choice === null) {
    const corners = open.filter((index) => [0,2,6,8].includes(index));
    const pool = corners.length ? corners : open;
    choice = pool[Math.floor(Math.random() * pool.length)];
  }
  board[choice] = "O";
  if (!finishRound(getWinner(board))) {
    tttStatus.textContent = "YOUR TURN · X";
    tttLocked = false;
    renderBoard();
  }
}
function playerMove(index) {
  if (tttLocked || board[index] || getWinner(board)) return;
  board[index] = "X";
  if (finishRound(getWinner(board))) return;
  tttLocked = true;
  tttStatus.textContent = "SYSTEM THINKING...";
  renderBoard();
  window.setTimeout(computerMove, 420);
}
tttCells.forEach((cell) => cell.addEventListener("click", () => playerMove(Number(cell.dataset.cell))));
$("#tttReset").addEventListener("click", () => {
  board = Array(9).fill("");
  tttLocked = false;
  tttStatus.textContent = "YOUR TURN · X";
  renderBoard();
});
renderBoard();

// Memory match: twelve cards, six pairs.
const memoryIcons = ["🍄", "⭐", "🍀", "💎", "🍒", "👾"];
const memoryBoard = $("#memoryBoard");
let memoryDeck = [];
let memoryOpen = [];
let memoryFound = [];
let memoryMoves = 0;
let memoryBusy = false;
function shuffle(list) {
  const result = list.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function updateMemoryStats() {
  $("#memoryMoves").textContent = String(memoryMoves);
  $("#memoryPairs").textContent = memoryFound.length + " / 6";
}
function renderMemory() {
  memoryBoard.innerHTML = "";
  memoryDeck.forEach((symbol, index) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "memory-tile";
    tile.setAttribute("aria-label", memoryOpen.includes(index) || memoryFound.includes(index) ? "Revealed card " + symbol : "Hidden memory card");
    tile.textContent = memoryOpen.includes(index) || memoryFound.includes(index) ? symbol : "✳";
    if (memoryOpen.includes(index)) tile.classList.add("is-open");
    if (memoryFound.includes(index)) tile.classList.add("is-matched");
    tile.disabled = memoryFound.includes(index) || memoryBusy;
    tile.addEventListener("click", () => flipMemory(index));
    memoryBoard.appendChild(tile);
  });
}
function flipMemory(index) {
  if (memoryBusy || memoryOpen.includes(index) || memoryFound.includes(index)) return;
  memoryOpen.push(index);
  renderMemory();
  if (memoryOpen.length < 2) return;
  memoryMoves++;
  updateMemoryStats();
  const first = memoryOpen[0], second = memoryOpen[1];
  if (memoryDeck[first] === memoryDeck[second]) {
    memoryFound.push(first, second);
    memoryOpen = [];
    renderMemory();
    updateMemoryStats();
    if (memoryFound.length === 12) $("#memoryStatus").textContent = "PERFECT MATCH · " + memoryMoves + " MOVES";
    else $("#memoryStatus").textContent = "NICE MATCH!";
  } else {
    memoryBusy = true;
    $("#memoryStatus").textContent = "NOT A MATCH — KEEP GOING";
    window.setTimeout(() => {
      memoryOpen = [];
      memoryBusy = false;
      renderMemory();
    }, 750);
  }
}
function resetMemory() {
  memoryDeck = shuffle(memoryIcons.concat(memoryIcons));
  memoryOpen = [];
  memoryFound = [];
  memoryMoves = 0;
  memoryBusy = false;
  $("#memoryStatus").textContent = "FIND THE MATCHES";
  updateMemoryStats();
  renderMemory();
}
$("#memoryReset").addEventListener("click", resetMemory);
resetMemory();

// Reaction test: early clicks count as a false start.
const reactionButton = $("#reactionButton");
const reactionZone = $("#reactionZone");
const reactionState = $("#reactionState");
const reactionSymbol = $("#reactionSymbol");
const reactionStatus = $("#reactionStatus");
let reactionMode = "idle";
let reactionTimeout = null;
let reactionStartedAt = 0;
let bestReaction = null;
function resetReaction() {
  window.clearTimeout(reactionTimeout);
  reactionMode = "idle";
  reactionZone.className = "reaction-zone";
  reactionSymbol.textContent = "✳";
  reactionState.textContent = "READY?";
  reactionButton.innerHTML = "START TEST <span>↗</span>";
  reactionStatus.innerHTML = 'BEST TIME <b id="bestTime">' + (bestReaction === null ? "—" : bestReaction + " ms") + "</b>";
}
function startReaction() {
  window.clearTimeout(reactionTimeout);
  reactionMode = "waiting";
  reactionZone.className = "reaction-zone is-waiting";
  reactionSymbol.textContent = "✳";
  reactionState.textContent = "WAIT FOR GREEN...";
  reactionButton.innerHTML = "WAIT... <span>⌛</span>";
  reactionTimeout = window.setTimeout(() => {
    reactionMode = "ready";
    reactionStartedAt = performance.now();
    reactionZone.className = "reaction-zone is-ready";
    reactionSymbol.textContent = "!";
    reactionState.textContent = "TAP NOW!";
    reactionButton.innerHTML = "TAP NOW! <span>⚡</span>";
  }, 1600 + Math.random() * 2600);
}
reactionButton.addEventListener("click", () => {
  if (reactionMode === "idle" || reactionMode === "result") {
    startReaction();
  } else if (reactionMode === "waiting") {
    window.clearTimeout(reactionTimeout);
    reactionMode = "result";
    reactionZone.className = "reaction-zone";
    reactionSymbol.textContent = "×";
    reactionState.textContent = "TOO EARLY!";
    reactionButton.innerHTML = "TRY AGAIN <span>↻</span>";
  } else if (reactionMode === "ready") {
    const elapsed = Math.round(performance.now() - reactionStartedAt);
    bestReaction = bestReaction === null ? elapsed : Math.min(bestReaction, elapsed);
    reactionMode = "result";
    reactionZone.className = "reaction-zone is-ready";
    reactionSymbol.textContent = "✓";
    reactionState.textContent = elapsed + " MS";
    reactionButton.innerHTML = "PLAY AGAIN <span>↻</span>";
    reactionStatus.innerHTML = 'BEST TIME <b id="bestTime">' + bestReaction + " ms</b>";
  }
});

window.addEventListener("beforeunload", () => {
  window.clearTimeout(bootTimer);
  window.clearTimeout(reactionTimeout);
  window.clearInterval(clockTimer);
});