const STORAGE_KEY = "airstrings-drawn-strings-v1";
const SETTINGS_KEY = "airstrings-drawing-settings-v1";
const SCALE_INTERVALS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};
const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const MIN_DRAW_LENGTH = 42;
const PINCH_START_DISTANCE = 32;
const PINCH_RELEASE_DISTANCE = 46;
const PLUCK_DISTANCE = 14;

const stage = document.querySelector("#stage");
const video = document.querySelector("#cameraVideo");
const canvas = document.querySelector("#instrumentCanvas");
const ctx = canvas.getContext("2d");
const list = document.querySelector("#stringList");
const cameraButton = document.querySelector("#cameraButton");
const cameraButtonText = document.querySelector("#cameraButtonText");
const promptButton = document.querySelector("#promptButton");
const statusText = document.querySelector("#statusText");
const stageLabel = document.querySelector("#stageLabel");
const stageHint = document.querySelector("#stageHint");
const cameraPrompt = document.querySelector("#cameraPrompt");
const pitchName = document.querySelector("#pitchName");
const pitchFrequency = document.querySelector("#pitchFrequency");
const recordButton = document.querySelector("#recordButton");
const recordButtonText = document.querySelector("#recordButtonText");
const playButton = document.querySelector("#playButton");
const clearButton = document.querySelector("#clearButton");
const recordingLabel = document.querySelector("#recordingLabel");
const toast = document.querySelector("#toast");
const keySelect = document.querySelector("#keySelect");
const scaleSelect = document.querySelector("#scaleSelect");
const stringCount = document.querySelector("#stringCount");
const stageTuning = document.querySelector("#stageTuning");
const removeSelectedButton = document.querySelector("#removeSelectedButton");
const clearStringsButton = document.querySelector("#clearStringsButton");
const statusDot = document.querySelector(".status-dot");

let strings = [];
let selectedStringId = null;
let handLandmarker;
let cameraStream;
let audioContext;
let latestHands = [];
let lastVideoTime = -1;
let lastDetectionTimestamp = -1;
const handStates = new Map();
const drafts = new Map();
const POINTER_DRAFT_ID = "pointer";
let pointerDrawing = false;
let animationFrame;
let recording = false;
let recordingStartedAt = 0;
let recordedNotes = [];
let playbackTimers = [];
let lastToastTimer;
let flashTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(lastToastTimer);
  lastToastTimer = setTimeout(() => toast.classList.remove("visible"), 2400);
}

function isStoredString(value) {
  return value &&
    typeof value.id === "string" &&
    Array.isArray(value.points) &&
    value.points.length >= 2 &&
    value.points.every(point =>
      point &&
      Number.isFinite(point.x) &&
      Number.isFinite(point.y) &&
      point.x >= 0 && point.x <= 1 &&
      point.y >= 0 && point.y <= 1);
}

function loadStrings() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isStoredString)) {
      throw new TypeError("Saved strings have an invalid format.");
    }
    return parsed;
  } catch (error) {
    console.error("Could not load saved strings:", error);
    showToast("Saved strings could not be loaded. You can draw new ones.");
    return [];
  }
}

function saveStrings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(strings.map(({ id, points }) => ({ id, points }))));
  } catch (error) {
    console.error("Could not save drawn strings:", error);
    showToast("Could not save your strings in this browser.");
  }
}

function loadSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (!saved) return { key: "0", scale: "major" };
    const settings = JSON.parse(saved);
    if (!settings || !/^(0|[1-9]|1[01])$/.test(settings.key) ||
        !Object.prototype.hasOwnProperty.call(SCALE_INTERVALS, settings.scale)) {
      throw new TypeError("Saved tuning settings have an invalid format.");
    }
    return settings;
  } catch (error) {
    console.error("Could not load tuning settings:", error);
    showToast("Saved tuning could not be loaded. Using C Major.");
    return { key: "0", scale: "major" };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ key: keySelect.value, scale: scaleSelect.value }));
  } catch (error) {
    console.error("Could not save tuning settings:", error);
    showToast("Could not save your key and scale in this browser.");
  }
}

function stageSize() {
  const rect = stage.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

function polylineLength(points, width, height) {
  let length = 0;
  for (let index = 1; index < points.length; index++) {
    const dx = (points[index].x - points[index - 1].x) * width;
    const dy = (points[index].y - points[index - 1].y) * height;
    length += Math.hypot(dx, dy);
  }
  return length;
}

function noteFromMidi(midi) {
  const noteIndex = (midi % 12 + 12) % 12;
  return {
    midi,
    frequency: 440 * (2 ** ((midi - 69) / 12)),
    name: `${NOTE_NAMES[noteIndex]}${Math.floor(midi / 12) - 1}`,
  };
}

function noteForPoints(points, width, height) {
  if (width === undefined || height === undefined) {
    const size = stageSize();
    width = size.width;
    height = size.height;
  }
  const maxLength = Math.max(120, Math.min(width, height) * 0.95);
  const length = polylineLength(points, width, height);
  const boundedLength = Math.max(maxLength / 4, Math.min(maxLength, length));
  const desiredSemitones = 24 * Math.log2(maxLength / boundedLength);
  const rootMidi = 60 + Number(keySelect.value);
  const intervals = SCALE_INTERVALS[scaleSelect.value];
  let closestSemitone = 0;
  let closestDistance = Infinity;
  for (let semitone = 0; semitone <= 24; semitone++) {
    if (!intervals.includes(semitone % 12)) continue;
    const distance = Math.abs(semitone - desiredSemitones);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestSemitone = semitone;
    }
  }
  return { ...noteFromMidi(rootMidi + closestSemitone), length };
}

function noteForString(string, width, height) {
  return noteForPoints(string.points, width, height);
}

function hueForMidi(midi) {
  const progress = Math.max(0, Math.min(1, (midi - 48) / 36));
  return 205 + progress * 130;
}

function renderStrings() {
  list.replaceChildren();
  stringCount.textContent = String(strings.length).padStart(2, "0");
  const { width, height } = stageSize();
  stageTuning.textContent = `${keySelect.options[keySelect.selectedIndex].text} ${scaleSelect.value.toUpperCase()}`;
  strings.forEach((string, index) => {
    const note = noteForString(string, width, height);
    const row = document.createElement("div");
    row.className = `string-row${string.id === selectedStringId ? " selected" : ""}`;
    row.style.setProperty("--row-color", `hsl(${hueForMidi(note.midi)} 92% 76%)`);

    const playButton = document.createElement("button");
    playButton.className = "note-button";
    playButton.type = "button";
    playButton.textContent = note.name;
    playButton.setAttribute("aria-label", `Play string ${index + 1}, ${note.name}`);
    playButton.addEventListener("click", () => {
      selectedStringId = string.id;
      renderStrings();
      playString(string.id);
    });

    const length = document.createElement("span");
    length.className = "string-length";
    length.textContent = `${Math.round(note.length)} px`;
    length.title = "Draw a longer or shorter line to change its pitch";

    const removeButton = document.createElement("button");
    removeButton.className = "remove-string-button";
    removeButton.type = "button";
    removeButton.textContent = "×";
    removeButton.title = `Remove string ${index + 1}`;
    removeButton.setAttribute("aria-label", `Remove string ${index + 1}`);
    removeButton.addEventListener("click", () => removeString(string.id));

    row.append(playButton, length, removeButton);
    list.append(row);
  });
  if (!strings.length) {
    const empty = document.createElement("p");
    empty.className = "empty-strings";
    empty.textContent = "No strings yet. Pinch and draw in the frame, or click and drag.";
    list.append(empty);
  }
  const hasSelection = strings.some(string => string.id === selectedStringId);
  removeSelectedButton.disabled = !hasSelection;
  clearStringsButton.disabled = strings.length === 0;
}

function resizeCanvas() {
  const { width, height } = stageSize();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function pointInPixels(point, width, height) {
  return { x: point.x * width, y: point.y * height };
}

function stringColor(note) {
  return `hsl(${hueForMidi(note.midi)} 95% 76%)`;
}

function drawPolyline(points, width, height, color, thickness, time, vibration = 0) {
  if (points.length < 2) return;
  ctx.beginPath();
  points.forEach((point, index) => {
    const pixel = pointInPixels(point, width, height);
    let x = pixel.x;
    let y = pixel.y;
    if (vibration > 0 && index > 0 && index < points.length - 1) {
      const before = pointInPixels(points[index - 1], width, height);
      const after = pointInPixels(points[index + 1], width, height);
      const dx = after.x - before.x;
      const dy = after.y - before.y;
      const length = Math.max(1, Math.hypot(dx, dy));
      const wave = Math.sin(time * 0.032 + index * 0.75) * vibration;
      x += (-dy / length) * wave;
      y += (dx / length) * wave;
    }
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = thickness > 3 ? 20 : 12;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawNoteLabel(points, note, width, height) {
  const bottomPoint = points.reduce((lowest, point) => point.y > lowest.y ? point : lowest);
  const label = pointInPixels(bottomPoint, width, height);
  const text = `${note.name} · ${Math.round(note.frequency)} Hz · ${Math.round(note.length)} px`;
  ctx.font = '9px "DM Mono", monospace';
  const textWidth = ctx.measureText(text).width;
  label.x = Math.max(textWidth / 2 + 7, Math.min(width - textWidth / 2 - 7, label.x));
  label.y = Math.min(height - 14, label.y + 16);
  ctx.fillStyle = "rgba(12, 11, 18, .82)";
  ctx.fillRect(label.x - textWidth / 2 - 6, label.y - 9, textWidth + 12, 18);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = stringColor(note);
  ctx.shadowColor = stringColor(note);
  ctx.shadowBlur = 10;
  ctx.fillText(text, label.x, label.y);
  ctx.shadowBlur = 0;
}

function drawString(string, width, height, time) {
  const note = noteForString(string, width, height);
  const isSelected = string.id === selectedStringId;
  const age = Number.isFinite(string.lastPlayedAt) ? performance.now() - string.lastPlayedAt : Infinity;
  const vibration = age < 650 ? 8 * (1 - age / 650) : 0;
  const color = stringColor(note);
  drawPolyline(string.points, width, height, color, isSelected ? 3 : 2, time, vibration);
  drawNoteLabel(string.points, note, width, height);

  if (isSelected) {
    for (const endpoint of [string.points[0], string.points[string.points.length - 1]]) {
      const pixel = pointInPixels(endpoint, width, height);
      ctx.beginPath();
      ctx.arc(pixel.x, pixel.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
}

function drawDraft(draft, width, height, time) {
  const note = noteForPoints(draft.points, width, height);
  drawPolyline(draft.points, width, height, stringColor(note), 3, time);
  drawNoteLabel(draft.points, note, width, height);
}

function cameraPointToStage(point, width, height) {
  const sourceWidth = video.videoWidth || width;
  const sourceHeight = video.videoHeight || height;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const renderedWidth = sourceWidth * scale;
  const renderedHeight = sourceHeight * scale;
  const cropX = (renderedWidth - width) / 2;
  const cropY = (renderedHeight - height) / 2;
  return {
    x: ((1 - point.x) * renderedWidth - cropX) / width,
    y: (point.y * renderedHeight - cropY) / height,
  };
}

function drawHand(landmarks, width, height, handIndex) {
  const connections = [
    [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15],
    [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
  ];
  const indexColor = handIndex === 0 ? "#ffd0ff" : "#a8ffd9";
  const thumbColor = handIndex === 0 ? "#adf5ff" : "#b3b7ff";
  ctx.strokeStyle = handIndex === 0 ? "rgba(227, 174, 255, .7)" : "rgba(157, 255, 219, .65)";
  ctx.lineWidth = 1.4;
  ctx.shadowColor = handIndex === 0 ? "#ce91ff" : "#81ffd0";
  ctx.shadowBlur = 8;
  connections.forEach(([from, to]) => {
    const start = cameraPointToStage(landmarks[from], width, height);
    const end = cameraPointToStage(landmarks[to], width, height);
    ctx.beginPath();
    ctx.moveTo(start.x * width, start.y * height);
    ctx.lineTo(end.x * width, end.y * height);
    ctx.stroke();
  });
  ctx.shadowBlur = 0;
  landmarks.forEach((point, index) => {
    const position = cameraPointToStage(point, width, height);
    ctx.beginPath();
    ctx.arc(position.x * width, position.y * height, index === 8 || index === 4 ? 4 : 2.2, 0, Math.PI * 2);
    ctx.fillStyle = index === 8 ? indexColor : index === 4 ? thumbColor : "rgba(239, 202, 255, .84)";
    ctx.shadowColor = index === 8 ? indexColor : thumbColor;
    ctx.shadowBlur = index === 8 || index === 4 ? 14 : 0;
    ctx.fill();
  });
  ctx.shadowBlur = 0;
}

function distancePointToSegment(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const amount = lengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (start.x + amount * dx), point.y - (start.y + amount * dy));
}

function orientation(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function pointOnSegment(a, b, point) {
  return point.x >= Math.min(a.x, b.x) &&
    point.x <= Math.max(a.x, b.x) &&
    point.y >= Math.min(a.y, b.y) &&
    point.y <= Math.max(a.y, b.y);
}

function segmentsIntersect(a, b, c, d) {
  const first = orientation(a, b, c);
  const second = orientation(a, b, d);
  const third = orientation(c, d, a);
  const fourth = orientation(c, d, b);
  if (first === 0 && pointOnSegment(a, b, c)) return true;
  if (second === 0 && pointOnSegment(a, b, d)) return true;
  if (third === 0 && pointOnSegment(c, d, a)) return true;
  if (fourth === 0 && pointOnSegment(c, d, b)) return true;
  return ((first > 0 && second < 0) || (first < 0 && second > 0)) &&
    ((third > 0 && fourth < 0) || (third < 0 && fourth > 0));
}

function segmentDistance(a, b, c, d) {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    distancePointToSegment(a, c, d),
    distancePointToSegment(b, c, d),
    distancePointToSegment(c, a, b),
    distancePointToSegment(d, a, b),
  );
}

function distanceToString(point, string, width, height) {
  let nearest = Infinity;
  for (let index = 1; index < string.points.length; index++) {
    const start = pointInPixels(string.points[index - 1], width, height);
    const end = pointInPixels(string.points[index], width, height);
    nearest = Math.min(nearest, distancePointToSegment(point, start, end));
  }
  return nearest;
}

function hitTestString(point, width, height, radius) {
  let hit = null;
  let closest = radius;
  strings.forEach(string => {
    const distance = distanceToString(point, string, width, height);
    if (distance <= closest) {
      hit = string;
      closest = distance;
    }
  });
  return hit;
}

function detectPluck(previous, current, width, height) {
  if (Math.hypot(current.x - previous.x, current.y - previous.y) < 9) return;
  let chosen = null;
  let closest = PLUCK_DISTANCE;
  strings.forEach(string => {
    if (performance.now() - (string.lastPlayedAt || 0) < 240) return;
    for (let index = 1; index < string.points.length; index++) {
      const start = pointInPixels(string.points[index - 1], width, height);
      const end = pointInPixels(string.points[index], width, height);
      const distance = segmentDistance(previous, current, start, end);
      if (distance <= closest) {
        chosen = string;
        closest = distance;
      }
    }
  });
  if (chosen) {
    selectedStringId = chosen.id;
    renderStrings();
    playString(chosen.id);
  }
}

function updateStageStatus() {
  if (drafts.size) {
    stageLabel.textContent = `DRAWING ${drafts.size} STRING${drafts.size === 1 ? "" : "S"}`;
    stageHint.textContent = "NOTE PREVIEW · RELEASE TO SAVE";
    return;
  }
  stageLabel.textContent = cameraStream ? "HAND TRACKING ACTIVE" : "READY TO DRAW";
  stageHint.textContent = cameraStream
    ? "PINCH TO DRAW · ONE INDEX FINGER TO PLAY"
    : "DRAG TO DRAW · CLICK TO PLAY";
}

function beginDrawing(point, source, id, pointerId = null) {
  drafts.set(id, { id, points: [point], source, pointerId });
  updateStageStatus();
  cameraPrompt.classList.add("hidden");
}

function appendDrawingPoint(id, point) {
  const draft = drafts.get(id);
  if (!draft || draft.points.length >= 500) return;
  const { width, height } = stageSize();
  const previous = draft.points[draft.points.length - 1];
  const start = pointInPixels(previous, width, height);
  const end = pointInPixels(point, width, height);
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  if (distance < 4) return;
  const segments = Math.max(1, Math.ceil(distance / 8));
  for (let segment = 1; segment <= segments && draft.points.length < 500; segment++) {
    const amount = segment / segments;
    draft.points.push({
      x: previous.x + (point.x - previous.x) * amount,
      y: previous.y + (point.y - previous.y) * amount,
    });
  }
}

function finishDrawing(id) {
  const completed = drafts.get(id);
  if (!completed) return;
  drafts.delete(id);
  if (completed.source === "pointer") pointerDrawing = false;
  const { width, height } = stageSize();
  const length = polylineLength(completed.points, width, height);
  if (length < MIN_DRAW_LENGTH) {
    showToast("Draw a longer line to make a string.");
  } else {
    const string = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      points: completed.points,
    };
    strings.push(string);
    selectedStringId = string.id;
    saveStrings();
    renderStrings();
    const note = noteForString(string);
    showToast(`${note.name} string saved · ${Math.round(length)} px`);
  }
  updateStageStatus();
}

function handleHandGesture(landmarks, handId, width, height) {
  let state = handStates.get(handId);
  if (!state) {
    state = { previousFinger: null, missedFrames: 0 };
    handStates.set(handId, state);
  }
  state.missedFrames = 0;
  const indexTip = landmarks[8];
  const thumbTip = landmarks[4];
  const finger = cameraPointToStage(indexTip, width, height);
  const thumb = cameraPointToStage(thumbTip, width, height);
  if (finger.x < 0 || finger.x > 1 || finger.y < 0 || finger.y > 1) {
    if (drafts.has(handId)) finishDrawing(handId);
    state.previousFinger = null;
    return;
  }
  const pinchDistance = Math.hypot((finger.x - thumb.x) * width, (finger.y - thumb.y) * height);
  const pinching = pinchDistance < (drafts.has(handId) ? PINCH_RELEASE_DISTANCE : PINCH_START_DISTANCE);

  if (pinching) {
    if (!drafts.has(handId)) beginDrawing(finger, "hand", handId);
    appendDrawingPoint(handId, finger);
    state.previousFinger = null;
    return;
  }
  if (drafts.has(handId)) finishDrawing(handId);
  const pixel = pointInPixels(finger, width, height);
  if (state.previousFinger) detectPluck(state.previousFinger, pixel, width, height);
  state.previousFinger = pixel;
}

function handleMissingHand(handId) {
  const state = handStates.get(handId);
  if (!state) return;
  state.missedFrames++;
  if (state.missedFrames < 4) return;
  if (drafts.has(handId)) finishDrawing(handId);
  handStates.delete(handId);
}

function drawFrame(time) {
  const { width, height } = stageSize();
  if (handLandmarker && video.readyState >= 2) {
    const videoTime = video.currentTime;
    if (videoTime !== lastVideoTime) {
      lastVideoTime = videoTime;
      const timestamp = Math.max(performance.now(), lastDetectionTimestamp + 1);
      lastDetectionTimestamp = timestamp;
      try {
        const result = handLandmarker.detectForVideo(video, timestamp);
        const classifications = result.handedness || result.handednesses || [];
        latestHands = result.landmarks.map((landmarks, index) => {
          const category = classifications[index] && classifications[index][0];
          const label = category && (category.categoryName || category.displayName);
          return { id: label ? `hand-${label}` : `hand-${index}`, landmarks };
        });
        const visibleHands = new Set();
        latestHands.forEach(hand => {
          visibleHands.add(hand.id);
          handleHandGesture(hand.landmarks, hand.id, width, height);
        });
        Array.from(handStates.keys()).forEach(handId => {
          if (!visibleHands.has(handId)) handleMissingHand(handId);
        });
      } catch (error) {
        stopHandTracking(error);
      }
    }
  }

  ctx.clearRect(0, 0, width, height);
  strings.forEach(string => drawString(string, width, height, time));
  drafts.forEach(draft => drawDraft(draft, width, height, time));
  latestHands.forEach((hand, index) => drawHand(hand.landmarks, width, height, index));
  animationFrame = requestAnimationFrame(drawFrame);
}

function stopHandTracking(error) {
  console.error("Hand tracking stopped after a frame-processing error:", error);
  if (handLandmarker) handLandmarker.close();
  handLandmarker = undefined;
  latestHands = [];
  handStates.clear();
  Array.from(drafts.entries()).forEach(([id, currentDraft]) => {
    if (currentDraft.source === "hand") finishDrawing(id);
  });
  statusText.textContent = "Hand tracking error";
  statusDot.classList.remove("active");
  stageLabel.textContent = "TRACKING ERROR";
  stageHint.textContent = "TOGGLE CAMERA OFF AND ON TO RETRY";
  showToast("Hand tracking stopped. Toggle the camera off and on to retry.");
}

function ensureAudio() {
  if (!audioContext) audioContext = new AudioContext();
  if (audioContext.state === "suspended") audioContext.resume();
}

function playString(id, options = {}) {
  const string = strings.find(item => item.id === id);
  if (string) playNote(noteForString(string), { ...options, stringId: id });
}

function playNote(note, options = {}) {
  ensureAudio();
  const start = audioContext.currentTime;
  const duration = options.duration || 1.15;
  const harmonics = new Float32Array([0, 1, .55, .28, .15, .09, .05]);
  const phases = new Float32Array(harmonics.length);
  const wave = audioContext.createPeriodicWave(harmonics, phases, { disableNormalization: false });
  const oscillator = audioContext.createOscillator();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  oscillator.setPeriodicWave(wave);
  oscillator.frequency.setValueAtTime(note.frequency, start);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(7000, note.frequency * 9), start);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.exponentialRampToValueAtTime(.28, start + .012);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(filter).connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + .03);

  if (options.stringId) {
    const string = strings.find(item => item.id === options.stringId);
    if (string) string.lastPlayedAt = performance.now();
  }
  pitchName.textContent = note.name;
  pitchFrequency.textContent = `${Math.round(note.frequency)} HZ`;
  stage.style.setProperty("--note-hue", hueForMidi(note.midi));
  stage.classList.add("flash");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => stage.classList.remove("flash"), 270);

  if (recording && !options.fromPlayback) {
    recordedNotes.push({ midi: note.midi, time: performance.now() - recordingStartedAt });
    updateRecordingUI();
  }
}

function updateRecordingUI() {
  const count = recordedNotes.length;
  playButton.disabled = recording || count === 0;
  recordingLabel.textContent = recording
    ? `${count} ${count === 1 ? "note" : "notes"} captured · perform your melody`
    : count
      ? `${count} ${count === 1 ? "note" : "notes"} captured · ready to play`
      : "Record your performance, then play it back.";
}

function toggleRecording() {
  if (recording) {
    recording = false;
    recordButton.classList.remove("recording");
    recordButtonText.textContent = "Record";
    statusText.textContent = cameraStream ? "Camera ready" : "Camera off";
    updateRecordingUI();
    return;
  }
  stopPlayback();
  recordedNotes = [];
  recording = true;
  recordingStartedAt = performance.now();
  recordButton.classList.add("recording");
  recordButtonText.textContent = "Stop";
  statusText.textContent = "Recording";
  updateRecordingUI();
}

function stopPlayback() {
  playbackTimers.forEach(clearTimeout);
  playbackTimers = [];
}

function playRecording() {
  if (!recordedNotes.length) return;
  stopPlayback();
  const firstTime = recordedNotes[0].time;
  recordedNotes.forEach(({ midi, time }) => {
    const timer = setTimeout(() => playNote(noteFromMidi(midi), { fromPlayback: true }), Math.max(0, time - firstTime));
    playbackTimers.push(timer);
  });
  showToast("Playing your recorded melody");
}

function removeString(id) {
  strings = strings.filter(string => string.id !== id);
  if (selectedStringId === id) selectedStringId = null;
  saveStrings();
  renderStrings();
  if (!strings.length && !cameraStream) {
    cameraPrompt.classList.remove("hidden");
    updateStageStatus();
  }
}

function clearStrings() {
  strings = [];
  selectedStringId = null;
  saveStrings();
  renderStrings();
  if (!cameraStream) {
    cameraPrompt.classList.remove("hidden");
    updateStageStatus();
  }
}

function startPointerDrawing(event) {
  if (event.button !== 0) return;
  const rect = canvas.getBoundingClientRect();
  const point = {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
  };
  const { width, height } = stageSize();
  const pixel = pointInPixels(point, width, height);
  const hit = hitTestString(pixel, width, height, 18);
  if (hit) {
    selectedStringId = hit.id;
    renderStrings();
    playString(hit.id);
    return;
  }
  pointerDrawing = true;
  beginDrawing(point, "pointer", POINTER_DRAFT_ID, event.pointerId);
  canvas.setPointerCapture(event.pointerId);
  event.preventDefault();
}

function continuePointerDrawing(event) {
  const pointerDraft = drafts.get(POINTER_DRAFT_ID);
  if (!pointerDrawing || !pointerDraft || pointerDraft.pointerId !== event.pointerId) return;
  const rect = canvas.getBoundingClientRect();
  appendDrawingPoint(POINTER_DRAFT_ID, {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
  });
  event.preventDefault();
}

function endPointerDrawing(event) {
  const pointerDraft = drafts.get(POINTER_DRAFT_ID);
  if (!pointerDrawing || !pointerDraft || pointerDraft.pointerId !== event.pointerId) return;
  finishDrawing(POINTER_DRAFT_ID);
}

async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast("Camera access needs a secure connection (localhost or HTTPS).");
    return;
  }
  cameraButton.disabled = true;
  promptButton.disabled = true;
  statusText.textContent = "Starting camera…";
  stageLabel.textContent = "CONNECTING CAMERA";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "user" },
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 60 },
      },
      audio: false,
    });
    cameraStream = stream;
    video.srcObject = stream;
    await video.play();
    statusText.textContent = "Loading hand tracking…";
    stageLabel.textContent = "LOADING HAND TRACKING";
    const { FilesetResolver, HandLandmarker } = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
    const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        delegate: "GPU",
      },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.45,
      minHandPresenceConfidence: 0.4,
      minTrackingConfidence: 0.4,
    });
    stage.classList.add("camera-on");
    cameraPrompt.classList.add("hidden");
    statusText.textContent = "Camera ready";
    statusDot.classList.add("active");
    updateStageStatus();
    cameraButtonText.textContent = "Camera on";
    cameraButton.disabled = false;
    cameraButton.setAttribute("aria-pressed", "true");
    handStates.clear();
    latestHands = [];
    lastVideoTime = -1;
    lastDetectionTimestamp = -1;
  } catch (error) {
    if (cameraStream) cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
    video.srcObject = null;
    cameraButton.disabled = false;
    promptButton.disabled = false;
    statusText.textContent = "Camera unavailable";
    updateStageStatus();
    showToast(error.name === "NotAllowedError"
      ? "Camera permission was denied. Allow access in your browser to draw in the air."
      : "Could not start camera tracking. Check your connection and try again.");
    console.error("Unable to start camera hand tracking:", error);
  }
}

function stopCamera() {
  if (cameraStream) cameraStream.getTracks().forEach(track => track.stop());
  cameraStream = null;
  video.srcObject = null;
  handLandmarker = undefined;
  Array.from(drafts.entries()).forEach(([id, currentDraft]) => {
    if (currentDraft.source === "hand") finishDrawing(id);
  });
  handStates.clear();
  latestHands = [];
  lastVideoTime = -1;
  lastDetectionTimestamp = -1;
  stage.classList.remove("camera-on");
  statusDot.classList.remove("active");
  cameraPrompt.classList.toggle("hidden", strings.length > 0);
  statusText.textContent = "Camera off";
  cameraButtonText.textContent = "Enable camera";
  cameraButton.setAttribute("aria-pressed", "false");
  updateStageStatus();
}

strings = loadStrings();
const savedSettings = loadSettings();
keySelect.value = savedSettings.key;
scaleSelect.value = savedSettings.scale;
renderStrings();
resizeCanvas();
cameraPrompt.classList.toggle("hidden", strings.length > 0);
updateStageStatus();

canvas.addEventListener("pointerdown", startPointerDrawing);
canvas.addEventListener("pointermove", continuePointerDrawing);
canvas.addEventListener("pointerup", endPointerDrawing);
canvas.addEventListener("pointercancel", endPointerDrawing);
canvas.addEventListener("lostpointercapture", endPointerDrawing);
cameraButton.addEventListener("click", () => {
  if (cameraStream) stopCamera();
  else startCamera();
});
promptButton.addEventListener("click", startCamera);
recordButton.addEventListener("click", toggleRecording);
playButton.addEventListener("click", playRecording);
clearButton.addEventListener("click", () => {
  recordedNotes = [];
  stopPlayback();
  if (recording) toggleRecording();
  updateRecordingUI();
});
removeSelectedButton.addEventListener("click", () => {
  if (selectedStringId) removeString(selectedStringId);
});
clearStringsButton.addEventListener("click", clearStrings);
keySelect.addEventListener("change", () => {
  saveSettings();
  renderStrings();
});
scaleSelect.addEventListener("change", () => {
  saveSettings();
  renderStrings();
});
window.addEventListener("keydown", event => {
  const target = event.target;
  if ((event.key === "Delete" || event.key === "Backspace") &&
      selectedStringId &&
      !(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) {
    removeString(selectedStringId);
  }
});
window.addEventListener("resize", () => {
  resizeCanvas();
  renderStrings();
});
window.addEventListener("beforeunload", () => {
  if (cameraStream) cameraStream.getTracks().forEach(track => track.stop());
  if (audioContext) audioContext.close();
  cancelAnimationFrame(animationFrame);
});
animationFrame = requestAnimationFrame(drawFrame);
