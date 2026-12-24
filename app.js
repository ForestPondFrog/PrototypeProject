"use strict";

const $ = (selector) => document.querySelector(selector);
const icon = (name) =>
  `<svg aria-hidden="true" class="${name}"><use href="assets/icons.svg#${name}"/></svg>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
const source = $(".reference").outerHTML;
const dialog = $("dialog");
const panel = $("#panel");
const storageKey = "pregnancyHealth.v1";
const levels = ["Seedling", "Sprout", "Bud", "Blossom", "Bloom"];
const pad = (n) => String(n).padStart(2, "0");
const day = (d) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const today = () => day(new Date());
const defaults = {
  counts: {},
  goal: 3,
  enabled: false,
  first: "09:00",
  interval: 4,
  alerts: false,
};
let state = { ...defaults };
let session;
let view;
let lastMinute;

function load() {
  try {
    state = { ...defaults, ...JSON.parse(localStorage.getItem(storageKey)) };
  } catch {
    $("#storage-warning").hidden = false;
  }
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    $("#storage-warning").hidden = false;
  }
  render();
}
function progress() {
  const total = Object.values(state.counts).reduce((a, b) => a + b, 0);
  const xp = total * 20;
  const level = Math.min(levels.length, 1 + Math.floor(xp / 100));
  return {
    total,
    xp,
    level,
    name: levels[level - 1],
    done: state.counts[today()] || 0,
  };
}
function times({ first, interval, goal }) {
  const [hour, minute] = first.split(":").map(Number);
  return Array.from(
    { length: goal },
    (_, i) => pad(hour + i * interval) + ":" + pad(minute),
  );
}
function displayTime(time) {
  const [h, m] = time.split(":");
  return (h % 12 || 12) + ":" + m + (h < 12 ? " AM" : " PM");
}
function render() {
  const now = new Date();
  const h = now.getHours();
  const [greeting, symbol] =
    h < 12
      ? ["morning", "sun"]
      : h < 18
        ? ["afternoon", "cloud-sun"]
        : ["evening", "moon"];
  $("#greeting").innerHTML = `Good ${greeting}! ${icon(symbol)}`;
  $("#date").textContent = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const { done, xp, level, name } = progress();
  $(".ring").style.setProperty(
    "--done",
    Math.min(100, (done / state.goal) * 100) + "%",
  );
  $("#count").innerHTML =
    `<b>${done}</b> / ${state.goal} session${state.goal === 1 ? "" : "s"}`;
  $("#encourage").textContent =
    done >= state.goal
      ? "Daily goal reached!"
      : done
        ? "Off to a great start!"
        : "Let’s get started!";
  const max = level === levels.length;
  $("#level").innerHTML = `<strong>Level ${level} · ${name}</strong>
    <span class="xp"><span style="width:${max ? 100 : xp % 100}%"></span></span>
    ${max ? xp + " XP · Max level" : xp + " / " + level * 100 + " XP"}`;
  $("#schedule").innerHTML = state.enabled
    ? `Daily at ${times(state).map(displayTime).join(", ")}<b>${icon("pencil")}Edit reminders</b>`
    : `A little nudge to help you stay consistent with your practice.<b>${icon("plus")}Set reminders</b>`;
}
function button(action, label, style = "primary") {
  return `<button class="${style}" data-action="${action}">${label}</button>`;
}
function show(name, html) {
  view = name;
  panel.innerHTML = html;
  $("#notice").hidden = true;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const title = $("#title");
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}
function closePanel() {
  if (session) cancelAnimationFrame(session.frame);
  session = null;
  view = "";
  dialog.close();
}
function instructions(start) {
  show(
    "instructions",
    `<h2 id="title">${start ? "Before you start" : "Pelvic floor exercises"}</h2>
    <ol>
      <li>Empty your bladder and sit comfortably. Never practice while urinating.</li>
      <li>Gently squeeze and lift the muscles you’d use to stop passing gas or urine. Keep your belly, thighs and buttocks relaxed. Breathe normally.</li>
      <li>Follow the bar up for a 3-second squeeze, then let go fully for 3 seconds as it falls. Repeat 10 times.</li>
    </ol>
    <p class="tip">Stop if you feel pain or discomfort. If you’re unsure about technique or whether these exercises suit your pregnancy, check with your midwife or pelvic health physiotherapist first.</p>
    <p class="small">This guide uses the short end of the 3–5 second squeeze and rest ranges in MedlinePlus’s “Kegel exercises – self-care.” The bar is a timer and can’t measure your muscles.</p>
    ${source}
    ${button("begin", icon("play") + (start ? "Begin session" : "Start session"))}`,
  );
}
function showProgress() {
  const { total, xp, level, name } = progress();
  show(
    "progress",
    `<div class="center"><img class="badge" src="assets/seedling.svg" alt="">
    <h2 id="title">Level ${level} · ${name}</h2>
    <p>${total} session${total === 1 ? "" : "s"} completed · ${xp} XP</p></div>
    ${levels.map((rank, i) => `<div class="row"><span>${i + 1}. ${rank}</span>${i < level ? icon("circle-check") : i * 100 + " XP"}</div>`).join("")}
    <p>Each session earns 20 XP. Levels celebrate practice over time. The exercises stay the same at every level.</p>
    <p class="small">Progress is stored only in this browser.</p>${button("close", "Done")}`,
  );
}

// Reps and hold/rest times follow MedlinePlus, Kegel exercises – self-care.
const phaseDuration = 3000;
const reps = 10;
function begin() {
  show(
    "timer",
    `<div class="center">
    <div id="title">Pelvic floor exercises</div>
    <h2 id="phase" aria-live="assertive"></h2>
    <div id="seconds"></div>
    <div id="meter" aria-hidden="true"><div id="fill"></div></div>
    <strong id="rep"></strong>
    <p id="cue"></p>
    ${button("pause", icon("pause") + "Pause")}${button("close", "End session", "secondary")}
    ${source}</div>`,
  );
  session = { start: performance.now(), phase: -1, paused: false };
  tick();
}
function tick() {
  const elapsed = performance.now() - session.start;
  const phase = Math.floor(elapsed / phaseDuration);
  if (phase >= 2 * reps) return finish();
  const squeeze = phase % 2 === 0;
  if (phase !== session.phase) {
    session.phase = phase;
    $("#phase").textContent = squeeze ? "Squeeze" : "Relax";
    $("#cue").textContent = squeeze
      ? "Gently lift and keep breathing."
      : "Release fully and breathe normally.";
    $("#rep").textContent = `Rep ${Math.floor(phase / 2) + 1} of ${reps}`;
  }
  const fraction = (elapsed % phaseDuration) / phaseDuration;
  const remaining =
    Math.ceil((phaseDuration - (elapsed % phaseDuration)) / 1000) + "s";
  if ($("#seconds").textContent !== remaining)
    $("#seconds").textContent = remaining;
  $("#fill").style.transform = `scaleY(${squeeze ? fraction : 1 - fraction})`;
  session.frame = requestAnimationFrame(tick);
}
function togglePause() {
  const control = $('[data-action="pause"]');
  if (!session.paused) {
    cancelAnimationFrame(session.frame);
    session.paused = true;
    $("#phase").textContent = "Paused";
    $("#cue").textContent = "Relax fully. Resume when you’re ready.";
    $("#seconds").textContent = "–";
    $("#fill").style.transform = "scaleY(0)";
    control.innerHTML = icon("play") + "Resume";
  } else {
    // Restart the current phase so no incomplete hold is counted as a rep.
    session.start = performance.now() - session.phase * phaseDuration;
    session.paused = false;
    session.phase = -1;
    control.innerHTML = icon("pause") + "Pause";
    tick();
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && session && !session.paused) togglePause();
  if (!document.hidden) checkTime();
});
function finish() {
  session = null;
  const previous = progress().level;
  state.counts[today()] = progress().done + 1;
  save();
  const { done, level, name } = progress();
  const pieces = Array.from(
    { length: 36 },
    (_, i) =>
      `<span style="--color:${["#e66889", "#ffc441", "#aa85dd", "#71b397"][i % 4]};--x:${Math.random() * 390 - 195}px;--y:${Math.random() * 155 - 90}px"></span>`,
  ).join("");
  show(
    "complete",
    `<div class="center"><div class="confetti">${pieces}</div>
    ${icon("trophy").replace('class="trophy"', 'class="medal"')}
    <h2 id="title">Session complete!</h2>
    <div class="reward">${icon("star")}+20 XP</div>
    <p>${level > previous ? "Level up! " : ""}Level ${level} · ${name}</p>
    <p class="tip">${done >= state.goal ? "Daily goal reached! Enjoy your rest." : done + " of " + state.goal + " sessions today. Take a break and come back later."}</p>
    ${button("close", "Done")}</div>`,
  );
}

function options(values, selected, suffix = "") {
  return values
    .map(
      (n) =>
        `<option value="${n}" ${n === selected ? "selected" : ""}>${n}${suffix}</option>`,
    )
    .join("");
}
function preferences(mode) {
  const goalOnly = mode === "goal";
  const showTimes = !goalOnly || state.enabled;
  show(
    mode,
    `<h2 id="title">${goalOnly ? "Daily goal" : "Reminders"}</h2>
    <form>
      <label>Sessions per day<select name="goal">${options([1, 2, 3], state.goal)}</select></label>
      <p>Choose a goal that fits your care plan. MedlinePlus describes three sets a day, spread across morning, afternoon and evening.</p>
      ${
        showTimes
          ? `
      <label>Daily reminders<input type="checkbox" name="enabled" ${state.enabled || mode === "reminders" ? "checked" : ""}></label>
      <div id="details">
        <label>First reminder<input type="time" required name="first" value="${state.first}"></label>
        <label id="spacing">Repeat every<select name="interval">${options([3, 4, 5, 6, 7, 8], state.interval, " hours")}</select></label>
        <p class="tip" id="times"></p>
        <label>Browser notifications<input type="checkbox" name="alerts" ${state.alerts ? "checked" : ""}></label>
        <p class="small">In-app reminders and optional browser alerts work while the page is running. Background tabs may delay alerts. Reminders stop for the day once you reach your goal.</p>
        <button type="button" class="secondary" data-action="calendar">${icon("calendar-plus")}Export to calendar</button>
        <p class="small">For reminders with the page closed, import the downloaded file and enable calendar alerts. Calendar events repeat independently. Remove them in your calendar if your plan changes.</p>
      </div>`
          : ""
      }
      ${source}
      <button type="submit" class="primary">Save ${goalOnly ? "goal" : "reminders"}</button>
    </form>`,
  );
  const form = $("form");
  const fields = form.elements;
  function read() {
    const settings = { goal: Number(fields.goal.value) };
    if (showTimes)
      Object.assign(settings, {
        first: fields.first.value,
        interval: Number(fields.interval.value),
        enabled: fields.enabled.checked,
        alerts: fields.alerts.checked && fields.enabled.checked,
      });
    return settings;
  }
  function previewTimes() {
    const settings = read();
    $("#details").hidden = !settings.enabled;
    fields.first.disabled = !settings.enabled;
    $("#spacing").hidden = settings.goal === 1;
    const list = times(settings);
    const invalid = !settings.first || list.some((t) => parseInt(t) >= 24);
    $("#times").textContent = invalid
      ? "Choose an earlier start or shorter interval to fit all reminders before midnight."
      : list.map(displayTime).join(" · ");
    fields.first.setCustomValidity(
      invalid && settings.enabled
        ? "Choose a schedule that fits within one day."
        : "",
    );
  }
  if (showTimes) {
    previewTimes();
    form.oninput = previewTimes;
    $('[data-action="calendar"]').onclick = () => {
      if (form.reportValidity()) exportCalendar(read());
    };
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    const settings = read();
    let denied = false;
    if (settings.alerts) {
      try {
        settings.alerts =
          "Notification" in window &&
          (await Notification.requestPermission()) === "granted";
      } catch {
        settings.alerts = false;
      }
      denied = !settings.alerts;
    }
    Object.assign(state, settings);
    save();
    if (denied)
      show(
        "denied",
        `<h2 id="title">Reminders saved</h2><p>Browser notifications are unavailable or blocked. You’ll still see reminders in the app while it’s open.</p>${button("close", "Done")}`,
      );
    else closePanel();
  };
}
function exportCalendar(settings) {
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PregnancyHealth//Practice//EN",
  ];
  for (const time of times(settings)) {
    const start = new Date();
    const [hour, minute] = time.split(":");
    start.setHours(Number(hour), Number(minute), 0, 0);
    if (start < Date.now()) start.setDate(start.getDate() + 1);
    lines.push(
      "BEGIN:VEVENT",
      `UID:practice-${time.replace(":", "")}@pregnancyhealth.local`,
      "DTSTAMP:" + stamp,
      "DTSTART:" + day(start).replaceAll("-", "") + "T" + hour + minute + "00",
      "DURATION:PT1M",
      "RRULE:FREQ=DAILY",
      "SUMMARY:Practice reminder",
      "URL:" + location.href.split(/[?#]/)[0],
      "BEGIN:VALARM",
      "TRIGGER:PT0S",
      "ACTION:DISPLAY",
      "DESCRIPTION:Time for your practice",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR", "");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([lines.join("\r\n")], { type: "text/calendar" }),
  );
  link.download = "practice-reminders.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function checkTime() {
  const now = new Date();
  const time = pad(now.getHours()) + ":" + pad(now.getMinutes());
  const key = day(now) + time;
  if (lastMinute === key) return;
  lastMinute = key;
  render();
  if (
    !state.enabled ||
    session ||
    progress().done >= state.goal ||
    !times(state).includes(time)
  )
    return;
  $("#notice").hidden = dialog.open;
  if (
    state.alerts &&
    "Notification" in window &&
    Notification.permission === "granted"
  ) {
    try {
      const notice = new Notification("Time for your practice", {
        tag: "daily-practice",
      });
      notice.onclick = () => {
        window.focus();
        notice.close();
      };
    } catch {
      state.alerts = false;
      save();
      $("#notice").hidden = false;
      $("#storage-warning").textContent =
        "Browser alerts are unavailable on this device. Use calendar reminders instead.";
      $("#storage-warning").hidden = false;
    }
  }
}
const actions = {
  today: () => window.scrollTo(0, 0),
  exercises: () =>
    show(
      "exercises",
      `<h2 id="title">Exercises</h2>
    <strong>Pelvic floor exercises</strong><p>10 reps · 1 minute · 20 XP</p>
    ${button("help", "View exercise")}${source}`,
    ),
  start: () => instructions(true),
  help: () => instructions(false),
  practice: () => instructions(true),
  begin,
  pause: togglePause,
  close: closePanel,
  dismiss: () => ($("#notice").hidden = true),
  progress: showProgress,
  goal: () => preferences("goal"),
  reminders: () => preferences("reminders"),
  settings: () =>
    show(
      "settings",
      `<h2 id="title">Settings</h2>
    ${button("goal", icon("target") + "Daily goal", "secondary")}
    ${button("reminders", icon("bell") + "Reminders · " + (state.enabled ? "On" : "Off"), "secondary")}
    <p>Your preferences and progress are saved in this browser on this device. Clearing site data removes them.</p>
    <p class="small">PregnancyHealth is an educational prototype. Talk with your maternity care team about what’s appropriate for you.</p>${source}`,
    ),
};
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-action]");
  if (target) actions[target.dataset.action]?.();
});
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  closePanel();
});
window.addEventListener("storage", (event) => {
  if (event.key === storageKey) {
    load();
    render();
  }
});
load();
checkTime();
setInterval(checkTime, 10000);
