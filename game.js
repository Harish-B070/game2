const board = document.querySelector(".game-board");
const playButton = document.querySelector("#play-button");
const playLabel = document.querySelector("#play-label");
const gameMessage = document.querySelector("#game-message");
const directionLabel = document.querySelector("#direction-label");
const gustButtons = [...document.querySelectorAll(".gust-button")];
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
const maxWindSpeed = 18;
const synchronizationDuration = 3000;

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
    if (event.button !== 0) return;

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

document.addEventListener("keydown", (event) => {
  if (
    event.repeat
    || event.target instanceof HTMLButtonElement
    || (event.target instanceof Element && event.target.closest('[role="slider"]'))
  ) return;
  if (event.key.toLowerCase() === "a") releaseGust("west");
  if (event.key.toLowerCase() === "d") releaseGust("east");
});

window.addEventListener("beforeunload", () => cancelAnimationFrame(animationFrame));
