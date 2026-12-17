"use strict";

const microbit = (() => {
  const find = (id) => document.getElementById(id);
  const connect = find("device-connect");
  const status = find("device-status");
  const setup = find("device-setup");
  const rest = find("device-rest");
  const bent = find("device-bent");
  const quick = find("device-quick");
  const invert = find("device-invert");
  const preview = find("device-preview");
  const debug = find("device-debug");
  const serial = navigator.serial;
  const timeout = 700;
  const samples = [];
  let port;
  let reader;
  let busy = false;
  let stopping = false;
  let openedAt = 0;
  let sample = null;
  let zero = null;
  let full = null;
  let neutralAllowance = 0;
  let level = 0;
  let message = "";

  const limit = (value, min, max) => Math.min(max, Math.max(min, value));
  const median = (key) => samples.map((item) => item[key]).sort((a, b) => a - b)[Math.floor(samples.length / 2)];
  const relativeAngle = (angle, neutral) => (angle - neutral + 540) % 360 - 180;
  const live = (now) => port && !stopping && sample && now - sample.time < timeout;

  function write(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function poll(now = performance.now()) {
    const receiving = Boolean(live(now));
    const ready = receiving && full !== null;
    const bendStart = zero + Math.sign(full - zero) * neutralAllowance;
    const bend = ready ? limit((sample.bend - bendStart) / (full - bendStart), 0, 1) : 0;
    const roll = receiving ? relativeAngle(sample.roll, level) : 0;
    if (!setup.hidden || port) {
      setup.hidden = !port;
      rest.disabled = !receiving || samples.length < 3;
      bent.disabled = rest.disabled || zero === null;
      quick.disabled = rest.disabled;
    }
    const state = (port && !receiving && !stopping ? "" : message) || (ready ? "接続済み。micro:bitで操作できます。"
      : receiving ? "受信中。①と②で校正してください。"
      : port && now - openedAt >= timeout ? "受信待ち。USB接続とMakeCodeの書き込みを確認してください。"
      : port ? "micro:bitからのデータを待っています。" : "未接続。キーボードで遊べます。");
    write(status, state);
    const reading = receiving
      ? `生値 ${sample.raw} / 1023 · 曲げ ${ready ? Math.round(bend * 100) + "%" : "未校正"} · 傾き ${Math.round(roll)}°`
      : state;
    write(preview, receiving ? reading : "");
    debug.hidden = !port && !message;
    write(debug, `micro:bit · ${reading}`);
    const direction = Math.sign(roll) * limit((Math.abs(roll) - 6) / 16, 0, 1);
    return ready ? { bend, direction: invert.checked ? -direction : direction } : null;
  }

  function recordNeutral(value) {
    zero = value;
    level = sample.roll;
    full = null;
    neutralAllowance = 0;
  }

  rest.addEventListener("click", () => {
    if (!live(performance.now()) || samples.length < 3) return;
    recordNeutral(median("bend"));
    message = "①を記録しました。センサーを曲げて②を押してください。";
    poll();
  });
  bent.addEventListener("click", () => {
    if (!live(performance.now()) || samples.length < 3 || zero === null) return;
    const value = median("bend");
    if (Math.abs(value - zero) < 20) {
      message = "値の差が小さすぎます。もう少し曲げ、少し待ってから②を押してください。";
    } else {
      full = value;
      message = "";
    }
    poll();
  });

  quick.addEventListener("click", () => {
    if (!live(performance.now()) || samples.length < 3) return;
    const value = median("bend");
    const neutral = 332;
    const allowance = 8;
    if (Math.abs(value - neutral) > allowance) {
      message = "新しいセンサーを伸ばし、生値が324〜340に戻ってから押してください。";
    } else {
      recordNeutral(neutral);
      neutralAllowance = allowance;
      // 332付近の戻りのばらつきを許容し、普段の曲げ方で最大にする。
      full = 289;
      message = "簡単校正が完了しました。曲げ量が変わることを確認してから始めてください。";
    }
    poll();
  });

  function accept(line) {
    let packet;
    try { packet = JSON.parse(line); } catch { return; }
    if (!Number.isInteger(packet?.bend) || packet.bend < 0 || packet.bend > 1023 ||
        !Number.isFinite(packet.roll) || Math.abs(packet.roll) > 180) return;
    const now = performance.now();
    if (!live(now)) {
      samples.length = 0;
      sample = null;
    }
    samples.push(packet);
    if (samples.length > 3) samples.shift();
    const bend = median("bend");
    sample = {
      raw: packet.bend,
      // 中央値で単発のノイズを除き、曲げと解放は追加の平滑化なしで反映する。
      bend,
      roll: sample ? relativeAngle(sample.roll + relativeAngle(packet.roll, sample.roll) * 0.45, 0) : packet.roll,
      time: now,
    };
  }

  // 1回の読み取りに複数行や行の途中までが届く場合に備える。
  async function read(openedPort) {
    let buffer = "";
    const decoder = new TextDecoder();
    try {
      reader = openedPort.readable.getReader();
      while (!stopping) {
        const { value, done } = await reader.read();
        if (done || stopping) break;
        const lines = (buffer + decoder.decode(value, { stream: true })).split("\n");
        buffer = lines.pop();
        if (buffer.length > 256) buffer = "";
        for (const line of lines) if (line.length <= 256) accept(line);
      }
    } finally {
      reader?.releaseLock();
      reader = null;
    }
  }

  connect.addEventListener("click", async () => {
    if (port) {
      stopping = true;
      connect.disabled = true;
      message = "切断しています。";
      poll();
      try { await reader?.cancel(); } catch { /* 読み取り側で閉じる。 */ }
      return;
    }
    if (busy || !serial) return;
    busy = true;
    connect.disabled = true;
    message = "接続するポートを選んでください。";
    poll();
    try {
      const selected = await serial.requestPort();
      await selected.open({ baudRate: 115200 });
      port = selected;
      openedAt = performance.now();
      samples.length = 0;
      sample = zero = full = null;
      level = 0;
      message = "";
      connect.textContent = "micro:bit 切断";
      connect.disabled = false;
      poll();
      await read(selected);
      message = stopping ? "" : "micro:bitとの接続が切れました。";
    } catch (error) {
      message = error.name === "NotFoundError" || stopping ? "" : "接続できませんでした。USBケーブルや他のアプリでの使用を確認してください。";
    } finally {
      connect.disabled = true;
      stopping = true;
      if (port) {
        try { await port.close(); } catch { /* USBが抜けた場合。 */ }
      }
      port = null;
      sample = null;
      busy = stopping = false;
      connect.textContent = "micro:bit 接続";
      connect.disabled = false;
      poll();
    }
  });
  if (!serial) {
    connect.disabled = true;
    message = "USB接続はChromeまたはEdgeで、Live Serverのローカルページを開いてください。";
    poll();
  }

  return { poll };
})();
