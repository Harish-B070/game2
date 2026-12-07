"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
if (!context) throw new Error("Amber Anemometer needs a Canvas 2D context.");

const ui = {
  levelNumber: document.querySelector("#level-number"),
  levelProgress: document.querySelector("#level-progress"),
  levelKicker: document.querySelector("#level-kicker"),
  levelTitle: document.querySelector("#level-title"),
  levelDescription: document.querySelector("#level-description"),
  difficulty: document.querySelector("#difficulty"),
  targetSpeed: document.querySelector("#target-speed"),
  syncCount: document.querySelector("#sync-count"),
  syncTrack: document.querySelector("#sync-track"),
  syncFill: document.querySelector("#sync-fill"),
  syncHelp: document.querySelector("#sync-help"),
  towerCount: document.querySelector("#tower-count"),
  towerControls: document.querySelector("#tower-controls"),
  windReadout: document.querySelector("#wind-readout"),
  windTimer: document.querySelector("#wind-timer"),
  windCondition: document.querySelector("#wind-condition"),
  waterCondition: document.querySelector("#water-condition"),
  waterReadout: document.querySelector("#water-readout"),
  waterTimer: document.querySelector("#water-timer"),
  resinCondition: document.querySelector("#resin-condition"),
  resinReadout: document.querySelector("#resin-readout"),
  resinTimer: document.querySelector("#resin-timer"),
  message: document.querySelector("#game-message"),
  messageText: document.querySelector("#message-text"),
  sceneStatus: document.querySelector("#scene-status"),
  sceneStatusLabel: document.querySelector(".scene-label-left"),
  sceneWind: document.querySelector("#scene-wind"),
  restart: document.querySelector("#restart-level"),
  pause: document.querySelector("#pause-game"),
  next: document.querySelector("#next-level"),
};

const towerNames = ["WEST", "EMBER", "NORTH", "CENTER", "SOUTH", "VAULT", "EAST"];
const fontFamily = getComputedStyle(document.body).fontFamily;
const levels = [
  { title: "The First Breath", description: "Balance the two wind gauges to awaken the anemometer.", pressures: [14, 18], targetRatio: 0.55, syncMs: 2600, difficulty: "INTRO" },
  { title: "Rising Chamber", description: "Three towers share their wind. Keep an eye on the water and the resin above.", pressures: [13, 16, 18], targetRatio: 0.54, syncMs: 2800, water: true, resin: true, resinInterval: 7600 },
  { title: "Amber Tributary", description: "A broader network, deeper water, and resin falling from the cavern roof.", pressures: [14, 18, 16], targetRatio: 0.52, syncMs: 3000, water: true, resin: true, resinInterval: 7100, movingPlatforms: true },
  { title: "The Turning Gallery", description: "Wind direction shifts. Rebalance the four connected gauges as the current turns.", pressures: [14, 19, 16, 18], targetRatio: 0.52, syncMs: 3100, water: true, resin: true, resinInterval: 6800, movingPlatforms: true, windShiftMs: 21000, windShiftDegrees: 55 },
  { title: "Pressure Vault", description: "Uneven pressure zones and moving controls demand quicker, more precise adjustments.", pressures: [14, 20, 17, 22], targetRatio: 0.50, syncMs: 3300, water: true, resin: true, resinInterval: 6500, movingPlatforms: true, windShiftMs: 18000, windShiftDegrees: 65, pressurePulse: true },
  { title: "Fivefold Current", description: "Five towers feed the same channel. Hold the target while hazards interrupt your rhythm.", pressures: [14, 18, 22, 16, 20], targetRatio: 0.50, syncMs: 3500, water: true, resin: true, resinInterval: 6100, movingPlatforms: true, windShiftMs: 17000, windShiftDegrees: 70, pressurePulse: true },
  { title: "The Drifting Levers", description: "Control platforms move through the rising water as the wind changes direction.", pressures: [15, 20, 17, 23, 18], targetRatio: 0.48, syncMs: 3600, water: true, resin: true, resinInterval: 5800, movingPlatforms: true, windShiftMs: 15000, windShiftDegrees: 75, pressurePulse: true },
  { title: "Six-Node Resonance", description: "Tune a six-tower network with variable pressure, moving levers, and resin impacts.", pressures: [14, 19, 23, 16, 21, 18], targetRatio: 0.48, syncMs: 3800, water: true, resin: true, resinInterval: 5500, movingPlatforms: true, windShiftMs: 14000, windShiftDegrees: 80, pressurePulse: true },
  { title: "The Ancient Array", description: "A dense windway tests every skill. Recover jammed rotors and keep all six gauges aligned.", pressures: [15, 21, 17, 24, 19, 22], targetRatio: 0.46, syncMs: 4000, water: true, resin: true, resinInterval: 5200, movingPlatforms: true, windShiftMs: 12500, windShiftDegrees: 85, pressurePulse: true },
  { title: "Master Anemometer", description: "Connect seven towers to the ancient heart and restore the cavern's master wind.", pressures: [15, 20, 24, 18, 22, 26, 19], targetRatio: 0.45, syncMs: 4300, water: true, resin: true, resinInterval: 5000, movingPlatforms: true, windShiftMs: 11000, windShiftDegrees: 90, pressurePulse: true, master: true },
];

const state = {
  levelIndex: 0,
  level: null,
  towers: [],
  targetSpeed: 0,
  windDirection: 0,
  nextWindShiftAt: Infinity,
  waterLevel: 0,
  waterRiseAt: Infinity,
  resinNextAt: Infinity,
  resinWarning: null,
  resinDrop: null,
  particles: [],
  clock: 0,
  lastFrame: 0,
  syncStartedAt: null,
  syncProgress: 0,
  selectedIndex: 0,
  draggingIndex: -1,
  paused: false,
  completed: false,
};

let viewWidth = 0;
let viewHeight = 0;
let pixelRatio = 1;
const cardRefs = [];
const directionNames = ["NORTH", "NORTHEAST", "EAST", "SOUTHEAST", "SOUTH", "SOUTHWEST", "WEST", "NORTHWEST"];

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  viewWidth = Math.max(1, bounds.width);
  viewHeight = Math.max(1, bounds.height);
  canvas.width = Math.round(viewWidth * pixelRatio);
  canvas.height = Math.round(viewHeight * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawScene();
}

function getLayout() {
  const count = state.towers.length;
  const spacing = viewWidth * 0.8 / count;
  const margin = viewWidth * 0.1;
  return {
    count,
    spacing,
    rotorY: viewHeight * 0.405,
    coreY: viewHeight * 0.245,
    towerTop: viewHeight * 0.515,
    towerBottom: viewHeight * 0.89,
    gaugeY: viewHeight * 0.635,
    positions: state.towers.map((tower, index) => margin + spacing * (index + 0.5)),
  };
}

function controlY(index) {
  const base = viewHeight * (0.795 + (index % 3) * 0.022);
  if (!state.level.movingPlatforms) return base;
  return base + Math.sin(state.clock * 0.00115 + index * 1.4) * viewHeight * 0.026;
}

function windName(degrees) {
  const index = Math.round((((degrees % 360) + 360) % 360) / 45) % directionNames.length;
  return directionNames[index];
}

function setMessage(text, kind) {
  ui.messageText.textContent = text;
  ui.message.classList.toggle("is-success", kind === "success");
  ui.message.classList.toggle("is-warning", kind === "warning");
}

function createLevel(index) {
  const level = levels[index];
  state.levelIndex = index;
  state.level = level;
  state.towers = level.pressures.map((pressure, towerIndex) => ({
    index: towerIndex,
    name: towerNames[towerIndex],
    letter: String.fromCharCode(65 + towerIndex),
    basePressure: pressure,
    pressure,
    angle: (31 + towerIndex * 53 + index * 17) % 360,
    rawSpeed: 0,
    speed: 0,
    direction: 0,
    submerged: false,
    waterWarning: false,
    jammedUntil: 0,
  }));
  state.targetSpeed = Math.min(...level.pressures) * level.targetRatio;
  state.windDirection = (index * 23 + 15) % 360;
  state.nextWindShiftAt = level.windShiftMs || Infinity;
  state.waterLevel = 0;
  state.waterRiseAt = level.water ? 10000 : Infinity;
  state.resinNextAt = level.resin ? Math.min(level.resinInterval * 0.68, 5200) : Infinity;
  state.resinWarning = null;
  state.resinDrop = null;
  state.particles = [];
  state.clock = 0;
  state.syncStartedAt = null;
  state.syncProgress = 0;
  state.selectedIndex = 0;
  state.draggingIndex = -1;
  state.paused = false;
  state.completed = false;

  createTowerControls();
  renderLevelProgress();
  setMessage("Turn each rotor until every gauge reaches the target.");
  updateUi();
}

function createTowerControls() {
  ui.towerControls.replaceChildren();
  cardRefs.length = 0;

  state.towers.forEach((tower) => {
    const card = document.createElement("article");
    card.className = "tower-control";
    card.dataset.tower = String(tower.index);

    const label = document.createElement("div");
    label.className = "tower-label";
    const title = document.createElement("b");
    title.textContent = `TOWER ${tower.letter} / ${tower.name}`;
    const pressure = document.createElement("small");
    label.append(title, pressure);

    const angleControl = document.createElement("label");
    angleControl.className = "angle-control";
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "360";
    slider.step = "1";
    slider.value = String(tower.angle);
    slider.id = `rotor-angle-${tower.letter.toLowerCase()}`;
    slider.setAttribute("aria-label", `${tower.name} tower rotor angle`);
    const readout = document.createElement("span");
    readout.className = "angle-readout";
    const readoutLabel = document.createElement("span");
    readoutLabel.textContent = "ROTOR ANGLE";
    const angle = document.createElement("output");
    angle.htmlFor = slider.id;
    readout.append(readoutLabel, angle);
    angleControl.append(slider, readout);

    const speedReadout = document.createElement("div");
    speedReadout.className = "speed-readout";
    const speed = document.createElement("b");
    const condition = document.createElement("small");
    speedReadout.append(speed, condition);

    card.append(label, angleControl, speedReadout);
    ui.towerControls.append(card);
    cardRefs.push({ card, slider, angle, speed, pressure, condition });

    slider.addEventListener("input", () => {
      if (!canAdjust(tower)) return;
      tower.angle = Number(slider.value);
      state.selectedIndex = tower.index;
      updatePhysics();
      updateUi();
    });
    card.addEventListener("pointerdown", () => {
      state.selectedIndex = tower.index;
      updateControlCards();
    });
  });
  ui.towerCount.textContent = `${String(state.towers.length).padStart(2, "0")} NODES`;
}

function renderLevelProgress() {
  ui.levelProgress.replaceChildren();
  levels.forEach((_, index) => {
    const mark = document.createElement("i");
    mark.setAttribute("aria-hidden", "true");
    if (index < state.levelIndex) mark.className = "is-complete";
    if (index === state.levelIndex) mark.className = "is-current";
    ui.levelProgress.append(mark);
  });
  ui.levelProgress.setAttribute("aria-valuenow", String(state.levelIndex + 1));
}

function canAdjust(tower) {
  return !state.paused && !state.completed && !tower.submerged && tower.jammedUntil <= state.clock;
}

function updateEnvironment(delta) {
  if (state.level.windShiftMs) {
    while (state.clock >= state.nextWindShiftAt) {
      state.windDirection = (state.windDirection + state.level.windShiftDegrees) % 360;
      state.nextWindShiftAt += state.level.windShiftMs;
      setMessage(`The wind has shifted ${windName(state.windDirection).toLowerCase()}. Rebalance the network.`, "warning");
    }
  }

  if (state.level.water && state.clock >= state.waterRiseAt && state.waterLevel < 6) {
    state.waterLevel += 1;
    state.waterRiseAt += 10000;
    setMessage(`Water is rising through the cavern. Level ${state.waterLevel} of 6.`, "warning");
  }

  if (state.level.resin) updateResin(delta);

  const waterSurface = waterSurfaceY();
  state.towers.forEach((tower, index) => {
    const lever = controlY(index);
    tower.submerged = state.level.water && waterSurface <= lever;
    tower.waterWarning = state.level.water && !tower.submerged && waterSurface - lever < viewHeight * 0.085;
  });
  updatePhysics();
  updateUi();
}

function updateResin(delta) {
  const warningLead = 1450;
  if (!state.resinWarning && !state.resinDrop && state.clock >= state.resinNextAt - warningLead) {
    const available = state.towers.filter((tower) => !tower.submerged && tower.jammedUntil <= state.clock);
    if (available.length) {
      const target = available[Math.floor(Math.random() * available.length)];
      state.resinWarning = { towerIndex: target.index, beginsAt: state.clock };
    } else {
      state.resinNextAt = state.clock + 1800;
    }
  }

  if (state.resinWarning && !state.resinDrop && state.clock >= state.resinNextAt) {
    state.resinDrop = {
      towerIndex: state.resinWarning.towerIndex,
      x: getLayout().positions[state.resinWarning.towerIndex],
      y: -8,
      radius: 6,
      speed: Math.max(220, viewHeight * 0.45),
    };
    state.resinWarning = null;
    state.resinNextAt = state.clock + state.level.resinInterval;
  }

  if (state.resinDrop) {
    const layout = getLayout();
    const drop = state.resinDrop;
    drop.x = layout.positions[drop.towerIndex];
    drop.y += drop.speed * delta / 1000;
    const rotorCenterY = layout.rotorY;
    const collisionRadius = Math.max(18, Math.min(37, layout.spacing * 0.22)) + drop.radius;
    if (Math.hypot(drop.x - layout.positions[drop.towerIndex], drop.y - rotorCenterY) <= collisionRadius) {
      const tower = state.towers[drop.towerIndex];
      tower.jammedUntil = state.clock + 2700;
      state.particles.push({ x: drop.x, y: rotorCenterY, life: 1, color: "#ffc46e" });
      setMessage(`Resin struck tower ${tower.letter}. Its rotor will recover in a moment.`, "warning");
      state.resinDrop = null;
    } else if (drop.y > viewHeight + drop.radius) {
      state.resinDrop = null;
    }
  }

  state.particles.forEach((particle) => { particle.life -= delta / 520; });
  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function waterSurfaceY() {
  return viewHeight * (1 - Math.min(state.waterLevel * 0.07, 0.42));
}

function updatePhysics() {
  const pressureWaves = state.level.pressurePulse ? 0.035 : 0;
  state.towers.forEach((tower, index) => {
    const pulse = pressureWaves
      ? 1 + Math.sin(state.clock * 0.00012 + index * 1.7) * pressureWaves
      : 1;
    tower.pressure = tower.basePressure * pulse;
    tower.direction = (state.windDirection + (index - (state.towers.length - 1) / 2) * 2.5 + 360) % 360;
    tower.rawSpeed = tower.pressure * Math.abs(Math.cos((tower.angle - tower.direction) * Math.PI / 180));
  });

  state.towers.forEach((tower, index) => {
    const neighbors = [];
    if (index > 0) neighbors.push(state.towers[index - 1].rawSpeed);
    if (index < state.towers.length - 1) neighbors.push(state.towers[index + 1].rawSpeed);
    const neighborFlow = neighbors.reduce((sum, speed) => sum + speed, 0) / neighbors.length;
    tower.speed = tower.rawSpeed * 0.78 + neighborFlow * 0.22;
  });

  if (state.paused || state.completed) return;
  const inTune = state.towers.filter((tower) => Math.abs(tower.speed - state.targetSpeed) <= 0.45).length;
  if (inTune === state.towers.length) {
    if (state.syncStartedAt === null) {
      state.syncStartedAt = state.clock;
      setMessage("All gauges are on target. Hold the wind steady.", "success");
    }
    state.syncProgress = Math.min((state.clock - state.syncStartedAt) / state.level.syncMs, 1);
    if (state.syncProgress >= 1) completeLevel();
  } else {
    if (state.syncStartedAt !== null) setMessage("A gauge drifted off target. Rebalance the wind.");
    state.syncStartedAt = null;
    state.syncProgress = 0;
  }
}

function updateUi() {
  const levelNumber = String(state.levelIndex + 1).padStart(2, "0");
  ui.levelNumber.textContent = levelNumber;
  ui.levelKicker.textContent = `LEVEL ${levelNumber}`;
  ui.levelTitle.textContent = state.level.title;
  ui.levelDescription.textContent = state.level.description;
  ui.difficulty.textContent = state.level.difficulty || ["INTRO", "GENTLE", "GENTLE", "STEADY", "STEADY", "ADVANCED", "ADVANCED", "EXPERT", "EXPERT", "MASTER"][state.levelIndex];
  ui.targetSpeed.textContent = state.targetSpeed.toFixed(1);

  const inTune = state.towers.filter((tower) => Math.abs(tower.speed - state.targetSpeed) <= 0.45).length;
  ui.syncCount.textContent = `${inTune} / ${state.towers.length}`;
  ui.syncTrack.setAttribute("aria-valuenow", String(Math.round(state.syncProgress * 100)));
  ui.syncFill.style.transform = `scaleX(${state.syncProgress})`;
  ui.syncHelp.textContent = state.completed
    ? (state.levelIndex === levels.length - 1 ? "The master anemometer is awake." : "An ancient current links to the next chamber.")
    : state.paused
      ? "The cavern is paused. Resume when you are ready."
      : `Keep every gauge within 0.5 m/s for ${(state.level.syncMs / 1000).toFixed(1)} seconds.`;

  const wind = windName(state.windDirection);
  ui.windReadout.textContent = state.level.windShiftMs
    ? `${wind} / PRESSURE ZONES ACTIVE`
    : `${wind} / STEADY`;
  ui.windTimer.textContent = state.level.windShiftMs
    ? `${Math.max(0, Math.ceil((state.nextWindShiftAt - state.clock) / 1000))}s`
    : "STEADY";
  ui.sceneWind.textContent = `WIND / ${wind}`;
  ui.windCondition.classList.toggle("is-warning", Boolean(state.level.windShiftMs && state.nextWindShiftAt - state.clock < 3500));

  ui.waterCondition.hidden = !state.level.water;
  ui.waterReadout.textContent = `LEVEL ${state.waterLevel} / 6`;
  ui.waterTimer.textContent = state.waterLevel >= 6
    ? "MAX"
    : `${Math.max(0, Math.ceil((state.waterRiseAt - state.clock) / 1000))}s`;
  ui.waterCondition.classList.toggle("is-warning", Boolean(state.level.water && state.waterRiseAt - state.clock < 3000));

  ui.resinCondition.hidden = !state.level.resin;
  if (state.resinWarning) {
    const target = state.towers[state.resinWarning.towerIndex];
    ui.resinReadout.textContent = `DRIP OVER TOWER ${target.letter}`;
    ui.resinTimer.textContent = `${Math.max(0, Math.ceil((state.resinNextAt - state.clock) / 1000))}s`;
  } else if (state.resinDrop) {
    ui.resinReadout.textContent = "DROPLET FALLING";
    ui.resinTimer.textContent = "NOW";
  } else {
    ui.resinReadout.textContent = state.level.resin ? "CEILING QUIET" : "INACTIVE";
    ui.resinTimer.textContent = state.level.resin
      ? `${Math.max(0, Math.ceil((state.resinNextAt - state.clock) / 1000))}s`
      : "—";
  }
  ui.resinCondition.classList.toggle("is-warning", Boolean(state.resinWarning || state.resinDrop));

  ui.sceneStatus.textContent = state.completed ? "NETWORK SYNCHRONIZED" : state.paused ? "PAUSED" : state.level.master ? "MASTER ARRAY ACTIVE" : "NETWORK STABLE";
  ui.sceneStatusLabel.classList.toggle("is-warning", Boolean(state.resinWarning || state.resinDrop || state.towers.some((tower) => tower.waterWarning)));
  ui.pause.disabled = state.completed;
  ui.pause.innerHTML = state.paused ? "▶ <span>RESUME</span>" : "Ⅱ <span>PAUSE</span>";
  ui.next.hidden = !state.completed;
  ui.next.textContent = state.levelIndex === levels.length - 1 ? "PLAY AGAIN  →" : "CONTINUE  →";
  ui.restart.disabled = false;
  updateControlCards();
}

function updateControlCards() {
  state.towers.forEach((tower, index) => {
    const ref = cardRefs[index];
    if (!ref) return;
    const jammed = tower.jammedUntil > state.clock;
    ref.card.classList.toggle("is-selected", index === state.selectedIndex);
    ref.card.classList.toggle("is-submerged", tower.submerged);
    ref.card.classList.toggle("is-warning", tower.waterWarning);
    ref.card.classList.toggle("is-jammed", jammed);
    ref.slider.value = String(Math.round(tower.angle));
    ref.slider.disabled = !canAdjust(tower);
    ref.angle.value = `${Math.round(tower.angle)}°`;
    ref.speed.textContent = `${tower.speed.toFixed(1)} m/s`;
    ref.pressure.textContent = `PRESSURE ${tower.pressure.toFixed(1)} · ${windName(tower.direction)}`;
    ref.condition.textContent = jammed
      ? `RESIN ${Math.max(1, Math.ceil((tower.jammedUntil - state.clock) / 1000))}s`
      : tower.submerged
        ? "SUBMERGED"
        : tower.waterWarning
          ? "WATER NEAR"
          : Math.abs(tower.speed - state.targetSpeed) <= 0.45
            ? "ON TARGET"
            : "ADJUST";
  });
}

function completeLevel() {
  state.completed = true;
  state.syncProgress = 1;
  state.towers.forEach((tower) => { tower.jammedUntil = 0; });
  state.resinWarning = null;
  state.resinDrop = null;
  state.particles = [];
  ui.levelProgress.children[state.levelIndex].className = "is-complete";
  setMessage(
    state.levelIndex === levels.length - 1
      ? "The seven-tower master anemometer is restored. The cavern sings again."
      : `Level ${state.levelIndex + 1} synchronized. The next chamber is ready.`,
    "success",
  );
  updateUi();
}

function getAngleFromPointer(towerIndex, pointer) {
  const layout = getLayout();
  const dx = pointer.x - layout.positions[towerIndex];
  const dy = pointer.y - layout.rotorY;
  return (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
}

function eventPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  const pointer = eventPoint(event);
  const layout = getLayout();
  let closestIndex = -1;
  let closestDistance = Infinity;
  state.towers.forEach((tower, index) => {
    const distance = Math.hypot(pointer.x - layout.positions[index], pointer.y - layout.rotorY);
    if (distance < closestDistance && distance <= Math.max(30, Math.min(46, layout.spacing * 0.28))) {
      closestDistance = distance;
      closestIndex = index;
    }
  });
  if (closestIndex < 0) return;
  const tower = state.towers[closestIndex];
  state.selectedIndex = closestIndex;
  updateControlCards();
  if (!canAdjust(tower)) {
    canvas.focus();
    return;
  }
  state.draggingIndex = closestIndex;
  canvas.setPointerCapture(event.pointerId);
  tower.angle = getAngleFromPointer(closestIndex, pointer);
  updatePhysics();
  updateUi();
  event.preventDefault();
});

canvas.addEventListener("pointermove", (event) => {
  if (state.draggingIndex < 0) return;
  const tower = state.towers[state.draggingIndex];
  if (!canAdjust(tower)) return;
  tower.angle = getAngleFromPointer(state.draggingIndex, eventPoint(event));
  updatePhysics();
  updateUi();
});

function finishDrag(event) {
  if (state.draggingIndex < 0) return;
  state.draggingIndex = -1;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
}

canvas.addEventListener("pointerup", finishDrag);
canvas.addEventListener("pointercancel", finishDrag);
canvas.addEventListener("lostpointercapture", () => { state.draggingIndex = -1; });

canvas.addEventListener("keydown", (event) => {
  const selection = Number(event.key);
  if (selection >= 1 && selection <= state.towers.length) {
    state.selectedIndex = selection - 1;
    updateControlCards();
    event.preventDefault();
    return;
  }
  const adjustment = {
    ArrowLeft: -5,
    ArrowDown: -5,
    ArrowRight: 5,
    ArrowUp: 5,
    PageDown: -15,
    PageUp: 15,
  }[event.key];
  if (adjustment === undefined) return;
  const tower = state.towers[state.selectedIndex];
  if (!canAdjust(tower)) return;
  tower.angle = (tower.angle + adjustment + 360) % 360;
  updatePhysics();
  updateUi();
  event.preventDefault();
});

ui.restart.addEventListener("click", () => createLevel(state.levelIndex));
ui.pause.addEventListener("click", () => {
  if (state.completed) return;
  state.paused = !state.paused;
  state.draggingIndex = -1;
  setMessage(state.paused ? "The wind has settled. Resume when you are ready." : "The cavern is moving again. Tune the gauges.", state.paused ? "" : "warning");
  updateUi();
});
ui.next.addEventListener("click", () => {
  if (!state.completed) return;
  createLevel((state.levelIndex + 1) % levels.length);
});

function drawBackground() {
  const sky = context.createLinearGradient(0, 0, 0, viewHeight);
  sky.addColorStop(0, "#172f3a");
  sky.addColorStop(0.35, "#10232d");
  sky.addColorStop(1, "#07131c");
  context.fillStyle = sky;
  context.fillRect(0, 0, viewWidth, viewHeight);

  const glow = context.createRadialGradient(viewWidth * 0.5, viewHeight * 0.28, 4, viewWidth * 0.5, viewHeight * 0.32, viewWidth * 0.66);
  glow.addColorStop(0, "#bd81302b");
  glow.addColorStop(0.48, "#39828a12");
  glow.addColorStop(1, "#08131c00");
  context.fillStyle = glow;
  context.fillRect(0, 0, viewWidth, viewHeight);

  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(viewWidth, 0);
  context.lineTo(viewWidth, viewHeight * 0.19);
  context.bezierCurveTo(viewWidth * 0.78, viewHeight * 0.12, viewWidth * 0.72, viewHeight * 0.23, viewWidth * 0.54, viewHeight * 0.17);
  context.bezierCurveTo(viewWidth * 0.35, viewHeight * 0.11, viewWidth * 0.28, viewHeight * 0.22, 0, viewHeight * 0.15);
  context.closePath();
  const ceiling = context.createLinearGradient(0, 0, 0, viewHeight * 0.25);
  ceiling.addColorStop(0, "#52615b");
  ceiling.addColorStop(1, "#273940");
  context.fillStyle = ceiling;
  context.fill();

  for (let index = 0; index < 17; index += 1) {
    const x = (index * 83.7 + 37) % viewWidth;
    const length = viewHeight * (0.025 + ((index * 31) % 7) * 0.009);
    const width = Math.max(5, viewWidth * 0.012);
    context.beginPath();
    context.moveTo(x - width, 0);
    context.lineTo(x + width, 0);
    context.lineTo(x + width * 0.32, length * 0.72);
    context.lineTo(x, length);
    context.lineTo(x - width * 0.22, length * 0.57);
    context.closePath();
    context.fillStyle = index % 3 === 0 ? "#1a2a30" : "#26383d";
    context.fill();
    context.strokeStyle = "#b98e5330";
    context.lineWidth = 1;
    context.stroke();
  }

  context.beginPath();
  context.moveTo(0, viewHeight * 0.84);
  context.quadraticCurveTo(viewWidth * 0.15, viewHeight * 0.78, viewWidth * 0.34, viewHeight * 0.86);
  context.quadraticCurveTo(viewWidth * 0.55, viewHeight * 0.92, viewWidth * 0.76, viewHeight * 0.83);
  context.quadraticCurveTo(viewWidth * 0.91, viewHeight * 0.77, viewWidth, viewHeight * 0.84);
  context.lineTo(viewWidth, viewHeight);
  context.lineTo(0, viewHeight);
  context.closePath();
  const floor = context.createLinearGradient(0, viewHeight * 0.82, 0, viewHeight);
  floor.addColorStop(0, "#26363a");
  floor.addColorStop(1, "#101c22");
  context.fillStyle = floor;
  context.fill();

  for (let index = 0; index < 56; index += 1) {
    const x = (index * 127.1 + 21) % viewWidth;
    const y = (index * 53.9 + 41) % (viewHeight * 0.82);
    const radius = index % 9 === 0 ? 1.7 : 0.8;
    context.fillStyle = index % 4 === 0 ? "#e5bd7650" : "#afc5b52b";
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}

function drawNetwork(layout) {
  const centerX = viewWidth / 2;
  context.save();
  context.setLineDash([3, 8]);
  context.lineDashOffset = -state.clock * 0.012;
  context.lineWidth = Math.max(1, viewWidth * 0.0018);
  state.towers.forEach((tower, index) => {
    const x = layout.positions[index];
    context.beginPath();
    context.moveTo(x, layout.rotorY);
    context.quadraticCurveTo((x + centerX) / 2, layout.coreY - 15, centerX, layout.coreY);
    context.strokeStyle = `rgba(235, 190, 104, ${0.22 + tower.speed / 80})`;
    context.shadowColor = "#e9b65e";
    context.shadowBlur = 8;
    context.stroke();
  });
  context.setLineDash([2, 7]);
  context.beginPath();
  context.moveTo(layout.positions[0], layout.rotorY);
  for (let index = 1; index < layout.positions.length; index += 1) {
    context.lineTo(layout.positions[index], layout.rotorY);
  }
  context.strokeStyle = "#8cd7d26b";
  context.shadowColor = "#77d2d0";
  context.shadowBlur = 9;
  context.stroke();
  context.restore();

  const coreRadius = Math.min(28, Math.max(13, viewWidth * 0.034));
  const coreGlow = context.createRadialGradient(centerX, layout.coreY, 1, centerX, layout.coreY, coreRadius * 2.7);
  coreGlow.addColorStop(0, "#ffe8a0d9");
  coreGlow.addColorStop(0.25, "#eca949c2");
  coreGlow.addColorStop(1, "#ec9e3400");
  context.fillStyle = coreGlow;
  context.beginPath();
  context.arc(centerX, layout.coreY, coreRadius * 2.7, 0, Math.PI * 2);
  context.fill();

  context.save();
  context.translate(centerX, layout.coreY);
  context.rotate(state.clock * 0.00022);
  context.strokeStyle = "#f4ce7cbb";
  context.lineWidth = 1.2;
  context.beginPath();
  context.arc(0, 0, coreRadius * 1.35, 0, Math.PI * 2);
  context.stroke();
  context.setLineDash([3, 5]);
  context.beginPath();
  context.arc(0, 0, coreRadius * 1.75, 0, Math.PI * 2);
  context.strokeStyle = "#92d1c76b";
  context.stroke();
  context.restore();

  const heart = context.createRadialGradient(centerX - coreRadius * 0.3, layout.coreY - coreRadius * 0.35, 1, centerX, layout.coreY, coreRadius);
  heart.addColorStop(0, "#fff3c6");
  heart.addColorStop(0.38, "#f5c463");
  heart.addColorStop(1, "#94512a");
  context.fillStyle = heart;
  context.beginPath();
  context.arc(centerX, layout.coreY, coreRadius * 0.58, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#f6d990";
  context.font = `700 ${Math.max(7, coreRadius * 0.42)}px ${fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(state.level.master ? "M" : "✦", centerX, layout.coreY);
  context.textBaseline = "alphabetic";
}

function drawTower(tower, index, layout) {
  const x = layout.positions[index];
  const width = Math.max(22, Math.min(72, layout.spacing * 0.48));
  const top = layout.towerTop;
  const bottom = layout.towerBottom;
  const platformOffset = state.level.movingPlatforms
    ? Math.sin(state.clock * 0.0012 + index * 1.5) * layout.spacing * 0.045
    : 0;

  context.save();
  context.shadowColor = "#0008";
  context.shadowBlur = 17;
  context.shadowOffsetY = 9;
  const towerGradient = context.createLinearGradient(x - width / 2, 0, x + width / 2, 0);
  towerGradient.addColorStop(0, "#5e4d3a");
  towerGradient.addColorStop(0.48, "#ba9259");
  towerGradient.addColorStop(1, "#4a4238");
  context.beginPath();
  context.moveTo(x - width * 0.36, top);
  context.lineTo(x + width * 0.36, top);
  context.lineTo(x + width * 0.5, bottom);
  context.lineTo(x - width * 0.5, bottom);
  context.closePath();
  context.fillStyle = towerGradient;
  context.fill();
  context.restore();

  context.strokeStyle = "#e3c18a65";
  context.lineWidth = Math.max(1, width * 0.045);
  for (let step = 1; step <= 5; step += 1) {
    const y = top + (bottom - top) * step / 6;
    const half = width * (0.35 + step * 0.018);
    context.beginPath();
    context.moveTo(x - half, y);
    context.lineTo(x + half, y);
    context.stroke();
  }

  context.fillStyle = "#263239";
  context.strokeStyle = "#d1a96c";
  context.lineWidth = 2;
  const platformWidth = width * 1.16;
  const platformHeight = Math.max(11, viewHeight * 0.024);
  context.fillRect(x - platformWidth / 2 + platformOffset, bottom - 4, platformWidth, platformHeight);
  context.strokeRect(x - platformWidth / 2 + platformOffset, bottom - 4, platformWidth, platformHeight);

  if (state.level.movingPlatforms) {
    const lever = controlY(index);
    context.fillStyle = "#6c5a43";
    context.fillRect(x - width * 0.53 + platformOffset, lever - 4, width * 1.06, 8);
    context.strokeStyle = tower.waterWarning ? "#89d6da" : "#dcb86f";
    context.lineWidth = 1;
    context.strokeRect(x - width * 0.53 + platformOffset, lever - 4, width * 1.06, 8);
  }

  context.fillStyle = "#e5c27e";
  context.font = `600 ${Math.max(7, Math.min(10, layout.spacing * 0.065))}px ${fontFamily}`;
  context.textAlign = "center";
  context.fillText(tower.letter, x, bottom + 12);

  drawRotor(tower, x, layout.rotorY, layout.spacing);
  drawGauge(tower, x, layout.gaugeY, layout.spacing);
  drawControlLever(tower, index, x, controlY(index), width);
}

function drawRotor(tower, x, y, spacing) {
  const radius = Math.max(18, Math.min(37, spacing * 0.22));
  context.save();
  context.translate(x, y);
  context.beginPath();
  context.arc(0, 0, radius + 6, 0, Math.PI * 2);
  context.strokeStyle = tower.index === state.selectedIndex ? "#f5d78c75" : "#c89d5638";
  context.lineWidth = tower.index === state.selectedIndex ? 1.5 : 1;
  context.stroke();
  context.rotate(tower.angle * Math.PI / 180);

  context.strokeStyle = tower.jammedUntil > state.clock ? "#e9a961" : "#e5c17a";
  context.lineWidth = Math.max(2, radius * 0.1);
  context.lineCap = "round";
  const cupPositions = [];
  [-90, 30, 150].forEach((degree) => {
    const angle = degree * Math.PI / 180;
    const cx = Math.cos(angle) * radius;
    const cy = Math.sin(angle) * radius;
    cupPositions.push({ x: cx, y: cy, angle });
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(cx, cy);
    context.stroke();
  });

  cupPositions.forEach((cup) => {
    context.save();
    context.translate(cup.x, cup.y);
    context.rotate(cup.angle + Math.PI / 2);
    const bowl = context.createLinearGradient(-7, -5, 7, 7);
    bowl.addColorStop(0, "#ffdf91");
    bowl.addColorStop(1, "#a85c2c");
    context.beginPath();
    context.arc(0, 0, Math.max(5, radius * 0.25), 0.1, Math.PI - 0.1);
    context.lineTo(0, 2);
    context.closePath();
    context.fillStyle = bowl;
    context.fill();
    context.strokeStyle = "#ffe6a5";
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  });

  context.beginPath();
  context.arc(0, 0, Math.max(4, radius * 0.15), 0, Math.PI * 2);
  context.fillStyle = "#fff0bb";
  context.shadowColor = tower.jammedUntil > state.clock ? "#f2a64e" : "#f4c968";
  context.shadowBlur = tower.jammedUntil > state.clock ? 18 : 10;
  context.fill();
  context.restore();

  if (tower.jammedUntil > state.clock) {
    context.save();
    context.strokeStyle = "#ffb95dbb";
    context.lineWidth = 2;
    context.setLineDash([3, 3]);
    context.beginPath();
    context.arc(x, y, radius + 11, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }
}

function drawGauge(tower, x, y, spacing) {
  const radius = Math.max(13, Math.min(31, spacing * 0.19));
  const maxSpeed = Math.max(...state.towers.map((entry) => entry.pressure)) * 1.1;
  const start = Math.PI * 0.82;
  const sweep = Math.PI * 1.36;
  const fraction = Math.max(0, Math.min(1, tower.speed / maxSpeed));
  const targetFraction = state.targetSpeed / maxSpeed;

  context.save();
  context.lineWidth = Math.max(3, radius * 0.17);
  context.lineCap = "round";
  context.beginPath();
  context.arc(x, y, radius, start, start + sweep);
  context.strokeStyle = "#52676a";
  context.stroke();

  context.beginPath();
  context.arc(x, y, radius, start, start + sweep * fraction);
  context.strokeStyle = Math.abs(tower.speed - state.targetSpeed) <= 0.45 ? "#b9d69f" : "#e6b958";
  context.shadowColor = context.strokeStyle;
  context.shadowBlur = 7;
  context.stroke();
  context.shadowBlur = 0;

  const markerAngle = start + sweep * targetFraction;
  const markerInner = radius - 5;
  const markerOuter = radius + 4;
  context.strokeStyle = "#f2e3b2";
  context.lineWidth = 1.4;
  context.beginPath();
  context.moveTo(x + Math.cos(markerAngle) * markerInner, y + Math.sin(markerAngle) * markerInner);
  context.lineTo(x + Math.cos(markerAngle) * markerOuter, y + Math.sin(markerAngle) * markerOuter);
  context.stroke();

  const needleAngle = start + sweep * fraction;
  context.strokeStyle = "#f8dfa0";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + Math.cos(needleAngle) * radius * 0.78, y + Math.sin(needleAngle) * radius * 0.78);
  context.stroke();
  context.fillStyle = "#fff0bd";
  context.beginPath();
  context.arc(x, y, Math.max(2, radius * 0.11), 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#efdfbd";
  context.font = `600 ${Math.max(8, Math.min(12, radius * 0.45))}px ${fontFamily}`;
  context.textAlign = "center";
  context.fillText(tower.speed.toFixed(1), x, y + radius + Math.max(13, radius * 0.65));
  context.fillStyle = "#91a4a0";
  context.font = `${Math.max(6, Math.min(8, radius * 0.3))}px ${fontFamily}`;
  context.fillText("m/s", x, y + radius + Math.max(22, radius * 1.04));
  context.restore();
}

function drawControlLever(tower, index, x, y, width) {
  const submerged = tower.submerged;
  const warning = tower.waterWarning;
  context.save();
  context.strokeStyle = submerged ? "#6cb7c9" : warning ? "#91d5d8" : "#d6b36f";
  context.fillStyle = submerged ? "#5499aa" : "#d8b26a";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x, y - 10);
  context.lineTo(x, y + 3);
  context.stroke();
  context.beginPath();
  context.arc(x, y - 11, 4, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = submerged ? "#4c8da0a8" : "#18282c";
  context.fillRect(x - width * 0.28, y + 3, width * 0.56, 10);
  context.strokeStyle = submerged ? "#7bc9ca" : warning ? "#8de2e2" : "#997b4e";
  context.lineWidth = 1;
  context.strokeRect(x - width * 0.28, y + 3, width * 0.56, 10);
  if (warning && !submerged) {
    context.beginPath();
    context.arc(x, y - 11, 8 + Math.sin(state.clock * 0.008) * 2, 0, Math.PI * 2);
    context.strokeStyle = "#8de2e2b0";
    context.stroke();
  }
  if (state.level.movingPlatforms) {
    context.fillStyle = "#a9b5b050";
    context.font = "7px monospace";
    context.textAlign = "center";
    context.fillText(`LEV ${index + 1}`, x, y + 24);
  }
  context.restore();
}

function drawWater() {
  if (!state.level.water || state.waterLevel === 0) return;
  const surface = waterSurfaceY();
  const wave = (x, offset) => surface
    + Math.sin(x * 0.025 + state.clock * 0.002 + offset) * 3
    + Math.sin(x * 0.011 - state.clock * 0.0012) * 2;
  context.beginPath();
  context.moveTo(0, wave(0, 0));
  for (let x = 0; x <= viewWidth + 8; x += 8) context.lineTo(x, wave(x, 0));
  context.lineTo(viewWidth, viewHeight);
  context.lineTo(0, viewHeight);
  context.closePath();
  const water = context.createLinearGradient(0, surface, 0, viewHeight);
  water.addColorStop(0, "#68c5c37d");
  water.addColorStop(0.15, "#3d9dac9b");
  water.addColorStop(1, "#174b69e6");
  context.fillStyle = water;
  context.fill();

  context.beginPath();
  context.moveTo(0, wave(0, 1.2));
  for (let x = 0; x <= viewWidth + 8; x += 8) context.lineTo(x, wave(x, 1.2));
  context.strokeStyle = "#c5f0d7b8";
  context.lineWidth = 2;
  context.shadowColor = "#9ce3d6";
  context.shadowBlur = 12;
  context.stroke();
  context.shadowBlur = 0;
}

function drawResin() {
  if (state.resinWarning) {
    const layout = getLayout();
    const x = layout.positions[state.resinWarning.towerIndex];
    const pulse = 15 + Math.sin(state.clock * 0.01) * 3;
    context.save();
    context.strokeStyle = "#ffd483c9";
    context.lineWidth = 2;
    context.setLineDash([4, 4]);
    context.beginPath();
    context.arc(x, layout.rotorY, pulse, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = "#ffe6aa";
    context.font = "bold 12px monospace";
    context.textAlign = "center";
    context.fillText("!", x, layout.rotorY - pulse - 8);
    context.restore();
  }

  if (state.resinDrop) {
    const drop = state.resinDrop;
    const gradient = context.createRadialGradient(drop.x - 2, drop.y - 5, 1, drop.x, drop.y, drop.radius * 1.8);
    gradient.addColorStop(0, "#fff3bd");
    gradient.addColorStop(0.38, "#f5c04f");
    gradient.addColorStop(1, "#ac5424");
    context.save();
    context.shadowColor = "#f1a43b";
    context.shadowBlur = 16;
    context.beginPath();
    context.moveTo(drop.x, drop.y - drop.radius * 1.8);
    context.bezierCurveTo(drop.x + 8, drop.y + 2, drop.x + 6, drop.y + 9, drop.x, drop.y + drop.radius);
    context.bezierCurveTo(drop.x - 7, drop.y + 6, drop.x - 8, drop.y + 2, drop.x, drop.y - drop.radius * 1.8);
    context.fillStyle = gradient;
    context.fill();
    context.restore();
  }

  state.particles.forEach((particle) => {
    context.save();
    context.globalAlpha = Math.max(0, particle.life);
    context.strokeStyle = particle.color;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(particle.x, particle.y, (1 - particle.life) * 27 + 4, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  });
}

function drawScene() {
  if (!viewWidth || !viewHeight || !state.towers.length) return;
  context.clearRect(0, 0, viewWidth, viewHeight);
  drawBackground();
  const layout = getLayout();
  drawNetwork(layout);
  state.towers.forEach((tower, index) => drawTower(tower, index, layout));
  drawWater();
  drawResin();
}

function frame(timestamp) {
  if (!state.lastFrame) state.lastFrame = timestamp;
  const delta = Math.min(timestamp - state.lastFrame, 50);
  state.lastFrame = timestamp;
  if (!state.paused && !state.completed) {
    state.clock += delta;
    updateEnvironment(delta);
  }
  drawScene();
  requestAnimationFrame(frame);
}

ui.restart.addEventListener("click", () => createLevel(state.levelIndex));
ui.pause.addEventListener("click", () => {
  if (state.completed) return;
  state.paused = !state.paused;
  state.draggingIndex = -1;
  setMessage(state.paused ? "The wind has settled. Resume when you are ready." : "The cavern is moving again. Tune the gauges.", state.paused ? "" : "warning");
  updateUi();
});
ui.next.addEventListener("click", () => {
  if (!state.completed) return;
  createLevel((state.levelIndex + 1) % levels.length);
});

const resizeObserver = "ResizeObserver" in window
  ? new ResizeObserver(resizeCanvas)
  : null;
if (resizeObserver) resizeObserver.observe(canvas);
else window.addEventListener("resize", resizeCanvas);

resizeCanvas();
createLevel(0);
requestAnimationFrame(frame);
