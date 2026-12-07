const board = document.querySelector(".game-board");
const playButton = document.querySelector("#play-button");
const playLabel = document.querySelector("#play-label");
const gameMessage = document.querySelector("#game-message");
const directionLabel = document.querySelector("#direction-label");
const gustButtons = [...document.querySelectorAll(".gust-button")];
const seed = document.querySelector(".amber-seed");

let isPlaying = false;
let gustCount = 0;
let seedX = 720;
let seedY = 418;
let velocityX = 0;
let velocityY = 0;
let lastFrame = 0;
let animationFrame = 0;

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
    gustButtons.forEach((button) => { button.disabled = false; });
    document.querySelectorAll(".charge-dots i").forEach((dot) => { dot.style.opacity = "1"; });
    gameMessage.textContent = "The cavern is holding its breath.";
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
gustButtons.forEach((button) => {
  button.addEventListener("click", () => releaseGust(button.dataset.gust));
});

document.addEventListener("keydown", (event) => {
  if (event.repeat || event.target instanceof HTMLButtonElement) return;
  if (event.key.toLowerCase() === "a") releaseGust("west");
  if (event.key.toLowerCase() === "d") releaseGust("east");
});

window.addEventListener("beforeunload", () => cancelAnimationFrame(animationFrame));
