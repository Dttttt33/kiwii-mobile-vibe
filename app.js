const state = {
  selectedResource: "seed",
  resources: { fruit: 0, seed: 3, dew: 1, wood: 0, iron: 0 },
  plots: {
    tree: { need: { dew: 1 }, complete: false },
    wall: { need: {}, complete: false }
  },
  taps: 0,
  power: true
};

const labels = {
  fruit: "Island Fruit",
  seed: "Wildseed",
  dew: "Morning Dew",
  wood: "Hardwood",
  iron: "Forged Iron"
};

const islandActions = {
  dock: {
    type: "Growing",
    title: "Fruit ripens on the island",
    giveIcon: "./assets/icons/reward-flower.png",
    give: "today",
    getIcon: "./assets/icons/reward-shell-v2.png",
    get: "tomorrow",
    button: "Check",
    next: "This stays here. Come back tomorrow to harvest it from the island.",
    toast: "Tomorrow's fruit is still growing."
  },
  garden: {
    type: "Harvest",
    title: "Pick ripe saltbloom",
    giveIcon: "./assets/icons/reward-flower.png",
    give: "island",
    getIcon: "./assets/icons/reward-seeds.png",
    get: "fruit + kernel",
    button: "Harvest",
    next: "Harvest comes from the island. Fruit goes to your haul; kernel can be replanted.",
    toast: "Harvested fruit and a kernel."
  },
  workshop: {
    type: "Place",
    title: "Place today's wildseed",
    giveIcon: "./assets/icons/reward-seeds.png",
    give: "×3",
    getIcon: "./assets/icons/reward-flower.png",
    get: "growing",
    button: "Process",
    next: "Today's treasure goes onto the island. It becomes tomorrow's harvest.",
    toast: "Wildseed placed. Something will grow here."
  }
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function render() {
  document.body.classList.toggle("power-connected", state.power);

  Object.entries(state.resources).forEach(([key, value]) => {
    const el = $(`#${key}Count`);
    if (el) el.textContent = value;
  });

  $$(".resource").forEach(button => {
    button.classList.toggle("active", button.dataset.resource === state.selectedResource);
    if (button.dataset.resource === "iron") button.classList.toggle("locked", !state.power);
  });

  updatePlot("tree", "treeNeed", needText("tree", "12h", "needs {dew} dew"));

  const progress = Math.min(100, state.taps * 25);
  $("#tapProgress").style.width = `${progress}%`;
  $("#tapHint").textContent = state.taps === 0
    ? "Choose one material. Feed one hungry spot."
    : state.taps < 4
      ? `${state.taps} placed. One corner is close to changing.`
      : "Done for now. The island keeps growing quietly.";
}

function showIslandAction(key) {
  const action = islandActions[key];
  if (!action) return;

  $(".island-drawer")?.classList.add("open");
  $('.app-screen[data-view="island"]')?.classList.add("drawer-open");
  $$(".island-action").forEach(button => {
    button.classList.toggle("active", button.dataset.islandAction === key);
  });

  $("#drawerType").textContent = action.type;
  $("#drawerTitle").textContent = action.title;
  $("#drawerGiveIcon").src = action.giveIcon;
  $("#drawerGive").textContent = action.give;
  $("#drawerGetIcon").src = action.getIcon;
  $("#drawerGet").textContent = action.get;
  $("#drawerNext").textContent = action.next;
  $("#drawerButton").textContent = action.button;
  $("#drawerButton").dataset.currentAction = key;
}

function closeIslandDrawer() {
  $(".island-drawer")?.classList.remove("open");
  $('.app-screen[data-view="island"]')?.classList.remove("drawer-open");
  $$(".island-action").forEach(button => button.classList.remove("active"));
}

function setCircleOpen(open) {
  const screen = $('.app-screen[data-view="island"]');
  const shell = $(".phone-shell");
  const sheet = $(".circle-sheet");
  screen?.classList.toggle("circle-open", open);
  shell?.classList.toggle("circle-open", open);
  sheet?.setAttribute("aria-hidden", String(!open));
}

function flyToBackpack(source, targetSelector = ".resource-dock") {
  const target = $(targetSelector);
  if (!source || !target) return;

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const ghost = source.cloneNode(true);

  ghost.className = "fly-item";
  ghost.style.left = `${from.left + from.width / 2}px`;
  ghost.style.top = `${from.top + from.height / 2}px`;
  ghost.style.setProperty("--fly-x", `${to.left + to.width / 2 - from.left - from.width / 2}px`);
  ghost.style.setProperty("--fly-y", `${to.top + to.height / 2 - from.top - from.height / 2}px`);
  document.body.appendChild(ghost);

  window.setTimeout(() => ghost.remove(), 720);
  target.classList.remove("bump");
  void target.offsetWidth;
  target.classList.add("bump");
}

function flyToSpot(source, selector) {
  const target = $(selector);
  if (!source || !target) return;

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const ghost = source.cloneNode(true);

  ghost.className = "fly-item";
  ghost.style.left = `${from.left + from.width / 2}px`;
  ghost.style.top = `${from.top + from.height / 2}px`;
  ghost.style.setProperty("--fly-x", `${to.left + to.width / 2 - from.left - from.width / 2}px`);
  ghost.style.setProperty("--fly-y", `${to.top + to.height / 2 - from.top - from.height / 2}px`);
  document.body.appendChild(ghost);
  window.setTimeout(() => ghost.remove(), 720);

  target.classList.remove("pulse");
  void target.offsetWidth;
  target.classList.add("pulse");
}

function completeIslandAction(key, trigger) {
  if (key === "garden") {
    state.resources.seed += 1;
    flyToBackpack($("#drawerGetIcon"));
  }

  if (key === "workshop") {
    if (state.resources.seed > 0) state.resources.seed -= 1;
    flyToSpot($("#drawerGiveIcon"), ".workshop-action");
  }

  render();
  toast(islandActions[key]?.toast || "Done.");
  if (trigger) trigger.classList.add("done");
  window.setTimeout(closeIslandDrawer, 520);
}

function needText(plotKey, completeText, template) {
  const plot = state.plots[plotKey];
  if (plot.complete) return completeText;
  return template.replace(/\{(\w+)\}/g, (_, resource) => plot.need[resource] ?? 0);
}

function updatePlot(plotKey, labelId, text) {
  const plot = state.plots[plotKey];
  const el = $(`[data-plot="${plotKey}"]`);
  if (!plot || !el) return;
  el.classList.toggle("complete", plot.complete);
  el.classList.toggle("hungry", !plot.complete);
  $(`#${labelId}`).textContent = text;
}

function harvestAsset(key) {
  if (key !== "flower") return;
  const asset = $(`[data-harvest="${key}"]`);
  if (!asset || asset.classList.contains("harvested")) {
    toast("Already harvested.");
    return;
  }

  state.resources.fruit += 2;
  flyToBackpack(asset.querySelector("img"), ".backpack-stack");
  asset.classList.add("harvested", "regrowing", "pulse");
  asset.querySelector("img").src = "./assets/icons/reward-seeds.png";
  $("#flowerNeed").textContent = "New seed growing";
  render();
  toast("Harvested 2 fruit. Stored in your stack.");
}

function spendOnPlot(plotKey) {
  const plot = state.plots[plotKey];
  let resource = state.selectedResource;

  if (plot.complete) {
    toast("This spot has already changed.");
    return;
  }

  if (!plot.need[resource]) {
    const wanted = Object.keys(plot.need).find(key => plot.need[key] > 0 && state.resources[key] > 0);
    if (!wanted) {
      toast(`${labels[resource]} does not belong here.`);
      return;
    }
    resource = wanted;
    state.selectedResource = wanted;
  }

  if (state.resources[resource] <= 0) {
    toast(`No ${labels[resource]} left for today.`);
    return;
  }

  state.resources[resource] -= 1;
  plot.need[resource] -= 1;
  state.taps += 1;
  flyToSpot($(`[data-resource="${resource}"] img`), `[data-plot="${plotKey}"]`);

  if (Object.values(plot.need).every(value => value <= 0)) {
    plot.complete = true;
    if (plotKey === "tree") {
      const tree = $('[data-plot="tree"]');
      tree?.classList.add("fruiting");
      const img = tree?.querySelector("img");
      if (img) img.src = "./assets/icons/reward-flower.png";
      const timer = tree?.querySelector(".feed-arc i");
      if (timer) timer.textContent = "12h";
    }
    toast(plotCompleteMessage(plotKey));
  } else {
    toast(`${labels[resource]} placed.`);
  }

  render();
}

function plotCompleteMessage(plotKey) {
  return {
    tree: "Fruit started growing for tomorrow.",
    wall: "The stone wall grew one layer."
  }[plotKey];
}

function wakeSync() {
  document.body.classList.remove("wake");
  void document.body.offsetWidth;
  document.body.classList.add("wake");

  state.resources.seed += 3;
  state.resources.dew += 1;
  if (state.power) {
    state.resources.wood += 1;
    state.resources.iron += 1;
    $("#syncHeadline").textContent = "New building materials arrived";
    $("#syncCopy").textContent = "Hard efforts leave stronger traces on the island.";
  } else {
    $("#syncHeadline").textContent = "The coast has new materials";
    $("#syncCopy").textContent = "Seeds, bottles, shells. The island knows what to do with them.";
  }

  state.taps = 0;
  toast("Synced. New materials are available.");
  render();
}

function switchView(view) {
  setCircleOpen(false);
  $$(".app-screen").forEach(screen => screen.classList.toggle("hidden", screen.dataset.view !== view));
  $$(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.viewTarget === view));
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => el.classList.remove("show"), 1900);
}

document.addEventListener("click", event => {
  if (
    $(".island-drawer")?.classList.contains("open") &&
    event.target.closest('[data-view="island"]') &&
    !event.target.closest(".island-drawer") &&
    !event.target.closest("[data-island-action]")
  ) {
    closeIslandDrawer();
    return;
  }

  const resource = event.target.closest("[data-resource]");
  if (resource) {
    const key = resource.dataset.resource;
    if (key === "iron" && !state.power) {
      toast("Forged Iron appears through Power sessions.");
      return;
    }
    state.selectedResource = key;
    render();
    return;
  }

  const harvest = event.target.closest("[data-harvest]");
  if (harvest) {
    harvestAsset(harvest.dataset.harvest);
    return;
  }

  const waiting = event.target.closest("[data-waiting]");
  if (waiting) {
    toast("This fruit is still growing. Come back tomorrow.");
    return;
  }

  const plot = event.target.closest("[data-plot]");
  if (plot) {
    spendOnPlot(plot.dataset.plot);
    return;
  }

  const islandAction = event.target.closest("[data-island-action]");
  if (islandAction) {
    showIslandAction(islandAction.dataset.islandAction);
    return;
  }

  const viewTarget = event.target.closest("[data-view-target]");
  if (viewTarget) {
    switchView(viewTarget.dataset.viewTarget);
    return;
  }

  const action = event.target.closest("[data-action]");
  if (action?.dataset.action === "wake") wakeSync();
  if (action?.dataset.action === "trade") toast("Trade saved.");
  if (action?.dataset.action === "island-circle") setCircleOpen(true);
  if (action?.dataset.action === "close-circle") setCircleOpen(false);
  if (action?.dataset.action === "visit-friend") toast("Opening Bo's island.");
  if (action?.dataset.action === "like-friend") toast("Min can see your like.");
  if (action?.dataset.action === "session-detail") toast("Opening Thursday's Power session.");
  if (action?.dataset.action === "share-session") toast("Share card is ready.");
  if (action?.dataset.action === "island-confirm") {
    const key = action.dataset.currentAction || "dock";
    completeIslandAction(key, action);
  }

  const land = event.target.closest("[data-land]");
  if (land) {
    $$(".land-card").forEach(card => card.classList.toggle("active", card === land));
    $("#landType").textContent = land.dataset.land;
    toast(`${land.dataset.land} selected.`);
  }
});

$("#powerToggle").addEventListener("change", event => {
  state.power = event.target.checked;
  if (state.power) {
    state.resources.wood += 1;
    state.resources.iron += 1;
    toast("Power connected. Forged materials unlocked.");
  } else {
    state.selectedResource = state.selectedResource === "iron" ? "seed" : state.selectedResource;
    toast("Back to standard data mode.");
  }
  render();
});

render();
