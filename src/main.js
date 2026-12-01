import "./styles.css";
import { icon, wordmark } from "./icons.js";
import { parts, assemblyParts, materials, views } from "./catalog.js";
import { cyclePanel, syncCycle, phases, pigments } from "./cycle-panel.js";
import { ProductViewer } from "./viewer.js";

const catalog = [...parts, ...assemblyParts];
const $ = (s) => document.querySelector(s);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const state = {
  section: "overview",
  selected: null,
  finish: "white",
  material: "abs",
  pose: "45°",
  progress: 0,
  auto: false,
  pins: false,
  internal: false,
  dial: 0,
  cycleTime: 0,
  cyclePlaying: false,
  pigment: pigments[0].hex,
  modelReady: false,
};
let viewer;
const actions = (act, ico, label) =>
  `<button type="button" data-action="${act}" class="tool" title="${label}" aria-label="${label}">${icon(ico)}</button>`;
const swatches = () =>
  `<div class="finish-row"><div class="swatches" role="group" aria-label="Product finish">${["white", "black"].map((key, i) => `<button class="swatch ${key}" data-finish="${key}" aria-label="${i ? "Shadow Black" : "Morning White"}" aria-pressed="${state.finish === key}" title="${i ? "Shadow Black" : "Morning White"}"><i></i></button>`).join("")}</div><span class="finish-label">${state.finish === "white" ? "Morning White" : "Shadow Black"}</span></div>`;
const cameraButtons = views
  .map(
    (v) =>
      `<button data-pose="${v}" aria-pressed="${v === state.pose}">${v === "45°" ? "45° view" : v}</button>`,
  )
  .join("");
const techRows = parts
  .map(
    (p, i) =>
      `<details class="spec"><summary><span>${p.name}</span><span>${p.material}</span>${icon("plus")}</summary><div><p>${p.description}</p><button class="under" data-part="${i}">Inspect in 3D</button></div></details>`,
  )
  .join("");
const photoParts = [
  ["Water_Reservoir", "reserve"],
  ["Lower_Agitator", "agitator"],
  ["Sedimentation_Tank", "drawer"],
  ["Cleaning_Chamber", "chamber"],
  ["Rotary_Control", "control"],
  ["Observation_Window", "window"],
];
$("#app").innerHTML = `
<header class="header"><a href="#overview" class="brand" aria-label="PIGLO overview">${wordmark}</a><span class="brand-divider"></span><span class="brand-sub">Product Studio</span><nav id="nav" aria-label="Main navigation"><a href="#overview">Overview</a><a href="#cycle">Cleaning cycle</a><a href="#exploded">Exploded view</a><a href="#materials">Materials</a><a href="#technical">Technical details</a></nav><div class="live"><i></i><span id="live-status">Loading model</span></div><button id="menu" aria-expanded="false" aria-controls="nav" aria-label="Toggle navigation">${icon("menu")}</button></header>
<main><section id="studio" aria-label="Interactive product studio"><div class="stage"><div class="stage-grain" aria-hidden="true"></div><div id="viewport" aria-label="Interactive model of the PIGLO brush cleaner"><img id="poster" src="./images/hero-studio.webp" alt="PIGLO in Morning White" onerror="this.hidden=true"><div id="labels"></div><div class="viewer-message" hidden role="status"></div></div>
<div id="intro"></div><div class="rail" aria-label="Model controls">${actions("zoom-in", "plus", "Zoom in")}${actions("zoom-out", "minus", "Zoom out")}<hr>${actions("reset", "rotate", "Reset view")}${actions("fullscreen", "expand", "Expand viewer")}</div>
<div class="gesture">${icon("orbit", 18)}<span class="desktop-hint">Drag to rotate <b>·</b> Scroll to zoom</span><span class="touch-hint">Drag to rotate <b>·</b> Pinch to zoom</span></div></div>
<div class="toolbar"><div class="camera"><span class="mono toolbar-label">${icon("cube", 17)} Camera view</span><div class="poses" role="group" aria-label="Camera view">${cameraButtons}</div></div><div class="toolbar-actions"><button id="pins" data-action="pins" aria-pressed="false">${icon("target", 17)}<span>Hotspots</span></button><span class="divider"></span><button id="auto" data-action="auto" aria-pressed="false"><i class="switch"></i><span>Auto-rotate</span></button></div></div></section>
<section class="anatomy page-section" id="anatomy"><div class="section-head"><div><div class="eyebrow"><i></i> Component study</div><h2>Product anatomy<span>.</span></h2></div><button class="outline" data-action="all-parts" id="all-parts" aria-expanded="false" aria-controls="part-list">${icon("grid", 15)} All components</button></div>
<div id="part-list" class="part-list" hidden>${parts.map((p, i) => `<button data-part="${i}">${p.name}</button>`).join("")}</div>
<div class="cards">${photoParts
  .map(([id, photo]) => {
    const index = parts.findIndex((p) => p.id === id),
      p = parts[index];
    return `<button data-part="${index}" class="part-card"><div class="card-image"><img loading="lazy" src="./images/detail-${photo}.webp" alt="${p.name} detail"><span class="open-part">${icon("plus", 17)}</span></div><div class="card-info"><span>${p.name}</span><small>${p.material}</small></div></button>`;
  })
  .join("")}</div></section>
<section class="collection page-section" id="finishes"><div class="section-head"><div><div class="eyebrow"><i></i> Surface finishes</div><h2>Color collection<span>.</span></h2></div></div><div class="finish-gallery">${["white", "black"].map((key, i) => `<button class="edition" data-edition="${key}" aria-label="View ${i ? "Shadow Black" : "Morning White"} in 3D"><img src="./images/finish-${key}.webp" loading="lazy" alt="PIGLO in ${i ? "Shadow Black" : "Morning White"}"><strong><i class="finish-dot ${key}"></i>${i ? "Shadow Black" : "Morning White"}</strong><span>View in 3D ${icon("cube", 14)}</span></button>`).join("")}</div></section>
<section id="technical" class="technical page-section"><div><div class="eyebrow"><i></i> Design specification</div><h2>Technical details<span>.</span></h2><p>Concept-level construction for a water-based paint brush cleaner. Component proportions follow the industrial design reference.</p></div><div class="specs">${techRows}</div></section>
</main><footer><a class="brand" href="#overview" aria-label="PIGLO overview">${wordmark}</a><span>Clean Brushes. Create Freely.</span><a class="under" href="#overview">Back to overview</a></footer><div class="sr-only" id="announce" role="status" aria-live="polite"></div>`;

function eyebrow(text) {
  return `<div class="eyebrow"><i></i>${text}</div>`;
}
function renderIntro() {
  const p = catalog.find((p) => p.id === state.selected);
  let html;
  if (p) {
    html = `${eyebrow("Component study")}<h1 class="inspector-title">${p.name}<em>.</em></h1><div class="subline">${p.zh} <span> / </span> ${p.material}</div><p class="lede">${p.description}</p>${p.id === "Rotary_Control" ? `<button class="primary" data-action="dial">${icon("rotate")}Turn dial <span class="dial-readout">${state.dial + 1} / 3</span></button>` : ""}${p.id === "Sedimentation_Tank" ? `<a class="primary drawer-link" href="#empty-drawer">${icon("play", 15)} Try emptying the drawer</a>` : ""}<button class="back" data-action="close-part">${icon("close", 14)} Close component</button>`;
  } else if (state.section === "cycle") {
    html = cyclePanel(state.pigment);
  } else if (state.section === "exploded") {
    html = `${eyebrow("Assembly study")}<h1 class="inspector-title">Exploded<br><em>view.</em></h1><p class="lede">Follow the stack from the upper clean-water ring to the lower impeller and slide-out pigment drawer.</p><div class="segment"><button data-assembly="closed">Assembled</button><button data-assembly="open">Exploded</button></div><label class="range-label" for="progress">Explode progress <output id="percent"></output></label><input type="range" min="0" max="100" id="progress" value="${Math.round(state.progress * 100)}"><button class="inline-control" data-action="internal" aria-pressed="${state.internal}">${icon("layers", 16)} Internal structure <i class="switch"></i></button><a class="text-link cycle-entry" href="#cycle">${icon("play", 13)} See the cleaning cycle</a>`;
  } else if (state.section === "materials") {
    const m = materials.find((m) => m.key === state.material);
    html = `${eyebrow("Material explorer")}<h1 class="inspector-title">Material<br><em>library.</em></h1><div class="material-options" role="group" aria-label="Material samples">${materials.map((v) => `<button data-material="${v.key}" aria-label="${v.name}" aria-pressed="${m.key === v.key}" title="${v.name}"><img src="./images/material-${v.key === "metal" ? "aluminum" : v.key}.webp" alt=""><span>${{ abs: "ABS", pc: "PC", pp: "PP", metal: "Alloy", silicone: "Seal" }[v.key]}</span></button>`).join("")}</div><h3>${m.name} <small>${m.zh}</small></h3><div class="subline">${m.use}</div><p class="lede small">${m.description}</p>`;
  } else {
    html = `${eyebrow("Smart brush cleaning device")}<h1>Clean Brushes.<br><em>Create Freely.</em></h1><p class="lede">A considered tool for the artist’s studio. Clean, filter and recirculate water in one compact device.</p><div class="hero-actions"><a class="primary" href="#cycle">${icon("play", 15)} Cleaning cycle</a><button class="text-link" data-action="explode">Exploded view</button></div><div class="finish"><span class="mono">Product finish</span>${swatches()}</div>`;
  }
  $("#intro").innerHTML = html;
  sync();
}
function sync() {
  document.querySelectorAll("nav a").forEach((el) => {
    if (el.hash === "#" + state.section)
      el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  document
    .querySelectorAll("[data-pose]")
    .forEach((el) =>
      el.setAttribute("aria-pressed", String(state.pose === el.dataset.pose)),
    );
  $("#auto").setAttribute("aria-pressed", String(state.auto));
  $("#pins").setAttribute("aria-pressed", String(state.pins));
  $("#studio").dataset.mode = state.selected ? "component" : state.section;
  syncProgress(state.progress);
  syncCycle(state.cycleTime, state.cyclePlaying, state.modelReady);
}
function syncProgress(val) {
  const v = Math.round(val * 100);
  if ($("#percent")) $("#percent").textContent = v + "%";
  if ($("#progress")) $("#progress").value = String(v);
  document
    .querySelectorAll("[data-assembly]")
    .forEach((el) =>
      el.setAttribute(
        "aria-pressed",
        String(el.dataset.assembly === "open" ? v === 100 : v === 0),
      ),
    );
}
function note(s) {
  $("#announce").textContent = s;
}
function toStudio() {
  window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
}
function clearPart() {
  state.selected = null;
  viewer?.select(null);
}
function navigate(hash, scroll = true) {
  const route = hash.replace("#", "") || "overview";
  const key = route === "empty-drawer" ? "cycle" : route;
  viewer?.stopCycle();
  state.cyclePlaying = false;
  $("#nav").classList.remove("open");
  $("#menu").setAttribute("aria-expanded", "false");
  if (key === "technical" || key === "anatomy") {
    state.section = key;
    clearPart();
    viewer?.material(null);
    viewer?.explode(0);
    state.internal = false;
    viewer?.internal(false);
    renderIntro();
    if (scroll)
      document
        .getElementById(key)
        .scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
    return;
  }
  state.section = ["overview", "materials", "exploded", "cycle"].includes(key)
    ? key
    : "overview";
  clearPart();
  state.internal =
    state.section === "materials" &&
    ["silicone", "pp"].includes(state.material);
  state.pose = state.internal ? "Internal" : "45°";
  viewer?.internal(state.internal);
  viewer?.material(state.section === "materials" ? state.material : null);
  viewer?.explode(
    state.section === "exploded"
      ? 1
      : state.section === "materials" && state.material === "silicone"
        ? 0.45
        : 0,
  );
  if (key === "cycle") {
    state.cycleTime = route === "empty-drawer" ? 0.7 : 0;
    viewer?.startCycle(state.pigment, state.cycleTime, !reduced);
  } else viewer?.preset(state.pose);
  renderIntro();
  if (scroll) toStudio();
}
function jump(key) {
  if (location.hash === "#" + key) navigate(key);
  else location.hash = key;
}
function choosePart(id) {
  const p = catalog.find((v) => v.id === id);
  if (!p) return;
  viewer?.stopCycle();
  state.cyclePlaying = false;
  state.selected = id;
  state.internal = [
    "Lower_Agitator",
    "Wash_Zone",
    "Filtration_Module",
    "Sedimentation_Tank",
    "Water_Reservoir",
    "Silicone_Seals",
    "Internal_Support",
  ].includes(id);
  state.pose = "";
  viewer?.material(null);
  viewer?.internal(state.internal);
  if (state.internal && state.progress < 0.45) viewer?.explode(0.58);
  viewer?.select(id);
  renderIntro();
  toStudio();
  note(p.name + ", " + p.material);
}
function setInternal(value) {
  state.internal = value;
  viewer?.internal(value);
  state.pose = value ? "Internal" : "45°";
  viewer?.preset(state.pose);
  renderIntro();
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("button,a");
  if (!el) return;
  if (el.matches('a[href^="#"]') && el.hash === location.hash) {
    e.preventDefault();
    navigate(el.hash);
    return;
  }
  if (el.dataset.part !== undefined) {
    choosePart(parts[Number(el.dataset.part)].id);
    return;
  }
  if (el.dataset.hotspot) {
    choosePart(el.dataset.hotspot);
    return;
  }
  if (el.dataset.edition) {
    state.finish = el.dataset.edition;
    viewer?.finish(state.finish);
    jump("overview");
    return;
  }
  if (el.dataset.finish) {
    state.finish = el.dataset.finish;
    viewer?.finish(state.finish);
    renderIntro();
    note(state.finish === "white" ? "Morning White" : "Shadow Black");
    $(".swatch[aria-pressed=true]")?.focus({ preventScroll: true });
    return;
  }
  if (el.dataset.material) {
    state.material = el.dataset.material;
    state.internal = ["pp", "silicone"].includes(state.material);
    state.pose = state.internal ? "Internal" : "45°";
    viewer?.material(state.material);
    viewer?.internal(state.internal);
    viewer?.explode(state.material === "silicone" ? 0.45 : 0);
    viewer?.preset(state.pose);
    renderIntro();
    document
      .querySelector("[data-material][aria-pressed=true]")
      ?.focus({ preventScroll: true });
    return;
  }
  if (el.dataset.pose) {
    clearPart();
    state.pose = el.dataset.pose;
    state.internal = state.pose === "Internal";
    viewer?.internal(state.internal);
    viewer?.preset(state.pose);
    renderIntro();
    return;
  }
  if (el.dataset.phase !== undefined) {
    viewer?.seekCycle(phases[Number(el.dataset.phase)].sample);
    return;
  }
  if (el.dataset.pigment) {
    state.pigment = el.dataset.pigment;
    viewer?.pigment(state.pigment);
    document
      .querySelectorAll("[data-pigment]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
    $("#pigment-name").textContent = el.getAttribute("aria-label");
    return;
  }
  if (el.dataset.assembly) {
    viewer?.explode(el.dataset.assembly === "open" ? 1 : 0);
    return;
  }
  if (el.id === "menu") {
    let open = $("#nav").classList.toggle("open");
    el.setAttribute("aria-expanded", String(open));
  }
  switch (el.dataset.action) {
    case "cycle-play":
      viewer?.seekCycle(
        state.cycleTime >= 1 ? 0 : state.cycleTime,
        !state.cyclePlaying,
      );
      break;
    case "cycle-restart":
      viewer?.seekCycle(0, true);
      break;
    case "explode":
      jump("exploded");
      break;
    case "internal":
      setInternal(!state.internal);
      break;
    case "close-part":
      if (["technical", "anatomy"].includes(state.section)) jump("overview");
      else navigate(state.section);
      break;
    case "zoom-in":
      viewer?.zoom(0.84);
      break;
    case "zoom-out":
      viewer?.zoom(1.2);
      break;
    case "reset":
      clearPart();
      state.internal = false;
      state.pose = "45°";
      viewer?.internal(false);
      viewer?.preset("45°");
      renderIntro();
      note("Default camera restored");
      break;
    case "auto":
      state.auto = !state.auto;
      viewer?.rotate(state.auto);
      sync();
      break;
    case "pins":
      state.pins = !state.pins;
      viewer?.hotspots(state.pins);
      sync();
      break;
    case "dial":
      state.dial = (state.dial + 1) % 3;
      viewer?.dial(state.dial);
      renderIntro();
      $("[data-action=dial]")?.focus({ preventScroll: true });
      break;
    case "all-parts": {
      const open = $("#part-list").hidden;
      $("#part-list").hidden = !open;
      el.setAttribute("aria-expanded", String(open));
      break;
    }
    case "fullscreen": {
      const studio = $("#studio");
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (studio.classList.contains("expanded")) {
        studio.classList.remove("expanded");
      } else if (studio.requestFullscreen) {
        try {
          await studio.requestFullscreen();
        } catch {
          studio.classList.add("expanded");
        }
      } else {
        studio.classList.add("expanded");
      }
      updateExpandLabel();
      break;
    }
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "cycle-time")
    viewer?.seekCycle(Number(e.target.value) / 1000);
  if (e.target.id === "progress")
    viewer?.explode(Number(e.target.value) / 100, true);
});
window.addEventListener("hashchange", () => navigate(location.hash));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    $("#studio").classList.remove("expanded");
    updateExpandLabel();
    $("#nav").classList.remove("open");
    $("#menu").setAttribute("aria-expanded", "false");
    if (state.selected) navigate(state.section);
  }
});
renderIntro();
async function start() {
  try {
    viewer = new ProductViewer($("#viewport"), {
      progress: (v) => {
        state.progress = v;
        syncProgress(v);
      },
      cycle: (progress, playing) => {
        state.cycleTime = progress;
        state.cyclePlaying = playing;
        syncCycle(progress, playing, state.modelReady);
      },
      select: choosePart,
      blank: () => {
        if (state.selected)
          navigate(
            state.section === "anatomy" || state.section === "technical"
              ? "overview"
              : state.section,
          );
      },
      orbit: () => {
        state.pose = "";
        sync();
      },
      error: () => {
        showFailure();
      },
    });
    await viewer.load();
    state.modelReady = true;
    $("#poster").hidden = true;
    $("#live-status").textContent = "Live 3D";
    $(".live").classList.add("ready");
    viewer.finish(state.finish);
    viewer.rotate(state.auto);
    viewer.hotspots(state.pins);
    if (state.selected) choosePart(state.selected);
    else navigate(location.hash, false);
    if (location.hash === "#technical" || location.hash === "#anatomy")
      document.querySelector(location.hash)?.scrollIntoView();
  } catch (error) {
    console.error("PIGLO viewer:", error);
    showFailure();
  }
}
function updateExpandLabel() {
  const active =
    Boolean(document.fullscreenElement) ||
    $("#studio").classList.contains("expanded");
  const label = active ? "Exit expanded viewer" : "Expand viewer";
  const button = $("[data-action=fullscreen]");
  button.title = label;
  button.setAttribute("aria-label", label);
}
document.addEventListener("fullscreenchange", updateExpandLabel);
function showFailure() {
  $("#live-status").textContent = "Studio render";
  const msg = $(".viewer-message");
  msg.hidden = false;
  msg.innerHTML =
    'Live 3D is unavailable. <a href="./models/piglo.glb" download>Download the model</a> or <button onclick="location.reload()">retry</button>.';
}
navigate(location.hash, false);
start();
