import { uiIcon } from "./ui-icons.js";

const STORAGE = "everwild.interface.v1";
// Count completed gameplay frames over their actual elapsed time, including
// loading hitches. Paused/photo frames are not submitted by the game loop.
export function createFrameRateMeter() {
  let elapsed=0,frames=0,value=null,peak=0,slow=0,peakMs=0,stalls=0;
  return {update(ms){
    if(!Number.isFinite(ms)||ms<=0)return value;
    elapsed+=ms;frames++;peak=Math.max(peak,ms);if(ms>50)slow++;
    if(elapsed>=1000){value=Math.round(frames*1000/elapsed);peakMs=Math.round(peak);stalls=slow;elapsed=frames=peak=slow=0;}
    return value;
  },get peakMs(){return peakMs;},get stalls(){return stalls;},
   reset(){elapsed=frames=peak=slow=peakMs=stalls=0;value=null;}};
}
// Keep trackpad gestures inside the game without breaking its photo strip.
export function handleHorizontalNavigation(event) {
  if (!event.deltaX || event.ctrlKey) return;
  const strip = event.target.closest?.(".album-grid");
  if (strip && Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1;
    strip.scrollLeft += event.deltaX * unit;
  }
  event.preventDefault();
}
const defaults = {
  sensitivity: 1,
  sound: 70,
  radio: 70,
  minimal: false,
  motion: false,
  fps: false,
};
export function readUISettings(storage,key=STORAGE) {
  let saved = {};
  try {
    saved =
      JSON.parse(
        (storage ?? globalThis.localStorage).getItem(key) || "{}",
      ) || {};
  } catch {}
  const finite = (key, min, max) =>
    Number.isFinite(saved[key])
      ? Math.max(min, Math.min(max, saved[key]))
      : defaults[key];
  return {
    sensitivity: finite("sensitivity", 0.5, 1.5),
    sound: finite("sound", 0, 100),
    radio: finite("radio", 0, 100),
    minimal: saved.minimal === true,
    motion: saved.motion === true,
    fps: saved.fps === true,
  };
}

/** One navigation and focus owner for the title, pause and their submenus. */
export function createGameUI() {
  const app = document.getElementById("app"),
    hud = document.getElementById("game-hud");
  const game = document.getElementById("game");
  // Optional local display for checking frame pacing on a real device.
  // The URL never overwrites the player's saved HUD preference.
  const params=new URLSearchParams(location.search),timings=params.get('stats')==='1';
  const settingsKey=STORAGE+(params.has('qa')?'.qa':'');
  const frameRate=createFrameRateMeter(),fpsOutput=document.createElement("output");
  fpsOutput.className="fps-meter";fpsOutput.hidden=true;fpsOutput.setAttribute("aria-live","off");hud.append(fpsOutput);
  game.tabIndex = -1;
  const menu = document.createElement("section");
  menu.className = "game-menu pause-menu";
  menu.hidden = true;
  menu.tabIndex = -1;
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-label", "Elsewhere");
  menu.innerHTML = `<div class="menu-backdrop" aria-hidden="true"></div>
    <header class="pause-bar" data-pause-only hidden>
      <div class="pause-brand">ELSEWHERE</div>
      <nav class="pause-tabs" aria-label="Pause menu">
        <button type="button" data-menu-action="map">Map</button>
        <button type="button" data-menu-action="field-guide">Places</button>
        <button type="button" data-menu-action="controls">Controls</button>
        <button type="button" data-menu-action="settings">Settings</button>
        <button type="button" data-menu-action="game">Game</button>
      </nav>
      <button class="resume-drive" type="button" data-menu-action="drive"><kbd>Esc</kbd> Resume</button>
    </header>
    <div class="menu-topline"><button class="menu-back text-button" type="button" data-menu-back>${uiIcon("arrow")}<span>Back</span></button></div>
    <div class="menu-layout"><div class="menu-left"><div class="menu-identity"><h1 id="menu-title">ELSEWHERE</h1></div>
    <nav class="menu-navigation" aria-label="Main menu">
      <button type="button" data-menu-action="drive" class="menu-item"><span>Drive</span></button>
      <button type="button" data-menu-action="new-journey" class="menu-item" hidden>New Story</button>
      <button type="button" data-menu-action="free" class="menu-item">Free Roam</button>
      <button type="button" data-menu-action="drives" class="menu-item" data-home-only><span>Scenic drives</span></button>
      <button type="button" data-menu-action="settings" class="menu-item"><span>Settings</span></button>
      <button type="button" id="phone-controller" data-menu-action="phone-controller" class="text-button journey-phone" aria-haspopup="dialog">Phone controller</button>
      <p data-save-notice hidden role="status"></p>
    </nav></div>
    <div class="menu-content">
      <section data-menu-panel="overview" aria-hidden="true"></section>
      <section data-menu-panel="map" hidden aria-label="Mere County map"></section>
      <section data-menu-panel="new-journey" class="menu-panel" hidden>
        <h2>Start a new journey?</h2>
        <p>This replaces your current Elsewhere journey, including the roads you remember. Free Roam and settings stay as they are.</p>
        <button type="button" data-menu-action="cancel" class="menu-item">Keep current journey</button>
        <button type="button" data-menu-action="start-over" class="menu-item">Start again</button>
        <p data-reset-failed role="alert" hidden>Couldn’t save a new journey. Your current journey is still in place.</p>
      </section>
      <section data-menu-panel="game" class="menu-panel" hidden>
        <h2>Game</h2>
        <button type="button" data-menu-action="drives" class="menu-item">Scenic drives</button>
        <button type="button" data-menu-action="reset" class="menu-item">Repair and reset car</button>
        <button type="button" data-menu-action="phone-controller" class="menu-item" aria-haspopup="dialog">Phone controller</button>
        <button type="button" data-menu-action="title" class="menu-item">Main menu</button>
      </section>
      <section data-menu-panel="drives" class="menu-panel" hidden>
        <h2>Scenic drives</h2>
        <div class="drive-list">
          <a href="?route=sound&amp;view=chase"><span>The Narrows</span><small>Tidal coast · 6.1 km</small></a>
          <a href="?route=crescent&amp;view=chase"><span>Crescent Water</span><small>Mountain pass · 17.3 km</small></a>
          <a href="?route=meridian&amp;view=chase"><span>North Meridian</span><small>Cloud pass · 3 hairpins · 2.14 km</small></a>
          <a href="?route=keeper&amp;view=chase"><span>Keeper’s Pier</span><small>Greywater Coast · 800 m to the quay</small></a>
        </div>
        <p>Choose a road to load a new drive.</p>
      </section>
      <section data-menu-panel="controls" class="menu-panel" hidden><h2>Controls</h2>
        <dl class="control-list"><div><dt>Drive forward</dt><dd><kbd>W</kbd><kbd>↑</kbd></dd></div><div><dt>Steer</dt><dd><kbd>A</kbd><kbd>D</kbd></dd></div><div><dt>Look around</dt><dd>Two-finger scroll or drag</dd></div><div><dt>Reverse</dt><dd><kbd>S</kbd><kbd>↓</kbd></dd></div><div><dt>Brake</dt><dd><kbd>B</kbd></dd></div><div><dt>Handbrake</dt><dd><kbd>SPACE</kbd></dd></div><div><dt>Ignition when parked</dt><dd><kbd>E</kbd></dd></div><div data-patrol><dt>Read log when parked</dt><dd><kbd>L</kbd></dd></div><div data-patrol><dt>Maintenance radio</dt><dd><kbd>Y</kbd></dd></div><div><dt>Wipers · Auto, Off, Intermittent, Low, High</dt><dd><kbd>V</kbd></dd></div><div><dt>Single wipe</dt><dd><kbd>Shift</kbd><kbd>V</kbd></dd></div><div><dt>Change driving view</dt><dd><kbd>C</kbd></dd></div><div><dt>Instant camera</dt><dd><kbd>P</kbd></dd></div><div><dt>Map / resume</dt><dd><kbd>M</kbd></dd></div><div><dt>Browse places on the map</dt><dd><kbd>←</kbd><kbd>→</kbd></dd></div><div><dt>Set route / clear route</dt><dd><kbd>Enter</kbd><kbd>Backspace</kbd></dd></div><div><dt>World radio / tuning</dt><dd><kbd>T</kbd><kbd>[</kbd><kbd>]</kbd></dd></div><div><dt>Horn / repair and reset</dt><dd><kbd>H</kbd><kbd>R</kbd></dd></div><div><dt>Pause / go back</dt><dd><kbd>ESC</kbd></dd></div></dl></section>
      <section data-menu-panel="settings" class="menu-panel" hidden><h2>Settings</h2><div class="settings-group">
        <label class="setting-row" for="setting-sound"><span>Game volume</span><output for="setting-sound">70</output><input id="setting-sound" data-setting="sound" type="range" min="0" max="100" step="1"></label>
        <label class="setting-row" for="setting-radio"><span>Radio volume</span><output for="setting-radio">70</output><input id="setting-radio" data-setting="radio" type="range" min="0" max="100" step="1"></label></div>
        <div class="settings-group"><label class="setting-row" for="setting-sensitivity"><span>Sensitivity</span><output for="setting-sensitivity">1.0</output><input id="setting-sensitivity" data-setting="sensitivity" type="range" min=".5" max="1.5" step=".1"></label>

        <label class="setting-toggle"><span>Hide HUD</span><input data-setting="minimal" type="checkbox"><span class="toggle-mark" aria-hidden="true"></span></label>
        <label class="setting-toggle"><span>Show FPS</span><input data-setting="fps" type="checkbox"><span class="toggle-mark" aria-hidden="true"></span></label>
        <label class="setting-toggle"><span>Reduce interface motion</span><input data-setting="motion" type="checkbox"><span class="toggle-mark" aria-hidden="true"></span></label></div>
        <div class="journey-settings" data-home-only>
          <button type="button" data-menu-action="controls" class="text-button">Controls</button>
          <a href="/credits.html" target="_blank" rel="noopener" data-menu-action="credits" class="text-button">Credits</a>
        </div>
        <button type="button" class="text-button" data-menu-action="replay-intro" hidden>Replay opening</button>
        <div class="settings-footer"><button class="text-button" type="button" data-menu-action="fullscreen">${uiIcon("fullscreen")}<span>Fullscreen</span></button><span class="settings-saved" role="status"></span></div></section>
      <section data-menu-panel="field-guide" class="menu-panel" hidden><div class="field-guide-host"></div></section>
      
    </div></div>`;
  app.append(menu);
  let context = "home",
    panel = "overview",
    started = false,
    ready = false,
    callbacks = {},
    lastPanelOpener = null;
  const settings = readUISettings(undefined,settingsKey);
  const info = document.getElementById("hud-controls"),
    infoButton = document.getElementById("controls-toggle");
  // Reuse the pause-menu controls so the compact overlay stays in sync.
  const controls = menu.querySelector(".control-list");
  let carSettings;
  function showCarSettings() {
    if (!carSettings) return;
    const state = context === 'pause' && callbacks.carSettings?.();
    carSettings.hidden = !state;
    if (!state) return;
    for (const button of carSettings.querySelectorAll('button')) {
      const name = button.dataset.carAction;
      button.lastElementChild.textContent = state[name];
      button.disabled = !state.parked && (name === 'engine' || name === 'lights');
    }
  }
  if (document.documentElement.dataset.device === "mobile") {
    // These controls only make sense once the car exists. Keep them out of
    // the first-launch settings and the touch layer over the road.
    carSettings = document.createElement('div');
    carSettings.className = 'car-settings';
    carSettings.hidden = true;
    carSettings.setAttribute('role', 'group');
    carSettings.setAttribute('aria-label', 'Car controls');
    const labels = {camera:'View', photo:'Camera', engine:'Engine', lights:'Parking lights',
      wipers:'Wipers', sound:'Sound', radio:'Radio', tune:'Station'};
    for (const [name, label] of Object.entries(labels)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.carAction = name;
      button.append(label, document.createElement('span'));
      carSettings.append(button);
    }
    const stations = document.createElement('div');
    stations.className = 'car-stations';
    stations.innerHTML = '<button type="button" data-car-action="previous" aria-label="Previous station"><span></span></button>';
    const next = carSettings.querySelector('[data-car-action=tune]');
    next.setAttribute('aria-label','Next station');
    next.firstChild.remove();
    stations.append(next);
    carSettings.append(stations);
    menu.querySelector('[data-menu-panel="settings"] h2').after(carSettings);
    carSettings.addEventListener('click', event => {
      const button = event.target.closest('[data-car-action]');
      if (!button || button.disabled || context !== 'pause') return;
      callbacks.onCarAction?.(button.dataset.carAction);
      if (!menu.hidden) showCarSettings();
    });
    controls.innerHTML = `<div><dt>Steer</dt><dd>Slide along the right arc. Lift to centre.</dd></div>
      <div><dt>Drive</dt><dd>Slide up the left rail. Lift to keep power.</dd></div>
      <div><dt>Brake or reverse</dt><dd>Release Brake to resume power. Slide below idle to reverse.</dd></div>
      <div><dt>Handbrake</dt><dd>Hold the parking icon</dd></div>
      <div><dt>Look around</dt><dd>Drag the view</dd></div>
      <div><dt>View, photo and radio</dt><dd>Settings</dd></div>
      <div><dt>Engine, lights and wipers</dt><dd>Settings</dd></div>
      <div><dt>Map and pause</dt><dd>Map</dd></div>
      <div><dt>Set a route</dt><dd>Tap a road or place name</dd></div>
      <div><dt>Repair and reset</dt><dd>Game → Repair and reset car</dd></div>`;
    menu.querySelector('[data-menu-action="fullscreen"]').hidden = !document.fullscreenEnabled;
  } else {
    controls.insertAdjacentHTML("beforeend", '<div><dt>Parking lights at a stop</dt><dd><kbd>O</kbd></dd></div><div><dt>Hide / show HUD</dt><dd><kbd>U</kbd></dd></div><div><dt>Show controls</dt><dd><kbd>I</kbd></dd></div>');
  }
  info.append(controls.cloneNode(true));
  const canUseHUD = () => document.body.dataset.uiState === "playing" &&
    !app.classList.contains("photo-active");
  function closeInfo() {
    info.hidden = true;
    infoButton.setAttribute("aria-expanded", "false");
    infoButton.setAttribute("aria-label", "Show controls");
  }
  function toggleInfo() {
    if (!canUseHUD() || settings.minimal) return;
    const show = info.hidden;
    info.hidden = !show;
    infoButton.setAttribute("aria-expanded", String(show));
    infoButton.setAttribute("aria-label", show ? "Hide controls" : "Show controls");
  }
  function toggleHUD() {
    if (!canUseHUD()) return;
    setSetting("minimal", !settings.minimal);
    (game.querySelector("canvas") || game).focus({ preventScroll: true });
  }
  infoButton.addEventListener("click", toggleInfo);
  document.getElementById("hud-toggle").addEventListener("click", toggleHUD);
  document.addEventListener("pointerdown", (event) => {
    if (!info.hidden && !info.contains(event.target) && !infoButton.contains(event.target)) closeInfo();
  });
  const focusables = () =>
    [...menu.querySelectorAll('button,a,input,select,[tabindex="0"]')].filter(
      (el) => !el.disabled && el.getClientRects().length,
    );
  function updateSettings() {
    for (const input of menu.querySelectorAll("[data-setting]")) {
      const key = input.dataset.setting;
      if (input.type === "checkbox") input.checked = settings[key];
      else input.value = settings[key];
      const out = input.parentElement.querySelector("output");
      if (out)
        out.textContent =
          key === "sensitivity"
            ? settings[key].toFixed(1)
            : String(settings[key]);
    }
    document.body.classList.toggle("minimal-hud", settings.minimal);
    fpsOutput.hidden=!settings.fps&&!timings;fpsOutput.textContent="— FPS";frameRate.reset();
    hud.inert = settings.minimal || document.body.dataset.uiState !== "playing";
    if (settings.minimal) closeInfo();
    document.body.classList.toggle("reduce-ui-motion", settings.motion);
  }
  function setPanel(next, opener) {
    panel = next;
    lastPanelOpener = opener || lastPanelOpener;
    menu.dataset.panel = next;
    if(next==="new-journey")menu.querySelector('[data-reset-failed]').hidden=true;
    if(next==="settings"){
      showCarSettings();
      const replay=menu.querySelector('[data-menu-action="replay-intro"]');
      replay.hidden=!callbacks.canReplay||callbacks.journey?.blocked;
      replay.disabled=!callbacks.canReplay?.();
      replay.textContent=replay.disabled?(callbacks.replayBlocked?.()||"Park to replay opening"):"Replay opening";
    }
    for (const section of menu.querySelectorAll("[data-menu-panel]"))
      section.hidden = section.dataset.menuPanel !== next;
    for (const button of menu.querySelectorAll("[data-menu-action]")) {
      const selected = button.dataset.menuAction === next;
      button.classList.toggle("selected", selected);
      if (selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    menu.querySelector("[data-menu-back]").hidden =
      next === "overview" || context === "pause";
    menu.querySelector(".menu-content").scrollTop = 0;
    menu.querySelector(".menu-layout").scrollTop = 0;
    callbacks.onPanel?.(next);
    if (next !== "overview" && next !== "map") {
      const section = menu.querySelector(`[data-menu-panel="${next}"]`);
      const heading = section.querySelector("h2");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
  }
  function open(next = "pause", initialPanel = "map") {
    frameRate.reset();fpsOutput.textContent="— FPS";
    closeInfo();
    context = next === "pause" ? "pause" : "home";
    menu.hidden = false;
    menu.dataset.context = context;
    document.body.dataset.uiState = context === "home" ? "home" : "paused";
    hud.inert = true;
    document.getElementById("game").inert = true;
    menu.querySelector("#menu-title").textContent =
      context === "home" ? "ELSEWHERE" : "Paused";
    callbacks.onPause?.();
    const journey=callbacks.journey;
    const changed=journey?.error==='changed';
    const primary=menu.querySelector('.menu-navigation [data-menu-action="drive"]');
    const openingPreview=journey?.preview==="opening";
    primary.querySelector("span").textContent=journey?.hasJourney?"Continue":journey?.openRoad?"Drive":openingPreview?"Play opening":journey?.shortDrive?"Story Mode · 20 min":"Story Mode";
    primary.hidden=!!journey?.blocked;
    const restart=menu.querySelector('[data-menu-action="new-journey"]');
    if(restart)restart.hidden=!journey?.hasJourney||changed||!!journey?.preview;
    const free=menu.querySelector('[data-menu-action="free"]');
    if(free)free.textContent=started&&journey?.free?"Resume Free Roam":"Free Roam";
    const warning=menu.querySelector('[data-save-notice]');
    warning.hidden=!journey?.error&&!journey?.preview;
    warning.textContent=openingPreview?"This preview won’t change your journey.":journey?.preview?"Photographer preview · This drive won’t change your journey.":changed?"Your journey changed in another tab. Reload to continue.":
      journey?.blocked?"This journey can’t be read safely. It has been kept intact.":"Saving is unavailable. This drive may not be saved.";
    menu.setAttribute("aria-label",context === "pause" ? "Elsewhere pause menu" : "Elsewhere main menu");
    for (const el of menu.querySelectorAll("[data-pause-only]"))
      el.hidden = context !== "pause";
    for (const el of menu.querySelectorAll("[data-home-only]"))
      el.hidden = context !== "home";
    menu.scrollTop = 0;
    setPanel(context === "pause" ? initialPanel : "overview");
    if(context === "home")(free&&(primary.hidden||journey?.free)?free:primary).focus({preventScroll:true});
  }
  function resume() {
    frameRate.reset();fpsOutput.textContent="— FPS";
    if (!ready) return;
    const journey=callbacks.journey;
    if(journey&&!journey.free&&(journey.blocked||journey.current?.()===false)){
      open("home");
      return;
    }
    started = true;
    menu.hidden = true;
    callbacks.onPanel?.(null);
    document.body.dataset.uiState = "playing";
    hud.inert = settings.minimal;
    document.getElementById("game").inert = false;
    (game.querySelector("canvas") || game).focus({ preventScroll: true });
    callbacks.onResume?.();
  }
  function back() {
    if (context === "pause") {
      if(panel === "map")resume();
      else setPanel("map");
    } else if (panel !== "overview") {
      setPanel("overview");
      lastPanelOpener?.focus({ preventScroll: true });
    }
  }
  menu.addEventListener("click", (event) => {
    const button = event.target.closest("[data-menu-action]");
    if (!button) return;
    const action = button.dataset.menuAction;
    const journey=callbacks.journey;
    if (action === "drive" && context==="home" && journey?.free && !journey.openRoad) callbacks.onJourney("elsewhere",false);
    else if (action === "drive") resume();
    else if (action === "free") {
      if(journey?.free)resume();
      else callbacks.onJourney("free",false);
    }
    else if (action === "cancel") back();
    else if (action === "start-over") {
      if(!callbacks.onJourney("elsewhere",true))menu.querySelector("[data-reset-failed]").hidden=false;
    }
    else if (action === "title") open("home");
    else if (action === "credits") return;
    else if (action === "reset") { resume(); callbacks.onReset?.(); }
    else if (action === "replay-intro") callbacks.onReplay?.();
    else if (action === "fullscreen") callbacks.onFullscreen?.();
    else if (action === "phone-controller") callbacks.onPhoneController?.();
    else setPanel(action, button);
  });
  menu.querySelector("[data-menu-back]").addEventListener("click", back);
  menu.addEventListener("input", (event) => {
    const input = event.target.closest("[data-setting]");
    if (!input) return;
    const key = input.dataset.setting;
    const value =
      input.type === "checkbox"
        ? input.checked
        : input.type === "range"
          ? Number(input.value)
          : input.value;
    setSetting(key, value);
  });
  function setSetting(key, value) {
    settings[key] = value;
    updateSettings();
    let saved = true;
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch {
      saved = false;
    }
    menu.querySelector(".settings-saved").textContent = saved
      ? ""
      : "Not saved";
    callbacks.onSetting?.(key, settings[key]);
    if (panel === "settings") showCarSettings();
  }
  function key(event) {
    if (menu.hidden) {
      if (!canUseHUD() || event.target.closest?.("input,select,textarea,[contenteditable='true']") || event.ctrlKey || event.metaKey || event.altKey) return false;
      if (event.code === "KeyU" || event.code === "KeyI") {
        event.preventDefault();
        if (!event.repeat) {
          if (event.code === "KeyU") toggleHUD();
          else toggleInfo();
        }
        return true;
      }
      if (event.code === "Escape" && !info.hidden) {
        event.preventDefault();
        if (!event.repeat) { closeInfo(); infoButton.focus({ preventScroll: true }); }
        return true;
      }
      return false;
    }
    if (context==="pause" && event.code==="KeyM" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      if(!event.repeat){if(panel==="map")resume();else setPanel("map");}
      return true;
    }
    if (event.code === "Escape") {
      event.preventDefault();
      if (!event.repeat) back();
      return true;
    }
    if(context==="pause"&&event.target.closest?.(".pause-tabs")&&["ArrowLeft","ArrowRight"].includes(event.key)){
      event.preventDefault();
      const tabs=[...menu.querySelectorAll(".pause-tabs button")];
      tabs[(tabs.indexOf(event.target)+(event.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length].focus();
      return true;
    }
    if (event.key === "Tab") {
      const nodes = focusables(),
        first = nodes[0],
        last = nodes.at(-1),
        panelFirst =
          panel !== "overview"
            ? nodes.find((el) => el.closest(`[data-menu-panel="${panel}"]`))
            : null;
      if (!nodes.length) {
        event.preventDefault();
        menu.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement?.matches("h2") &&
        panelFirst
      ) {
        event.preventDefault();
        panelFirst.focus();
      } else if (
        event.shiftKey &&
        (document.activeElement === first ||
          !nodes.includes(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !nodes.includes(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
      return true;
    }
    if (
      ["ArrowUp", "ArrowDown"].includes(event.key) &&
      !event.target.matches("input,select")
    ) {
      const nodes = [...menu.querySelectorAll(".menu-item")].filter(
        (el) => el.getClientRects().length,
      );
      const index = nodes.indexOf(document.activeElement);
      if (index >= 0) {
        event.preventDefault();
        nodes[
          (index + (event.key === "ArrowDown" ? 1 : -1) + nodes.length) %
            nodes.length
        ].focus();
      }
      return true;
    }
    return true;
  }
  updateSettings();
  document.body.dataset.uiState = "loading";
  hud.inert = true;
  document.getElementById("game").inert = true;
  return {
    menu,
    settings,
    recordFrame(ms){
      if((!settings.fps&&!timings)||settings.minimal)return;
      const value=frameRate.update(ms),label=value===null?"— FPS":`${value} FPS`+(timings?` · ${frameRate.peakMs} ms peak · ${frameRate.stalls} over 50 ms`:"");
      if(fpsOutput.textContent!==label)fpsOutput.textContent=label;
    },
    key,
    open,
    showMap(){if(context==="pause"&&!menu.hidden)setPanel("map");},
    resume,
    back,
    closeInfo,
    get active() {
      return !menu.hidden;
    },
    get state() {
      return { screen: document.body.dataset.uiState, panel, started, ready };
    },
    connect(value) {
      callbacks = value;
      if(value.journey?.openRoad){
        menu.querySelectorAll('[data-menu-action="free"],[data-menu-action="new-journey"],[data-menu-panel="new-journey"]').forEach(el=>el.remove());
      }
      if(value.journey&&!value.journey.free){
        menu.querySelectorAll('[data-menu-action="drives"],[data-menu-panel="drives"]').forEach(el=>el.remove());
      }else if(params.has('qa')){
        // Keep a rehearsal inside its own save namespace on scenic reload.
        for(const link of menu.querySelectorAll('.drive-list a')){
          const url=new URL(link.href);
          url.searchParams.set('qa',params.get('qa'));
          url.searchParams.set('mode','free');
          link.href=url.href;
        }
      }
      for (const [key, value] of Object.entries(settings))
        callbacks.onSetting?.(key, value);
    },
    progress(label, value, {paint=true}={}) {
      const loading = document.getElementById("loading");
      if (!loading) return;
      loading.querySelector(".loading-stage").textContent = label;
      loading.querySelector("progress").value = value;
      loading.querySelector(".loading-count").textContent = String(
        Math.round(value),
      ).padStart(2, "0");
      if(!paint)return;
      // Let the stage paint before synchronous world/GPU preparation begins.
      // The timeout only avoids waiting on a hidden tab's suspended RAF; it
      // never advances progress or substitutes a made-up loading timer.
      return new Promise(resolve => {
        let frame;
        const finish = () => { clearTimeout(timeout); cancelAnimationFrame(frame); resolve(); };
        const timeout = setTimeout(finish, 100);
        frame = requestAnimationFrame(() => setTimeout(finish, 0));
      });
    },
    ready({ autoStart = false } = {}) {
      ready = true;
      this.progress("Ready to drive", 100);
      if (autoStart) resume();
      else open("home");
      const loading = document.getElementById("loading");
      loading?.classList.add("done");
      setTimeout(() => loading?.remove(), 700);
    },
    fail() {
      document.body.dataset.uiState = "error";
      menu.hidden = true;
      document.getElementById("loading")?.remove();
      document.getElementById("error").hidden = false;
    },
  };
}
