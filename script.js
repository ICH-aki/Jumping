"use strict";

// 画像を差し替えるときは、作品情報と出典も一緒に更新する。
const ARTWORK = {
  image: "assets/images/the-bedroom.jpg",
  title: "アルルの寝室（The Bedroom）",
  artist: "フィンセント・ファン・ゴッホ",
  year: "1889年",
  credit: "Wikimedia Commons（パブリックドメイン）",
  source: "https://commons.wikimedia.org/wiki/File:Van_Gogh_-_The_Bedroom,_1889_Chicago.jpg",
  columns: 4,
  rows: 3,
};

// ゲーム内の座標は CSS の表示サイズとは独立している。y が小さいほど高い。
const SETTINGS = {
  gravity: 1500,
  moveSpeed: 280,
  minJumpSpeed: 340,
  maxJumpSpeed: 690,
  chargeSeconds: 0.85,
  stepSeconds: 1 / 120,
  easyReturnDrop: 18,
  cameraAnchor: 0.46,
  cameraSpeed: 9,
  floorY: 506,
  startX: 172,
  character: {
    image: "", // 空欄なら図形。差し替える場合は透過 PNG などのパスを指定する。
    width: 32,
    height: 38,
    color: "#f2c485",
  },
};
const DIFFICULTIES = { easy: { autoReturn: true }, hard: { autoReturn: false } };

// 足場は [左端 x, 床からの高さ, 幅, 獲得時の色]。上に向かう順に並べる。
const PLATFORM_LAYOUT = [
  [175, 78, 150, "#879cce"],
  [335, 171, 125, "#a1b7d9"],
  [424, 268, 135, "#81ab98"],
  [269, 363, 135, "#bd8a69"],
  [117, 466, 135, "#7c9ec1"],
  [232, 560, 120, "#b2bb85"],
  [373, 662, 125, "#d3ac75"],
  [446, 760, 112, "#c6806f"],
  [287, 867, 125, "#7a91b4"],
  [141, 966, 110, "#ae956d"],
  [269, 1070, 105, "#a9b395"],
  [413, 1175, 115, "#d3ab72"],
];

const byId = (id) => document.getElementById(id);
const stage = byId("stage");
const field = stage.getContext("2d");
const painting = byId("painting");
const mosaic = painting.getContext("2d");
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const pieceTotal = ARTWORK.columns * ARTWORK.rows;
const floor = { x: 0, y: SETTINGS.floorY, width: stage.width, piece: null };
const platforms = PLATFORM_LAYOUT.map(([x, rise, width, color], piece) => ({
  x, y: floor.y - rise, width, color, piece,
}));
const landingSurfaces = [...platforms, floor];
const image = new Image();
const sprite = SETTINGS.character.image ? new Image() : null;
const keys = new Set();
let game;
let lastTime = null;
let accumulated = 0;

function newGame(mode = null) {
  return {
    mode,
    phase: mode ? "playing" : "title",
    pieces: new Set(),
    player: {
      x: SETTINGS.startX, y: floor.y, velocityY: 0,
      support: floor, checkpoint: floor, facing: 1,
      charge: 0, charging: false, stretch: 0,
    },
    cameraY: 0,
  };
}

function setStatus(message) {
  const element = byId("play-status");
  if (element.textContent !== message) element.textContent = message;
}

function showScreen(mode = null) {
  keys.clear();
  accumulated = 0;
  game = newGame(mode);
  byId("play-layout").hidden = false;
  byId("clear-screen").hidden = true;
  byId("title-screen").hidden = Boolean(mode);
  byId("back-button").hidden = !mode;
  setStatus(mode ? `${mode.toUpperCase()} · 最初の足場は右上。ゲージを半分以上ためて跳べます。` : "難易度を選ぶとスタートします。");
  drawPainting();
  updateChargeGauge();
  drawStage();
  if (mode) stage.focus({ preventScroll: true });
  else document.querySelector("[data-mode]").focus({ preventScroll: true });
}

function showClearScreen() {
  game.phase = "cleared";
  keys.clear();
  byId("play-layout").hidden = true;
  byId("clear-screen").hidden = false;
  byId("clear-heading").focus();
}

function updateChargeGauge() {
  const percent = Math.round(game.player.charge * 100);
  byId("charge").value = percent;
  byId("charge-value").value = `${percent}%`;
}

// 入力の受付とゲーム物理を分ける。今後は別の入力源からもこの操作を呼べる。
function beginCharge() {
  if (game.phase === "playing" && game.player.support) game.player.charging = true;
}

function releaseJump() {
  const player = game.player;
  if (game.phase !== "playing" || !player.charging || !player.support) return;
  player.velocityY = -(SETTINGS.minJumpSpeed +
    (SETTINGS.maxJumpSpeed - SETTINGS.minJumpSpeed) * player.charge);
  player.support = null;
  player.stretch = 1;
  cancelCharge();
}

function cancelCharge() {
  game.player.charging = false;
  game.player.charge = 0;
}

function keyboardDirection() {
  return Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
}

function overlaps(x, surface) {
  const halfWidth = SETTINGS.character.width / 2;
  return x + halfWidth > surface.x && x - halfWidth < surface.x + surface.width;
}

function landOn(surface) {
  const player = game.player;
  player.y = surface.y;
  player.velocityY = 0;
  player.support = surface;
  player.checkpoint = surface;
  player.stretch = 0;
  if (surface.piece === null || game.pieces.has(surface.piece)) return;

  game.pieces.add(surface.piece);
  drawPainting();
  setStatus(`ピースを獲得しました（${game.pieces.size} / ${pieceTotal}）。`);
  if (game.pieces.size === pieceTotal) showClearScreen();
}

function returnToCheckpoint() {
  const player = game.player;
  const surface = player.checkpoint;
  player.x = surface === floor ? SETTINGS.startX : surface.x + surface.width / 2;
  cancelCharge();
  landOn(surface);
  setStatus("EASY · 直前の足場に戻りました。");
}

// 足元が足場の上面を下向きに通過した瞬間の x 座標で判定する。
function advancePlayer(dt, direction) {
  const player = game.player;
  const previousX = player.x;
  const previousSupport = player.support;
  const halfWidth = SETTINGS.character.width / 2;
  if (direction) player.facing = direction;
  player.x = clamp(player.x + direction * SETTINGS.moveSpeed * dt, halfWidth, stage.width - halfWidth);
  player.stretch = Math.max(0, player.stretch - dt * 5);

  if (player.support) {
    if (overlaps(player.x, player.support)) {
      if (player.charging) player.charge = Math.min(1, player.charge + dt / SETTINGS.chargeSeconds);
      return;
    }
    player.support = null;
    cancelCharge();
  }

  const previousY = player.y;
  player.velocityY += SETTINGS.gravity * dt;
  player.y += player.velocityY * dt;
  if (player.y <= previousY) return;

  const rescueY = DIFFICULTIES[game.mode].autoReturn
    ? player.checkpoint.y + SETTINGS.easyReturnDrop : Infinity;
  for (const surface of landingSurfaces) {
    // 歩いて踏み外したフレームで、その足場にすぐ着地し直すのを防ぐ。
    if (surface === previousSupport || surface.y < previousY || surface.y > player.y || surface.y >= rescueY) continue;
    const crossing = (surface.y - previousY) / (player.y - previousY);
    const crossingX = previousX + (player.x - previousX) * crossing;
    if (overlaps(crossingX, surface)) {
      player.x = crossingX;
      landOn(surface);
      return;
    }
  }
  if (player.y >= rescueY) returnToCheckpoint();
}

function advanceCamera(dt) {
  // 上昇・落下の両方に追従し、地上より下は表示しない。
  const targetY = Math.min(0, game.player.y - stage.height * SETTINGS.cameraAnchor);
  game.cameraY += (targetY - game.cameraY) * (1 - Math.exp(-SETTINGS.cameraSpeed * dt));
}

function drawStage() {
  field.fillStyle = "#202e31";
  field.fillRect(0, 0, stage.width, stage.height);
  field.save();
  field.translate(0, -Math.round(game.cameraY));

  for (const surface of landingSurfaces) {
    const screenY = surface.y - game.cameraY;
    if (screenY < -30 || screenY > stage.height) continue;
    const collected = game.pieces.has(surface.piece);
    field.fillStyle = collected ? surface.color : "#a6a6a6";
    field.fillRect(surface.x, surface.y, surface.width, surface === floor ? stage.height : 13);
    if (surface.piece !== null) {
      field.fillStyle = "#dbe0db";
      field.font = "12px system-ui, sans-serif";
      field.textAlign = "center";
      field.fillText(String(surface.piece + 1), surface.x + surface.width / 2, surface.y + 29);
    }
  }
  drawCharacter();
  field.restore();
}

function drawCharacter() {
  const player = game.player;
  const { width, height, color } = SETTINGS.character;
  const shape = player.stretch * 0.23 - player.charge * 0.31;
  const w = width * (1 - shape * 0.72);
  const h = height * (1 + shape);
  const x = player.x - w / 2;
  const y = player.y - h;

  // 見た目だけを伸縮させ、衝突判定は一定の幅を使う。
  if (sprite?.complete && sprite.naturalWidth) {
    field.drawImage(sprite, x, y, w, h);
    return;
  }
  field.fillStyle = color;
  field.fillRect(x, y, w, h);
  field.fillStyle = "#382c28";
  field.fillRect(player.x + player.facing * w * 0.21 - 2, y + h * 0.28, 4, 6);
}

function drawPainting() {
  const { columns, rows } = ARTWORK;
  const count = game.pieces.size;
  byId("piece-count").value = `${count} / ${pieceTotal}`;
  byId("piece-count").setAttribute("aria-label", `獲得ピース数 ${count} / ${pieceTotal}`);
  const loaded = image.complete && image.naturalWidth > 0;
  if (loaded) painting.height = Math.round(painting.width * image.naturalHeight / image.naturalWidth);
  const { width, height } = painting;

  // 完成時は元画像全体を描画するので、分割線も画像の継ぎ目も残らない。
  if (loaded && count === pieceTotal) {
    mosaic.drawImage(image, 0, 0, width, height);
    return;
  }

  mosaic.fillStyle = "#c6c1b8";
  mosaic.fillRect(0, 0, width, height);
  const tileWidth = width / columns;
  const tileHeight = height / rows;
  for (const piece of game.pieces) {
    const col = piece % columns;
    const row = Math.floor(piece / columns);
    if (loaded) {
      const sourceWidth = image.naturalWidth / columns;
      const sourceHeight = image.naturalHeight / rows;
      mosaic.drawImage(image, col * sourceWidth, row * sourceHeight, sourceWidth, sourceHeight,
        col * tileWidth, row * tileHeight, tileWidth, tileHeight);
    } else {
      mosaic.fillStyle = platforms[piece].color;
      mosaic.fillRect(col * tileWidth, row * tileHeight, tileWidth, tileHeight);
    }
  }
  mosaic.strokeStyle = "#fffcf5cc";
  mosaic.lineWidth = 2;
  mosaic.beginPath();
  for (let col = 1; col < columns; col++) {
    mosaic.moveTo(col * tileWidth, 0);
    mosaic.lineTo(col * tileWidth, height);
  }
  for (let row = 1; row < rows; row++) {
    mosaic.moveTo(0, row * tileHeight);
    mosaic.lineTo(width, row * tileHeight);
  }
  mosaic.stroke();
}

// 固定刻みで、画面の更新頻度が変わってもジャンプの高さを揃える。
function frame(now) {
  if (game.phase === "playing" && lastTime !== null) {
    accumulated += Math.min((now - lastTime) / 1000, 0.05);
    while (accumulated >= SETTINGS.stepSeconds && game.phase === "playing") {
      advancePlayer(SETTINGS.stepSeconds, keyboardDirection());
      advanceCamera(SETTINGS.stepSeconds);
      accumulated -= SETTINGS.stepSeconds;
    }
    drawStage();
    updateChargeGauge();
  } else {
    accumulated = 0;
  }
  lastTime = now;
  requestAnimationFrame(frame);
}

const controlKeys = new Set(["ArrowLeft", "ArrowRight", "Space"]);
window.addEventListener("keydown", (event) => {
  if (game.phase !== "playing" || !controlKeys.has(event.code) || event.target.closest?.("button, a")) return;
  event.preventDefault();
  if (event.code === "Space" && !event.repeat) beginCharge();
  keys.add(event.code);
});
window.addEventListener("keyup", (event) => {
  if (!keys.delete(event.code)) return;
  if (event.code === "Space") releaseJump();
});
window.addEventListener("blur", () => {
  keys.clear();
  cancelCharge();
});
document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => showScreen(button.dataset.mode));
});
byId("back-button").addEventListener("click", () => showScreen());
byId("replay-button").addEventListener("click", () => showScreen());

if (pieceTotal !== platforms.length) {
  throw new Error("絵画の分割数と足場の数を揃えてください。");
}
byId("art-title").textContent = ARTWORK.title;
byId("art-artist").textContent = ARTWORK.artist;
byId("art-year").textContent = ARTWORK.year;
byId("art-source").textContent = ARTWORK.credit;
byId("art-source").href = ARTWORK.source;
byId("completed-painting").alt = ARTWORK.title;
image.addEventListener("load", () => {
  byId("completed-painting").src = image.src;
  drawPainting();
});
image.addEventListener("error", () => {
  const message = byId("asset-error");
  message.textContent = `絵画画像を読み込めませんでした。画像を確認してください（${ARTWORK.image}）。`;
  message.hidden = false;
});
if (sprite) {
  sprite.addEventListener("load", drawStage);
  sprite.src = SETTINGS.character.image;
}
showScreen();
image.src = ARTWORK.image;
requestAnimationFrame(frame);
