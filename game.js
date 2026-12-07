const board = document.querySelector(".game-board");
const playButton = document.querySelector("#play-button");
const playLabel = document.querySelector("#play-label");
const gameMessage = document.querySelector("#game-message");
const directionLabel = document.querySelector("#direction-label");
const gustButtons = [...document.querySelectorAll(".gust-button")];
const leverControls = [...document.querySelectorAll(".lever-control")];
const leverButtons = [...document.querySelectorAll("[data-rotor-adjust]")];
const seed = document.querySelector(".amber-seed");
const rotors = [...document.querySelectorAll(".rotor")];
const objectiveStatus = document.querySelector("#objective-status");
const objectiveStatusIcon = document.querySelector("#objective-status-icon");
const objectiveLabel = document.querySelector("#objective-label");
const objectiveText = document.querySelector("#objective-text");
const syncInstruction = document.querySelector("#sync-instruction");
const syncMeter = document.querySelector("#sync-meter");
const syncProgress = document.querySelector("#sync-progress");
const levelSwitch = document.querySelector("#level-switch");
const chamberNumber = document.querySelector("#chamber-number");
const cavernLabel = document.querySelector("#cavern-label");
const eastTowerLabel = document.querySelector("#east-tower-label");
const eastGaugeLabel = document.querySelector("#east-gauge-label");
const directionTitle = document.querySelector("#direction-title");
const messageIcon = document.querySelector(".message-icon");
const waterCanvas = document.querySelector("#water-canvas");
const waterContext = waterCanvas.getContext("2d");
const waterTimer = document.querySelector("#water-timer");
const waterCountdown = document.querySelector("#water-countdown");
const waterLevelLabel = document.querySelector("#water-level-label");
const maxWindSpeed = 18;
const synchronizationDuration = 3000;
const waterRiseInterval = 10000;
const maxWaterLevel = 6;
const resinJamDuration = 3000;
const resinDropIntervalMin = 2600;
const resinDropIntervalRange = 1600;

let isPlaying = false;
let levelTwoUnlocked = false;
let gustCount = 0;
let seedX = 720;
let seedY = 418;
let velocityX = 0;
let velocityY = 0;
let lastFrame = 0;
let animationFrame = 0;
let draggedRotor = null;
let dragPointerId = null;
let synchronizationStartedAt = null;
let synchronizationFrame = 0;
let levelOneRotorAngles = { west: 0, east: 45 };
let waterLevel = 0;
let displayedWaterLevel = 0;
let waterNextRiseAt = null;
let waterRemainingMs = waterRiseInterval;
let waterAnimationFrame = 0;
let lastWaterFrame = 0;
let waterCanvasWidth = 0;
let waterCanvasHeight = 0;
let resinNextDropAt = null;
const resinDroplets = [];
const resinImpacts = [];

if (!waterContext) throw new Error("Canvas 2D context is unavailable.");

function resizeWaterCanvas() {
  const bounds = board.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  waterCanvasWidth = bounds.width;
  waterCanvasHeight = bounds.height;
  waterCanvas.width = Math.max(1, Math.round(bounds.width * pixelRatio));
  waterCanvas.height = Math.max(1, Math.round(bounds.height * pixelRatio));
  waterContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  updateLeverStates();
}

function drawWater(timestamp) {
  waterContext.clearRect(0, 0, waterCanvasWidth, waterCanvasHeight);
  if (displayedWaterLevel <= 0.005) return;

  const levelHeight = Math.min(waterCanvasHeight * displayedWaterLevel * 0.075, waterCanvasHeight * 0.45);
  const surfaceY = waterCanvasHeight - levelHeight;
  const phase = timestamp * 0.0015;
  const amplitude = 2.5 + Math.min(displayedWaterLevel, maxWaterLevel) * 0.8;
  const waveY = (x, offset) => surfaceY
    + Math.sin(x * 0.014 + phase + offset) * amplitude
    + Math.sin(x * 0.006 - phase * 1.1) * amplitude * 0.45;

  waterContext.beginPath();
  waterContext.moveTo(0, waveY(0, 0));
  for (let x = 12; x <= waterCanvasWidth; x += 12) {
    waterContext.lineTo(x, waveY(x, 0));
  }
  waterContext.lineTo(waterCanvasWidth, waterCanvasHeight);
  waterContext.lineTo(0, waterCanvasHeight);
  waterContext.closePath();

  const waterGradient = waterContext.createLinearGradient(0, surfaceY, 0, waterCanvasHeight);
  waterGradient.addColorStop(0, "rgba(102, 182, 183, 0.68)");
  waterGradient.addColorStop(0.18, "rgba(50, 125, 150, 0.82)");
  waterGradient.addColorStop(1, "rgba(21, 54, 75, 0.94)");
  waterContext.fillStyle = waterGradient;
  waterContext.fill();

  waterContext.beginPath();
  waterContext.moveTo(0, waveY(0, 0.65));
  for (let x = 12; x <= waterCanvasWidth; x += 12) {
    waterContext.lineTo(x, waveY(x, 0.65));
  }
  waterContext.strokeStyle = "rgba(208, 235, 219, 0.42)";
  waterContext.lineWidth = 2;
  waterContext.stroke();

  waterContext.beginPath();
  waterContext.moveTo(0, waveY(0, 1.8) + 10);
  for (let x = 12; x <= waterCanvasWidth; x += 12) {
    waterContext.lineTo(x, waveY(x, 1.8) + 10);
  }
  waterContext.strokeStyle = "rgba(193, 224, 214, 0.16)";
  waterContext.lineWidth = 1;
  waterContext.stroke();
}

function drawResin(timestamp) {
  resinDroplets.forEach((drop) => {
    const radius = drop.radius;
    const resinGradient = waterContext.createRadialGradient(
      drop.x - radius * 0.25,
      drop.y - radius * 0.65,
      radius * 0.1,
      drop.x,
      drop.y,
      radius * 1.8,
    );
    resinGradient.addColorStop(0, "#fff0b5");
    resinGradient.addColorStop(0.35, "#f5bd4e");
    resinGradient.addColorStop(1, "#b75e24");

    waterContext.save();
    waterContext.shadowColor = "#f4a837";
    waterContext.shadowBlur = 12;
    waterContext.beginPath();
    waterContext.moveTo(drop.x, drop.y - radius * 1.8);
    waterContext.bezierCurveTo(
      drop.x + radius * 0.55, drop.y - radius * 0.4,
      drop.x + radius * 1.25, drop.y + radius * 0.25,
      drop.x, drop.y + radius,
    );
    waterContext.bezierCurveTo(
      drop.x - radius * 1.25, drop.y + radius * 0.25,
      drop.x - radius * 0.55, drop.y - radius * 0.4,
      drop.x, drop.y - radius * 1.8,
    );
    waterContext.fillStyle = resinGradient;
    waterContext.fill();
    waterContext.restore();
  });

  for (let index = resinImpacts.length - 1; index >= 0; index -= 1) {
    const impact = resinImpacts[index];
    const progress = (timestamp - impact.startedAt) / 420;
    if (progress >= 1) {
      resinImpacts.splice(index, 1);
      continue;
    }

    waterContext.save();
    waterContext.globalAlpha = 1 - progress;
    waterContext.strokeStyle = "#ffd77a";
    waterContext.lineWidth = 2;
    waterContext.beginPath();
    waterContext.arc(impact.x, impact.y, 4 + progress * 18, 0, Math.PI * 2);
    waterContext.stroke();
    waterContext.fillStyle = "#efa83b";
    for (let particle = 0; particle < 5; particle += 1) {
      const angle = particle * Math.PI * 2 / 5;
      const distance = 4 + progress * 15;
      waterContext.beginPath();
      waterContext.arc(
        impact.x + Math.cos(angle) * distance,
        impact.y + Math.sin(angle) * distance,
        2 * (1 - progress),
        0,
        Math.PI * 2,
      );
      waterContext.fill();
    }
    waterContext.restore();
  }
}

function spawnResinDroplet() {
  const rotor = rotors[Math.floor(Math.random() * rotors.length)];
  const boardBounds = board.getBoundingClientRect();
  const rotorBounds = rotor.getBoundingClientRect();
  const spread = Math.max(4, rotorBounds.width * 0.3);

  resinDroplets.push({
    x: rotorBounds.left - boardBounds.left + rotorBounds.width / 2 + (Math.random() - 0.5) * spread,
    y: -8,
    radius: 4 + Math.random() * 2,
    speed: 165 + Math.random() * 55,
  });
}

function updateResinDroplets(timestamp, delta) {
  if (resinNextDropAt !== null && timestamp >= resinNextDropAt) {
    spawnResinDroplet();
    resinNextDropAt = timestamp + resinDropIntervalMin + Math.random() * resinDropIntervalRange;
  }

  const boardBounds = board.getBoundingClientRect();
  const rotorBounds = rotors.map((rotor) => {
    const bounds = rotor.getBoundingClientRect();
    return {
      rotor,
      left: bounds.left - boardBounds.left,
      right: bounds.right - boardBounds.left,
      top: bounds.top - boardBounds.top,
      bottom: bounds.bottom - boardBounds.top,
    };
  });

  for (let index = resinDroplets.length - 1; index >= 0; index -= 1) {
    const drop = resinDroplets[index];
    drop.y += drop.speed * delta;
    const hit = rotorBounds.find(({ rotor, left, right, top, bottom }) => (
      drop.x + drop.radius >= left
      && drop.x - drop.radius <= right
      && drop.y + drop.radius >= top
      && drop.y - drop.radius <= bottom
    ));

    if (hit) {
      jamRotor(hit.rotor, timestamp);
      resinImpacts.push({ x: drop.x, y: drop.y, startedAt: timestamp });
      resinDroplets.splice(index, 1);
    } else if (drop.y - drop.radius > waterCanvasHeight) {
      resinDroplets.splice(index, 1);
    }
  }
}

function updateRotorJams(timestamp) {
  rotors.forEach((rotor) => {
    if (
      rotor.classList.contains("is-jammed")
      && Number(rotor.dataset.jammedUntil) <= timestamp
    ) {
      clearRotorJam(rotor, true);
    }
  });
}

function updateLeverButtons(rotor) {
  const lever = leverControls.find((control) => control.dataset.leverControl === rotor.dataset.rotor);
  const jammed = rotor.classList.contains("is-jammed");
  lever.classList.toggle("is-jammed", jammed);
  lever.querySelector(".lever-jam-state").hidden = !jammed;
  const disabled = jammed || lever.classList.contains("is-submerged");
  lever.querySelectorAll("button").forEach((button) => { button.disabled = disabled; });
}

function jamRotor(rotor, timestamp) {
  if (rotor.classList.contains("is-jammed")) return;

  if (draggedRotor === rotor) {
    if (rotor.hasPointerCapture(dragPointerId)) rotor.releasePointerCapture(dragPointerId);
    draggedRotor = null;
    dragPointerId = null;
  }

  rotor.classList.add("is-jammed");
  rotor.dataset.jammedUntil = String(timestamp + resinJamDuration);
  rotor.setAttribute("aria-disabled", "true");
  rotor.setAttribute(
    "aria-valuetext",
    `${rotor.getAttribute("aria-valuenow")} degrees, jammed by amber resin`,
  );
  updateLeverButtons(rotor);
  gameMessage.textContent = `${rotor.dataset.rotor.toUpperCase()} rotor jammed by amber resin for 3 seconds.`;
}

function clearRotorJam(rotor, announce) {
  rotor.classList.remove("is-jammed");
  delete rotor.dataset.jammedUntil;
  rotor.setAttribute("aria-disabled", "false");
  rotor.setAttribute("aria-valuetext", `${rotor.getAttribute("aria-valuenow")} degrees`);
  updateLeverButtons(rotor);
  if (announce) gameMessage.textContent = `${rotor.dataset.rotor.toUpperCase()} rotor freed from amber resin.`;
}

function clearResinHazards() {
  resinDroplets.length = 0;
  resinImpacts.length = 0;
  resinNextDropAt = null;
  rotors.forEach((rotor) => {
    if (rotor.classList.contains("is-jammed")) clearRotorJam(rotor, false);
  });
}

function updateWater(timestamp) {
  waterAnimationFrame = 0;
  if (!board.classList.contains("is-level-two")) return;

  while (waterNextRiseAt !== null && timestamp >= waterNextRiseAt && waterLevel < maxWaterLevel) {
    waterLevel += 1;
    waterRemainingMs = waterRiseInterval;
    waterNextRiseAt += waterRiseInterval;
    if (waterLevel === maxWaterLevel) {
      waterNextRiseAt = null;
      waterRemainingMs = 0;
    }
  }

  if (waterNextRiseAt === null) {
    waterCountdown.textContent = "MAX";
    waterLevelLabel.textContent = `MAX LEVEL / ${maxWaterLevel}`;
  } else {
    const secondsLeft = Math.ceil(Math.max(0, waterNextRiseAt - timestamp) / 1000);
    waterCountdown.textContent = `${String(secondsLeft).padStart(2, "0")}s`;
    waterLevelLabel.textContent = `LEVEL ${waterLevel} / ${maxWaterLevel}`;
  }

  const delta = Math.min((timestamp - (lastWaterFrame || timestamp)) / 1000, 0.05);
  lastWaterFrame = timestamp;
  displayedWaterLevel += (waterLevel - displayedWaterLevel) * (1 - Math.exp(-4 * delta));
  if (Math.abs(waterLevel - displayedWaterLevel) < 0.005) displayedWaterLevel = waterLevel;

  updateLeverStates();
  updateRotorJams(timestamp);
  updateResinDroplets(timestamp, delta);
  drawWater(timestamp);
  drawResin(timestamp);
  waterAnimationFrame = requestAnimationFrame(updateWater);
}

function updateLeverStates() {
  if (!board.classList.contains("is-level-two")) return;

  const boardTop = board.getBoundingClientRect().top;
  const waterHeight = Math.min(waterCanvasHeight * displayedWaterLevel * 0.075, waterCanvasHeight * 0.45);
  const waterSurfaceY = waterCanvasHeight - waterHeight;

  leverControls.forEach((lever) => {
    const bounds = lever.getBoundingClientRect();
    const leverCenterY = bounds.top + bounds.height / 2 - boardTop;
    const submerged = displayedWaterLevel > 0 && waterSurfaceY <= leverCenterY;
    const wasSubmerged = lever.classList.contains("is-submerged");
    if (submerged !== wasSubmerged) {
      lever.classList.toggle("is-submerged", submerged);
      lever.querySelector(".lever-state").textContent = submerged ? "SUBMERGED" : "DRY";
    }
    const rotor = rotors.find((candidate) => candidate.dataset.rotor === lever.dataset.leverControl);
    updateLeverButtons(rotor);
  });
}

function startWaterChallenge() {
  waterTimer.hidden = false;
  if (waterLevel < maxWaterLevel && waterNextRiseAt === null) {
    waterNextRiseAt = performance.now() + waterRemainingMs;
  }
  if (resinNextDropAt === null) resinNextDropAt = performance.now() + 1200;
  lastWaterFrame = 0;
  updateLeverStates();
  if (!waterAnimationFrame) waterAnimationFrame = requestAnimationFrame(updateWater);
}

function pauseWaterChallenge() {
  if (waterAnimationFrame) cancelAnimationFrame(waterAnimationFrame);
  waterAnimationFrame = 0;
  lastWaterFrame = 0;
  if (waterNextRiseAt !== null) {
    waterRemainingMs = Math.max(0, waterNextRiseAt - performance.now());
    waterNextRiseAt = null;
  }
  clearResinHazards();
  waterContext.clearRect(0, 0, waterCanvasWidth, waterCanvasHeight);
  waterTimer.hidden = true;
}

function calculateWindSpeed(angle) {
  const alignment = Math.abs(Math.cos(angle * Math.PI / 180));
  return Number((maxWindSpeed * alignment).toFixed(1));
}

function windSpeedsMatch() {
  const westRotor = document.querySelector(".rotor-west");
  const eastRotor = document.querySelector(".rotor-east");
  const westSpeed = calculateWindSpeed(Number(westRotor.getAttribute("aria-valuenow")));
  const eastSpeed = calculateWindSpeed(Number(eastRotor.getAttribute("aria-valuenow")));
  return westSpeed === eastSpeed;
}

function resetSynchronization() {
  if (synchronizationFrame) cancelAnimationFrame(synchronizationFrame);
  synchronizationFrame = 0;
  synchronizationStartedAt = null;
  syncMeter.hidden = true;
  syncMeter.setAttribute("aria-valuenow", "0");
  syncProgress.style.transform = "scaleX(0)";
  objectiveStatus.dataset.state = "active";
  objectiveStatusIcon.textContent = "↔";
  objectiveText.textContent = "Match both wind speeds";
  syncInstruction.textContent = "Keep both gauges matched for 3 seconds.";
}

function completeLevelOne() {
  if (levelTwoUnlocked) return;

  levelTwoUnlocked = true;
  synchronizationStartedAt = null;
  synchronizationFrame = 0;
  syncProgress.style.transform = "scaleX(1)";
  syncMeter.setAttribute("aria-valuenow", "100");
  objectiveStatus.dataset.state = "success";
  objectiveStatusIcon.textContent = "✓";
  objectiveText.textContent = "LEVEL 1 COMPLETE";
  syncInstruction.textContent = "Ancient amber mechanism activated.";
  levelSwitch.hidden = false;
  levelSwitch.textContent = "ENTER LEVEL 2";
  board.classList.add("is-victory");
  gameMessage.classList.add("is-victory");
  messageIcon.textContent = "✓";
  gameMessage.textContent = "The amber mechanism awakens. Level 2 unlocked.";
}

function switchLevel() {
  if (!levelTwoUnlocked) return;

  const enteringLevelTwo = !board.classList.contains("is-level-two");
  if (enteringLevelTwo) {
    levelOneRotorAngles = {
      west: Number(document.querySelector(".rotor-west").getAttribute("aria-valuenow")),
      east: Number(document.querySelector(".rotor-east").getAttribute("aria-valuenow")),
    };
    board.classList.add("is-level-two");
    startWaterChallenge();
    objectiveLabel.textContent = "LEVEL 2 / RISING WATER";
    objectiveText.textContent = "Three-node anemometer";
    syncInstruction.textContent = "Each rotor adjusts its connected tower.";
    syncMeter.hidden = true;
    levelSwitch.textContent = "RETURN TO LEVEL 1";
    chamberNumber.textContent = "02";
    cavernLabel.textContent = "CAVERN 02";
    eastTowerLabel.textContent = "EAST / C";
    eastGaugeLabel.textContent = "WIND / C";
    directionTitle.textContent = "NETWORK STATUS";
    directionLabel.textContent = "THREE NODES";
    objectiveStatus.dataset.state = "active";
    objectiveStatusIcon.textContent = "↔";
    gameMessage.classList.remove("is-victory");
    messageIcon.textContent = "✦";
    gameMessage.textContent = "Adjust each rotor to tune its connected wind gauge.";
    if (isPlaying) {
      isPlaying = false;
      board.classList.remove("is-playing");
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      lastFrame = 0;
      playLabel.textContent = "BEGIN EXPERIMENT";
    }
    return;
  }

  pauseWaterChallenge();
  board.classList.remove("is-level-two");
  setRotorAngle(document.querySelector(".rotor-west"), levelOneRotorAngles.west);
  setRotorAngle(document.querySelector(".rotor-east"), levelOneRotorAngles.east);
  objectiveLabel.textContent = "LEVEL 1 / OBJECTIVE";
  objectiveStatus.dataset.state = "success";
  objectiveStatusIcon.textContent = "✓";
  objectiveText.textContent = "LEVEL 1 COMPLETE";
  syncInstruction.textContent = "Ancient amber mechanism activated.";
  syncMeter.hidden = false;
  syncProgress.style.transform = "scaleX(1)";
  syncMeter.setAttribute("aria-valuenow", "100");
  levelSwitch.textContent = "ENTER LEVEL 2";
  chamberNumber.textContent = "01";
  cavernLabel.textContent = "CAVERN 01";
  eastTowerLabel.textContent = "EAST / B";
  eastGaugeLabel.textContent = "WIND / B";
  directionTitle.textContent = "WIND DIRECTION";
  directionLabel.textContent = "CALM";
  seedX = 720;
  seedY = 418;
  velocityX = 0;
  velocityY = 0;
  setSeedPosition();
  gameMessage.classList.add("is-victory");
  messageIcon.textContent = "✓";
  gameMessage.textContent = "Level 1 complete. Level 2 is unlocked.";
}

function updateSynchronization(timestamp) {
  synchronizationFrame = 0;
  if (levelTwoUnlocked) return;
  if (!windSpeedsMatch()) {
    resetSynchronization();
    return;
  }

  const elapsed = timestamp - synchronizationStartedAt;
  const progress = Math.min(elapsed / synchronizationDuration, 1);
  syncProgress.style.transform = `scaleX(${progress})`;
  syncMeter.setAttribute("aria-valuenow", String(Math.round(progress * 100)));

  if (progress === 1) {
    completeLevelOne();
    return;
  }

  synchronizationFrame = requestAnimationFrame(updateSynchronization);
}

function updateEqualizationObjective() {
  if (levelTwoUnlocked) return;

  if (!windSpeedsMatch()) {
    if (synchronizationStartedAt !== null) resetSynchronization();
    return;
  }

  if (synchronizationStartedAt !== null) return;

  synchronizationStartedAt = performance.now();
  syncMeter.hidden = false;
  objectiveStatus.dataset.state = "syncing";
  objectiveStatusIcon.textContent = "◌";
  objectiveText.textContent = "Wind speeds matched";
  syncInstruction.textContent = "Hold steady while the mechanism synchronizes.";
  synchronizationFrame = requestAnimationFrame(updateSynchronization);
}

function setRotorAngle(rotor, angle) {
  if (board.classList.contains("is-level-two") && rotor.classList.contains("is-jammed")) return;

  const clampedAngle = Math.max(0, Math.min(360, Math.round(angle)));
  const name = rotor.dataset.rotor;
  const towerName = name === "middle" ? "center" : name;
  const originX = Number(rotor.dataset.originX);
  const originY = Number(rotor.dataset.originY);
  const windSpeed = calculateWindSpeed(clampedAngle);
  const windSpeedLabel = document.querySelector(`#${name}-wind-speed`);
  const gauge = windSpeedLabel.closest(".wind-gauge");
  const needleAngle = -90 + windSpeed / maxWindSpeed * 180;

  rotor.setAttribute("transform", `translate(${originX} ${originY}) rotate(${clampedAngle})`);
  rotor.setAttribute("aria-valuenow", String(clampedAngle));
  rotor.setAttribute("aria-valuetext", `${clampedAngle} degrees`);
  document.querySelector(`#${name}-rotor-angle`).textContent = `${towerName.toUpperCase()} / ${clampedAngle}°`;
  document.querySelector(`#${name}-lever-angle`).textContent = `${clampedAngle}°`;
  windSpeedLabel.textContent = `${windSpeed.toFixed(1)} m/s`;
  gauge.setAttribute("aria-label", `${towerName} tower wind gauge: ${windSpeed.toFixed(1)} meters per second`);
  document.querySelector(`#${name}-gauge-needle`).setAttribute("transform", `translate(0 16) rotate(${needleAngle})`);
  updateEqualizationObjective();
}

function angleAtPointer(rotor, event) {
  const svg = rotor.ownerSVGElement;
  const point = svg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;

  const localPoint = point.matrixTransform(svg.getScreenCTM().inverse());
  const originX = Number(rotor.dataset.originX);
  const originY = Number(rotor.dataset.originY);
  const pointerAngle = Math.atan2(localPoint.y - originY, localPoint.x - originX) * 180 / Math.PI + 90;

  return ((pointerAngle % 360) + 360) % 360;
}

function finishRotorDrag(rotor, event) {
  if (draggedRotor !== rotor || dragPointerId !== event.pointerId) return;
  draggedRotor = null;
  dragPointerId = null;
}

rotors.forEach((rotor) => {
  setRotorAngle(rotor, Number(rotor.getAttribute("aria-valuenow")));

  rotor.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || rotor.classList.contains("is-jammed")) return;

    event.preventDefault();
    draggedRotor = rotor;
    dragPointerId = event.pointerId;
    rotor.setPointerCapture(event.pointerId);
    setRotorAngle(rotor, angleAtPointer(rotor, event));
  });

  rotor.addEventListener("pointermove", (event) => {
    if (draggedRotor !== rotor || dragPointerId !== event.pointerId) return;
    setRotorAngle(rotor, angleAtPointer(rotor, event));
  });

  rotor.addEventListener("pointerup", (event) => finishRotorDrag(rotor, event));
  rotor.addEventListener("pointercancel", (event) => finishRotorDrag(rotor, event));
  rotor.addEventListener("lostpointercapture", (event) => finishRotorDrag(rotor, event));

  rotor.addEventListener("keydown", (event) => {
    const angle = Number(rotor.getAttribute("aria-valuenow"));
    const adjustments = {
      ArrowLeft: -5,
      ArrowDown: -5,
      ArrowRight: 5,
      ArrowUp: 5,
      PageDown: -15,
      PageUp: 15,
    };

    if (event.key === "Home") {
      event.preventDefault();
      setRotorAngle(rotor, 0);
    } else if (event.key === "End") {
      event.preventDefault();
      setRotorAngle(rotor, 360);
    } else if (Object.prototype.hasOwnProperty.call(adjustments, event.key)) {
      event.preventDefault();
      setRotorAngle(rotor, angle + adjustments[event.key]);
    }
  });
});

function setSeedPosition() {
  seed.setAttribute("transform", `translate(${seedX - 720} ${seedY - 418})`);
}

function animateSeed(timestamp) {
  if (!isPlaying) return;
  const delta = Math.min((timestamp - (lastFrame || timestamp)) / 1000, 0.04);
  lastFrame = timestamp;

  velocityY += 34 * delta;
  seedX += velocityX * delta;
  seedY += velocityY * delta;
  velocityX *= Math.pow(0.985, delta * 60);
  velocityY *= Math.pow(0.985, delta * 60);

  if (seedX < 515 || seedX > 925) velocityX *= -0.5;
  if (seedY < 320 || seedY > 470) velocityY *= -0.55;
  seedX = Math.max(515, Math.min(925, seedX));
  seedY = Math.max(320, Math.min(470, seedY));
  setSeedPosition();
  animationFrame = requestAnimationFrame(animateSeed);
}

function startGame() {
  if (isPlaying) {
    gustCount = 0;
    seedX = 720;
    seedY = 418;
    velocityX = 0;
    velocityY = 0;
    if (!levelTwoUnlocked) {
      resetSynchronization();
      setRotorAngle(document.querySelector(".rotor-west"), 0);
      setRotorAngle(document.querySelector(".rotor-east"), 45);
    }
    gustButtons.forEach((button) => { button.disabled = false; });
    document.querySelectorAll(".charge-dots i").forEach((dot) => { dot.style.opacity = "1"; });
    gameMessage.textContent = levelTwoUnlocked
      ? "The amber mechanism is active. Level 2 is unlocked."
      : "The cavern is holding its breath.";
    directionLabel.textContent = "CALM";
    setSeedPosition();
    return;
  }

  isPlaying = true;
  board.classList.add("is-playing");
  playLabel.textContent = "RESTART EXPERIMENT";
  gameMessage.textContent = "Tap a tower to send a gust through the cavern.";
  animationFrame = requestAnimationFrame(animateSeed);
}

function releaseGust(direction) {
  if (!isPlaying || gustCount >= 3) return;

  const push = direction === "west" ? 205 : -205;
  velocityX += push;
  velocityY -= 13;
  gustCount += 1;
  directionLabel.textContent = direction === "west" ? "WEST → EAST" : "EAST → WEST";
  gameMessage.textContent = `${direction === "west" ? "West" : "East"} tower released a gust.`;
  document.querySelectorAll(".charge-dots i")[3 - gustCount].style.opacity = ".2";

  board.classList.remove("gusting-west", "gusting-east");
  board.classList.add(`gusting-${direction}`);
  window.setTimeout(() => board.classList.remove(`gusting-${direction}`), 500);

  if (gustCount === 3) {
    gameMessage.textContent = "Charge spent — restart to try another wind.";
    gustButtons.forEach((button) => { button.disabled = true; });
  }
}

playButton.addEventListener("click", startGame);
levelSwitch.addEventListener("click", switchLevel);
gustButtons.forEach((button) => {
  button.addEventListener("click", () => releaseGust(button.dataset.gust));
});
leverButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const rotor = rotors.find((candidate) => candidate.dataset.rotor === button.dataset.rotorAdjust);
    const angle = Number(rotor.getAttribute("aria-valuenow"));
    setRotorAngle(rotor, angle + Number(button.dataset.angleStep));
  });
});

document.addEventListener("keydown", (event) => {
  if (
    event.repeat
    || event.target instanceof HTMLButtonElement
    || (event.target instanceof Element && event.target.closest('[role="slider"]'))
  ) return;
  if (event.key.toLowerCase() === "a") releaseGust("west");
  if (event.key.toLowerCase() === "d") releaseGust("east");
});

resizeWaterCanvas();
window.addEventListener("resize", resizeWaterCanvas);
window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(animationFrame);
  cancelAnimationFrame(waterAnimationFrame);
});
