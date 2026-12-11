'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const levelText = document.getElementById('level');
const timerText = document.getElementById('timer');
const movesText = document.getElementById('moves');
const progressText = document.getElementById('progress');
const message = document.getElementById('message');
const soundButton = document.getElementById('soundBtn');
const pauseButton = document.getElementById('pauseBtn');
const nextButton = document.getElementById('nextBtn');
const levelSelect = document.getElementById('levelSelect');

const SAVE_KEY = 'myceliumAbacusProgressV2';
const levels = [
  { name: 'First Threads', targets: [4, 4, 4], initial: [[3, 2, 1], [2, 1], [1, 2]], time: 75, spores: [0], emp: false },
  { name: 'Spore Crossing', targets: [5, 6, 5, 6], initial: [[3, 2, 2], [3, 1], [3, 2, 1], [3, 2]], time: 90, spores: [0, 1], emp: true },
  { name: 'Branching Paths', targets: [6, 7, 6, 7], initial: [[3, 2, 2], [3, 2, 1], [3, 2, 1], [3, 2, 1, 1]], time: 105, spores: [1, 3], emp: true },
  { name: 'The Deep Network', targets: [7, 8, 7, 8, 7], initial: [[3, 3, 3], [3, 2, 1], [3, 3, 2], [3, 2, 2], [3, 2, 2]], time: 125, spores: [0, 2, 4], emp: true },
  { name: 'Heart of the Mycelium', targets: [8, 9, 8, 9, 8], initial: [[3, 3, 2], [3, 3, 2], [3, 3, 2], [3, 3, 2, 2], [3, 2, 2, 1]], time: 150, spores: [0, 2, 4], emp: true }
];

let level = 0;
let unlockedLevel = loadProgress();
let columns = [];
let selected = null;
let moves = 0;
let timeLeft = levels[0].time;
let gameOver = false;
let won = false;
let paused = false;
let soundOn = true;
let audioContext = null;
let empLockedColumn = -1;
let empUntil = 0;
let lastPulse = Date.now();
let sporeColumn = -1;
let lastSporeShift = Date.now();
let animationFrame = 0;

const beadRadius = 17;
const beadGap = 39;
const boardCenterX = canvas.width / 2;
const columnSpacing = 145;

function loadProgress() {
  try {
    const saved = Number(localStorage.getItem(SAVE_KEY) || 0);
    return Number.isInteger(saved) ? Math.max(0, Math.min(4, saved)) : 0;
  } catch (_) { return 0; }
}

function saveProgress() {
  try { localStorage.setItem(SAVE_KEY, String(unlockedLevel)); } catch (_) { /* storage optional */ }
}

function playTone(frequency = 440, duration = 0.09, type = 'sine') {
  if (!soundOn) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.07, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (_) { /* audio is optional */ }
}

function setMessage(text) { message.textContent = text; }
function total(column) { return column.beads.reduce((sum, bead) => sum + bead.value, 0); }

function updateLevelSelect() {
  levelSelect.innerHTML = '';
  levels.forEach((item, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = `Level ${index + 1}: ${item.name}${index < unlockedLevel ? ' ✓' : ''}`;
    option.disabled = index > unlockedLevel;
    levelSelect.appendChild(option);
  });
  levelSelect.value = String(level);
  progressText.textContent = `Unlocked: ${unlockedLevel + 1} / ${levels.length}`;
}

function updateHUD() {
  levelText.textContent = `Level: ${level + 1} / ${levels.length}`;
  timerText.textContent = `Time: ${timeLeft}s`;
  movesText.textContent = `Moves: ${moves}`;
  nextButton.disabled = !won || level >= levels.length - 1;
  pauseButton.disabled = gameOver;
  pauseButton.textContent = paused ? '▶ Resume' : 'Ⅱ Pause';
  pauseButton.setAttribute('aria-pressed', String(paused));
  updateLevelSelect();
}

function loadLevel() {
  const data = levels[level];
  columns = data.initial.map((values, index) => ({
    target: data.targets[index],
    beads: values.map(value => ({ value })),
    x: boardCenterX + (index - (data.targets.length - 1) / 2) * columnSpacing
  }));
  selected = null;
  moves = 0;
  timeLeft = data.time;
  gameOver = false;
  won = false;
  paused = false;
  empLockedColumn = -1;
  empUntil = 0;
  lastPulse = Date.now();
  sporeColumn = data.spores.length ? data.spores[0] : -1;
  lastSporeShift = Date.now();
  updateHUD();
  setMessage(`${data.name}: balance every column to its target sum.`);
  draw();
}

function drawBackground() {
  ctx.fillStyle = '#10251c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#345c3d';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 125, 0);
    ctx.bezierCurveTo(i * 100 + 30, 120, i * 130 - 40, 300, i * 100, 500);
    ctx.stroke();
  }
  for (let i = 0; i < 42; i++) {
    const x = (i * 137) % 850;
    const y = (i * 79) % 500;
    ctx.fillStyle = '#769e55';
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c4ed92';
  ctx.font = 'bold 23px Arial';
  ctx.fillText('FUNGAL LEDGER', 425, 38);
  ctx.font = '14px Arial';
  ctx.fillStyle = '#a8c7a0';
  ctx.fillText(levels[level].name, 425, 62);

  columns.forEach((column, index) => {
    const x = column.x;
    const empLocked = index === empLockedColumn && Date.now() < empUntil;
    const sporeHazard = index === sporeColumn && levels[level].spores.length > 0;
    ctx.strokeStyle = empLocked ? '#d47d58' : sporeHazard ? '#d9a36c' : '#7baf67';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, 115);
    ctx.lineTo(x, 420);
    ctx.stroke();

    ctx.fillStyle = '#e6f5d8';
    ctx.font = 'bold 15px Arial';
    ctx.fillText(`COLUMN ${index + 1}`, x, 94);
    ctx.fillStyle = '#c4ed92';
    ctx.font = 'bold 17px Arial';
    ctx.fillText(`Target: ${column.target}`, x, 455);

    const current = total(column);
    ctx.fillStyle = current === column.target ? '#9fe08b' : '#f0c477';
    ctx.font = 'bold 15px Arial';
    ctx.fillText(`Sum: ${current}`, x, 480);

    column.beads.forEach((bead, beadIndex) => {
      const y = 395 - beadIndex * beadGap;
      const isSelected = selected && selected.column === index && selected.bead === beadIndex;
      ctx.beginPath();
      ctx.arc(x, y, beadRadius, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#fff1a8' : bead.value === 3 ? '#b5df82' : bead.value === 2 ? '#9bcf79' : '#80b96e';
      ctx.fill();
      ctx.lineWidth = isSelected ? 4 : 2;
      ctx.strokeStyle = isSelected ? '#ffffff' : '#527c45';
      ctx.stroke();
      ctx.fillStyle = '#17321f';
      ctx.font = 'bold 15px Arial';
      ctx.fillText(bead.value, x, y + 5);
    });

    if (empLocked) {
      ctx.fillStyle = '#ffb18e';
      ctx.font = 'bold 11px Arial';
      ctx.fillText('EMP LOCK', x, 125);
    } else if (sporeHazard) {
      ctx.fillStyle = '#ffd29c';
      ctx.font = 'bold 11px Arial';
      ctx.fillText('SPORE', x, 125);
      ctx.beginPath();
      ctx.arc(x + 36, 145, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#d98c72';
      ctx.fill();
    }
  });

  if (paused || gameOver) {
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = paused ? '#fff1a8' : won ? '#c4ed92' : '#ffb18e';
    ctx.font = 'bold 32px Arial';
    ctx.fillText(paused ? 'PAUSED' : won ? 'LEDGER BALANCED!' : 'LEDGER LOCKED!', 425, 225);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px Arial';
    ctx.fillText(paused ? 'Press Resume when you are ready.' : won ? 'Excellent network balancing!' : 'Time is up. Restart and try again.', 425, 265);
  }
}

function canvasPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * canvas.width / rect.width,
           y: (event.clientY - rect.top) * canvas.height / rect.height };
}

function handleCanvasClick(event) {
  if (gameOver || paused) return;
  const pos = canvasPosition(event);
  const clickedColumn = columns.findIndex(column => Math.abs(pos.x - column.x) < 58);
  if (clickedColumn === -1) return;
  const column = columns[clickedColumn];

  if (!selected) {
    if (!column.beads.length) {
      setMessage('This column has no bead to select.');
      return;
    }
    const beadIndex = Math.round((395 - pos.y) / beadGap);
    const safeIndex = Math.max(0, Math.min(column.beads.length - 1, beadIndex));
    selected = { column: clickedColumn, bead: safeIndex };
    setMessage(`Selected bead ${column.beads[safeIndex].value}. Choose a destination column.`);
    playTone(520);
    draw();
    return;
  }

  if (selected.column === clickedColumn) {
    const beadIndex = Math.round((395 - pos.y) / beadGap);
    if (beadIndex >= 0 && beadIndex < column.beads.length) {
      selected.bead = beadIndex;
      setMessage(`Selected bead ${column.beads[beadIndex].value}. Choose another column.`);
    } else {
      selected = null;
      setMessage('Selection cancelled.');
    }
    draw();
    return;
  }
  moveSelected(clickedColumn);
}

function moveSelected(destinationIndex) {
  if (!selected || gameOver || paused) return;
  if (destinationIndex === empLockedColumn && Date.now() < empUntil) {
    setMessage('That column is temporarily locked by the EMP pulse!');
    playTone(160, 0.15, 'square');
    return;
  }

  const source = columns[selected.column];
  const destination = columns[destinationIndex];
  const bead = source.beads[selected.bead];
  if (!bead) { selected = null; draw(); return; }

  const sporeBlocked = destinationIndex === sporeColumn && levels[level].spores.length > 0;
  const wouldOverload = levels[level].spores.includes(destinationIndex) &&
    total(destination) + bead.value > destination.target;
  if (sporeBlocked || wouldOverload) {
    selected = null;
    setMessage(sporeBlocked
      ? 'Spore dead-end! Wait for the spore cloud to drift to another column.'
      : 'Spore dead-end! That move would overload this column.');
    playTone(130, 0.2, 'sawtooth');
    draw();
    return;
  }

  source.beads.splice(selected.bead, 1);
  destination.beads.push(bead);
  selected = null;
  moves++;
  updateHUD();
  setMessage(`Bead moved to column ${destinationIndex + 1}. Keep balancing!`);
  playTone(660);
  checkWin();
  draw();
}

function checkWin() {
  if (columns.every(column => total(column) === column.target)) {
    won = true;
    gameOver = true;
    if (level < levels.length - 1 && unlockedLevel < level + 1) {
      unlockedLevel = level + 1;
      saveProgress();
    }
    setMessage(level === levels.length - 1
      ? 'You balanced the Heart of the Mycelium! All five levels complete.'
      : 'Success! Level balanced. The next level is unlocked.');
    playTone(880, 0.25);
    updateHUD();
    draw();
  }
}

function tick() {
  if (gameOver || paused) return;
  const now = Date.now();
  timeLeft = Math.max(0, timeLeft - 1);
  if (timeLeft === 0) {
    gameOver = true;
    selected = null;
    setMessage('The ledger locked! Press Restart to try again.');
  }

  if (levels[level].spores.length > 1 && now - lastSporeShift >= 7000) {
    const currentIndex = levels[level].spores.indexOf(sporeColumn);
    sporeColumn = levels[level].spores[(currentIndex + 1) % levels[level].spores.length];
    lastSporeShift = now;
    setMessage(`Spore cloud drifted to column ${sporeColumn + 1}.`);
  }

  if (levels[level].emp && now - lastPulse >= 12000) {
    empLockedColumn = Math.floor(Math.random() * columns.length);
    empUntil = now + 2500;
    lastPulse = now;
    setMessage(`EMP pulse! Column ${empLockedColumn + 1} is locked briefly.`);
    playTone(110, 0.35, 'sawtooth');
  }
  if (now >= empUntil) empLockedColumn = -1;
  updateHUD();
  draw();
}

function restart() { loadLevel(); }

function nextLevel() {
  if (!won || level >= levels.length - 1) return;
  level++;
  loadLevel();
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  selected = null;
  setMessage(paused ? 'Game paused.' : 'Back to the network. Keep balancing!');
  updateHUD();
  draw();
}

canvas.addEventListener('click', handleCanvasClick);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    selected = null;
    setMessage('Selection cancelled.');
    draw();
    return;
  }
  if (!selected || gameOver || paused) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    const destination = selected.column + (event.key === 'ArrowLeft' ? -1 : 1);
    if (destination >= 0 && destination < columns.length) moveSelected(destination);
  }
});
document.getElementById('restartBtn').addEventListener('click', restart);
nextButton.addEventListener('click', nextLevel);
pauseButton.addEventListener('click', togglePause);
levelSelect.addEventListener('change', () => {
  const requested = Number(levelSelect.value);
  if (requested <= unlockedLevel && requested >= 0 && requested < levels.length) {
    level = requested;
    loadLevel();
  }
});
soundButton.addEventListener('click', () => {
  soundOn = !soundOn;
  soundButton.textContent = `Sound: ${soundOn ? 'On' : 'Off'}`;
  soundButton.setAttribute('aria-pressed', String(soundOn));
  if (soundOn) playTone(660);
});

loadLevel();
setInterval(tick, 1000);
