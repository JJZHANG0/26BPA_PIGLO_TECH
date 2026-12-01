import { icon } from "./icons.js";

export const cycleSeconds = 24;
export const pigments = [
  { name: "Ultramarine", hex: "#304daa" },
  { name: "Burnt sienna", hex: "#b24e32" },
  { name: "Viridian", hex: "#257c69" },
];

export const phases = [
  {
    start: 0,
    sample: 0.08,
    short: "Insert",
    name: "Dip the painted brush",
    zh: "带色画笔入水",
    text: "The painted tip passes through the central opening. A separate ring around the opening holds the clean-water reserve.",
  },
  {
    start: 0.14,
    sample: 0.34,
    short: "Wash",
    name: "Release the pigment",
    zh: "下层搅洗",
    text: "The lower impeller stirs the working water. Watch pigment leave the bristles and spread through the lower vessel.",
  },
  {
    start: 0.43,
    sample: 0.61,
    short: "Settle",
    name: "Let the color settle",
    zh: "颜料下沉",
    text: "The impeller slows. Heavier pigment gathers into flakes and falls into the shallow drawer at the bottom.",
  },
  {
    start: 0.7,
    sample: 0.82,
    short: "Extract",
    name: "Pull out the drawer",
    zh: "侧抽集色仓",
    text: "The loaded drawer slides out at the left end. Its open tray keeps the collected pigment visible as it clears the housing.",
  },
  {
    start: 0.84,
    sample: 0.92,
    short: "Empty",
    name: "Empty and refit",
    zh: "倾倒并复位",
    text: "The tray tips over a collection cup, releasing the flakes. The empty drawer slides back into its seat.",
  },
];

export const phaseAt = (progress) =>
  phases.reduce((index, phase, i) => (progress >= phase.start ? i : index), 0);

export function cyclePanel(color) {
  return `<div class="eyebrow"><i></i> Process simulation</div><h1 class="inspector-title cycle-title">Cleaning <em>cycle.</em></h1>
    <div class="phase-description" aria-live="polite"><span class="mono" id="phase-zh"></span><h3 id="phase-name"></h3><p class="lede small" id="phase-note"></p></div>
    <div class="pigment-picker"><span class="mono">Brush pigment</span><div role="group" aria-label="Brush pigment">${pigments.map((p) => `<button class="paint-chip" style="--pigment:${p.hex}" data-pigment="${p.hex}" aria-label="${p.name}" title="${p.name}" aria-pressed="${p.hex === color}"><i></i></button>`).join("")}</div><span id="pigment-name">${pigments.find((p) => p.hex === color).name}</span></div>
    <div class="timeline"><label class="range-label" for="cycle-time">Cycle progress <output id="cycle-clock" for="cycle-time"></output></label><input id="cycle-time" type="range" min="0" max="1000" value="0" aria-label="Cleaning cycle progress"><div class="phase-steps" role="group" aria-label="Inspect cleaning stages">${phases.map((p, i) => `<button data-phase="${i}">${p.short}</button>`).join("")}</div></div>
    <div class="cycle-actions"><button class="primary" data-action="cycle-play"></button><button class="outline" data-action="cycle-restart">${icon("rotate", 14)} Restart</button></div>
    <p class="concept-note">Concept simulation · time compressed</p>`;
}

export function syncCycle(progress, playing, ready) {
  const slider = document.getElementById("cycle-time");
  if (!slider) return;
  const index = phaseAt(progress),
    phase = phases[index];
  const description = document.querySelector(".phase-description");
  if (description.dataset.activePhase !== String(index)) {
    description.dataset.activePhase = String(index);
    document.getElementById("phase-name").textContent = phase.name;
    document.getElementById("phase-zh").textContent = phase.zh;
    document.getElementById("phase-note").textContent = phase.text;
    document
      .querySelectorAll("button[data-phase]")
      .forEach((button, i) =>
        button.setAttribute("aria-pressed", String(i === index)),
      );
  }
  slider.value = String(Math.round(progress * 1000));
  const clock = document.getElementById("cycle-clock");
  const seconds = Math.floor(progress * cycleSeconds);
  const time = `0:${String(seconds).padStart(2, "0")} / 0:${cycleSeconds}`;
  if (time !== clock.textContent) clock.textContent = time;
  slider.setAttribute("aria-valuetext", `${seconds} seconds, ${phase.name}`);
  const btn = document.querySelector("[data-action=cycle-play]");
  const action = playing ? "Pause" : progress >= 1 ? "Replay" : "Play";
  if (btn.dataset.label !== action) {
    btn.dataset.label = action;
    btn.innerHTML = icon(playing ? "pause" : "play", 15) + action;
  }
  btn.disabled = !ready;
}
