const STORAGE_KEY = "airstrings-drawn-strings-v1";
const SETTINGS_KEY = "airstrings-drawing-settings-v1";
const SCALE_INTERVALS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};
const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const INSTRUMENTS = {
  piano: {
    name: "Piano", category: "KEYBOARD", range: "A0–C8",
    facts: "88 keys cover the full chromatic scale.",
    baseMidi: 48, span: 36, attack: 0.008, peak: 0.25, release: 0.85,
    harmonics: [0, 1, .52, .31, .18, .11, .065, .035],
  },
  organ: {
    name: "Organ", category: "KEYBOARD", range: "C2–C7",
    facts: "Pipe and drawbar organs sustain notes while held.",
    baseMidi: 48, span: 36, attack: 0.025, peak: 0.19, release: 0.13, sustain: true,
    harmonics: [0, 1, .75, .05, .53, .03, .34, .02, .22],
  },
  guitar: {
    name: "Acoustic guitar", category: "PLUCKED STRINGS", range: "E2–E6",
    facts: "Standard open strings: E2 · A2 · D3 · G3 · B3 · E4.",
    baseMidi: 40, span: 24, attack: 0.004, peak: 0.28, release: 0.7,
    harmonics: [0, 1, .78, .46, .28, .17, .09, .045],
  },
  harp: {
    name: "Harp", category: "PLUCKED STRINGS", range: "C1–G7",
    facts: "Seven pedals change each string's pitch by a semitone.",
    baseMidi: 36, span: 36, attack: 0.003, peak: 0.26, release: 0.9,
    harmonics: [0, 1, .64, .39, .22, .13, .075, .04],
  },
  violin: {
    name: "Violin", category: "BOWED STRINGS", range: "G3–E7",
    facts: "Tuned in fifths: G3 · D4 · A4 · E5.",
    baseMidi: 55, span: 24, attack: 0.045, peak: 0.18, release: 0.16, sustain: true, vibrato: 4.5,
    harmonics: [0, 1, .77, .62, .48, .36, .25, .17, .11],
  },
  cello: {
    name: "Cello", category: "BOWED STRINGS", range: "C2–A5",
    facts: "Its four strings are tuned C2 · G2 · D3 · A3.",
    baseMidi: 36, span: 24, attack: 0.06, peak: 0.2, release: 0.18, sustain: true, vibrato: 3,
    harmonics: [0, 1, .69, .52, .4, .29, .19, .12, .075],
  },
  "drum-kit": {
    name: "Drum kit", category: "PERCUSSION", range: "Unpitched",
    facts: "Strings trigger kit hits: kick · snare · tom · hats · cymbal.",
    baseMidi: 36, span: 24,
    pads: [
      { name: "Kick", midi: 36, type: "kick" },
      { name: "Snare", midi: 38, type: "snare" },
      { name: "Low tom", midi: 45, type: "tom" },
      { name: "Closed hat", midi: 42, type: "hat" },
      { name: "Open hat", midi: 46, type: "open-hat" },
      { name: "Crash", midi: 49, type: "crash" },
    ],
  },
  xylophone: {
    name: "Xylophone", category: "PERCUSSION · PITCHED", range: "F4–C8",
    facts: "Each wooden bar plays a distinct pitched note.",
    baseMidi: 65, span: 24, attack: 0.003, peak: 0.24, release: 0.5,
    harmonics: [0, 1, .82, .33, .12, .035, .012],
  },
  flute: {
    name: "Flute", category: "WOODWIND", range: "C4–D7",
    facts: "A C flute sounds written notes at concert pitch.",
    baseMidi: 60, span: 24, attack: 0.035, peak: 0.17, release: 0.12, sustain: true,
    harmonics: [0, 1, .095, .024, .012, .006],
  },
  clarinet: {
    name: "Clarinet", category: "WOODWIND", range: "E3–C7",
    facts: "Its cylindrical bore gives the low notes a mellow tone.",
    baseMidi: 52, span: 24, attack: 0.025, peak: 0.18, release: 0.13, sustain: true,
    harmonics: [0, 1, 0, .66, 0, .4, 0, .24, 0, .14],
  },
  trumpet: {
    name: "Trumpet", category: "BRASS", range: "F♯3–D6",
    facts: "The common B♭ trumpet sounds a whole step below written pitch.",
    baseMidi: 58, span: 24, attack: 0.018, peak: 0.2, release: 0.11, sustain: true,
    harmonics: [0, 1, .81, .68, .55, .43, .33, .24, .16],
  },
  trombone: {
    name: "Trombone", category: "BRASS", range: "E2–B♭5",
    facts: "A slide changes pitch continuously before each note settles.",
    baseMidi: 40, span: 24, attack: 0.04, peak: 0.2, release: 0.13, sustain: true,
    harmonics: [0, 1, .62, .55, .42, .32, .22, .15],
  },
};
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
const instrumentSelect = document.querySelector("#instrumentSelect");
const instrumentImage = document.querySelector("#instrumentImage");
const instrumentCategory = document.querySelector("#instrumentCategory");
const instrumentName = document.querySelector("#instrumentName");
const instrumentFacts = document.querySelector("#instrumentFacts");
const instrumentRange = document.querySelector("#instrumentRange");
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
    if (!saved) return { key: "0", scale: "major", instrument: "piano" };
    const settings = JSON.parse(saved);
    if (!settings || !/^(0|[1-9]|1[01])$/.test(settings.key) ||
        !Object.prototype.hasOwnProperty.call(SCALE_INTERVALS, settings.scale) ||
        (settings.instrument !== undefined && !Object.prototype.hasOwnProperty.call(INSTRUMENTS, settings.instrument))) {
      throw new TypeError("Saved tuning settings have an invalid format.");
    }
    return { ...settings, instrument: settings.instrument || "piano" };
  } catch (error) {
    console.error("Could not load tuning settings:", error);
    showToast("Saved tuning could not be loaded. Using piano in C Major.");
    return { key: "0", scale: "major", instrument: "piano" };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      key: keySelect.value,
      scale: scaleSelect.value,
      instrument: instrumentSelect.value,
    }));
  } catch (error) {
    console.error("Could not save tuning settings:", error);
    showToast("Could not save your key and scale in this browser.");
  }
}

function selectedInstrument() {
  return INSTRUMENTS[instrumentSelect.value] || INSTRUMENTS.piano;
}

function instrumentArtwork(id) {
  const drawings = {
    piano: '<rect x="13" y="22" width="62" height="34" rx="3"/><path d="M13 48h62M23 48v8m10-8v8m10-8v8m10-8v8m10-8v8"/><path d="M24 22v16m12-16v16m12-16v16m12-16v16" class="dark"/>',
    organ: '<path d="M18 18v20m9-24v24m9-21v21m9-17v17m9-22v22m9-18v18" class="thin"/><rect x="13" y="39" width="62" height="19" rx="3"/><path d="M13 50h62m-51 0v8m12-8v8m12-8v8m12-8v8"/>',
    guitar: '<path d="M43 14 38 27c-8-3-17 1-20 9-4 10 4 20 14 20 8 0 14-6 14-14 0-3-1-6-3-8l11-11-11-9Z"/><path d="m48 20 18-10 8 8-17 13m-28 7h13m-15 5h13m-9-10v17" class="thin"/>',
    harp: '<path d="M20 57V25c0-9 9-13 18-13h24l7 45H20Zm8-3 29-39m-25 39 24-36m-20 36 19-32m-14 32 14-27m-8 27 9-22m-3 22 4-17" class="thin"/>',
    violin: '<path d="m43 12-4 13c-8-4-15 1-13 9 1 4 4 6 4 8s-3 4-4 8c-2 8 5 13 13 8l5-4 5 4c8 5 15 0 13-8-1-4-4-6-4-8s3-4 4-8c2-8-5-13-13-9l-4-13h-2Zm1 2v48m-5-29h10m-10 13h10" class="thin"/>',
    cello: '<path d="m43 10-3 17c-10-4-18 2-15 11 2 5 5 7 5 9s-3 5-4 10c-2 9 7 13 15 7l4-4 5 4c8 6 17 2 15-7-1-5-4-8-4-10s3-4 5-9c3-9-5-15-15-11l-4-17h-4Zm2 3v52m-8-32h16m-15 15h14" class="thin"/>',
    "drum-kit": '<ellipse cx="43" cy="45" rx="20" ry="12"/><ellipse cx="43" cy="45" rx="13" ry="7"/><path d="M18 20h20v13H18zm30 1h18v12H48zM28 58v6m30-6v6M20 64h18m18 0h14"/><path d="M22 17h13m21 1h12" class="thin"/>',
    xylophone: '<path d="m17 23 45 5-3 7-45-5zm-4 12 45 5-3 7-45-5zm-3 12 45 5-3 7-45-5z"/><path d="m55 13 17 8m-4-11-17 19" class="thin"/>',
    flute: '<path d="m15 42 55-8 2 8-55 8z"/><path d="m27 39 2 8m8-10 2 8m8-10 2 8m8-10 2 8m8-10 2 8" class="thin"/>',
    clarinet: '<path d="m36 15 12 2 2 34-16-2zm-5 34h19l-2 9-15-2zm6-26h10m-9 8h10m-9 8h10" class="thin"/>',
    trumpet: '<path d="M17 36h30l20-13v34L47 44H17zm30 0v8m-20-8v8"/><path d="M30 45v11m10-11v11m10-12v10m-25-24v6m10-6v6m10-6v6" class="thin"/>',
    trombone: '<path d="M14 26h45l12 8H14zm0 19h45l12 8H14z"/><path d="M24 26v27m10-27v27m10-27v27m10-27v27" class="thin"/>',
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 72" fill="none" stroke="#e2c3ff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="instrument-glow" x1="12" y1="12" x2="76" y2="60" gradientUnits="userSpaceOnUse"><stop stop-color="#e0adff"/><stop offset="1" stop-color="#80dfff"/></linearGradient></defs><g stroke="url(#instrument-glow)">${drawings[id] || drawings.piano}</g><style>.dark{stroke:#15121c;stroke-width:4}.thin{stroke-width:1.6}</style></svg>`;
}

function renderInstrumentInfo() {
  const instrument = selectedInstrument();
  instrumentImage.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(instrumentArtwork(instrumentSelect.value))}`;
  instrumentImage.alt = `${instrument.name} illustration`;
  instrumentCategory.textContent = instrument.category;
  instrumentName.textContent = instrument.name;
  instrumentFacts.textContent = instrument.facts;
  instrumentRange.textContent = instrument.pads
    ? `DRUM HITS · ${instrument.pads.map(pad => pad.name).join(" · ")}`
    : `NOTE RANGE · ${instrument.range}`;
  const isUnpitched = Boolean(instrument.pads);
  keySelect.disabled = isUnpitched;
  scaleSelect.disabled = isUnpitched;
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
  const instrument = selectedInstrument();
  if (instrument.pads) {
    const position = (1 - boundedLength / maxLength) / .75;
    const padIndex = Math.round(position * (instrument.pads.length - 1));
    const pad = instrument.pads[padIndex];
    return { ...noteFromMidi(pad.midi), name: pad.name, type: pad.type, pitched: false, length };
  }
  const desiredSemitones = (instrument.span / 2) * Math.log2(maxLength / boundedLength);
  const rootOffset = (Number(keySelect.value) - (instrument.baseMidi % 12) + 12) % 12;
  const rootMidi = instrument.baseMidi + rootOffset;
  const intervals = SCALE_INTERVALS[scaleSelect.value];
  let closestSemitone = 0;
  let closestDistance = Infinity;
  for (let semitone = 0; semitone <= instrument.span; semitone++) {
    if (!intervals.includes(semitone % 12)) continue;
    const distance = Math.abs(semitone - desiredSemitones);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestSemitone = semitone;
    }
  }
  return { ...noteFromMidi(rootMidi + closestSemitone), length, pitched: true };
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
  const instrument = selectedInstrument();
  stageTuning.textContent = instrument.pads
    ? `${instrument.name.toUpperCase()}`
    : `${instrument.name.toUpperCase()} · ${keySelect.options[keySelect.selectedIndex].text} ${scaleSelect.value.toUpperCase()}`;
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
  const pitchLabel = note.pitched ? `${Math.round(note.frequency)} Hz` : "DRUM HIT";
  const text = `${note.name} · ${pitchLabel} · ${Math.round(note.length)} px`;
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

function playDrum(note) {
  const start = audioContext.currentTime;
  const duration = note.type === "crash" ? 1 : note.type === "open-hat" ? 0.42 : 0.22;
  const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * duration), audioContext.sampleRate);
  const noise = buffer.getChannelData(0);
  for (let index = 0; index < noise.length; index++) {
    noise[index] = (Math.random() * 2 - 1) * (1 - index / noise.length);
  }
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = note.type.includes("hat") || note.type === "crash" ? "highpass" : "lowpass";
  filter.frequency.setValueAtTime(note.type.includes("hat") || note.type === "crash" ? 5500 : 1800, start);
  const noiseGain = audioContext.createGain();
  noiseGain.gain.setValueAtTime(note.type === "kick" ? .055 : .22, start);
  noiseGain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  source.connect(filter).connect(noiseGain).connect(audioContext.destination);
  source.start(start);
  source.stop(start + duration);

  if (note.type === "kick" || note.type === "tom" || note.type === "snare") {
    const oscillator = audioContext.createOscillator();
    const toneGain = audioContext.createGain();
    oscillator.type = "sine";
    const initialFrequency = note.type === "kick" ? 145 : note.type === "tom" ? 190 : 185;
    const finalFrequency = note.type === "kick" ? 42 : note.type === "tom" ? 75 : 120;
    const toneDuration = note.type === "kick" ? .24 : .17;
    oscillator.frequency.setValueAtTime(initialFrequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(finalFrequency, start + toneDuration);
    toneGain.gain.setValueAtTime(note.type === "snare" ? .12 : .34, start);
    toneGain.gain.exponentialRampToValueAtTime(.0001, start + toneDuration);
    oscillator.connect(toneGain).connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + toneDuration);
  }
}

function playNote(note, options = {}) {
  ensureAudio();
  const start = audioContext.currentTime;
  const instrument = INSTRUMENTS[options.instrumentId || instrumentSelect.value] || INSTRUMENTS.piano;
  if (instrument.pads) {
    playDrum(note);
  } else {
    const duration = options.duration || 1.15;
    const harmonics = new Float32Array(instrument.harmonics);
    const imaginary = new Float32Array(harmonics.length);
    const wave = audioContext.createPeriodicWave(harmonics, imaginary, { disableNormalization: false });
    const oscillator = audioContext.createOscillator();
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    oscillator.setPeriodicWave(wave);
    oscillator.frequency.setValueAtTime(note.frequency, start);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(9000, note.frequency * 10), start);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(instrument.peak, start + instrument.attack);
    if (instrument.sustain) {
      gain.gain.setValueAtTime(instrument.peak, start + Math.max(instrument.attack, duration - instrument.release));
    }
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(filter).connect(gain).connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + .03);

    if (instrument.vibrato) {
      const vibrato = audioContext.createOscillator();
      const vibratoDepth = audioContext.createGain();
      vibrato.frequency.setValueAtTime(5.2, start);
      vibratoDepth.gain.setValueAtTime(note.frequency * (2 ** (instrument.vibrato / 1200) - 1), start);
      vibrato.connect(vibratoDepth).connect(oscillator.frequency);
      vibrato.start(start + instrument.attack);
      vibrato.stop(start + duration);
    }
  }

  if (options.stringId) {
    const string = strings.find(item => item.id === options.stringId);
    if (string) string.lastPlayedAt = performance.now();
  }
  pitchName.textContent = note.name;
  pitchFrequency.textContent = note.pitched === false ? "PERCUSSION" : `${Math.round(note.frequency)} HZ`;
  stage.style.setProperty("--note-hue", hueForMidi(note.midi));
  stage.classList.add("flash");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => stage.classList.remove("flash"), 270);

  if (recording && !options.fromPlayback) {
    recordedNotes.push({
      note: { ...note },
      instrumentId: options.instrumentId || instrumentSelect.value,
      time: performance.now() - recordingStartedAt,
    });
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
  recordedNotes.forEach(({ note, instrumentId, time }) => {
    const timer = setTimeout(() => playNote(note, { instrumentId, fromPlayback: true }), Math.max(0, time - firstTime));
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
instrumentSelect.value = savedSettings.instrument;
renderInstrumentInfo();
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
instrumentSelect.addEventListener("change", () => {
  saveSettings();
  renderInstrumentInfo();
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
