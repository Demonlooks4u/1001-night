"use strict";
const $ = (id) => document.getElementById(id),
  stage = $("stage"),
  panel = $("panel"),
  sys = $("system"),
  key = "1001quiz-v2",
  old = "1001quiz-v1",
  mobile = matchMedia(
    "(max-width:650px), (max-width:960px) and (max-height:500px) and (orientation:landscape)",
  );
const h = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const B = (a, t, c = "", off = false) =>
    '<button type="button" class="' +
    c +
    '" data-act="' +
    a +
    '" ' +
    (off ? "disabled" : "") +
    ">" +
    t +
    "</button>",
  star = '<span class="star" aria-hidden="true">✷</span>';
const fresh = () => ({
  teams: [],
  used: [],
  turn: 0,
  final: false,
  history: [],
  media: {},
  log: [],
});
let s = fresh(),
  view = "home",
  cat = 0,
  q = null,
  round = null,
  bonus = null,
  timer,
  deadline = 0,
  left = 30000,
  playing = false,
  locked = false;
function warn(msg) {
  $("warning").hidden = false;
  $("warning").textContent = msg;
}
function valid(x) {
  if (
    !x ||
    !Array.isArray(x.teams) ||
    !Array.isArray(x.used) ||
    new Set(x.used).size !== x.used.length ||
    x.used.some((k) => !/^([0-7])-([0-4])$/.test(k)) ||
    new Set(x.teams.map((t) => t.id)).size !== x.teams.length
  )
    throw Error();
  for (const t of x.teams)
    if (
      typeof t.name !== "string" ||
      !t.name.trim() ||
      typeof t.id !== "string" ||
      !t.id ||
      !Number.isSafeInteger(t.score) ||
      t.score < 0 ||
      (t.bonuses &&
        (!Array.isArray(t.bonuses) ||
          t.bonuses.some((n) => ![0, 1, 2, 3].includes(n))))
    )
      throw Error();
  if (x.media && (typeof x.media !== "object" || Array.isArray(x.media)))
    throw Error();
  if (x.media)
    for (const [id, url] of Object.entries(x.media))
      if (
        !Object.hasOwn(builtIn, id) ||
        typeof url !== "string" ||
        !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
      )
        throw Error();
  if (x.history && !Array.isArray(x.history)) throw Error();
  return {
    ...fresh(),
    ...x,
    turn: Number.isInteger(x.turn) && x.teams[x.turn] ? x.turn : 0,
    media: x.media || {},
    history: x.history || [],
    log: Array.isArray(x.log) ? x.log : [],
  };
}
try {
  const current = localStorage.getItem(key),
    legacy = localStorage.getItem(old);
  s = valid(
    current
      ? JSON.parse(current)
      : {
          ...fresh(),
          ...JSON.parse(legacy || "{}"),
          media: JSON.parse(localStorage.getItem(old + "-media") || "{}"),
        },
  );
  if (current && Array.isArray(s.inherited)) {
    const source = JSON.parse(localStorage.getItem(old + "-media") || "{}");
    for (const id of s.inherited) {
      if (!source[id]) throw Error();
      s.media[id] = source[id];
    }
    delete s.inherited;
    s = valid(s);
  }
} catch {
  locked = true;
  warn(
    "Не удалось прочитать данные. Запись отключена до импорта копии или явного сброса.",
  );
}
function save() {
  if (locked) return;
  try {
    const original = JSON.parse(localStorage.getItem(old + "-media") || "{}");
    const unchanged = Object.keys(s.media).filter(
      (id) => s.media[id] === original[id],
    );
    const persisted = { ...s, media: { ...s.media }, inherited: unchanged };
    for (const id of unchanged) delete persisted.media[id];
    localStorage.setItem(key, JSON.stringify(persisted));
    $("warning").hidden = true;
  } catch {
    warn("Прогресс не сохранен. Выгрузите копию через меню до выхода из игры.");
  }
}
function snapshot() {
  const { history, media, ...v } = s;
  history.push(JSON.stringify(v));
  if (history.length > 100) history.shift();
}
function undo() {
  if (!s.history.length) return;
  try {
    const x = JSON.parse(s.history.at(-1));
    s = valid({ ...x, media: s.media, history: s.history.slice(0, -1) });
    save();
    panel.close();
    go(view === "home" ? "home" : s.teams.length ? "board" : "home");
  } catch {
    alert("Не удалось восстановить ход.");
  }
}
const team = () => s.teams[s.turn],
  points = (t) => t.score.toLocaleString("ru-RU"),
  cost = () => q.p * (q.double ? 2 : 1);
function go(v) {
  stop();
  view = v;
  document.body.append(sys);
  sys.hidden = true;
  stage.innerHTML = "";
  ({ home, board, ask, answer, bet, finalQ, judge, results, physical })[v]();
  window.scrollTo(0, 0);
  const a = stage.querySelector("h1,h2,header");
  if (a) {
    a.tabIndex = -1;
    a.focus({ preventScroll: true });
  }
}
function modal(html) {
  if (panel.contains(sys)) document.body.append(sys);
  sys.hidden = true;
  panel.innerHTML = '<div class="stack">' + html + "</div>";
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function art() {
  const c = $("sky"),
    ctx = c.getContext("2d");
  c.width = 800;
  c.height = 900;
  ctx.scale(1, 1);
  ctx.strokeStyle = "#9f9066";
  ctx.lineWidth = 2;
  function arch(x) {
    ctx.beginPath();
    ctx.moveTo(x, 840);
    ctx.lineTo(x, 354);
    ctx.bezierCurveTo(x, 180, 295, 133, 400, 29 + x / 3);
    ctx.bezierCurveTo(505, 133, 800 - x, 180, 800 - x, 354);
    ctx.lineTo(800 - x, 840);
    ctx.closePath();
  }
  arch(30);
  ctx.stroke();
  arch(45);
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = "#153a33";
  ctx.fillRect(0, 0, 800, 900);
  for (let i = 0; i < 100; i++) {
    let x = (i * 157) % 790,
      y = (i * i * 31) % 835;
    if (y > 235 && y < 690) continue;
    ctx.fillStyle = "#d8b77c";
    ctx.fillRect(x, y, (i % 3) + 1, (i % 3) + 1);
  }
  ctx.fillStyle = "#efd5a1";
  ctx.beginPath();
  ctx.arc(400, 149, 39, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#153a33";
  ctx.beginPath();
  ctx.arc(415, 134, 37, 0, 7);
  ctx.fill();
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i ? "#0c2522" : "#285044";
    for (let j = 0; j < 13; j++) {
      const x = j * 70 - 14 + i * 27,
        y = 754 + 56 * i + Math.sin(j * 3.4 + i) * 35;
      ctx.fillRect(x - 38, y, 76, 180);
      ctx.beginPath();
      ctx.moveTo(x - 38, y);
      ctx.quadraticCurveTo(x - 42, y - 28, x, y - 54);
      ctx.quadraticCurveTo(x + 42, y - 28, x + 38, y);
      ctx.fill();
      ctx.fillRect(x - 1, y - 66, 2, 15);
      if (j % 4 === 1) {
        ctx.fillRect(x - 8, y - 115, 16, 130);
        ctx.fillRect(x - 13, y - 96, 26, 6);
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 115);
        ctx.lineTo(x, y - 145);
        ctx.lineTo(x + 8, y - 115);
        ctx.fill();
      }
    }
  }
}
function teamRows() {
  return (
    s.teams
      .map(
        (t, i) =>
          '<div class="listrow"><small>' +
          (i + 1) +
          '</small><input aria-label="Команда ' +
          (i + 1) +
          '" maxlength="50" data-team="' +
          i +
          '" value="' +
          h(t.name) +
          '"><span>' +
          points(t) +
          "</span>" +
          B("del:" + i, "×", "plain remove") +
          "</div>",
      )
      .join("") +
    '<form class="row" id="add"><input class="grow" id="newName" required maxlength="50" aria-label="Название команды" placeholder="Название команды"><button>Добавить</button></form>'
  );
}
function home() {
  stage.innerHTML =
    '<section class="cover"><div class="art"><canvas id="sky"></canvas><h1><strong>1001</strong>вопрос до<br>полуночи</h1><div class="label">Новогодняя игра · 2027</div></div><div class="entry stack"><div class="label">8 рубрик · 40 вопросов</div><h2>Команды</h2>' +
    teamRows() +
    B(
      "start",
      s.final ? "Итоги" : s.used.length ? "Продолжить игру" : "Начать игру",
      "primary",
      !s.teams.length,
    ) +
    '<div class="row">' +
    B("menu", "Настройки", "plain") +
    B("undo", "Отменить", "plain", !s.history.length) +
    "</div></div></section>";
  art();
  stage.querySelector(".entry").append(sys);
  sys.hidden = false;
}
function menu() {
  modal(
    "<h2>Управление</h2>" +
      B("teams", "Команды") +
      B("images", "Кадры и фотографии") +
      B("rules", "Правила и клавиши") +
      '<div class="row">' +
      B("export", "Скачать копию") +
      '<label class="file">Загрузить копию<input type="file" id="restore" accept=".json,application/json"></label></div>' +
      B("reset", "Новая игра") +
      B("close", "Закрыть", "primary"),
  );
  panel.querySelector(".stack").append(sys);
  sys.hidden = false;
}
function teams() {
  modal(
    "<h2>Команды</h2>" +
      teamRows() +
      B("undo", "Отменить действие", "", !s.history.length) +
      B("close", "Готово", "primary"),
  );
}
function images() {
  modal(
    "<h2>Кадры и фотографии</h2>" +
      Object.keys(builtIn)
        .sort()
        .map((id) => {
          const [i, j] = id.split("-");
          return (
            "<div><small>" +
            data[i].name +
            " · " +
            data[i].items[j].p +
            '</small><div class="row"><img class="thumb" alt="" src="' +
            (s.media[id] || builtIn[id].src) +
            '"><label class="file">Заменить<input type="file" accept="image/*" data-img="' +
            id +
            '"></label>' +
            B("original:" + id, "Вернуть", "plain", !s.media[id]) +
            "</div></div>"
          );
        })
        .join("") +
      B("close", "Готово", "primary"),
  );
}
function board(flash = "", winner = -1) {
  if (s.final) return go("results");
  if (!team()) return go("home");
  const max = Math.max(...s.teams.map((t) => t.score)),
    lead =
      s.teams.filter((t) => t.score === max).length === 1 && s.teams.length > 1;
  stage.innerHTML =
    '<section class="screen board"><header><div class="brand">' +
    star +
    '1001 вопрос до полуночи</div><div class="row">' +
    (document.fullscreenEnabled ? B("full", "⛶", "plain full") : "") +
    B("menu", "Меню") +
    '</div></header><div class="scores">' +
    s.teams
      .map((t, i) =>
        B(
          "turn:" + i,
          "<span>" +
            h(t.name) +
            "</span><strong>" +
            points(t) +
            "</strong><small>" +
            (i === s.turn ? "Ход команды" : "") +
            (lead && t.score === max
              ? (i === s.turn ? " · " : "") + "Лидер"
              : "") +
            "</small>",
          "score " +
            (i === s.turn ? "active " : "") +
            (i === winner ? "gain" : ""),
        ),
      )
      .join("") +
    '</div><div class="tabs">' +
    B("prev", "‹") +
    '<select id="category" aria-label="Рубрика">' +
    data
      .map(
        (d, i) =>
          '<option value="' +
          i +
          '" ' +
          (cat === i ? "selected" : "") +
          ">" +
          d.name +
          "</option>",
      )
      .join("") +
    "</select>" +
    B("next", "›") +
    '</div><div class="grid">' +
    data
      .map((d, i) =>
        mobile.matches && cat !== i
          ? ""
          : '<div class="cat">' +
            d.name +
            "</div>" +
            d.items
              .map((it, j) => {
                let id = i + "-" + j;
                return s.used.includes(id)
                  ? '<div class="gone" aria-label="Сыграно">' +
                      (flash === id
                        ? '<span class="ghost">' + it.p + "</span>"
                        : "·") +
                      "</div>"
                  : B("question:" + id, it.p, "tile");
              })
              .join(""),
      )
      .join("") +
    "</div><footer><small>Осталось " +
    (40 - s.used.length) +
    ' из 40</small><div class="row">' +
    B("undo", "Отменить ход", "", !s.history.length) +
    B("extras", "Бонусы") +
    B("final", "Финал", "primary") +
    "</div></footer></section>";
  const active = stage.querySelector(".active");
  active.parentNode.scrollLeft = Math.max(
    0,
    active.offsetLeft - active.parentNode.offsetLeft - 8,
  );
  stage
    .querySelectorAll(".tile")
    .forEach((n) =>
      n.setAttribute(
        "aria-label",
        data[n.dataset.act.split(":")[1].split("-")[0]].name +
          " " +
          n.textContent,
      ),
    );
}
mobile.onchange = () => {
  if (view === "board") board();
};
function stop() {
  clearInterval(timer);
  playing = false;
}
function tick() {
  if (playing) left = Math.max(0, deadline - Date.now());
  if (!left) stop();
  $("digits").textContent = left ? Math.ceil(left / 1000) : "Время вышло";
  $("digits").style.fontSize = left ? "" : "20px";
  $("run").textContent = playing
    ? "Пауза"
    : left < 30000
      ? "Продолжить"
      : "Старт";
  $("run").disabled = !left;
  $("scale").style.transform = "scaleX(" + left / 30000 + ")";
}
function clock() {
  return (
    '<div class="clock"><span id="digits" class="digits">30</span><div class="rail"><i id="scale"></i></div><button id="run" data-act="run">Старт</button>' +
    B("restart", "Сброс") +
    "</div>"
  );
}
function options() {
  return (
    '<select id="target" aria-label="Отвечает команда">' +
    s.teams
      .map(
        (t, i) =>
          '<option value="' +
          i +
          '" ' +
          (q.target === i ? "selected" : "") +
          ">" +
          h(t.name) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function meta() {
  return (
    '<span class="label">' +
    data[q.i].name +
    " · " +
    cost() +
    " баллов" +
    (q.lamp ? " · Помощь" : "") +
    "</span>"
  );
}
function ask() {
  const img = s.media[q.id] || builtIn[q.id]?.src;
  stage.innerHTML =
    '<section class="screen scene"><header>' +
    meta() +
    '<div class="row">' +
    B("extras", "Бонусы") +
    B("back", "К полю", "plain") +
    '</div></header><div class="body ' +
    (img ? "visual " : "") +
    (q.i === 6 ? "movie" : "") +
    '">' +
    (q.i === 6
      ? ""
      : '<h2 class="' + (img ? "" : "center") + '">' + h(q.q) + "</h2>") +
    (img ? '<img src="' + img + '" alt="Иллюстрация к вопросу">' : "") +
    "</div>" +
    clock() +
    '<footer class="dock">' +
    options() +
    B("pass", "Передать", "", s.teams.length < 2) +
    B("reveal", "Показать ответ", "primary") +
    "</footer></section>";
  tick();
}
function answer() {
  stage.innerHTML =
    '<section class="screen scene answer"><header>' +
    meta() +
    B("return", "К вопросу") +
    '</header><div class="body"><div class="center">' +
    star +
    '<div class="label">Верный ответ</div><h2>' +
    h(q.a) +
    "</h2>" +
    (!s.media[q.id] && builtIn[q.id]
      ? '<a href="' +
        h(builtIn[q.id].source) +
        '" target="_blank" rel="noopener noreferrer">Источник изображения ↗</a>'
      : "") +
    '</div></div><footer class="dock">' +
    options() +
    B("zero", "Без баллов") +
    B("award", "Начислить +" + cost(), "primary") +
    "</footer></section>";
}
function finish(win) {
  if (view !== "answer" || s.used.includes(q.id)) return;
  snapshot();
  if (win) s.teams[q.target].score += cost();
  s.used.push(q.id);
  s.turn = (s.turn + 1) % s.teams.length;
  save();
  view = "board";
  board(q.id, win ? q.target : -1);
  q = null;
}
const names = [
  "Волшебная лампа",
  "Сокровища Али-Бабы",
  "Тайны восточного базара",
  "Зеркало Шахерезады",
];
const rules = [
  "Помощь одного гостя из другой команды. Баллы получает отвечающая команда.",
  "Удвойте стоимость открытого вопроса до показа ответа.",
  "Ведущий выбирает знакомый аромат и предлагает угадать его за 30 секунд. Участие добровольное. Уточните аллергии.",
  "За 30 секунд назовите как можно больше слов по теме. Ведущий отмечает каждое новое слово.",
];
function extras() {
  if (playing) {
    tick();
    stop();
    tick();
  }
  modal(
    "<h2>Бонусы</h2><p>" +
      h(team().name) +
      " · каждый бонус один раз за игру. Первые два доступны в вопросе, остальные на поле. Задания с таймером не меняют счет.</p>" +
      names
        .map((n, i) => {
          const used = team().bonuses?.includes(i),
            off =
              used ||
              (i < 2 && q?.revealed) ||
              i < 2 !== (view === "ask") ||
              (i === 0 && s.teams.length < 2);
          return B(
            "bonus:" + i,
            n +
              "<small>" +
              rules[i] +
              "</small><small>" +
              (used
                ? "Использовано"
                : off
                  ? "Сейчас недоступно"
                  : "Использовать") +
              "</small>",
            "bonus",
            off,
          );
        })
        .join("") +
      B("close", "Закрыть"),
  );
}
function use(i) {
  if (team().bonuses?.includes(i)) return;
  if (
    i < 2 &&
    !confirm(
      names[i] +
        " — использовать сейчас? Бонус спишется даже при возврате на поле.",
    )
  )
    return;
  panel.close();
  if (i < 2) {
    snapshot();
    (team().bonuses ??= []).push(i);
    q[i ? "double" : "lamp"] = true;
    save();
    go("ask");
  } else {
    bonus = { i, count: 0, topic: 0 };
    left = 30000;
    go("physical");
  }
}
function physical() {
  const mirror = bonus.i === 3;
  stage.innerHTML =
    '<section class="screen scene"><header><span class="label">' +
    h(team().name) +
    "</span>" +
    B("back", "Отмена") +
    '</header><div class="body"><div class="center stack"><h2>' +
    names[bonus.i] +
    "</h2><p>" +
    rules[bonus.i] +
    "</p>" +
    (mirror
      ? '<select aria-label="Тема" id="topic"><option>Восточные блюда</option><option>Города</option><option>Новогодние фильмы</option></select><div class="row">' +
        B("minus", "−") +
        '<strong id="count">0</strong>' +
        B("plus", "+ Слово") +
        "</div>"
      : '<input id="guess" maxlength="60" placeholder="Ответ после обсуждения" aria-label="Ответ"><select id="verdict"><option>Угадали</option><option>Не угадали</option></select>') +
    "</div></div>" +
    clock() +
    B("done", "Завершить без изменения счета", "primary") +
    "</section>";
  tick();
}
function bet() {
  let t = s.teams[round.bets.length];
  stage.innerHTML =
    '<section class="screen final"><div class="center">' +
    star +
    '<div class="label">Тайная ставка · ' +
    (round.bets.length + 1) +
    " / " +
    s.teams.length +
    "</div><h1>" +
    h(t.name) +
    "</h1><p>От 0 до " +
    points(t) +
    ' баллов. Передайте устройство команде.</p><form class="stack" id="bet"><input type="password" inputmode="numeric" autocomplete="off" class="bet" required maxlength="8" aria-label="Ставка"><button class="primary">Принять ставку</button></form>' +
    B("abort", "Отменить финал", "plain") +
    "</div></section>";
}
function finalQ() {
  stage.innerHTML =
    '<section class="screen scene"><header><span class="label">Тайна последней ночи</span>' +
    B("abort", "Отмена") +
    '</header><div class="body"><h2 class="center">Если бы Шахерезада рассказывала сказки каждую ночь, начиная с 1 января 2027 года, в каком году наступила бы ее тысяча первая ночь?</h2></div>' +
    clock() +
    B("judge", "Показать ответ", "primary") +
    "</section>";
  tick();
}
function judge() {
  stage.innerHTML =
    '<section class="screen final"><div class="center"><div class="label">Ответ финала</div><h2>2029 год, 27 сентября (если 1 января считать первой ночью).</h2>' +
    s.teams
      .map(
        (t, i) =>
          '<div class="listrow"><span>' +
          h(t.name) +
          " · " +
          round.bets[i] +
          "</span>" +
          [true, false]
            .map((v, j) =>
              B(
                "mark:" + i + ":" + j,
                v ? "Верно" : "Неверно",
                round.marks[i] === v ? "primary" : "",
              ),
            )
            .join("") +
          "</div>",
      )
      .join("") +
    B(
      "settle",
      "Подвести итоги",
      "primary",
      round.marks.filter((x) => typeof x === "boolean").length !==
        s.teams.length,
    ) +
    B("abort", "Отменить финал", "plain") +
    "</div></section>";
}
function results() {
  let sorted = [...s.teams].sort((a, b) => b.score - a.score),
    top = sorted.filter((t) => t.score === sorted[0].score);
  stage.innerHTML =
    '<section class="screen final"><div class="center">' +
    star +
    '<div class="label">' +
    (top.length > 1 ? "Ничья · Первое место" : "Победитель") +
    "</div><h1>" +
    top.map((t) => h(t.name)).join(" · ") +
    '</h1><div class="points">' +
    points(top[0]) +
    "</div>" +
    sorted
      .map(
        (t) =>
          '<div class="rank"><b>' +
          (sorted.findIndex((x) => x.score === t.score) + 1) +
          "</b><span>" +
          h(t.name) +
          "</span><b>" +
          points(t) +
          "</b></div>",
      )
      .join("") +
    '<div class="row">' +
    B("undo", "Отменить финал", "", !s.history.length) +
    B("reset", "Новая игра", "primary") +
    B("export", "Скачать копию") +
    "</div></div></section>";
}
function drawTeams() {
  const editing = panel.open;
  if (view === "home" || !team()) go("home");
  else board();
  if (editing) teams();
}
document.onsubmit = (e) => {
  e.preventDefault();
  if (e.target.id === "add") {
    let n = $("newName").value.trim();
    if (!n) return;
    snapshot();
    s.teams.push({ name: n, score: 0, id: Date.now() + "-" + Math.random() });
    save();
    drawTeams();
    $("newName")?.focus();
  } else if (e.target.id === "bet") {
    let v = e.target.querySelector("input").value;
    if (!/^\d+$/.test(v) || +v > s.teams[round.bets.length].score)
      return alert("Укажите целую ставку в пределах счета команды.");
    round.bets.push(+v);
    left = 30000;
    go(round.bets.length === s.teams.length ? "finalQ" : "bet");
  }
};
document.onchange = async (e) => {
  const n = e.target;
  if (n.dataset.team != null) {
    const t = s.teams[n.dataset.team];
    if (n.value.trim() && n.value.trim() !== t.name) {
      snapshot();
      t.name = n.value.trim();
      save();
      if (view === "board") board();
      const u =
        panel.querySelector("[data-act=undo]") ||
        stage.querySelector("[data-act=undo]");
      if (u) u.disabled = false;
    }
    n.value = t.name;
  }
  if (n.id === "target") q.target = +n.value;
  if (n.id === "category") {
    cat = +n.value;
    board();
  }
  if (n.id === "restore" && n.files[0]) {
    try {
      let x = JSON.parse(await n.files[0].text());
      if (x.format !== "1001-v2") throw Error();
      const v = valid(x.game);
      delete v.inherited;
      for (let src of Object.values(v.media)) {
        const im = new Image();
        im.src = src;
        await im.decode();
      }
      if (confirm("Заменить текущую игру данными из копии?")) {
        s = v;
        locked = false;
        panel.close();
        save();
        go(s.teams.length ? "board" : "home");
      }
    } catch {
      alert("Копия повреждена или имеет другой формат.");
    }
    n.value = "";
  }
  if (n.dataset.img && n.files[0]) {
    let url = URL.createObjectURL(n.files[0]);
    try {
      let im = new Image();
      im.src = url;
      await im.decode();
      let c = document.createElement("canvas"),
        k = Math.min(1, 1100 / Math.max(im.width, im.height));
      c.width = Math.max(1, Math.round(im.width * k));
      c.height = Math.max(1, Math.round(im.height * k));
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      s.media[n.dataset.img] = c.toDataURL("image/jpeg", 0.78);
      save();
      images();
    } catch {
      alert("Не удалось открыть изображение");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
};
function labels() {
  for (const [action, label] of Object.entries({
    del: "Удалить команду",
    prev: "Предыдущая рубрика",
    next: "Следующая рубрика",
    full: "Полный экран",
    minus: "Убрать слово",
  }))
    document
      .querySelectorAll('[data-act^="' + action + '"]')
      .forEach((n) => n.setAttribute("aria-label", label));
}
new MutationObserver(labels).observe(document.body, {
  childList: true,
  subtree: true,
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b || b.disabled) return;
  let [a, k, j] = b.dataset.act.split(":"),
    i = +k;
  switch (a) {
    case "start":
      go("board");
      break;
    case "menu":
      menu();
      break;
    case "teams":
      teams();
      break;
    case "close":
      panel.close();
      break;
    case "images":
      images();
      break;
    case "original":
      delete s.media[k];
      save();
      images();
      break;
    case "rules":
      modal(
        "<h2>Правила</h2><p>Ход идет по кругу. Нажмите на счет команды, чтобы сменить очередь. В вопросе список команд меняет только получателя баллов. Ошибка не уменьшает счет. В финале верный ответ прибавляет ставку, неверный вычитает.</p><p>Пробел — таймер. R — сброс таймера. Enter — раскрытие. Esc — возврат. Ctrl / ⌘ + Z — отмена на поле.</p><p>Ставки и незаконченный вопрос действуют до перезагрузки. Перед обновлением сохраните копию.</p>" +
          s.log.map((v) => "<small>" + h(v) + "</small>").join("") +
          B("close", "Закрыть"),
      );
      break;
    case "del":
      if (confirm("Удалить команду и ее счет?")) {
        snapshot();
        const t = team();
        s.teams.splice(i, 1);
        s.turn = Math.max(0, s.teams.indexOf(t));
        save();
        drawTeams();
      }
      break;
    case "undo":
      undo();
      break;
    case "full":
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => alert("Полный экран недоступен"));
      break;
    case "turn":
      if (i !== s.turn) {
        snapshot();
        s.turn = i;
        save();
        board();
      }
      break;
    case "next":
    case "prev":
      cat = (cat + (a === "next" ? 1 : 7)) % 8;
      board();
      break;
    case "question": {
      if (s.used.includes(k)) return;
      let [r, c] = k.split("-");
      cat = +r;
      q = { ...data[r].items[c], id: k, i: +r, target: s.turn };
      left = 30000;
      go("ask");
      break;
    }
    case "run":
      if (playing) {
        tick();
        stop();
        tick();
      } else if (left) {
        playing = true;
        deadline = Date.now() + left;
        tick();
        timer = setInterval(tick, 100);
      }
      break;
    case "restart":
      stop();
      left = 30000;
      tick();
      break;
    case "pass":
      q.target = (q.target + 1) % s.teams.length;
      $("target").value = q.target;
      break;
    case "back":
      go("board");
      break;
    case "reveal":
      q.revealed = true;
      go("answer");
      break;
    case "return":
      go("ask");
      break;
    case "award":
    case "zero":
      finish(a === "award");
      break;
    case "extras":
      extras();
      break;
    case "bonus":
      use(i);
      break;
    case "minus":
    case "plus":
      bonus.count = Math.max(0, bonus.count + (a === "plus" ? 1 : -1));
      $("count").textContent = bonus.count;
      break;
    case "done":
      snapshot();
      (team().bonuses ??= []).push(bonus.i);
      s.log.push(
        team().name +
          " · " +
          names[bonus.i] +
          " · " +
          (bonus.i === 3
            ? $("topic").value + " " + bonus.count
            : $("guess").value + " " + $("verdict").value),
      );
      save();
      go("board");
      break;
    case "final":
      if (
        s.used.length < 40 &&
        !confirm(
          "Осталось вопросов: " +
            (40 - s.used.length) +
            ". Начать финал досрочно?",
        )
      )
        return;
      round = { bets: [], marks: [] };
      go("bet");
      break;
    case "abort":
      if (confirm("Отменить финал и сбросить ставки?")) {
        round = null;
        go("board");
      }
      break;
    case "judge":
      go("judge");
      break;
    case "mark":
      round.marks[i] = j === "0";
      {
        const y = window.scrollY;
        judge();
        window.scrollTo(0, y);
        stage
          .querySelector('[data-act="' + b.dataset.act + '"]')
          .focus({ preventScroll: true });
      }
      break;
    case "settle":
      if (
        !round ||
        round.marks.filter((x) => typeof x === "boolean").length !==
          s.teams.length
      )
        return;
      snapshot();
      s.teams.forEach(
        (t, n) => (t.score += round.bets[n] * (round.marks[n] ? 1 : -1)),
      );
      s.final = true;
      round = null;
      save();
      go("results");
      break;
    case "reset":
      if (
        confirm(
          "Обнулить баллы, ходы и бонусы? Состав команд и изображения сохранятся.",
        )
      ) {
        s = {
          ...fresh(),
          teams: s.teams.map((t) => ({ ...t, score: 0, bonuses: [] })),
          media: s.media,
        };
        locked = false;
        panel.close();
        save();
        go("home");
      }
      break;
    case "export": {
      const link = document.createElement("a");
      link.download = "1001-backup.json";
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify({ format: "1001-v2", game: s })], {
          type: "application/json",
        }),
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      break;
    }
  }
});
document.onkeydown = (e) => {
  if (
    panel.open ||
    $("installDialog").open ||
    e.repeat ||
    e.target.matches("input,select,textarea")
  )
    return;
  let a;
  if (e.key === "Escape")
    a = {
      ask: "back",
      answer: "return",
      physical: "back",
      bet: "abort",
      finalQ: "abort",
      judge: "abort",
    }[view];
  if (view === "board" && (e.ctrlKey || e.metaKey) && e.code === "KeyZ")
    a = "undo";
  if (!e.target.closest("button,a")) {
    if (e.code === "Space") a = "run";
    if (e.code === "KeyR") a = "restart";
    if (e.key === "Enter")
      a = view === "ask" ? "reveal" : view === "finalQ" ? "judge" : null;
  }
  if (a) {
    e.preventDefault();
    stage.querySelector('[data-act="' + a + '"]')?.click();
  }
};
panel.onclose = () => {
  if (view === "home" && stage.querySelector(".entry")) {
    stage.querySelector(".entry").append(sys);
    sys.hidden = false;
  }
};
go("home");
