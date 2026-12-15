"use strict";

// ゲーム内の座標は CSS の表示サイズとは独立している。y が小さいほど高い。
const SETTINGS = {
  gravity: 1350,
  moveSpeed: 365,
  minJumpSpeed: 250,
  maxJumpSpeed: 510,
  chargeSeconds: 0.85,
  stepSeconds: 1 / 120,
  easyReturnDrop: 18,
  cameraAnchor: 0.46,
  cameraSpeed: 9,
  cameraTopMargin: 16,
  platformOffsetX: 12,
  platformOffsetY: 10,
  revealSeconds: 0.32,
  endingSeconds: 1.35,
  floorY: 406,
  muralMaxHeight: 459,
  character: {
    image: "", // 空欄なら図形。差し替える場合は透過 PNG などのパスを指定する。
    width: 32,
    height: 38,
    color: "#f2c485",
    jumpStretch: 0.23,
  },
};
const DIFFICULTIES = {
  easy: { autoReturn: true, showFuturePlatforms: true },
  hard: { autoReturn: false, showFuturePlatforms: false },
};

// 縦横比に合わせて、一段の足場の数と段数を決める。
const ROUTE_SHAPES = {
  tall: { columns: 3, rows: 3, heights: [0.78, 0.45, 0.15] },
  portrait: { columns: 3, rows: 4, heights: [0.78, 0.45, 0.15] },
  balanced: { columns: 4, rows: 3, heights: [0.78, 0.54, 0.34, 0.15] },
  wide: { columns: 5, rows: 3, heights: [0.78, 0.61, 0.45, 0.30, 0.15] },
  panorama: { columns: 6, rows: 2, heights: [0.80, 0.67, 0.53, 0.38, 0.24, 0.12] },
};

function getRouteShape(aspect) {
  if (aspect < 0.75) return ROUTE_SHAPES.tall;
  if (aspect < 0.95) return ROUTE_SHAPES.portrait;
  if (aspect < 1.4) return ROUTE_SHAPES.balanced;
  if (aspect < 1.6) return ROUTE_SHAPES.wide;
  return ROUTE_SHAPES.panorama;
}

const byId = (id) => document.getElementById(id);
const stage = byId("stage");
const field = stage.getContext("2d");
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const floor = { x: 0, y: SETTINGS.floorY, width: stage.width, piece: null };

// 縦長の絵も比率を保ち、段差が最大ジャンプの高さを超えない寸法に収める。
function makeMural(aspect) {
  const width = Math.min(stage.width - 64, SETTINGS.muralMaxHeight * aspect);
  const height = width / aspect;
  return { x: (stage.width - width) / 2, y: floor.y - 12 - height, width, height };
}

function createDetailSampler(image) {
  if (!image) return () => 0;
  // 小さな画像で明暗の変化を測り、絵の手がかりがある位置を少し優先する。
  const size = 72;
  let pixels;
  try {
    const sample = document.createElement("canvas");
    sample.width = sample.height = size;
    const context = sample.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, size, size);
    pixels = context.getImageData(0, 0, size, size).data;
  } catch {
    return () => 0;
  }
  const luminance = new Float32Array(size * size);
  for (let i = 0; i < luminance.length; i++) {
    const index = i * 4;
    luminance[i] = pixels[index] * 0.21 + pixels[index + 1] * 0.72 + pixels[index + 2] * 0.07;
  }
  return (u, v) => {
    const x = clamp(Math.round(u * (size - 1)), 3, size - 4);
    const y = clamp(Math.round(v * (size - 1)), 3, size - 4);
    let contrast = 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const i = (y + dy) * size + x + dx;
        contrast += Math.abs(luminance[i] - luminance[i + 1]);
        contrast += Math.abs(luminance[i] - luminance[i + size]);
      }
    }
    return clamp(contrast / (50 * 32), 0, 1);
  };
}

function artworkSeed(artwork) {
  let hash = 2166136261;
  for (const character of artwork?.title ?? "") {
    hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
  }
  return hash >>> 0;
}

function canReach(previous, next) {
  const rise = previous.y - next.y;
  const { maxJumpSpeed, gravity, stepSeconds, moveSpeed } = SETTINGS;
  // 物理更新の重力分を織り込み、最大ジャンプで着地までに移動できる距離を見積もる。
  const speed = maxJumpSpeed - gravity * stepSeconds / 2;
  const remaining = speed ** 2 - 2 * gravity * rise;
  if (rise < 4 || remaining < 0) return false;
  const reach = moveSpeed * (speed + Math.sqrt(remaining)) / gravity;
  const distance = Math.abs(next.x + next.width / 2 - previous.x - previous.width / 2);
  return distance <= reach - 12;
}

function createPlatforms(mural, shape, seed, detail, randomize) {
  const { columns, rows, heights } = shape;
  const tileWidth = mural.width / columns;
  const tileHeight = mural.height / rows;
  const offset = (limit) => randomize ? (Math.random() * 2 - 1) * limit : 0;
  const preferredStart = seed % columns;
  const variants = [-1, 0, 1];

  function makePlatform(band, step, column) {
    const row = rows - 1 - band;
    const tileX = mural.x + column * tileWidth;
    const tileY = mural.y + row * tileHeight;
    const width = tileWidth * (0.60 - 0.24 * band / (rows - 1) - 0.07 * step / (columns - 1));
    const pitch = heights[step];
    const side = variants[((seed >>> (band * 4)) + column + step * 2) % variants.length];
    let center = 0.5;
    let bestAnchor = -Infinity;
    for (const candidate of [0.34, 0.5, 0.66]) {
      const score = detail((column + candidate) / columns, (row + pitch) / rows)
        - Math.abs(candidate - (0.5 + side * 0.12)) * 0.65;
      if (score > bestAnchor) {
        bestAnchor = score;
        center = candidate;
      }
    }
    const x = tileX + clamp(tileWidth * center - width / 2 + offset(SETTINGS.platformOffsetX), 0, tileWidth - width);
    // 上下の揺れは小さくして、各段の着地面が順番に高くなるようにする。
    const y = tileY + tileHeight * pitch + offset(Math.min(tileHeight * 0.028, SETTINGS.platformOffsetY));
    return { row, column, tileX, tileY, width, x, y, anchorScore: bestAnchor };
  }

  let routes = [{ path: [], score: 0 }];
  for (let band = 0; band < rows; band++) {
    const candidates = heights.map((_, step) =>
      Array.from({ length: columns }, (_, column) => makePlatform(band, step, column)));
    // 同じ候補を何通りも評価するので、足場間の抽選値はプレイ開始時に一度だけ決める。
    const transitionNoise = heights.map(() =>
      Array.from({ length: columns + 1 }, () =>
        Array.from({ length: columns }, () => randomize ? Math.random() * 1.6 : 0)));
    const bestByEnd = new Map();
    // 同じ足場に同じ向きで到着するルートは、評価が高いものだけを次の段に渡す。
    function extend(path, score, previous, direction, visited, step) {
      if (step === columns) {
        const key = previous.column * 3 + direction + 1;
        const best = bestByEnd.get(key);
        if (!best || best.score < score) bestByEnd.set(key, { path, score, direction });
        return;
      }
      for (const next of candidates[step]) {
        const bit = 1 << next.column;
        if (visited & bit || (previous && !canReach(previous, next))) continue;
        const change = previous ? next.column - previous.column : 0;
        const nextDirection = Math.sign(change) || direction;
        const turnBonus = direction && nextDirection !== direction ? 0.9 : 0;
        const startBonus = !previous ? (columns - Math.abs(next.column - preferredStart)) * 0.45 : 0;
        const style = ((Math.imul(seed ^ (band * 47 + step * 61 + next.column * 73), 2654435761) >>> 24) / 255);
        const noise = transitionNoise[step][previous?.column ?? columns][next.column];
        const bonus = next.anchorScore + Math.min(Math.abs(change), 2) * 0.28 + turnBonus + startBonus + style * 0.42 + noise;
        extend([...path, next], score + bonus, next, nextDirection, visited | bit, step + 1);
      }
    }
    for (const route of routes) extend(route.path, route.score, route.path.at(-1), route.direction ?? 0, 0, 0);
    routes = [...bestByEnd.values()];
  }

  const best = routes.reduce((winner, route) => !winner || route.score > winner.score ? route : winner, null);
  if (best) return best.path.map((platform, piece) => ({ ...platform, piece }));

  // 極端な比率の画像を追加した場合でも、中央寄せの折り返しで遊べるようにする。
  return Array.from({ length: columns * rows }, (_, piece) => {
    const band = Math.floor(piece / columns);
    const step = piece % columns;
    const column = band % 2 === 0 ? step : columns - 1 - step;
    const row = rows - 1 - band;
    const tileX = mural.x + column * tileWidth;
    const tileY = mural.y + row * tileHeight;
    const width = tileWidth * 0.55;
    return { piece, row, column, tileX, tileY, width,
      x: tileX + (tileWidth - width) / 2, y: tileY + heights[step] * tileHeight };
  });
}
const sprite = SETTINGS.character.image ? new Image() : null;
const artworkBag = [];
let lastArtwork;
const keys = new Set();
const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
let audioContext;
let game;
let lastTime = null;
let accumulated = 0;

function newGame(mode = null, artwork = null, image = null) {
  const aspect = image ? image.naturalWidth / image.naturalHeight : 1.25;
  const mural = makeMural(aspect);
  const shape = getRouteShape(aspect);
  const seed = artworkSeed(artwork);
  const platforms = createPlatforms(mural, shape, seed, createDetailSampler(image), Boolean(mode));
  const first = platforms[0];
  const firstCenter = first.x + first.width / 2;
  let startSide = seed % 2 ? 1 : -1;
  if (first.column === 0) startSide = -1;
  if (first.column === shape.columns - 1) startSide = 1;
  const halfWidth = SETTINGS.character.width / 2;
  const startX = clamp(firstCenter + startSide * (40 + seed % 30), halfWidth, stage.width - halfWidth);
  return {
    mode,
    phase: mode ? "playing" : "title",
    artwork, image, mural, startX, columns: shape.columns, rows: shape.rows,
    pieceTotal: platforms.length,
    surfaces: [...platforms, floor],
    pieces: new Set(),
    reveals: new Map(),
    endingElapsed: 0,
    player: {
      x: startX, y: floor.y, velocityY: 0,
      support: floor, checkpoint: floor, facing: Math.sign(firstCenter - startX) || 1,
      charge: 0, charging: false, stretch: 0,
    },
    cameraY: 0,
  };
}

function setStatus(message) {
  const element = byId("play-status");
  if (element.textContent !== message) element.textContent = message;
}

function showScreen(mode = null, artwork = null, image = null) {
  if (game?.pendingArtwork) artworkBag.push(game.pendingArtwork);
  keys.clear();
  accumulated = 0;
  game = newGame(mode, artwork, image);
  byId("asset-error").hidden = true;
  byId("stage-controls").hidden = false;
  byId("clear-screen").hidden = true;
  byId("title-screen").hidden = Boolean(mode);
  byId("back-button").hidden = !mode;
  setStatus(mode ? `${mode.toUpperCase()} · 光っている足場を下から順に登ります。` : "難易度を選ぶとスタートします。");
  updatePieceCount();
  updateChargeGauge();
  drawStage();
  if (mode) stage.focus({ preventScroll: true });
  else document.querySelector("[data-mode]").focus({ preventScroll: true });
}

// 残りの作品からランダムに選び、すべて遊ぶまで同じ作品は出さない。
function pickArtwork(attempted) {
  if (!artworkBag.length) {
    artworkBag.push(...ARTWORKS.filter((artwork) => !attempted.has(artwork) && artwork !== lastArtwork));
    if (lastArtwork && !attempted.has(lastArtwork)) artworkBag.unshift(lastArtwork);
  }
  // 新しい一巡の最初だけ、直前に遊んだ作品を候補から外す。
  const first = artworkBag.length > 1 && artworkBag[0] === lastArtwork ? 1 : 0;
  const index = first + Math.floor(Math.random() * (artworkBag.length - first));
  return artworkBag.splice(index, 1)[0];
}

function startGame(mode) {
  showScreen();
  const loading = game;
  byId("title-screen").hidden = true;
  byId("back-button").hidden = false;
  byId("back-button").focus({ preventScroll: true });
  setStatus("作品を読み込んでいます。");
  const attempted = new Set();
  function tryImage() {
    if (game !== loading) return;
    if (attempted.size === ARTWORKS.length) {
      showScreen();
      const error = byId("asset-error");
      error.textContent = "作品画像を読み込めませんでした。画像ファイルがあるか確認してください。";
      error.hidden = false;
      return;
    }
    const artwork = pickArtwork(attempted);
    attempted.add(artwork);
    loading.pendingArtwork = artwork;
    const image = new Image();
    image.addEventListener("load", () => {
      if (game !== loading) return;
      loading.pendingArtwork = null;
      lastArtwork = artwork;
      showScreen(mode, artwork, image);
    });
    image.addEventListener("error", () => {
      if (game !== loading) return;
      loading.pendingArtwork = null;
      tryImage();
    });
    image.src = artwork.image;
  }
  tryImage();
}

function showClearScreen() {
  game.phase = "cleared";
  keys.clear();
  byId("stage-controls").hidden = true;
  byId("back-button").hidden = true;
  byId("clear-screen").hidden = false;
  const { title, artist, year, source, license } = game.artwork;
  byId("art-title").textContent = title;
  byId("art-artist").textContent = artist;
  byId("art-year").textContent = year;
  byId("art-source").textContent = `Wikimedia Commons（${license}）`;
  byId("art-source").href = source;
  drawStage();
  byId("clear-heading").focus({ preventScroll: true });
}

function beginEnding() {
  if (reducedMotion?.matches) showClearScreen();
  else game.phase = "pullback";
}

function updateChargeGauge() {
  const percent = Math.round(game.player.charge * 100);
  byId("charge").value = percent;
  byId("charge-value").value = `${percent}%`;
}

// 難易度ボタンの操作をきっかけに、ブラウザーで音を鳴らせるようにする。
function enablePieceSound() {
  if (!window.AudioContext) return;
  try {
    audioContext ??= new window.AudioContext();
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
  } catch {
    // 音声が使えない環境でもゲームは続けられる。
  }
}

function playPieceSound() {
  if (audioContext?.state !== "running") return;
  const now = audioContext.currentTime;
  // 低音から高音へ、短い2音を鳴らす。
  for (const [frequency, offset] of [[523.25, 0], [783.99, 0.055]]) {
    const start = now + offset;
    const tone = audioContext.createOscillator();
    const volume = audioContext.createGain();
    tone.type = "sine";
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.065, start + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
    tone.connect(volume);
    volume.connect(audioContext.destination);
    tone.start(start);
    tone.stop(start + 0.14);
  }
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
  if (!reducedMotion?.matches) {
    game.reveals.set(surface.piece, {
      x: clamp(player.x, surface.tileX, surface.tileX + game.mural.width / game.columns),
      y: player.y,
      elapsed: 0,
    });
  }
  playPieceSound();
  updatePieceCount();
  setStatus(`ピースを獲得しました（${game.pieces.size} / ${game.pieceTotal}）。`);
  if (game.pieces.size === game.pieceTotal) {
    if (game.reveals.size) game.phase = "finishing";
    else beginEnding();
  }
}

function returnToCheckpoint() {
  const player = game.player;
  const surface = player.checkpoint;
  player.x = surface === floor ? game.startX : surface.x + surface.width / 2;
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
  for (const surface of game.surfaces) {
    // 次の足場を解放していき、絵画を下から順番に完成させる。
    if (surface.piece !== null && surface.piece > game.pieces.size) continue;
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
  // 普段は絵画の上端付近まで追従し、高く跳んだときだけ上に視界を広げる。
  const { height, jumpStretch } = SETTINGS.character;
  const visibleY = game.player.y - height * (1 + jumpStretch) - SETTINGS.cameraTopMargin;
  const top = Math.min(0, game.mural.y - 24, visibleY - 32);
  const targetY = clamp(game.player.y - stage.height * SETTINGS.cameraAnchor, top, 0);
  game.cameraY += (targetY - game.cameraY) * (1 - Math.exp(-SETTINGS.cameraSpeed * dt));
  // 補間の遅れがあってもキャラクターの頭が画面外に出ないようにする。
  game.cameraY = Math.min(game.cameraY, visibleY);
}

function drawStage() {
  field.fillStyle = "#202e31";
  field.fillRect(0, 0, stage.width, stage.height);
  field.save();
  if (game.phase === "pullback" || game.phase === "cleared") {
    drawEnding();
    field.restore();
    return;
  }

  field.translate(0, -Math.round(game.cameraY));
  drawPainting();
  drawStageObjects();
  field.restore();
}

function drawEnding() {
  const { mural, image } = game;
  const progress = game.phase === "cleared" ? 1 : game.endingElapsed / SETTINGS.endingSeconds;
  const eased = progress * progress * (3 - 2 * progress);
  const fit = Math.min((stage.width - 32) / mural.width, (stage.height - 24) / mural.height);
  const endX = (stage.width - mural.width * fit) / 2 - mural.x * fit;
  const endY = (stage.height - mural.height * fit) / 2 - mural.y * fit;
  const startY = -Math.round(game.cameraY);
  // 着地したときのカメラ位置から、完成画が中央に収まる位置へ引く。
  field.translate(endX * eased, startY + (endY - startY) * eased);
  const scale = 1 + (fit - 1) * eased;
  field.scale(scale, scale);
  if (image.complete && image.naturalWidth > 0) {
    field.drawImage(image, mural.x, mural.y, mural.width, mural.height);
  } else {
    field.fillStyle = "#8b7453";
    field.fillRect(mural.x, mural.y, mural.width, mural.height);
  }
  if (progress >= 1) return;

  // 引き始めに足場や分割線を薄くして、作品だけを残す。
  field.globalAlpha = 1 - Math.min(1, progress / 0.6);
  field.strokeStyle = "#192729";
  field.lineWidth = 1;
  for (const surface of game.surfaces) {
    if (surface !== floor) {
      field.strokeRect(surface.tileX, surface.tileY, mural.width / game.columns, mural.height / game.rows);
    }
  }
  drawStageObjects();
}

function drawStageObjects() {
  const showFuturePlatforms = !game.mode || DIFFICULTIES[game.mode].showFuturePlatforms;
  for (const surface of game.surfaces) {
    const screenY = surface.y - game.cameraY;
    if (game.phase !== "pullback" && (screenY < -30 || screenY > stage.height)) continue;
    const collected = game.pieces.has(surface.piece);
    const next = surface.piece === game.pieces.size;
    if (surface !== floor && !collected && !next) {
      if (!showFuturePlatforms) continue;
      field.strokeStyle = "#71807d";
      field.strokeRect(surface.x, surface.y, surface.width, 8);
      continue;
    }

    field.fillStyle = "#151e20";
    field.fillRect(surface.x - 2, surface.y - 2, surface.width + 4, surface === floor ? stage.height : 12);
    field.fillStyle = next ? "#ffe4a2" : collected ? "#e1d5b4" : "#64716f";
    field.fillRect(surface.x, surface.y, surface.width, surface === floor ? stage.height : 8);
  }
  drawCharacter();
}

function drawCharacter() {
  const player = game.player;
  const { width, height, color, jumpStretch } = SETTINGS.character;
  const shape = player.stretch * jumpStretch - player.charge * 0.31;
  const w = width * (1 - shape * 0.72);
  const h = height * (1 + shape);
  const x = player.x - w / 2;
  const y = player.y - h;

  // 見た目だけを伸縮させ、衝突判定は一定の幅を使う。
  if (sprite?.complete && sprite.naturalWidth) {
    field.drawImage(sprite, x, y, w, h);
    return;
  }
  field.fillStyle = "#182427";
  field.fillRect(x - 2, y - 2, w + 4, h + 4);
  field.fillStyle = color;
  field.fillRect(x, y, w, h);
  field.fillStyle = "#382c28";
  field.fillRect(player.x + player.facing * w * 0.21 - 2, y + h * 0.28, 4, 6);
}

function updatePieceCount() {
  const total = `${game.pieces.size} / ${game.pieceTotal}`;
  byId("piece-count").value = total;
  byId("piece-count").setAttribute("aria-label", `獲得ピース数 ${total}`);
}

function advanceReveals(dt) {
  for (const [piece, reveal] of game.reveals) {
    reveal.elapsed += dt;
    if (reveal.elapsed >= SETTINGS.revealSeconds) game.reveals.delete(piece);
  }
}

function drawPainting() {
  const { mural, image } = game;
  const tileWidth = mural.width / game.columns;
  const tileHeight = mural.height / game.rows;

  // 未獲得のマスと獲得した絵を、足場と同じカメラ座標で描く。
  const sourceWidth = image ? image.naturalWidth / game.columns : 0;
  const sourceHeight = image ? image.naturalHeight / game.rows : 0;
  for (const surface of game.surfaces) {
    if (surface === floor) continue;
    const { tileX, tileY, column, row, piece } = surface;
    if (tileY + tileHeight < game.cameraY || tileY > game.cameraY + stage.height) continue;
    const collected = game.pieces.has(piece);
    const reveal = game.reveals.get(piece);
    field.fillStyle = "#364548";
    if (!collected || reveal) field.fillRect(tileX, tileY, tileWidth, tileHeight);
    if (reveal) {
      // 着地点を中心に円を広げ、その円の内側だけにピースを表示する。
      const progress = reveal.elapsed / SETTINGS.revealSeconds;
      const radius = Math.hypot(
        Math.max(reveal.x - tileX, tileX + tileWidth - reveal.x),
        Math.max(reveal.y - tileY, tileY + tileHeight - reveal.y),
      ) * (1 - (1 - progress) ** 2);
      field.save();
      field.beginPath();
      field.arc(reveal.x, reveal.y, radius, 0, 2 * Math.PI);
      field.clip();
    }
    if (collected && image) {
      field.drawImage(image, column * sourceWidth, row * sourceHeight, sourceWidth, sourceHeight,
        tileX, tileY, tileWidth, tileHeight);
    } else if (collected) {
      field.fillStyle = "#8b7453";
      field.fillRect(tileX, tileY, tileWidth, tileHeight);
    }
    if (reveal) field.restore();
    field.strokeStyle = "#192729";
    field.lineWidth = 1;
    field.strokeRect(tileX, tileY, tileWidth, tileHeight);
  }
}

// 固定刻みで、画面の更新頻度が変わってもジャンプの高さを揃える。
function frame(now) {
  if (game.phase !== "title" && game.phase !== "cleared" && lastTime !== null) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    if (game.phase === "pullback") {
      game.endingElapsed += dt;
      if (game.endingElapsed >= SETTINGS.endingSeconds || reducedMotion?.matches) showClearScreen();
    } else {
      advanceReveals(dt);
      if (game.phase === "finishing" && !game.reveals.size) beginEnding();
    }
    if (game.phase === "playing") accumulated += dt;
    while (accumulated >= SETTINGS.stepSeconds && game.phase === "playing") {
      advancePlayer(SETTINGS.stepSeconds, keyboardDirection());
      advanceCamera(SETTINGS.stepSeconds);
      accumulated -= SETTINGS.stepSeconds;
    }
    if (game.phase !== "cleared") {
      drawStage();
      updateChargeGauge();
    }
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
  button.addEventListener("click", () => {
    enablePieceSound();
    startGame(button.dataset.mode);
  });
});
byId("back-button").addEventListener("click", () => showScreen());
byId("replay-button").addEventListener("click", () => showScreen());

if (sprite) {
  sprite.addEventListener("load", drawStage);
  sprite.src = SETTINGS.character.image;
}
showScreen();
requestAnimationFrame(frame);
