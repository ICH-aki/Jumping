"use strict";

// ゲーム内の座標は CSS の表示サイズとは独立している。y が小さいほど高い。
const SETTINGS = {
  gravity: 1350,
  moveSpeed: 365,
  minJumpSpeed: 250,
  maxJumpSpeed: 510,
  sensorJumpHeightScale: 1.3,
  chargeSeconds: 0.85,
  fullChargeGlowSeconds: 0.38,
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
    image: "", // 空欄なら絵筆。差し替える場合は透過 PNG などのパスを指定する。
    width: 32,
    height: 38,
    handleColor: "#285a7a",
    handleExtension: 5.4,
    jumpStretch: 0.23,
  },
};
const DIFFICULTIES = {
  easy: { autoReturn: true, showFuturePlatforms: true },
  hard: { autoReturn: false, showFuturePlatforms: false },
  practice: { autoReturn: false, showFuturePlatforms: true },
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
let audioOutput;
let soundEnabled = true;
let game;
let lastTime = null;
let accumulated = 0;

function newGame(mode = null, artwork = null, image = null) {
  const practice = mode === "practice";
  const aspect = image ? image.naturalWidth / image.naturalHeight : 1.25;
  const mural = makeMural(aspect);
  const shape = getRouteShape(aspect);
  const seed = artworkSeed(artwork);
  // 試し跳びでは左右の足場で、作品を使わずに着地まで確認できる。
  const platforms = practice ? [
    { x: 120, y: floor.y - 68, width: 115, piece: null },
    { x: stage.width - 235, y: floor.y - 68, width: 115, piece: null },
  ] : createPlatforms(mural, shape, seed, createDetailSampler(image), Boolean(mode));
  let startX = stage.width / 2;
  let facing = 1;
  if (!practice) {
    const first = platforms[0];
    const firstCenter = first.x + first.width / 2;
    let startSide = seed % 2 ? 1 : -1;
    if (first.column === 0) startSide = -1;
    if (first.column === shape.columns - 1) startSide = 1;
    const halfWidth = SETTINGS.character.width / 2;
    startX = clamp(firstCenter + startSide * (40 + seed % 30), halfWidth, stage.width - halfWidth);
    facing = Math.sign(firstCenter - startX) || 1;
  }
  return {
    mode,
    phase: mode ? "playing" : "title",
    artwork, image, mural, startX, columns: shape.columns, rows: shape.rows,
    pieceTotal: practice ? 0 : platforms.length,
    surfaces: [...platforms, floor],
    pieces: new Set(),
    reveals: new Map(),
    endingElapsed: 0,
    player: {
      x: startX, y: floor.y, velocityY: 0,
      support: floor, checkpoint: floor, facing,
      charge: 0, chargeSource: null, chargeElapsed: 0, fullChargeGlow: 0, sensorArmed: false, stretch: 0,
    },
    cameraY: 0,
  };
}

function setStatus(message) {
  const element = byId("play-status");
  if (element.textContent !== message) element.textContent = message;
}

function setDebugOpen(open) {
  byId("stage-controls").hidden = !open;
  byId("debug-button").setAttribute("aria-expanded", String(open));
}

function showScreen(mode = null, artwork = null, image = null) {
  const returning = Boolean(game);
  const wasPracticing = game?.mode === "practice";
  const practice = mode === "practice";
  if (game?.pendingArtwork) artworkBag.push(game.pendingArtwork);
  keys.clear();
  accumulated = 0;
  game = newGame(mode, artwork, image);
  byId("asset-error").hidden = true;
  byId("load-status").hidden = true;
  byId("replay-status").hidden = true;
  byId("replay-button").disabled = false;
  const playView = byId("play-view");
  playView.hidden = !mode;
  playView.classList.toggle("is-practice", practice);
  playView.setAttribute("aria-label", practice ? "試し跳び" : "絵画ステージ");
  byId("practice-guide").hidden = !practice;
  byId("piece-progress").hidden = practice;
  stage.setAttribute("aria-label", practice ? "左右に移動してジャンプを試す画面" : "足場を登りながら下から絵画を完成させるゲーム画面");
  byId("play-toolbar").hidden = !mode;
  byId("clear-screen").hidden = true;
  byId("title-screen").hidden = Boolean(mode);
  document.querySelectorAll("[data-mode]").forEach((button) => { button.disabled = false; });
  setDebugOpen(practice);
  setStatus(mode && !practice ? `${mode.toUpperCase()} · プレイ中` : "");
  updatePieceCount();
  updateChargeGauge();
  drawStage();
  if (mode) stage.focus({ preventScroll: true });
  else if (wasPracticing) byId("practice-button").focus();
  else if (returning) document.querySelector("[data-mode]").focus({ preventScroll: true });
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
  const replay = game.phase === "cleared";
  if (replay) {
    if (byId("replay-button").disabled) return;
    byId("replay-button").disabled = true;
    byId("replay-status").textContent = "次の作品を読み込んでいます。";
    byId("replay-status").hidden = false;
  } else {
    showScreen();
    byId("load-status").hidden = false;
    document.querySelectorAll("[data-mode]").forEach((button) => { button.disabled = true; });
  }
  const loading = game;
  const attempted = new Set();
  function tryImage() {
    if (game !== loading) return;
    if (attempted.size === ARTWORKS.length) {
      if (replay) {
        byId("replay-button").disabled = false;
        byId("replay-status").textContent = "作品を読み込めませんでした。もう一度お試しください。";
        return;
      }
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
      if (replay) stage.scrollIntoView({ block: "start" });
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
  setDebugOpen(false);
  byId("play-toolbar").hidden = true;
  const { title, artist, year, source, license } = game.artwork;
  byId("art-title").textContent = title;
  byId("art-artist").textContent = artist;
  byId("art-year").textContent = year;
  byId("art-source").textContent = `Wikimedia Commons（${license}）`;
  byId("art-source").href = source;
  drawStage();
  byId("clear-screen").hidden = false;
  playSound("clear");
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

// ボタン操作の中で音声を有効にする。
function enableSound() {
  if (!soundEnabled || !window.AudioContext) return;
  try {
    audioContext ??= new window.AudioContext();
    if (!audioOutput) {
      audioOutput = audioContext.createGain();
      audioOutput.connect(audioContext.destination);
    }
    audioOutput.gain.value = 1;
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
  } catch {
    // 音声が使えない環境でもゲームは続けられる。
  }
}

// 開始周波数、終了周波数、開始のずれ、音の長さ、音量。
const SOUND_CUES = {
  jump: [[245, 460, 0, 0.095, 0.041]],
  land: [[180, 95, 0, 0.075, 0.038]],
  charge: [[1046.5, 1046.5, 0, 0.115, 0.036]],
  piece: [[523.25, 523.25, 0, 0.14, 0.065], [783.99, 783.99, 0.055, 0.14, 0.065]],
  clear: [[523.25, 523.25, 0, 0.27, 0.06], [659.25, 659.25, 0.10, 0.27, 0.051],
    [783.99, 783.99, 0.20, 0.32, 0.05], [1046.5, 1046.5, 0.30, 0.46, 0.045]],
};

function playSound(cue) {
  if (!soundEnabled || !audioOutput || audioContext.state !== "running") return;
  const now = audioContext.currentTime;
  for (const [frequency, endFrequency, offset, duration, gain] of SOUND_CUES[cue]) {
    const start = now + offset;
    const end = start + duration;
    const tone = audioContext.createOscillator();
    const volume = audioContext.createGain();
    tone.type = "sine";
    tone.frequency.setValueAtTime(frequency, start);
    tone.frequency.exponentialRampToValueAtTime(endFrequency, end);
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(gain, start + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(volume);
    volume.connect(audioOutput);
    tone.start(start);
    tone.stop(end);
  }
}

// 入力の受付とゲーム物理を分ける。今後は別の入力源からもこの操作を呼べる。
function beginCharge(source) {
  if (game.phase === "playing" && game.player.support) game.player.chargeSource = source;
}

function setCharge(amount) {
  const player = game.player;
  const next = Math.min(1, amount);
  // 最大に達した瞬間だけ光らせる。最大のまま保持しても繰り返さない。
  if (next === 1 && player.charge < 1) {
    player.fullChargeGlow = SETTINGS.fullChargeGlowSeconds;
    playSound("charge");
  }
  player.charge = next;
}

function releaseJump() {
  const player = game.player;
  if (game.phase !== "playing" || !player.chargeSource || !player.support) return;
  const jumpSpeed = SETTINGS.minJumpSpeed + (SETTINGS.maxJumpSpeed - SETTINGS.minJumpSpeed) * player.charge;
  // ジャンプの高さは初速の二乗に比例する。
  const speedScale = player.chargeSource === "microbit" ? Math.sqrt(SETTINGS.sensorJumpHeightScale) : 1;
  player.velocityY = -jumpSpeed * speedScale;
  player.support = null;
  player.stretch = 1;
  playSound("jump");
  cancelCharge();
}

function cancelCharge() {
  game.player.chargeSource = null;
  game.player.charge = 0;
  game.player.chargeElapsed = 0;
}

const SENSOR_BEND_START = 0.12;
const SENSOR_BEND_RELEASE = 0.08;

function applySensor(input) {
  const player = game.player;
  if (!input || game.phase !== "playing") {
    player.sensorArmed = false;
    if (player.chargeSource === "microbit") cancelCharge();
    return;
  }
  // 空中で伸ばしたことも記録し、着地前から曲げていれば着地直後にため始める。
  if (input.bend <= SENSOR_BEND_RELEASE) player.sensorArmed = true;
  if (!player.support) return;
  if (input.bend <= SENSOR_BEND_RELEASE) {
    if (player.chargeSource === "microbit") releaseJump();
  } else if (input.bend >= SENSOR_BEND_START && player.sensorArmed && !player.chargeSource) {
    beginCharge("microbit");
    player.sensorArmed = false;
  }
  if (player.chargeSource === "microbit") setCharge(Math.max(input.bend, player.charge));
}

function keyboardDirection() {
  return Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
}

function overlaps(x, surface) {
  const halfWidth = SETTINGS.character.width / 2;
  return x + halfWidth > surface.x && x - halfWidth < surface.x + surface.width;
}

function landOn(surface, audible = true) {
  const player = game.player;
  player.y = surface.y;
  player.velocityY = 0;
  player.support = surface;
  player.checkpoint = surface;
  player.stretch = 0;
  if (surface.piece === null || game.pieces.has(surface.piece)) {
    if (audible) playSound("land");
    return;
  }

  game.pieces.add(surface.piece);
  if (!reducedMotion?.matches) {
    game.reveals.set(surface.piece, {
      x: clamp(player.x, surface.tileX, surface.tileX + game.mural.width / game.columns),
      y: player.y,
      elapsed: 0,
    });
  }
  // 最後のピースでは、カメラが引いた後のクリア音に任せる。
  const complete = game.pieces.size === game.pieceTotal;
  if (!complete) playSound("piece");
  updatePieceCount();
  setStatus(`ピースを獲得しました（${game.pieces.size} / ${game.pieceTotal}）。`);
  if (complete) {
    if (game.reveals.size) game.phase = "finishing";
    else beginEnding();
  }
}

function returnToCheckpoint() {
  const player = game.player;
  const surface = player.checkpoint;
  player.x = surface === floor ? game.startX : surface.x + surface.width / 2;
  cancelCharge();
  landOn(surface, false);
  setStatus("EASY · 直前の足場に戻りました。");
}

// 足元が足場の上面を下向きに通過した瞬間の x 座標で判定する。
function advancePlayer(dt, direction) {
  const player = game.player;
  const previousX = player.x;
  const previousSupport = player.support;
  const halfWidth = SETTINGS.character.width / 2;
  if (direction) player.facing = Math.sign(direction);
  player.x = clamp(player.x + direction * SETTINGS.moveSpeed * dt, halfWidth, stage.width - halfWidth);
  player.stretch = Math.max(0, player.stretch - dt * 5);
  player.fullChargeGlow = Math.max(0, player.fullChargeGlow - dt);

  if (player.support) {
    if (overlaps(player.x, player.support)) {
      if (player.chargeSource) player.chargeElapsed += dt;
      if (player.chargeSource === "keyboard") setCharge(player.charge + dt / SETTINGS.chargeSeconds);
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
  const { height, handleExtension, jumpStretch } = SETTINGS.character;
  const brushHeight = sprite?.complete && sprite.naturalWidth ? height : height + handleExtension;
  const visibleY = game.player.y - brushHeight * (1 + jumpStretch) - SETTINGS.cameraTopMargin;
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
  if (game.mode !== "practice") drawPainting();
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
  // 足場が消えるのに合わせて、展示室の明るい壁面を出す。
  field.save();
  field.globalAlpha *= clamp((progress - 0.42) / 0.58, 0, 1);
  field.fillStyle = "#f1eee6";
  field.fillRect(0, 0, stage.width, stage.height);
  field.restore();
  // 着地したときのカメラ位置から、完成画が中央に収まる位置へ引く。
  field.translate(endX * eased, startY + (endY - startY) * eased);
  const scale = 1 + (fit - 1) * eased;
  field.scale(scale, scale);
  // 画像の周囲にだけ細い青灰色の縁を置く。
  field.save();
  field.globalAlpha *= clamp((progress - 0.42) / 0.58, 0, 1);
  field.strokeStyle = "#84969a";
  field.lineWidth = 1 / scale;
  const framePadding = 4 / scale;
  field.strokeRect(mural.x - framePadding, mural.y - framePadding,
    mural.width + framePadding * 2, mural.height + framePadding * 2);
  field.restore();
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
    const next = game.mode === "practice" || surface.piece === game.pieces.size;
    if (surface !== floor && !collected && !next) {
      if (!showFuturePlatforms) continue;
      field.strokeStyle = "#71807d";
      field.strokeRect(surface.x, surface.y, surface.width, 8);
      continue;
    }

    const { x, y, width } = surface;
    if (surface === floor) {
      field.fillStyle = "#64716f";
      field.fillRect(x, y, width, stage.height);
      continue;
    }
    // 上面の光を着地ラインに合わせ、下側に木枠の段差を描く。
    field.fillStyle = "#29211d";
    field.fillRect(x - 1, y, width + 2, 11);
    field.fillStyle = next ? "#c69757" : "#745541";
    field.fillRect(x, y + 1, width, 7);
    field.fillStyle = next ? "#ffe6ac" : "#c9a87c";
    field.fillRect(x, y, width, 2);
    field.fillStyle = next ? "#9a6d3f" : "#533c31";
    field.fillRect(x + 2, y + 6, width - 4, 2);
  }
  drawCharacter();
}

function drawCharacter() {
  const player = game.player;
  const { width, height, handleColor, handleExtension, jumpStretch } = SETTINGS.character;
  const shape = player.stretch * jumpStretch;
  const w = width * (1 - shape * 0.72);
  const h = height * (1 + shape);
  const x = player.x - w / 2;
  const y = player.y - h;

  // 絵筆の動きは描画にだけ反映し、着地位置は player.x / player.y のままにする。
  if (sprite?.complete && sprite.naturalWidth) {
    field.drawImage(sprite, x, y, w, h);
    return;
  }
  const stroke = reducedMotion?.matches ? 0 : Math.sin(player.chargeElapsed * 2 * Math.PI * 2);
  const sweep = stroke * player.charge;
  const bend = -sweep * 2.5 * player.facing;
  const paintSaturation = 32 + player.charge * 37;
  const paintLightness = 64 - player.charge * 32;
  const pigment = `hsl(172, ${paintSaturation}%, ${paintLightness}%)`;

  field.save();
  field.translate(player.x + sweep * 2, player.y);
  field.rotate(sweep * 0.075);
  field.scale(player.facing * w / width, h / height);
  field.strokeStyle = "#17242e";
  field.lineWidth = 1.25;
  field.lineJoin = "round";

  // 細長い青い柄と銀色の口金で、絵筆の形が小さくても伝わるようにする。
  field.fillStyle = handleColor;
  field.beginPath();
  field.moveTo(-4, -17);
  field.lineTo(-3, -35 - handleExtension);
  field.quadraticCurveTo(-3, -38 - handleExtension, 0, -38 - handleExtension);
  field.quadraticCurveTo(3, -38 - handleExtension, 3, -35 - handleExtension);
  field.lineTo(4, -17);
  field.closePath();
  field.fill();
  field.stroke();
  field.fillStyle = "#8ab6cf";
  field.fillRect(-1.8, -35 - handleExtension, 1.3, 13 + handleExtension);

  // 穂先の縁から、動きに合わせて顔料が少しだけのぞく。
  if (player.charge > 0) {
    const dabX = bend + (sweep > 0 ? -1 : 1) * player.facing * 4.5;
    field.fillStyle = pigment;
    field.beginPath();
    field.ellipse(dabX, -0.8, 1.5 + player.charge * 2.2, 0.85 + player.charge * 0.55, 0, 0, Math.PI * 2);
    field.fill();
  }

  // 平筆の毛束は、柄を振る方向と反対にわずかにしなる。
  field.fillStyle = "#f5dfae";
  field.beginPath();
  field.moveTo(-6, -12);
  field.quadraticCurveTo(-6.5, -5, bend - 5, 0);
  field.lineTo(bend + 5, 0);
  field.quadraticCurveTo(bend * 0.55 + 7, -5, 6, -12);
  field.closePath();
  field.fill();
  field.stroke();

  field.fillStyle = pigment;
  field.beginPath();
  field.moveTo(bend * 0.52 - 5.5, -4.5);
  field.quadraticCurveTo(bend * 0.65 - 1, -2.5, bend * 0.72 + 1, -4.1);
  field.quadraticCurveTo(bend * 0.8 + 3, -5.1, bend * 0.75 + 6, -3.7);
  field.quadraticCurveTo(bend + 5.8, -1.1, bend + 4.8, -0.5);
  field.lineTo(bend - 4.8, -0.5);
  field.fill();

  field.fillStyle = "#aebbc1";
  field.fillRect(-6, -20, 12, 8);
  field.strokeRect(-6, -20, 12, 8);
  field.fillStyle = "#ebf2ef";
  field.fillRect(-5, -19, 6, 2);
  field.fillStyle = "#6b828b";
  field.fillRect(-5.5, -15, 11, 1);

  if (player.fullChargeGlow > 0) {
    const glow = player.fullChargeGlow / SETTINGS.fullChargeGlowSeconds;
    field.globalAlpha *= reducedMotion?.matches ? 1 : Math.min(1, glow * 1.65);
    field.translate(bend + 10, -8);
    field.scale(1.3, 1.3);
    field.strokeStyle = "#9b642c";
    field.fillStyle = "#fff2be";
    field.beginPath();
    field.moveTo(0, -5);
    field.lineTo(1.3, -1.3);
    field.lineTo(4.5, 0);
    field.lineTo(1.3, 1.3);
    field.lineTo(0, 5);
    field.lineTo(-1.3, 1.3);
    field.lineTo(-4.5, 0);
    field.lineTo(-1.3, -1.3);
    field.closePath();
    field.stroke();
    field.fill();
  }
  field.restore();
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
  const input = microbit.poll();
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
      const sensorInput = document.hidden ? null : input;
      applySensor(sensorInput);
      const keyboard = keyboardDirection();
      const direction = keys.has("ArrowLeft") || keys.has("ArrowRight") ? keyboard : sensorInput?.direction ?? 0;
      advancePlayer(SETTINGS.stepSeconds, direction);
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
  if (event.code === "Space" && !event.repeat && !game.player.chargeSource) beginCharge("keyboard");
  keys.add(event.code);
});
window.addEventListener("keyup", (event) => {
  if (!keys.delete(event.code)) return;
  if (event.code === "Space" && game.player.chargeSource === "keyboard") releaseJump();
});
window.addEventListener("blur", () => {
  keys.clear();
  cancelCharge();
  game.player.sensorArmed = false;
});
document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    enableSound();
    startGame(button.dataset.mode);
  });
});
byId("back-button").addEventListener("click", () => showScreen());
byId("practice-button").addEventListener("click", () => {
  enableSound();
  showScreen("practice");
  byId("practice-guide").scrollIntoView({ block: "nearest" });
});
byId("replay-button").addEventListener("click", () => {
  enableSound();
  startGame(game.mode);
});
byId("title-button").addEventListener("click", () => showScreen());
byId("debug-button").addEventListener("click", (event) => {
  setDebugOpen(byId("stage-controls").hidden);
  // マウスで開いた直後も、Spaceでジャンプをためられるようにする。
  if (event.detail > 0) stage.focus({ preventScroll: true });
});

const soundButtons = document.querySelectorAll("[data-sound-toggle]");
soundButtons.forEach((button) => {
  button.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    if (soundEnabled) enableSound();
    else if (audioOutput) audioOutput.gain.value = 0;
    soundButtons.forEach((toggle) => {
      toggle.setAttribute("aria-pressed", String(soundEnabled));
      toggle.textContent = soundEnabled ? "効果音：オン" : "効果音：オフ";
    });
    if (game.phase === "playing") stage.focus({ preventScroll: true });
  });
});

if (sprite) {
  sprite.addEventListener("load", drawStage);
  sprite.src = SETTINGS.character.image;
}
showScreen();
requestAnimationFrame(frame);
