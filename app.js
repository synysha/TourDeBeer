import { icon as ic } from "./icons.js";
import {
  session,
  hasOriginal,
  hasOldDemo,
  autoImport,
  local,
  shared,
  demo,
  room,
  LS,
  readData,
  writeData,
  joinRoom,
  selectSession,
  cloneV1,
  copies,
  backup,
  photo,
  rememberRoom,
} from "./storage.js?rev=21";
import { seedEditions } from "./editions.js";

let panel = "",
  month = "",
  rankBy = "pubs",
  loading = true,
  loadingError = "",
  pending = 0,
  revision = 0,
  chain = Promise.resolve(),
  savingError = false;
const keys = (o) => Object.keys(o || {});
function blankRoom() {
  const data = emptyD();
  data.items = DEF;
  applyPatch(data, seedObj({}));
  seedEditions(data, norm);
  return data;
}
function status() {
  const el = document.getElementById("st");
  if (el) {
    el.textContent = savingError
      ? "Chyba"
      : demo
        ? "Ukážka"
        : local
          ? "Lokálne"
          : !shared
            ? "Kópia V1"
            : online
              ? "Online"
              : "Offline";
    el.className = "status" + (savingError || !online ? " offline" : "");
  }
  const note = document.getElementById("notice");
  if (note)
    note.textContent = savingError
      ? "Zmeny sa nepodarilo uložiť. Skontroluj pripojenie a obnov stránku."
      : shared && !online
        ? "Bez spojenia s miestnosťou."
        : "";
}
function applyPatch(data, obj) {
  for (const [path, value] of Object.entries(obj)) {
    const a = path.split("/");
    let node = data;
    for (const key of a.slice(0, -1)) {
      if (Object.hasOwn(Object.prototype, key)) throw Error("Neplatný kľúč");
      node = node[key] ??= {};
    }
    if (value === null) delete node[a.at(-1)];
    else node[a.at(-1)] = value;
  }
}
function W(obj, redraw = true) {
  if (!keys(obj).length) {
    if (redraw) render();
    return;
  }
  if (loading || savingError) return;
  applyPatch(D, obj);
  revision++;
  pending++;
  last = "";
  if (redraw) render();
  chain = chain
    .then(() => writeData(obj, D))
    .catch(() => {
      savingError = true;
      online = false;
      status();
    })
    .finally(() => pending--);
  return chain;
}
function busy() {
  return ["INPUT", "SELECT", "TEXTAREA"].includes(
    document.activeElement?.tagName,
  );
}
async function poll() {
  if (pending || savingError || busy() || DR?.on) return;
  const token = ++revision;
  try {
    let data = await readData();
    if (token !== revision) return;
    if (!data && local) {
      data = blankRoom();
      await writeData({}, data);
    }
    if (!data) throw Error("Táto miestnosť nie je dostupná.");
    if (token !== revision || busy()) return;
    const hash = JSON.stringify(data);
    online = true;
    if (loading || hash !== last) {
      D = Object.assign(emptyD(), data);
      // Older V1 snapshots sometimes only kept the link to the member.
      for (const person of Object.values(D.people)) {
        if (!person.name && D.mem[person.mid])
          person.name = D.mem[person.mid].name;
      }
      loading = false;
      last = hash;
      rememberRoom();
      render();
    }
    status();
  } catch (err) {
    if (token !== revision) return;
    online = false;
    if (loading) {
      loadingError =
        "Údaje sa nedajú načítať. Skontroluj pripojenie a úložisko.";
      render();
    }
    status();
    console.error(err);
  }
}
function roomLink() {
  return location.origin + location.pathname + "?r=" + room;
}
let importError = "",
  moving = false;
const currentCopy = copies().find((c) => c.id === session);
function missingPhotos() {
  return currentCopy?.missing?.length
    ? `<p class="log" role="status">Nepodarilo sa preniesť všetky fotky. Chýba ${currentCopy.missing.length}. V Nastaveniach v časti Miestnosť môžeš vytvoriť novú kópiu. Pôvodné fotky vo V1 sa nezmenili.</p>`
    : "";
}
function importCard(main = false) {
  return `<section class="card source-card">
  <h3>${main ? "Tvoja pôvodná miestnosť" : "Vytvoriť kópiu V1"}</h3>
  <div class="log">${main ? "Ročníky a účastníci z V1 sú tu. Pre svoj stôl, účty a fotky načítaj miestnosť." : "Na tomto zariadení vznikne nová kópia a záloha vrátane osobných účtov. Pôvodné údaje aj predošlé kópie zostanú zachované."}</div>
  ${hasOriginal ? '<button class="pri wide" data-a="remembered">Načítať uloženú miestnosť V1</button>' : ""}
  <div class="add"><input type="password" id="source" placeholder="Kód alebo odkaz z V1" aria-label="Kód alebo odkaz z V1" autocomplete="off" autocapitalize="off" data-enter><button class="pri" data-a="clone">Načítať</button></div>
  <div class="log" role="status" id="clone-msg">${esc(importError)}</div></section>`;
}
function roomCard() {
  const title = local ? "Lokálny účet" : demo ? "Ukážka V2" : "Kópia V1";
  return (
    (shared
      ? sharedCard()
      : `<div class="card"><h3>${title}</h3>
    <div class="log">Zmeny zostanú iba v tomto prehliadači. Pôvodný účet ostáva nedotknutý.</div>
    ${currentCopy ? `<div class="copy-counts">${keys(D.ed).length} ročníkov · ${keys(D.mem).length} účastníkov · ${keys(D.people).length} pri stole</div>` : ""}
    ${missingPhotos()}
    <div class="row"><button data-a="backup">Export skupiny V2</button>${currentCopy ? `<button data-a="original">${currentCopy.missing?.length ? "Čiastočná záloha V1" : "Záloha V1 s fotkami"}</button>` : ""}</div></div>`) +
    importCard() +
    copies()
      .map(
        (c) =>
          `<div class="row"><button data-a="switch" data-id="${esc(c.id)}" ${c.id === session ? "disabled" : ""}>Kópia · ${new Date(c.date).toLocaleString("sk")}</button></div>`,
      )
      .join("") +
    `<div class="card" style="margin-top:16px"><h3>Spoločná miestnosť V2</h3><div class="log">Zdieľaná miestnosť má vlastné údaje. Všetci s kódom ich môžu čítať a meniť. Použi nový, ťažko uhádnuteľný kód.</div>
 <div class="add"><input id="roi" data-enter placeholder="Nový alebo existujúci kód V2" autocapitalize="off" autocomplete="off"><button data-a="join" class="pri">Pripojiť</button></div><div role="status" id="join-msg"></div></div>
 ${local || shared ? "" : '<div class="row"><button data-a="switch" data-id="local">Otvoriť lokálny účet</button></div>'}
 ${demo || !hasOldDemo ? "" : '<div class="row"><button data-a="switch" data-id="demo">Predošlá ukážka V2</button></div>'}`
  );
}
async function changeMode(action, btn) {
  if (moving) return;
  const clone = action !== "join",
    text = document.getElementById(clone ? "clone-msg" : "join-msg");
  const value =
    action === "remembered"
      ? undefined
      : document.getElementById(clone ? "source" : "roi").value;
  moving = true;
  btn.disabled = true;
  text.textContent = clone ? "Načítavam…" : "Pripájam…";
  try {
    await chain;
    if (clone) await cloneV1(value, (msg) => (text.textContent = msg));
    else await joinRoom(value, blankRoom());
    text.textContent = "";
  } catch (e) {
    text.textContent = e.message;
  } finally {
    btn.disabled = false;
    moving = false;
  }
}
async function start() {
  render();
  if (autoImport) {
    try {
      await cloneV1(
        undefined,
        (msg) => (app.querySelector("p").textContent = msg),
      );
      return;
    } catch (err) {
      importError = "Miestnosť V1 sa nepodarilo načítať. " + err.message;
    }
  }
  poll();
  if (shared) setInterval(poll, 3000);
}

import { qrSvg } from "./qr.js";
var DEF = {
  i1: { name: "Pivo 0,5 l", price: 2, type: "b" },
  i2: { name: "Pivo 0,3 l", price: 1.5, type: "b" },
  i3: { name: "Vodka 4 cl", price: 2, type: "l" },
  i4: { name: "Rum 4 cl", price: 2.5, type: "l" },
  i5: { name: "Borovička 4 cl", price: 2, type: "l" },
  i6: { name: "Fernet 4 cl", price: 2.5, type: "l" },
};
var DEV =
  LS.g("dev") ||
  (demo ? "m0" : "") ||
  (function () {
    var v =
      "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    LS.s("dev", v);
    return v;
  })();
function emptyD() {
  return {
    items: {},
    people: {},
    orders: {},
    pubs: {},
    mem: {},
    ed: {},
    rt: {},
    meta: {},
    ind: {},
    hist: {},
    cans: {},
    cr: {},
    cs: {},
    cp: {},
    cv: {},
    cm: {},
    ct: {},
    ca: {},
  };
}
var D = emptyD(),
  last = "",
  online = false,
  tab = "acc",
  tsub = "rate",
  ssub = "prof",
  stsc = "all",
  eid = "",
  as = "",
  openO = {},
  openP = null,
  newEd = false,
  amsg = "",
  acsub = (function () {
    try {
      return (function (v) {
        return v === "ind" || v === "his" ? v : "grp";
      })(LS.g("acsub"));
    } catch (e) {
      return "grp";
    }
  })(),
  hsub = "g",
  openH = {},
  pagerIdx = 0,
  pagerNames = [],
  pickIco = null,
  open = null,
  armed = null,
  msg = "";
var app = document.getElementById("app");
function clean(v) {
  return String(v || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
}
function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}
function eur(n) {
  return (Math.round(n * 100) / 100).toFixed(2).replace(".", ",") + " €";
}
function uid() {
  return "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function byT(o) {
  return Object.keys(o || {}).sort(function (a, b) {
    return (o[a].t || 0) - (o[b].t || 0);
  });
}
function total(pid) {
  var o = D.orders[pid] || {};
  return Object.keys(o).reduce(function (a, k) {
    return a + op(o[k]);
  }, 0);
}
var SEED = [
  ["Woodstock Bojnice", "Bojnice", ["Baník 12", "Starigáň 10"]],
  ["Slávia", "Bojnice", ["Bažant 12", "Plzeň 12"]],
  ["Panský pivovar", "Bojnice", ["Prepelica 12", "Sokol 11", "Výr 10"]],
  ["Kofíčko", "Bojnice", ["Rohozec 11"]],
  ["Kozlovna", "Bojnická cesta", ["Plzeň 12", "Kozel tank 11"]],
  ["Top Café", "Bojnická cesta", ["Plzeň"]],
  ["Trezor", "Bojnická cesta", ["Radegast", "Plzeň 12"]],
  ["Septima", "Bojnická cesta", ["Svijany"]],
  ["Pod Orechom", "Bojnická cesta", ["Plzeň 12", "Budvar 11", "Starigáň 10"]],
  [
    "Woodstock PD",
    "Mesto",
    ["Radegast 12", "Martins 11", "Cierna hora 10", "Chotebor 10"],
  ],
  ["Best Pub", "Necpaly", ["Corgoň tank", "Radegast"]],
  ["U Lacku", "Necpaly", ["Radegast 12", "Plzeň 12"]],
  ["Piano", "Sever", ["Plzeň", "Šariš Unikát 11"]],
  [
    "Prievidzká piváreň",
    "Sever",
    ["Radegast tank", "Plzeň", "Kozel", "Šariš Unikát 11"],
  ],
  ["Camelot", "Sídlisko", ["Galgenberg 12", "Galgenberg 10"]],
  ["Kaleráb 2.0", "Sídlisko", ["Primátor 11", "Tchyne"]],
  ["Sedma", "Sídlisko", ["Radegast 12"]],
  ["Miki bar", "Zábník", ["Plzeň tank 12"]],
  ["Central pub", "Zábník", ["Bradáč 12", "Bažant 12", "Krušovice 10"]],
  [
    "Golem pub",
    "Zábník",
    ["Plzeň 12", "Radegast 12", "Ratar 11", "Radegast 10"],
  ],
  ["Edgars", "Zapotoky", ["Bradáč"]],
  ["Paputchka", "Zapotoky", ["Budvar 12"]],
  ["Killer pub", "Zapotoky", ["Holba 11"]],
  ["Osma", "Zapotoky", ["Radegast 12", "Sariš"]],
  ["Q Pub", "Zapotoky", ["Radegast 12"]],
  ["Papuča", "Zapotoky", ["Sariš", "Kozel"]],
  [
    "Tehelna",
    "Zapotoky",
    ["Bažant 12", "Radegast 12", "Plzeň 12", "Saris unikát 11"],
  ],
  ["Valhala", "Zapotoky", ["Svijany 12", "Budvar 11"]],
  ["Tramtária", "Zapotoky", ["Svijany Rytir 12", "Svijany Maz 11"]],
  ["Barack", "Zapotoky", ["Urpiner 12", "Urpiner 10"]],
  ["U Kmotra", "Zapotoky", ["Radegast 12", "Martins 12", "Svijany 11"]],
];
function seg(key, opts, cur) {
  return (
    '<div class="seg">' +
    opts
      .map(function (o) {
        return (
          '<button data-a="seg" data-k="' +
          key +
          '" data-v="' +
          o[0] +
          '" class="' +
          (o[0] === cur ? "on" : "") +
          '">' +
          o[1] +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function pic(i, z = 48) {
  const [x, y] = [
    [6, 1],
    [50, -2],
    [100, 2],
    [0, 51],
    [50, 51],
    [102, 48],
    [1, 100],
    [50, 100],
  ][i];
  return `<span class="sprite" style="width:${z}px;height:${z}px;background-position:${x}% ${y}%"></span>`;
}
function av(name, i) {
  return `<span class="av a${i % 4}">${esc(Array.from(name || "?")[0].toUpperCase())}</span>`;
}
function titleBar(title, action = "") {
  return `<header class="h"><h1>${title}</h1><div class="flex gap"><button id="st" data-a="rooms" title="Miestnosť V2"></button>${action}</div></header>`;
}
function accView() {
  const share = acsub === "his" ? ic("calendar-days", 19) : ic("share", 19);
  return (
    titleBar(
      "Účet",
      `<button class="round" data-a="${acsub === "his" ? "months" : "accjpg"}" aria-label="${acsub === "his" ? "Vybrať mesiac" : "Export účtu do JPG"}">${share}</button>`,
    ) +
    seg(
      "acsub",
      [
        ["grp", "Skupinový"],
        ["ind", "Individuálny"],
        ["his", "História"],
      ],
      acsub,
    ) +
    (local && acsub === "grp" ? importCard(true) : missingPhotos()) +
    (shared && !keys(D.mem).length && !keys(D.people).length && acsub === "grp"
      ? '<button data-a="rooms" class="btn wide">Načítať pôvodnú miestnosť V1</button>'
      : "") +
    (accMsg ? `<div role="status" class="log">${esc(accMsg)}</div>` : "") +
    (acsub === "his" ? hisView() : bill(acsub === "ind"))
  );
}
function peopleCount(n) {
  return n + " " + (n === 1 ? "osoba" : n > 1 && n < 5 ? "osoby" : "osôb");
}
function drinkCount(n) {
  return n + " " + (n === 1 ? "nápoj" : n > 1 && n < 5 ? "nápoje" : "nápojov");
}
function personOrders(ind, id) {
  return (ind ? D.ind[DEV]?.orders : D.orders[id]) || {};
}
function price(orders) {
  return Object.values(orders).reduce((sum, x) => sum + op(x), 0);
}
function count(orders) {
  return Object.values(orders).filter((x) => x.i || x.price >= 0).length;
}
function bill(ind) {
  const ids = byT(D.people);
  const lists = ind
    ? [personOrders(true)]
    : ids.map((id) => personOrders(false, id));
  const n = lists.reduce((a, x) => a + count(x), 0),
    any = lists.some((x) => keys(x).length);
  const total = lists.reduce((a, x) => a + price(x), 0);
  const me = D.mem[DEV]?.name || "Ja";
  let h = `<div class="${ind ? "personal" : ""}"><div class="hero">${ind ? pic(0, 125) : '<img class="mascot" src="assets/mascot.png" alt="">'}
 <span class="over">${ind ? "Môj účet" : "Spolu na účte"}</span><div class="amt">${eur(total)}</div><div class="info flex">${ic(ind ? "user-round" : "users-round", 17)}<span class="clip">${ind ? esc(me) : peopleCount(ids.length)}</span><i></i>${drinkCount(n)}</div></div>`;
  if (ind) h += (!D.mem[DEV] ? nameCard() : "") + steps(true);
  else {
    h += `<div class="h2">Pri stole<button class="link" data-a="addPerson">${ic("user-round-plus", 18)}Pridať</button></div><div class="card flush">`;
    if (!ids.length) {
      const members = availableMembers(ids);
      h += members.length
        ? `<section class="member-picker"><div class="sub">Vyber, kto je dnes pri stole</div><div class="member-options">${members.map((id) => `<button data-a="guest" data-id="${id}">${ic("plus", 14)}${esc(D.mem[id].name)}</button>`).join("")}</div></section>`
        : '<button class="btn wide" data-a="addPerson">Pridať prvého člena</button>';
    }
    ids.forEach((id, i) => {
      const name = D.people[id].name,
        rows = accLines(lists[i]);
      const sub =
        rows.map((x) => x.c + "× " + x.n).join(" · ") || "Bez nápojov";
      h += `<div class="sw member" data-dg="ppl" data-did="${id}">${isAdmin() ? `<button class="swa" data-a="swdel" data-t="ppl" data-id="${id}">Zmazať</button>` : ""}<div class="swr"><button class="person" data-a="tog" data-id="${id}">${av(name, i)}<span class="clip"><span class="name clip">${esc(name)}</span><span class="sub clip">${esc(sub)}</span></span><span class="price end">${eur(price(lists[i]))}</span><span class="round">${ic("plus", 21)}</span></button></div></div>`;
    });
    h += "</div>";
  }
  h += `<div class="card flush" style="margin-top:14px">${
    ind || !ids.length
      ? ""
      : `<button class="thin wide" data-a="discount" aria-expanded="${splitOpen}">${ic("circle-minus")}Odpočítať rovným dielom<span class="end dim">${ic("chevron-down", 17)}</span></button>
 ${splitOpen ? `<div class="inset"><div class="add"><input id="sp" data-enter inputmode="decimal" placeholder="Suma v €" aria-label="Suma na odpočet"><button class="pri" data-a="split">Odpočítať</button></div><div class="sub">Odpočet rozdelíme medzi všetkých pri stole.</div></div>` : ""}
 ${splitChips()}`
  }
 <label class="thin">${ic("map-pin")}Miesto<input id="accountPlace" maxlength="60" placeholder="Názov podniku" value="${esc(accountPlace(ind))}">${ic("pencil", 16)}</label></div>
 <div class="actions">${ind ? `<button class="btn" data-a="summary">Súhrn</button><button class="cta" data-a="ipaid" ${any ? "" : "disabled"}>${ic("check")}${armed === "ipaid" ? "Potvrdiť platbu" : "Zaplatené"}</button>` : `<button class="cta" data-a="summary">Zobraziť súhrn ${ic("arrow-right")}</button>`}</div></div>`;
  if (open && D.people[open] && !ind) {
    const o = D.orders[open] || {};
    h +=
      sheet(`<div class="flex gap">${av(D.people[open].name, ids.indexOf(open))}<div class="clip"><h2 class="clip">${esc(D.people[open].name)}</h2><div class="sub">${drinkCount(count(o))}</div></div><h2 class="end g">${eur(price(o))}</h2></div>
 ${steps(false, open)}
 <div class="bottom"><button class="btn" data-a="paid" data-id="${open}" ${keys(o).length ? "" : "disabled"}>${armed === "paid" + open ? "Potvrdiť" : "Zaplatil"}</button><button class="cta" data-a="close">${ic("check")}Hotovo</button></div>`);
  } else if (panel === "summary") {
    const pay = ind ? "ipaid" : "paidall";
    h += sheet(
      (sumTable(lists) || '<h2>Súhrn</h2><p class="log">Účet je prázdny.</p>') +
        `<div class="row"><button data-a="accjpg" ${any ? "" : "disabled"}>Export do JPG</button><button class="pri" data-a="${pay}" ${any ? "" : "disabled"}>${armed === pay ? "Potvrdiť platbu" : "Zaplatené"}</button></div>${accMsg ? '<div class="log">' + esc(accMsg) + "</div>" : ""}`,
    );
  } else if (panel === "add") h += addMembers(ids);
  return h;
}
let splitOpen = false;
function sheet(content) {
  return `<div class="scrim" data-a="close"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="Účet"><button data-a="close" class="grab" aria-label="Zavrieť"></button>${content}</section>`;
}
function availableMembers(ids) {
  return byT(D.mem)
    .filter(
      (id) =>
        !D.mem[id].hidden &&
        !D.mem[id].inactive &&
        !D.mem[id].name.startsWith("(") &&
        !ids.some((p) => norm(D.people[p].name) === norm(D.mem[id].name)),
    )
    .sort((a, b) => D.mem[a].name.localeCompare(D.mem[b].name, "sk"));
}
function addMembers(ids) {
  const options = availableMembers(ids);
  return sheet(
    `<h2>Pridať k stolu</h2><div class="add" style="margin-top:15px"><input id="guest" data-enter maxlength="48" placeholder="Meno nového člena"><button class="pri" data-a="guest">Pridať</button></div>${options.map((id, i) => `<button class="person" data-a="guest" data-id="${id}">${av(D.mem[id].name, i)}${esc(D.mem[id].name)}<span class="end g">${ic("plus")}</span></button>`).join("")}<button class="btn wide" data-a="close">Zavrieť</button>`,
  );
}
function itemPic(it) {
  const idx = { beer: 0, small: 4, shot: 1, cola: 2, bottle: 3, coffee: 5 };
  const key =
    it.ic ||
    (/espresso|kava|coffee/.test(norm(it.name))
      ? "coffee"
      : ICN.find((k) => IC[k] === icoFor(it)));
  return key in idx
    ? pic(idx[key], 49)
    : `<span class="food">${icoFor(it)}</span>`;
}
function steps(ind, id = "") {
  const orders = personOrders(ind, id);
  const items = byT(D.items).filter(
    (k) =>
      D.items[k].show !== false || Object.values(orders).some((x) => x.i === k),
  );
  return `<div class="h2">Nápoje<button class="link" data-a="${ind ? "iundo" : "undo"}" data-id="${id}" ${keys(orders).length ? "" : "disabled"}>${ic("undo-2", 17)}Vrátiť posledné</button></div><div class="card flush">
 ${
   items
     .map((i) => {
       const it = D.items[i],
         n = Object.values(orders).filter(
           (x) => x.i === i || (!x.i && x.name === it.name),
         ).length;
       const args = `data-id="${id}" data-i="${i}"`;
       return `<div class="drink">${itemPic(it)}<div class="drinkTitle"><div class="name">${esc(it.name)}</div><div class="sub">${it.volume ? esc(it.volume) + " · " : ""}${eur(it.price)}</div></div><div class="end flex"><button aria-label="Odobrať ${esc(it.name)}" class="round" data-a="less" ${args} ${n ? "" : "disabled"}>${ic("minus", 18)}</button><span class="price ${n ? "" : "dim"}">${n}</span><button aria-label="Pridať ${esc(it.name)}" class="round more" data-a="more" ${args} ${it.show === false ? "disabled" : ""}>${ic("plus")}</button></div></div>`;
     })
     .join("") ||
   '<p class="inset">Pridaj nápoje v Nastaveniach v časti Ceny.</p>'
 }</div>`;
}
function changeDrink(id, i, add) {
  const ind = acsub === "ind",
    item = D.items[i];
  if (!item || (!ind && !D.people[id])) return;
  const base = ind ? "ind/" + DEV + "/orders/" : "orders/" + id + "/";
  const ord = personOrders(ind, id);
  armed = null;
  if (add)
    W({
      [base + uid()]: { i, name: item.name, price: item.price, t: Date.now() },
    });
  else {
    const k = byT(ord)
      .reverse()
      .find((k) => ord[k].i === i || (!ord[k].i && ord[k].name === item.name));
    if (k) W({ [base + k]: null });
  }
}
function hisView() {
  let h = `<div class="between"><div class="flex gap">${ic(hsub === "g" ? "users-round" : "user-round")}<select id="historyType" aria-label="Typ účtu"><option value="g">Skupinové účty</option><option value="i" ${hsub === "i" ? "selected" : ""}>Individuálne účty</option></select></div><button class="link" data-a="months">${ic("list-filter", 18)}Filter</button></div>`;
  const ids = keys(D.hist)
    .filter(
      (k) => D.hist[k].k === hsub && (hsub === "g" || D.hist[k].o === DEV),
    )
    .sort((a, b) => D.hist[b].t0 - D.hist[a].t0);
  if (!ids.length)
    return h + '<div class="card empty">Zaplatené účty sa zobrazia tu.</div>';
  const m = (k) => String(dkey(D.hist[k].t0)).slice(0, 6);
  const months = [...new Set(ids.map(m))];
  if (!months.includes(month)) month = months[0];
  const fmt = (v) =>
    new Date(+v.slice(0, 4), +v.slice(4) - 1, 1).toLocaleDateString("sk", {
      year: "numeric",
      month: "long",
    });
  const days = {};
  ids
    .filter((k) => m(k) === month)
    .forEach((k) => (days[dkey(D.hist[k].t0)] ??= []).push(k));
  const dates = keys(days),
    total = (dk) => days[dk].reduce((a, k) => a + D.hist[k].tot, 0);
  const biggest = Math.max(1, ...dates.map(total)),
    pos = months.indexOf(month);
  const arrow = (v, dir) =>
    `<button class="round" data-a="month" data-id="${v || ""}" ${v ? "" : "disabled"} aria-label="${esc(v ? fmt(v) : "Mesiac")}">${ic("chevron-" + dir, 18)}</button>`;
  h += `<div class="card historytop"><div class="between"><div><button data-a="months" class="link dim month">${fmt(month)} ${ic("chevron-down", 16)}</button><div class="amt">${eur(dates.reduce((a, k) => a + total(k), 0))}</div></div><div class="flex gap">${arrow(months[pos + 1], "left")}${arrow(months[pos - 1], "right")}</div></div><div class="chart">${dates.map((d) => `<div><div class="bar"><div style="height:${Math.max(1, (100 * total(d)) / biggest)}%"></div></div><div class="sub">${+d.slice(6)}. ${+d.slice(4, 6)}.</div></div>`).join("")}</div></div><div class="h2">Zaplatené účty<span class="sub">${dates.length} ${dates.length === 1 ? "deň" : dates.length < 5 ? "dni" : "dní"}</span></div><div class="card flush">`;
  dates.reverse().forEach((dk) => {
    const list = days[dk],
      date = new Date(D.hist[list[0]].t0);
    const places = [
      ...new Set(list.map((k) => D.hist[k].place).filter(Boolean)),
    ];
    const n = new Set(list.map((k) => D.hist[k].p || D.hist[k].nm)).size;
    h += `<button class="hist wide" data-a="hday" data-id="${dk}"><span class="cal">${dk.slice(-2)}<small>${date.toLocaleDateString("sk", { weekday: "short" }).toUpperCase()}</small></span><span class="clip"><span class="name clip">${esc(places.join(" · ") || dlab(date))}</span><span class="sub">${hsub === "g" ? peopleCount(n) : "Môj účet"}</span></span><span class="end price">${eur(total(dk))}</span>${ic(openH[dk] ? "chevron-down" : "chevron-right", 17)}</button>`;
    if (openH[dk]) {
      h += '<div class="inset">';
      list.forEach((k) => {
        const e = D.hist[k],
          ln = Object.values(e.lines || {})
            .map((l) => l.c + "× " + esc(l.n))
            .join(" · ");
        h += `<div class="li"><div>${esc(e.nm || "Môj účet")}<small class="ar">${esc(e.place || "")} ${ln}</small></div><b>${eur(e.tot)}</b>${isAdmin() || e.o === DEV ? `<button class="sm danger" data-a="delh" data-id="${k}">${armed === "dh" + k ? "Naozaj?" : "Zmazať"}</button>` : ""}</div>`;
      });
      h += "</div>";
    }
  });
  return (
    h +
    "</div>" +
    (panel === "months"
      ? sheet(
          "<h2>Vybrať mesiac</h2>" +
            months
              .map(
                (m) =>
                  `<button class="thin wide month" data-a="month" data-id="${m}">${fmt(m)}</button>`,
              )
              .join(""),
        )
      : "")
  );
}

function accountPlace(ind) {
  return (ind ? D.ind[DEV] || {} : D.meta).accountPlace || "";
}
var accMsg = "";
function accLines(ord) {
  var rows = {},
    keys = [],
    credit = 0,
    cn = 0;
  Object.keys(ord || {}).forEach(function (k) {
    var x = ord[k],
      p = op(x);
    if (!x.i && p < 0) {
      credit += p;
      cn++;
      return;
    }
    var key = x.i && D.items[x.i] ? x.i : "n:" + on(x);
    if (!rows[key]) {
      rows[key] = { n: on(x), c: 0, s: 0 };
      keys.push(key);
    }
    rows[key].c++;
    rows[key].s += p;
  });
  var o2 = byT(D.items);
  keys.sort(function (a, b) {
    var x = o2.indexOf(a),
      y = o2.indexOf(b);
    return (x < 0 ? 999 : x) - (y < 0 ? 999 : y);
  });
  var ls = keys.map(function (k) {
    return rows[k];
  });
  if (cn) ls.push({ n: "Odpočty", c: cn, s: credit });
  return ls;
}
function exportAccJpg() {
  var ind = acsub === "ind",
    place = accountPlace(ind),
    orders = ind ? { [DEV]: (D.ind[DEV] || {}).orders || {} } : D.orders;
  var ids = (ind ? [DEV] : byT(D.people)).filter(function (id) {
    return Object.keys(orders[id] || {}).length;
  });
  if (!ids.length) {
    accMsg = "Účet je prázdny, nie je čo exportovať.";
    render();
    return;
  }
  var FONT = '"Inter","SF Pro Text",-apple-system,"Segoe UI",Roboto,sans-serif',
    W = 1170,
    P = 60,
    GAP = 18,
    topY = 124,
    HH = topY + 160,
    FH = 44,
    MAXH = 2532;
  var people = ids.map(function (id) {
    return {
      n: ind ? (D.mem[DEV] || {}).name || "Môj účet" : D.people[id].name,
      tot: Object.values(orders[id]).reduce(function (a, x) {
        return a + op(x);
      }, 0),
      ls: accLines(orders[id]),
    };
  });
  var all = 0;
  people.forEach(function (person) {
    all += person.tot;
  });
  var merged = {};
  ids.forEach(function (id) {
    Object.keys(orders[id]).forEach(function (k) {
      merged[id + "_" + k] = orders[id][k];
    });
  });
  var sl = accLines(merged),
    cnt = 0;
  sl.forEach(function (l) {
    if (l.n !== "Odpočty") cnt += l.c;
  });
  var sum = {
    n: "Súhrn",
    tot: all,
    sum: true,
    ls: sl.concat([{ n: "Spolu", c: cnt, s: all, bold: true }]),
  };
  var cv = document.createElement("canvas");
  cv.width = W;
  cv.height = MAXH;
  var g = cv.getContext("2d");
  var placeLines = [];
  g.font = "600 36px " + FONT;
  if (place) {
    var line = "";
    Array.from(place).forEach(function (ch) {
      if (g.measureText(line + ch).width > W - 2 * P - 390) {
        var split = line.lastIndexOf(" ");
        if (split < 1) split = line.length;
        placeLines.push(line.slice(0, split));
        line = line.slice(split).trimStart();
      }
      line += ch;
    });
    placeLines.push(line);
    HH += 44 * (placeLines.length - 1);
  }
  function rr(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function fit(t, w) {
    if (g.measureText(t).width <= w) return t;
    while (t.length > 1 && g.measureText(t + "…").width > w) t = t.slice(0, -1);
    return t + "…";
  }
  function cwOf(cols) {
    return (W - 2 * P - GAP * (cols - 1)) / cols;
  }
  function need(fs) {
    var nf = fs * 1.2,
      m = 0,
      pad = fs * 0.9;
    people.concat([sum]).forEach(function (c) {
      g.font = "700 " + nf + "px " + FONT;
      var a = g.measureText(c.n).width + g.measureText(eur(c.tot)).width + 24;
      g.font = "500 " + fs + "px " + FONT;
      c.ls.forEach(function (l) {
        var b =
          g.measureText((l.n === "Spolu" ? "" : l.c + "× ") + l.n).width +
          g.measureText(eur(l.s)).width +
          24;
        if (b > a) a = b;
      });
      if (a > m) m = a;
    });
    return m + 2 * pad + 8;
  }
  function plan(fs, cols) {
    var cw = cwOf(cols),
      nf = fs * 1.2,
      lh = fs * 1.55,
      hh = nf * 2,
      pad = fs * 0.9,
      colH = [],
      pos = [];
    for (var i = 0; i < cols; i++) colH.push(0);
    function ch(c) {
      return pad * 2 + hh + c.ls.length * lh;
    }
    people.forEach(function (c) {
      var k = 0;
      for (var i = 1; i < cols; i++) if (colH[i] < colH[k]) k = i;
      var h = ch(c);
      pos.push({
        x: P + k * (cw + GAP),
        y: colH[k],
        w: cw,
        h: h,
        c: c,
        nf: nf,
        lh: lh,
        hh: hh,
        pad: pad,
        fs: fs,
      });
      colH[k] += h + GAP;
    });
    var top = Math.max.apply(null, colH),
      sh = ch(sum);
    pos.push({
      x: P,
      y: top,
      w: W - 2 * P,
      h: sh,
      c: sum,
      nf: nf,
      lh: lh,
      hh: hh,
      pad: pad,
      fs: fs,
    });
    return { pos: pos, h: top + sh, total: Math.ceil(HH + top + sh + FH) };
  }
  var best = null;
  search: for (var ph = 0; ph < 2; ph++) {
    for (var fs = 46; fs >= (ph ? 18 : 28); fs -= 2) {
      var nd = need(fs);
      for (var cols = ph ? 2 : 1; cols <= 2; cols++) {
        if (cwOf(cols) < nd) continue;
        var pl = plan(fs, cols);
        if (pl.total <= MAXH) {
          best = pl;
          break search;
        }
      }
    }
  }
  if (!best) {
    var bb = null,
      nd2 = need(18);
    for (var c2 = 1; c2 <= 2; c2++) {
      if (bb && cwOf(c2) < nd2) continue;
      var p2 = plan(18, c2);
      if (!bb || p2.total < bb.total) bb = p2;
    }
    best = bb;
  }
  var H = Math.max(best.total, 900);
  cv.height = H;
  g = cv.getContext("2d");
  g.fillStyle = "#0D0D0F";
  g.fillRect(0, 0, W, H);
  var d = new Date(),
    ds = d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear();
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  g.fillStyle = "#fff";
  g.font = "800 78px " + FONT;
  g.fillText("Účet", P, topY + 68);
  g.textAlign = "right";
  g.fillStyle = "#8E8E93";
  g.font = "500 30px " + FONT;
  g.fillText(ds, W - P, topY + 22);
  g.fillStyle = "#10B981";
  g.font = "800 58px " + FONT;
  g.fillText(eur(all), W - P, topY + 80);
  g.fillStyle = "#8E8E93";
  g.font = "500 26px " + FONT;
  g.fillText(
    ids.length +
      " " +
      (ids.length === 1 ? "osoba" : ids.length < 5 ? "osoby" : "osôb") +
      " · " +
      cnt +
      " ks",
    W - P,
    topY + 118,
  );
  g.textAlign = "left";
  g.fillStyle = "#E4E4E7";
  g.font = "600 36px " + FONT;
  placeLines.forEach(function (line, i) {
    g.fillText(line, P, topY + 118 + i * 44);
  });
  best.pos.forEach(function (q) {
    var x = q.x,
      y = HH + q.y,
      c = q.c;
    rr(x, y, q.w, q.h, 22);
    g.fillStyle = c.sum ? "#10231c" : "#18181B";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = c.sum ? "rgba(16,185,129,.55)" : "rgba(255,255,255,.11)";
    g.stroke();
    var ix = x + q.pad + 4,
      ex = x + q.w - q.pad - 4,
      ty = y + q.pad + q.nf * 1.3;
    g.textAlign = "right";
    g.fillStyle = "#10B981";
    g.font = "800 " + q.nf + "px " + FONT;
    var tt = eur(c.tot);
    g.fillText(tt, ex, ty);
    var tw = g.measureText(tt).width;
    g.textAlign = "left";
    g.fillStyle = "#fff";
    g.font = "700 " + q.nf + "px " + FONT;
    g.fillText(fit(c.n, q.w - 2 * q.pad - tw - 24), ix, ty);
    g.strokeStyle = "rgba(255,255,255,.12)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(ix, y + q.pad + q.hh * 0.92);
    g.lineTo(ex, y + q.pad + q.hh * 0.92);
    g.stroke();
    c.ls.forEach(function (l, i) {
      var ly = y + q.pad + q.hh + q.lh * (i + 0.78),
        bold = l.bold,
        wt = bold ? "800 " : "500 ";
      g.textAlign = "right";
      g.fillStyle = bold ? "#10B981" : "#fff";
      g.font = wt + q.fs + "px " + FONT;
      var st = eur(l.s);
      g.fillText(st, ex, ly);
      var sw = g.measureText(st).width;
      g.textAlign = "left";
      g.fillStyle = bold ? "#fff" : l.n === "Odpočty" ? "#fb7185" : "#E4E4E7";
      g.font = (bold ? "700 " : "500 ") + q.fs + "px " + FONT;
      g.fillText(
        fit(
          (bold ? "" : l.c + "× ") + l.n + (bold ? "  (" + l.c + " ks)" : ""),
          q.w - 2 * q.pad - sw - 24,
        ),
        ix,
        ly,
      );
    });
  });
  cv.toBlob(
    function (b) {
      if (!b) {
        accMsg = "Export sa nepodaril.";
        render();
        return;
      }
      var fn =
          "ucet_" +
          d.getFullYear() +
          "-" +
          (d.getMonth() + 1) +
          "-" +
          d.getDate() +
          ".jpg",
        file = null;
      try {
        file = new File([b], fn, { type: "image/jpeg" });
      } catch (e) {}
      function dl() {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = fn;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          a.remove();
          URL.revokeObjectURL(a.href);
        }, 3000);
        accMsg = "Hotovo, obrázok je stiahnutý.";
        render();
      }
      if (
        file &&
        navigator.canShare &&
        navigator.canShare({ files: [file] }) &&
        navigator.share
      ) {
        navigator
          .share({ files: [file], title: "Účet" })
          .then(function () {
            accMsg = "Hotovo.";
            render();
          })
          .catch(function (e) {
            if (e && e.name === "AbortError") {
              accMsg = "";
              render();
            } else dl();
          });
      } else dl();
    },
    "image/jpeg",
    0.92,
  );
}
var AREAXY = {
  Bojnice: [48.779, 18.583],
  "Bojnická cesta": [48.7765, 18.602],
  Mesto: [48.7745, 18.624],
  Necpaly: [48.785, 18.642],
  Sever: [48.788, 18.626],
  Sídlisko: [48.772, 18.63],
  Zábník: [48.767, 18.621],
  Zapotoky: [48.78, 18.613],
};
function areaPos(area, i) {
  var c = AREAXY[area];
  if (!c) return null;
  var a = i * 2.4,
    r = 0.0005 + 0.00012 * (i % 9);
  return [c[0] + r * Math.sin(a), c[1] + r * 1.5 * Math.cos(a)];
}
var GL = ["", "Perfektné", "Veľmi dobré", "Dobré", "Slabé", "Zlé"];
var mapRoute = true,
  mapRouteCur = false,
  mapsc = "",
  pickPub = null,
  tmpPos = null,
  geoMsg = "",
  mapInst = null,
  pickInst = null,
  LLq = null,
  mapItemsCur = [];
function loadLeaflet(cb) {
  if (window.L) {
    cb(true);
    return;
  }
  if (LLq) {
    LLq.push(cb);
    return;
  }
  LLq = [cb];
  var c = document.createElement("link");
  c.rel = "stylesheet";
  c.href = "assets/leaflet/leaflet.css";
  document.head.appendChild(c);
  var sc = document.createElement("script");
  sc.src = "assets/leaflet/leaflet.js";
  sc.onload = function () {
    var q = LLq;
    LLq = null;
    q.forEach(function (f) {
      f(true);
    });
  };
  sc.onerror = function () {
    var q = LLq;
    LLq = null;
    q.forEach(function (f) {
      f(false);
    });
  };
  document.head.appendChild(sc);
}
function tiles(m) {
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "© OpenStreetMap",
  }).addTo(m);
}
var mapEl = null,
  mapGroup = null,
  mapLast = null;
function mapFill(m, first) {
  mapGroup.clearLayers();
  var pts = [];
  mapItemsCur.forEach(function (it, index) {
    if (it.lat == null) return;
    pts.push([it.lat, it.lng]);
    L.marker([it.lat, it.lng], {
      icon: L.divIcon({
        className:
          "pin" +
          (it.label !== "★" && index === stopIndex ? " active" : "") +
          (it.closed ? " off" : "") +
          (it.geo === "approx" ? " apx" : "") +
          (it.label === "★" ? " stl" : ""),
        html: "<span>" + esc(String(it.label)) + "</span>",
        iconSize: it.label === "★" ? [15, 15] : [20, 20],
        iconAnchor: it.label === "★" ? [7, 7] : [10, 10],
      }),
    })
      .addTo(mapGroup)
      .on("click", () => {
        if (it.label !== "★") selectStop(index, true);
      })
      .bindPopup(
        "<b>" +
          esc(it.name) +
          "</b>" +
          (it.area ? "<br>" + esc(it.area) : "") +
          (it.sub ? "<br>" + esc(it.sub) : "") +
          (it.geo === "approx"
            ? "<br><i>približná poloha</i>"
            : it.geo === "osm"
              ? "<br><i>nájdené automaticky</i>"
              : ""),
      );
  });
  if (mapRouteCur && pts.length > 1)
    L.polyline(pts, {
      color: "#4fd1a1",
      weight: 3,
      opacity: 0.85,
      dashArray: "8 8",
    }).addTo(mapGroup);
  if (first) {
    if (pts.length > 1)
      m.fitBounds(pts, { padding: [30, 30], maxZoom: 15, animate: false });
    else if (pts.length === 1) m.setView(pts[0], 15, { animate: false });
  }
}
function buildMap(el) {
  if (el._lf) return;
  el._lf = 1;
  var m = L.map(el, {
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
  }).setView(
    mapLast ? mapLast[0] : [48.7745, 18.624],
    mapLast ? mapLast[1] : 13,
    { animate: false },
  );
  tiles(m);
  mapGroup = L.layerGroup().addTo(m);
  mapFill(m, !mapLast);
  mapInst = m;
  mapEl = el;
}
function buildPicker(el) {
  if (el._lf) return;
  el._lf = 1;
  var P = D.pubs[pickPub] || {},
    c = P.lat != null ? [P.lat, P.lng] : [48.7745, 18.624],
    m = L.map(el).setView(c, P.lat != null ? 16 : 14),
    mk = null;
  tiles(m);
  function put(ll) {
    tmpPos = [ll.lat, ll.lng];
    if (mk) mk.setLatLng(ll);
    else {
      mk = L.marker(ll, {
        draggable: true,
        icon: L.divIcon({
          className: "pin sel",
          html: "<span>★</span>",
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      }).addTo(m);
      mk.on("dragend", function () {
        var q = mk.getLatLng();
        tmpPos = [q.lat, q.lng];
      });
    }
  }
  if (P.lat != null) put({ lat: P.lat, lng: P.lng });
  m.on("click", function (e) {
    put(e.latlng);
  });
  pickInst = m;
}
function pgInd() {
  var n = document.getElementById("pgn");
  if (n) {
    var tx = document.getElementById("pgtx");
    if (n.tagName === "INPUT") n.value = pagerIdx + 1;
    else n.textContent = pagerIdx + 1;
    if (tx)
      tx.textContent = " / " + pagerNames.length + " · " + pagerNames[pagerIdx];
    return;
  }
  var el = document.getElementById("pgind");
  if (el)
    el.textContent =
      pagerIdx + 1 + " / " + pagerNames.length + " · " + pagerNames[pagerIdx];
}
function pgGo(i) {
  var pg = document.getElementById("pager");
  if (!pg) return;
  i = Math.max(0, Math.min(i, pagerNames.length - 1));
  pagerIdx = i;
  pgInd();
  pg.scrollTo({ left: i * (pg.clientWidth + 12), behavior: "smooth" });
}
function afterRender() {
  phLoad();
  var pgr = document.getElementById("pager");
  if (pgr) {
    pgr.scrollLeft = pagerIdx * (pgr.clientWidth + 12);
    var tm = null;
    pgr.addEventListener("scroll", function () {
      clearTimeout(tm);
      tm = setTimeout(function () {
        var i = Math.round(pgr.scrollLeft / Math.max(1, pgr.clientWidth + 12));
        if (i !== pagerIdx) {
          pagerIdx = i;
          pgInd();
        }
      }, 80);
    });
  }
  var mph = document.getElementById("map");
  if (mapInst && !mph) {
    try {
      var mc = mapInst.getCenter();
      mapLast = [[mc.lat, mc.lng], mapInst.getZoom()];
      mapInst.remove();
    } catch (e) {}
    mapInst = null;
    mapEl = null;
    mapGroup = null;
  }
  if (mapInst && mph && mapEl) {
    mph.parentNode.replaceChild(mapEl, mph);
    try {
      mapInst.invalidateSize(false);
      mapFill(mapInst, false);
    } catch (e) {}
  }
  if (pickInst) {
    try {
      pickInst.remove();
    } catch (e) {}
    pickInst = null;
  }
  if (!mph && !document.getElementById("pmap")) return;
  loadLeaflet(function (ok) {
    var a = document.getElementById("map"),
      b = document.getElementById("pmap");
    if (!ok) {
      var t = document.getElementById("mapmsg");
      if (t) t.textContent = "Mapu sa nepodarilo načítať. Potrebuje internet.";
      if (b) b.textContent = "Mapu sa nepodarilo načítať.";
      return;
    }
    if (a) buildMap(a);
    if (b) buildPicker(b);
  });
}
function geoFind(name) {
  return fetch(
    "https://nominatim.openstreetmap.org/search?format=json&limit=1&bounded=1&accept-language=sk&viewbox=18.50,48.84,18.72,48.72&q=" +
      encodeURIComponent(name + " Prievidza"),
  )
    .then(function (r) {
      return r.json();
    })
    .then(function (a) {
      var r = a && a[0];
      return r ? { lat: parseFloat(r.lat), lng: parseFloat(r.lon) } : null;
    });
}
function geoOne(id) {
  geoMsg = "Hľadám v OpenStreetMap…";
  render();
  geoFind(D.pubs[id].name)
    .then(function (r) {
      if (r) {
        var o = {};
        o["pubs/" + id + "/lat"] = r.lat;
        o["pubs/" + id + "/lng"] = r.lng;
        o["pubs/" + id + "/geo"] = "osm";
        geoMsg = "Nájdené. Skontroluj polohu na mape.";
        W(o);
      } else {
        geoMsg = "V OpenStreetMap sa nenašlo. Nastav polohu ručne.";
        render();
      }
    })
    .catch(function () {
      geoMsg = "Hľadanie sa nepodarilo (internet?).";
      render();
    });
}
function geoAll() {
  var ids = pubsSorted(Object.keys(D.pubs)).filter(function (id) {
      var P = D.pubs[id];
      return !P.closed && P.geo !== "set" && P.geo !== "osm";
    }),
    o = {},
    i = 0,
    found = 0;
  if (!ids.length) {
    geoMsg = "Všetky krčmy už majú polohu.";
    render();
    return;
  }
  geoMsg = "Hľadám 0/" + ids.length;
  render();
  (function next() {
    if (i >= ids.length) {
      geoMsg =
        "Hotovo: nájdených " +
        found +
        " z " +
        ids.length +
        ". Skontroluj ich na mape.";
      if (Object.keys(o).length) W(o);
      else render();
      return;
    }
    var id = ids[i++];
    geoFind(D.pubs[id].name)
      .then(function (r) {
        if (r) {
          o["pubs/" + id + "/lat"] = r.lat;
          o["pubs/" + id + "/lng"] = r.lng;
          o["pubs/" + id + "/geo"] = "osm";
          found++;
        }
      })
      .catch(function () {})
      .then(function () {
        geoMsg = "Hľadám " + i + "/" + ids.length;
        if (!busy()) render();
        setTimeout(next, 1100);
      });
  })();
}
function mapItems(cur) {
  var out = [];
  if (cur === "all") {
    var cnt = {};
    Object.keys(D.ed).forEach(function (e) {
      Object.keys(D.ed[e].pubs || {}).forEach(function (p) {
        cnt[p] = (cnt[p] || 0) + 1;
      });
    });
    pubsSorted(Object.keys(D.pubs)).forEach(function (id) {
      var P = D.pubs[id];
      if (P.closed) return;
      out.push({
        id: id,
        name: P.name,
        area: P.area,
        lat: P.lat,
        lng: P.lng,
        geo: P.geo,
        closed: false,
        label: "★",
        sub: cnt[id] ? "Ročníkov: " + cnt[id] : "",
      });
    });
  } else {
    var E = D.ed[cur],
      R = D.rt[cur] || {};
    byT(E.pubs || {}).forEach(function (id, i) {
      var P = D.pubs[id] || { name: "(zmazaná)" },
        all = [];
      KIND.forEach(function (k) {
        all = all.concat(vals((R[id] || {})[k[0]]));
      });
      out.push({
        id: id,
        name: P.name,
        area: P.area,
        lat: P.lat,
        lng: P.lng,
        geo: P.geo,
        closed: !!P.closed,
        label: i + 1,
        sub: all.length ? "Ø " + f1(avgs(all)) : "",
      });
    });
  }
  return out;
}
function mapView() {
  var all = edsSorted(),
    cur = mapsc === "all" || D.ed[mapsc] ? mapsc : curE() || "all";
  let h = "";
  mapItemsCur = mapItems(cur);
  mapRouteCur = cur !== "all" && mapRoute;
  var nop = mapItemsCur.filter(function (it) {
    return it.lat == null;
  });
  mapTitle =
    cur === "all"
      ? "Všetky krčmy"
      : (D.ed[cur].no ? D.ed[cur].no + ". ročník · " : "") + D.ed[cur].year;
  h +=
    '<div id="map" class="mapbox"></div>' +
    mapDetails(cur) +
    (cur !== "all"
      ? '<div class="row" style="margin:0 0 8px"><button class="sm" data-a="mroute">Trasa čiarou: ' +
        (mapRoute ? "zapnutá" : "vypnutá") +
        "</button></div>"
      : "") +
    '<div class="row" style="margin:0 0 6px"><button data-a="mapjpg">Export mapy do JPG</button></div><div class="log" id="mapmsg">' +
    (cur === "all"
      ? "Hviezdička = krčma, ktorá existuje. Bez poradia a bez trasy."
      : "Číslo v bode = poradie krčmy v ročníku.") +
    " Prerušovaný bod je približná poloha.</div>";
  if (nop.length)
    h +=
      '<div class="card"><div class="ct">Bez polohy<span>' +
      nop.length +
      '</span></div><div class="log" style="margin:0">' +
      nop
        .map(function (it) {
          return esc(it.name);
        })
        .join(", ") +
      ". Polohu nastavíš v Nastaveniach, v časti Krčmy.</div></div>";
  return h;
}
var TPL =
  "UEsDBBQAAAAAAAAAIVxi7p1okAQAAJAEAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbDw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjxUeXBlcyB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3BhY2thZ2UvMjAwNi9jb250ZW50LXR5cGVzIj48RGVmYXVsdCBFeHRlbnNpb249InJlbHMiIENvbnRlbnRUeXBlPSJhcHBsaWNhdGlvbi92bmQub3BlbnhtbGZvcm1hdHMtcGFja2FnZS5yZWxhdGlvbnNoaXBzK3htbCIvPjxEZWZhdWx0IEV4dGVuc2lvbj0ieG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24veG1sIi8+PE92ZXJyaWRlIFBhcnROYW1lPSIveGwvd29ya2Jvb2sueG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLW9mZmljZWRvY3VtZW50LnNwcmVhZHNoZWV0bWwuc2hlZXQubWFpbit4bWwiLz48T3ZlcnJpZGUgUGFydE5hbWU9Ii94bC93b3Jrc2hlZXRzL3NoZWV0MS54bWwiIENvbnRlbnRUeXBlPSJhcHBsaWNhdGlvbi92bmQub3BlbnhtbGZvcm1hdHMtb2ZmaWNlZG9jdW1lbnQuc3ByZWFkc2hlZXRtbC53b3Jrc2hlZXQreG1sIi8+PE92ZXJyaWRlIFBhcnROYW1lPSIveGwvdGhlbWUvdGhlbWUxLnhtbCIgQ29udGVudFR5cGU9ImFwcGxpY2F0aW9uL3ZuZC5vcGVueG1sZm9ybWF0cy1vZmZpY2Vkb2N1bWVudC50aGVtZSt4bWwiLz48T3ZlcnJpZGUgUGFydE5hbWU9Ii94bC9zdHlsZXMueG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLW9mZmljZWRvY3VtZW50LnNwcmVhZHNoZWV0bWwuc3R5bGVzK3htbCIvPjxPdmVycmlkZSBQYXJ0TmFtZT0iL3hsL3NoYXJlZFN0cmluZ3MueG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLW9mZmljZWRvY3VtZW50LnNwcmVhZHNoZWV0bWwuc2hhcmVkU3RyaW5ncyt4bWwiLz48T3ZlcnJpZGUgUGFydE5hbWU9Ii9kb2NQcm9wcy9jb3JlLnhtbCIgQ29udGVudFR5cGU9ImFwcGxpY2F0aW9uL3ZuZC5vcGVueG1sZm9ybWF0cy1wYWNrYWdlLmNvcmUtcHJvcGVydGllcyt4bWwiLz48T3ZlcnJpZGUgUGFydE5hbWU9Ii9kb2NQcm9wcy9hcHAueG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLW9mZmljZWRvY3VtZW50LmV4dGVuZGVkLXByb3BlcnRpZXMreG1sIi8+PC9UeXBlcz5QSwMEFAAAAAAAAAAhXLVVMCNMAgAATAIAAAsAAABfcmVscy8ucmVsczw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjxSZWxhdGlvbnNoaXBzIHhtbG5zPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvcGFja2FnZS8yMDA2L3JlbGF0aW9uc2hpcHMiPjxSZWxhdGlvbnNoaXAgSWQ9InJJZDMiIFR5cGU9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMvZXh0ZW5kZWQtcHJvcGVydGllcyIgVGFyZ2V0PSJkb2NQcm9wcy9hcHAueG1sIi8+PFJlbGF0aW9uc2hpcCBJZD0icklkMiIgVHlwZT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3BhY2thZ2UvMjAwNi9yZWxhdGlvbnNoaXBzL21ldGFkYXRhL2NvcmUtcHJvcGVydGllcyIgVGFyZ2V0PSJkb2NQcm9wcy9jb3JlLnhtbCIvPjxSZWxhdGlvbnNoaXAgSWQ9InJJZDEiIFR5cGU9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMvb2ZmaWNlRG9jdW1lbnQiIFRhcmdldD0ieGwvd29ya2Jvb2sueG1sIi8+PC9SZWxhdGlvbnNoaXBzPlBLAwQUAAAAAAAAACFcXTcWAxAGAAAQBgAADwAAAHhsL3dvcmtib29rLnhtbDw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjx3b3JrYm9vayB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3NwcmVhZHNoZWV0bWwvMjAwNi9tYWluIiB4bWxuczpyPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzIiB4bWxuczptYz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL21hcmt1cC1jb21wYXRpYmlsaXR5LzIwMDYiIG1jOklnbm9yYWJsZT0ieDE1IHhyIHhyNiB4cjEwIHhyMiIgeG1sbnM6eDE1PSJodHRwOi8vc2NoZW1hcy5taWNyb3NvZnQuY29tL29mZmljZS9zcHJlYWRzaGVldG1sLzIwMTAvMTEvbWFpbiIgeG1sbnM6eHI9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3NwcmVhZHNoZWV0bWwvMjAxNC9yZXZpc2lvbiIgeG1sbnM6eHI2PSJodHRwOi8vc2NoZW1hcy5taWNyb3NvZnQuY29tL29mZmljZS9zcHJlYWRzaGVldG1sLzIwMTYvcmV2aXNpb242IiB4bWxuczp4cjEwPSJodHRwOi8vc2NoZW1hcy5taWNyb3NvZnQuY29tL29mZmljZS9zcHJlYWRzaGVldG1sLzIwMTYvcmV2aXNpb24xMCIgeG1sbnM6eHIyPSJodHRwOi8vc2NoZW1hcy5taWNyb3NvZnQuY29tL29mZmljZS9zcHJlYWRzaGVldG1sLzIwMTUvcmV2aXNpb24yIj48ZmlsZVZlcnNpb24gYXBwTmFtZT0ieGwiIGxhc3RFZGl0ZWQ9IjciIGxvd2VzdEVkaXRlZD0iNiIgcnVwQnVpbGQ9IjMwMDI2Ii8+PHdvcmtib29rUHIvPjxib29rVmlld3M+PHdvcmtib29rVmlldyB4V2luZG93PSItMTA4IiB5V2luZG93PSItMTA4IiB3aW5kb3dXaWR0aD0iMjMyNTYiIHdpbmRvd0hlaWdodD0iMTI0NTYiIHhyMjp1aWQ9InswMDAwMDAwMC0wMDBELTAwMDAtRkZGRi1GRkZGMDAwMDAwMDB9Ii8+PC9ib29rVmlld3M+PHNoZWV0cz48c2hlZXQgbmFtZT0iU2hlZXQxIiBzaGVldElkPSIxIiByOmlkPSJySWQxIi8+PC9zaGVldHM+PGNhbGNQciBjYWxjSWQ9IjE1MDAwMSIvPjxleHRMc3Q+PGV4dCB1cmk9Ins3OUY1NDk3Ni0xREE1LTQ2MTgtQjE0Ny00Q0RFNEI5NTNBMzh9IiB4bWxuczp4MTQ9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3NwcmVhZHNoZWV0bWwvMjAwOS85L21haW4iPjx4MTQ6d29ya2Jvb2tQciBkZWZhdWx0SW1hZ2VEcGk9IjMyNzY3Ii8+PC9leHQ+PGV4dCB1cmk9InsxNDBBNzA5NC0wRTM1LTQ4OTItODQzMi1DNEQyRTU3RURFQjV9IiB4bWxuczp4MTU9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3NwcmVhZHNoZWV0bWwvMjAxMC8xMS9tYWluIj48eDE1Ondvcmtib29rUHIgY2hhcnRUcmFja2luZ1JlZkJhc2U9IjEiLz48L2V4dD48ZXh0IHVyaT0iezc1MjNFNUQzLTI1RjMtQTVFMC0xNjMyLTY0RjI1NEMyMjQ1Mn0iIHhtbG5zOm14PSJodHRwOi8vc2NoZW1hcy5taWNyb3NvZnQuY29tL29mZmljZS9tYWMvZXhjZWwvMjAwOC9tYWluIj48bXg6QXJjaElEIEZsYWdzPSIyIi8+PC9leHQ+PC9leHRMc3Q+PC93b3JrYm9vaz5QSwMEFAAAAAAAAAAhXIE+lJe6AgAAugIAABoAAAB4bC9fcmVscy93b3JrYm9vay54bWwucmVsczw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjxSZWxhdGlvbnNoaXBzIHhtbG5zPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvcGFja2FnZS8yMDA2L3JlbGF0aW9uc2hpcHMiPjxSZWxhdGlvbnNoaXAgSWQ9InJJZDMiIFR5cGU9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMvc3R5bGVzIiBUYXJnZXQ9InN0eWxlcy54bWwiLz48UmVsYXRpb25zaGlwIElkPSJySWQyIiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL3RoZW1lIiBUYXJnZXQ9InRoZW1lL3RoZW1lMS54bWwiLz48UmVsYXRpb25zaGlwIElkPSJySWQxIiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL3dvcmtzaGVldCIgVGFyZ2V0PSJ3b3Jrc2hlZXRzL3NoZWV0MS54bWwiLz48UmVsYXRpb25zaGlwIElkPSJySWQ0IiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL3NoYXJlZFN0cmluZ3MiIFRhcmdldD0ic2hhcmVkU3RyaW5ncy54bWwiLz48L1JlbGF0aW9uc2hpcHM+UEsDBBQAAAAAAAAAIVzEXTR6/UAAAP1AAAAYAAAAeGwvd29ya3NoZWV0cy9zaGVldDEueG1sPD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9InllcyI/Pg0KPHdvcmtzaGVldCB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3NwcmVhZHNoZWV0bWwvMjAwNi9tYWluIiB4bWxuczpyPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzIiB4bWxuczptYz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL21hcmt1cC1jb21wYXRpYmlsaXR5LzIwMDYiIG1jOklnbm9yYWJsZT0ieDE0YWMgeHIgeHIyIHhyMyIgeG1sbnM6eDE0YWM9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3NwcmVhZHNoZWV0bWwvMjAwOS85L2FjIiB4bWxuczp4cj0iaHR0cDovL3NjaGVtYXMubWljcm9zb2Z0LmNvbS9vZmZpY2Uvc3ByZWFkc2hlZXRtbC8yMDE0L3JldmlzaW9uIiB4bWxuczp4cjI9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3NwcmVhZHNoZWV0bWwvMjAxNS9yZXZpc2lvbjIiIHhtbG5zOnhyMz0iaHR0cDovL3NjaGVtYXMubWljcm9zb2Z0LmNvbS9vZmZpY2Uvc3ByZWFkc2hlZXRtbC8yMDE2L3JldmlzaW9uMyIgeHI6dWlkPSJ7MDAwMDAwMDAtMDAwMS0wMDAwLTAwMDAtMDAwMDAwMDAwMDAwfSI+PGRpbWVuc2lvbiByZWY9IkExOkFDMjQiLz48c2hlZXRWaWV3cz48c2hlZXRWaWV3IHRhYlNlbGVjdGVkPSIxIiB2aWV3PSJwYWdlTGF5b3V0IiB3b3JrYm9va1ZpZXdJZD0iMCI+PHNlbGVjdGlvbiBhY3RpdmVDZWxsPSJJOCIgc3FyZWY9Ikk4Ii8+PC9zaGVldFZpZXc+PC9zaGVldFZpZXdzPjxzaGVldEZvcm1hdFByIGRlZmF1bHRDb2xXaWR0aD0iOC43NzczNDM3NSIgZGVmYXVsdFJvd0hlaWdodD0iMTQuNCIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiLz48Y29scz48Y29sIG1pbj0iMSIgbWF4PSIxIiB3aWR0aD0iMy40NDE0MDYyNSIgY3VzdG9tV2lkdGg9IjEiLz48Y29sIG1pbj0iMiIgbWF4PSIyIiB3aWR0aD0iMTcuNjY0MDYyNSIgY3VzdG9tV2lkdGg9IjEiLz48Y29sIG1pbj0iMyIgbWF4PSIzIiB3aWR0aD0iMTQuODg2NzE4NzUiIGN1c3RvbVdpZHRoPSIxIi8+PGNvbCBtaW49IjQiIG1heD0iNCIgd2lkdGg9IjMuNjY0MDYyNSIgY3VzdG9tV2lkdGg9IjEiLz48Y29sIG1pbj0iNSIgbWF4PSIyNCIgd2lkdGg9IjQuMjE4NzUiIGN1c3RvbVdpZHRoPSIxIi8+PGNvbCBtaW49IjI1IiBtYXg9IjI1IiB3aWR0aD0iNC43NzczNDM3NSIgY3VzdG9tV2lkdGg9IjEiLz48Y29sIG1pbj0iMjYiIG1heD0iMjYiIHdpZHRoPSI3LjIxODc1IiBiZXN0Rml0PSIxIiBjdXN0b21XaWR0aD0iMSIvPjxjb2wgbWluPSIyNyIgbWF4PSIyNyIgd2lkdGg9IjcuMTA5Mzc1IiBjdXN0b21XaWR0aD0iMSIvPjxjb2wgbWluPSIyOCIgbWF4PSIyOCIgd2lkdGg9IjQuNjY0MDYyNSIgY3VzdG9tV2lkdGg9IjEiLz48Y29sIG1pbj0iMjkiIG1heD0iMjkiIHdpZHRoPSI0Ljc3NzM0Mzc1IiBjdXN0b21XaWR0aD0iMSIvPjxjb2wgbWluPSIzMCIgbWF4PSIzMCIgd2lkdGg9IjkuMzMyMDMxMjUiIGN1c3RvbVdpZHRoPSIxIi8+PC9jb2xzPjxzaGVldERhdGE+PHJvdyByPSIxIiBzcGFucz0iMToyOSIgcz0iMiIgY3VzdG9tRm9ybWF0PSIxIiBodD0iMzAiIGN1c3RvbUhlaWdodD0iMSIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkExIiBzPSIzNSIvPjxjIHI9IkIxIiBzPSIzNiIvPjxjIHI9IkMxIiBzPSIxMDIiIHQ9InMiPjx2PjI5PC92PjwvYz48YyByPSJEMSIgcz0iMTAyIi8+PGMgcj0iRTEiIHM9IjEwMiIvPjxjIHI9IkYxIiBzPSIxMDIiLz48YyByPSJHMSIgcz0iMTAyIi8+PGMgcj0iSDEiIHM9IjEwMiIvPjxjIHI9IkkxIiBzPSIxMDIiLz48YyByPSJKMSIgcz0iMTAyIi8+PGMgcj0iSzEiIHM9IjEwMiIvPjxjIHI9IkwxIiBzPSIxMDIiLz48YyByPSJNMSIgcz0iMTAyIi8+PGMgcj0iTjEiIHM9IjEwMiIvPjxjIHI9Ik8xIiBzPSIxMDIiLz48YyByPSJQMSIgcz0iMTAyIi8+PGMgcj0iUTEiIHM9IjEwMiIvPjxjIHI9IlIxIiBzPSIxMDIiLz48YyByPSJTMSIgcz0iMTAyIi8+PGMgcj0iVDEiIHM9IjEwMiIvPjxjIHI9IlUxIiBzPSIxMDIiLz48YyByPSJWMSIgcz0iMTAyIi8+PGMgcj0iVzEiIHM9IjEwMiIvPjxjIHI9IlgxIiBzPSIxMDIiLz48YyByPSJZMSIgcz0iNzAiIHQ9InMiPjx2PjI0PC92PjwvYz48YyByPSJaMSIgcz0iNzAiLz48YyByPSJBQTEiIHM9IjcxIi8+PGMgcj0iQUIxIiBzPSIzIi8+PGMgcj0iQUMxIiBzPSIzIi8+PC9yb3c+PHJvdyByPSIyIiBzcGFucz0iMToyOSIgaHQ9IjEyLjYiIGN1c3RvbUhlaWdodD0iMSIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkEyIiBzPSI2NyIgdD0icyI+PHY+MjM8L3Y+PC9jPjxjIHI9IkIyIiBzPSI2NCIgdD0icyI+PHY+MTwvdj48L2M+PGMgcj0iQzIiIHM9IjU1Ii8+PGMgcj0iRDIiIHM9IjUzIi8+PGMgcj0iRTIiIHM9IjgwIiB0PSJzIj48dj4yODwvdj48L2M+PGMgcj0iRjIiIHM9IjgwIi8+PGMgcj0iRzIiIHM9IjgwIi8+PGMgcj0iSDIiIHM9IjgwIi8+PGMgcj0iSTIiIHM9IjgwIi8+PGMgcj0iSjIiIHM9IjgwIi8+PGMgcj0iSzIiIHM9IjgwIi8+PGMgcj0iTDIiIHM9IjgwIi8+PGMgcj0iTTIiIHM9IjgwIi8+PGMgcj0iTjIiIHM9IjgwIi8+PGMgcj0iTzIiIHM9IjgwIi8+PGMgcj0iUDIiIHM9IjgwIi8+PGMgcj0iUTIiIHM9IjgwIi8+PGMgcj0iUjIiIHM9IjgwIi8+PGMgcj0iUzIiIHM9IjgwIi8+PGMgcj0iVDIiIHM9IjgwIi8+PGMgcj0iVTIiIHM9IjgwIi8+PGMgcj0iVjIiIHM9IjgwIi8+PGMgcj0iVzIiIHM9IjgwIi8+PGMgcj0iWDIiIHM9IjgwIi8+PGMgcj0iWTIiIHM9IjgxIi8+PGMgcj0iWjIiIHM9Ijc2IiB0PSJzIj48dj4xNzwvdj48L2M+PGMgcj0iQUEyIiBzPSI3NyIvPjxjIHI9IkFCMiIgcz0iMSIvPjxjIHI9IkFDMiIgcz0iMSIvPjwvcm93Pjxyb3cgcj0iMyIgc3BhbnM9IjE6MjkiIGh0PSIxNC40IiBjdXN0b21IZWlnaHQ9IjEiIHgxNGFjOmR5RGVzY2VudD0iMC4zIj48YyByPSJBMyIgcz0iNjgiLz48YyByPSJCMyIgcz0iNjUiLz48YyByPSJDMyIgcz0iODUiIHQ9InMiPjx2PjA8L3Y+PC9jPjxjIHI9IkQzIiBzPSI4NiIvPjxjIHI9IkUzIiBzPSI4MiIvPjxjIHI9IkYzIiBzPSI4MiIvPjxjIHI9IkczIiBzPSI4MyIvPjxjIHI9IkgzIiBzPSI4NCIvPjxjIHI9IkkzIiBzPSI4MiIvPjxjIHI9IkozIiBzPSI4MyIvPjxjIHI9IkszIiBzPSI4NCIvPjxjIHI9IkwzIiBzPSI4MiIvPjxjIHI9Ik0zIiBzPSI4MyIvPjxjIHI9Ik4zIiBzPSI4NCIvPjxjIHI9Ik8zIiBzPSI4MiIvPjxjIHI9IlAzIiBzPSI4MyIvPjxjIHI9IlEzIiBzPSI4NCIvPjxjIHI9IlIzIiBzPSI4MiIvPjxjIHI9IlMzIiBzPSI4MyIvPjxjIHI9IlQzIiBzPSI4NCIvPjxjIHI9IlUzIiBzPSI4MiIvPjxjIHI9IlYzIiBzPSI4MyIvPjxjIHI9IlczIiBzPSI5OSIvPjxjIHI9IlgzIiBzPSI5OSIvPjxjIHI9IlkzIiBzPSIxMDAiLz48YyByPSJaMyIgcz0iNzgiLz48YyByPSJBQTMiIHM9Ijc5Ii8+PC9yb3c+PHJvdyByPSI0IiBzcGFucz0iMToyOSIgaHQ9IjE0LjQiIGN1c3RvbUhlaWdodD0iMSIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkE0IiBzPSI2OSIvPjxjIHI9IkI0IiBzPSI2NiIvPjxjIHI9IkM0IiBzPSI1NiIvPjxjIHI9IkQ0IiBzPSI1NCIgdD0icyI+PHY+Mjc8L3Y+PC9jPjxjIHI9IkU0IiBzPSI2MCIgdD0icyI+PHY+MDwvdj48L2M+PGMgcj0iRjQiIHM9IjYxIiB0PSJzIj48dj4zPC92PjwvYz48YyByPSJHNCIgcz0iMjYiIHQ9InMiPjx2PjI8L3Y+PC9jPjxjIHI9Ikg0IiBzPSI2MCIgdD0icyI+PHY+MDwvdj48L2M+PGMgcj0iSTQiIHM9IjYxIiB0PSJzIj48dj4zPC92PjwvYz48YyByPSJKNCIgcz0iMjgiIHQ9InMiPjx2PjI8L3Y+PC9jPjxjIHI9Iks0IiBzPSI2MiIgdD0icyI+PHY+MDwvdj48L2M+PGMgcj0iTDQiIHM9IjYxIiB0PSJzIj48dj4zPC92PjwvYz48YyByPSJNNCIgcz0iMjgiIHQ9InMiPjx2PjI8L3Y+PC9jPjxjIHI9Ik40IiBzPSI2MiIgdD0icyI+PHY+MDwvdj48L2M+PGMgcj0iTzQiIHM9IjYxIiB0PSJzIj48dj4zPC92PjwvYz48YyByPSJQNCIgcz0iMjgiIHQ9InMiPjx2PjI8L3Y+PC9jPjxjIHI9IlE0IiBzPSI2MiIgdD0icyI+PHY+MDwvdj48L2M+PGMgcj0iUjQiIHM9IjYxIiB0PSJzIj48dj4zPC92PjwvYz48YyByPSJTNCIgcz0iMjgiIHQ9InMiPjx2PjI8L3Y+PC9jPjxjIHI9IlQ0IiBzPSI2MyIgdD0icyI+PHY+MDwvdj48L2M+PGMgcj0iVTQiIHM9IjYxIiB0PSJzIj48dj4zPC92PjwvYz48YyByPSJWNCIgcz0iMjciIHQ9InMiPjx2PjI8L3Y+PC9jPjxjIHI9Ilc0IiBzPSI5OCIgdD0icyI+PHY+MDwvdj48L2M+PGMgcj0iWDQiIHM9IjEwMSIgdD0icyI+PHY+Mzwvdj48L2M+PGMgcj0iWTQiIHM9IjI3IiB0PSJzIj48dj4yPC92PjwvYz48YyByPSJaNCIgcz0iNTgiIHQ9InMiPjx2PjIxPC92PjwvYz48YyByPSJBQTQiIHM9IjU5IiB0PSJzIj48dj4yMjwvdj48L2M+PC9yb3c+PHJvdyByPSI1IiBzcGFucz0iMToyOSIgaHQ9IjI0IiBjdXN0b21IZWlnaHQ9IjEiIHgxNGFjOmR5RGVzY2VudD0iMC4zIj48YyByPSJBNSIgcz0iMzIiIHQ9InMiPjx2PjQ8L3Y+PC9jPjxjIHI9IkI1IiBzPSIzMCIvPjxjIHI9IkM1IiBzPSI1Ii8+PGMgcj0iRDUiIHM9IjU3Ii8+PGMgcj0iRjUiIHM9IjYiLz48YyByPSJHNSIgcz0iNCIvPjxjIHI9Ikg1IiBzPSI1Ii8+PGMgcj0iSTUiIHM9IjYiLz48YyByPSJKNSIgcz0iNCIvPjxjIHI9Iks1IiBzPSI1Ii8+PGMgcj0iTDUiIHM9IjYiLz48YyByPSJNNSIgcz0iNCIvPjxjIHI9Ik41IiBzPSI1Ii8+PGMgcj0iTzUiIHM9IjYiLz48YyByPSJQNSIgcz0iNCIvPjxjIHI9IlE1IiBzPSI1Ii8+PGMgcj0iUjUiIHM9IjYiLz48YyByPSJTNSIgcz0iNCIvPjxjIHI9IlQ1IiBzPSIxMiIvPjxjIHI9IlU1IiBzPSI2Ii8+PGMgcj0iVjUiIHM9Ijg5Ii8+PGMgcj0iVzUiIHM9IjUiLz48YyByPSJYNSIgcz0iNiIvPjxjIHI9Ilo1IiBzPSI1Ii8+PGMgcj0iQUE1IiBzPSIyNCIvPjwvcm93Pjxyb3cgcj0iNiIgc3BhbnM9IjE6MjkiIGh0PSIyNCIgY3VzdG9tSGVpZ2h0PSIxIiB4MTRhYzpkeURlc2NlbnQ9IjAuMyI+PGMgcj0iQTYiIHM9IjMzIiB0PSJzIj48dj41PC92PjwvYz48YyByPSJCNiIgcz0iMzEiLz48YyByPSJDNiIgcz0iOSIvPjxjIHI9IkQ2IiBzPSIyNSIvPjxjIHI9IkU2IiBzPSIyOSIvPjxjIHI9IkY2IiBzPSI3Ii8+PGMgcj0iRzYiIHM9IjgiLz48YyByPSJINiIgcz0iOSIvPjxjIHI9Ikk2IiBzPSI3Ii8+PGMgcj0iSjYiIHM9IjgiLz48YyByPSJLNiIgcz0iOSIvPjxjIHI9Ikw2IiBzPSI3Ii8+PGMgcj0iTTYiIHM9IjgiLz48YyByPSJONiIgcz0iOSIvPjxjIHI9Ik82IiBzPSI3Ii8+PGMgcj0iUDYiIHM9IjgiLz48YyByPSJRNiIgcz0iOSIvPjxjIHI9IlI2IiBzPSI3Ii8+PGMgcj0iUzYiIHM9IjgiLz48YyByPSJUNiIgcz0iMTMiLz48YyByPSJVNiIgcz0iNyIvPjxjIHI9IlY2IiBzPSIyOSIvPjxjIHI9Ilc2IiBzPSI5Ii8+PGMgcj0iWDYiIHM9IjciLz48YyByPSJZNiIgcz0iMjkiLz48YyByPSJaNiIgcz0iOSIvPjxjIHI9IkFBNiIgcz0iMjUiLz48L3Jvdz48cm93IHI9IjciIHNwYW5zPSIxOjI5IiBodD0iMjQiIGN1c3RvbUhlaWdodD0iMSIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkE3IiBzPSIzMiIgdD0icyI+PHY+Njwvdj48L2M+PGMgcj0iQjciIHM9IjMwIi8+PGMgcj0iQzciIHM9IjUiLz48YyByPSJENyIgcz0iMjQiLz48YyByPSJGNyIgcz0iNiIvPjxjIHI9Ikc3IiBzPSI0Ii8+PGMgcj0iSDciIHM9IjUiLz48YyByPSJJNyIgcz0iNiIvPjxjIHI9Iko3IiBzPSI0Ii8+PGMgcj0iSzciIHM9IjUiLz48YyByPSJMNyIgcz0iNiIvPjxjIHI9Ik03IiBzPSI0Ii8+PGMgcj0iTjciIHM9IjUiLz48YyByPSJPNyIgcz0iNiIvPjxjIHI9IlA3IiBzPSI0Ii8+PGMgcj0iUTciIHM9IjUiLz48YyByPSJSNyIgcz0iNiIvPjxjIHI9IlM3IiBzPSI0Ii8+PGMgcj0iVDciIHM9IjEyIi8+PGMgcj0iVTciIHM9IjYiLz48YyByPSJWNyIgcz0iODkiLz48YyByPSJXNyIgcz0iNSIvPjxjIHI9Ilg3IiBzPSI2Ii8+PGMgcj0iWjciIHM9IjUiLz48YyByPSJBQTciIHM9IjI0Ii8+PC9yb3c+PHJvdyByPSI4IiBzcGFucz0iMToyOSIgaHQ9IjI0IiBjdXN0b21IZWlnaHQ9IjEiIHgxNGFjOmR5RGVzY2VudD0iMC4zIj48YyByPSJBOCIgcz0iMzMiIHQ9InMiPjx2Pjc8L3Y+PC9jPjxjIHI9IkI4IiBzPSIzMSIvPjxjIHI9IkM4IiBzPSI5Ii8+PGMgcj0iRDgiIHM9IjI1Ii8+PGMgcj0iRTgiIHM9IjI5Ii8+PGMgcj0iRjgiIHM9IjciLz48YyByPSJHOCIgcz0iOCIvPjxjIHI9Ikg4IiBzPSI5Ii8+PGMgcj0iSTgiIHM9IjciLz48YyByPSJKOCIgcz0iOCIvPjxjIHI9Iks4IiBzPSI5Ii8+PGMgcj0iTDgiIHM9IjciLz48YyByPSJNOCIgcz0iOCIvPjxjIHI9Ik44IiBzPSI5Ii8+PGMgcj0iTzgiIHM9IjciLz48YyByPSJQOCIgcz0iOCIvPjxjIHI9IlE4IiBzPSI5Ii8+PGMgcj0iUjgiIHM9IjciLz48YyByPSJTOCIgcz0iOCIvPjxjIHI9IlQ4IiBzPSIxMyIvPjxjIHI9IlU4IiBzPSI3Ii8+PGMgcj0iVjgiIHM9IjI5Ii8+PGMgcj0iVzgiIHM9IjkiLz48YyByPSJYOCIgcz0iNyIvPjxjIHI9Ilk4IiBzPSIyOSIvPjxjIHI9Ilo4IiBzPSI5Ii8+PGMgcj0iQUE4IiBzPSIyNSIvPjwvcm93Pjxyb3cgcj0iOSIgc3BhbnM9IjE6MjkiIGh0PSIyNCIgY3VzdG9tSGVpZ2h0PSIxIiB4MTRhYzpkeURlc2NlbnQ9IjAuMyI+PGMgcj0iQTkiIHM9IjMyIiB0PSJzIj48dj44PC92PjwvYz48YyByPSJCOSIgcz0iMzAiLz48YyByPSJDOSIgcz0iNSIvPjxjIHI9IkQ5IiBzPSIyNCIvPjxjIHI9IkY5IiBzPSI2Ii8+PGMgcj0iRzkiIHM9IjQiLz48YyByPSJIOSIgcz0iNSIvPjxjIHI9Ikk5IiBzPSI2Ii8+PGMgcj0iSjkiIHM9IjQiLz48YyByPSJLOSIgcz0iNSIvPjxjIHI9Ikw5IiBzPSI2Ii8+PGMgcj0iTTkiIHM9IjQiLz48YyByPSJOOSIgcz0iNSIvPjxjIHI9Ik85IiBzPSI2Ii8+PGMgcj0iUDkiIHM9IjQiLz48YyByPSJROSIgcz0iNSIvPjxjIHI9IlI5IiBzPSI2Ii8+PGMgcj0iUzkiIHM9IjQiLz48YyByPSJUOSIgcz0iMTIiLz48YyByPSJVOSIgcz0iNiIvPjxjIHI9IlY5IiBzPSI4OSIvPjxjIHI9Ilc5IiBzPSI1Ii8+PGMgcj0iWDkiIHM9IjYiLz48YyByPSJaOSIgcz0iNSIvPjxjIHI9IkFBOSIgcz0iMjQiLz48L3Jvdz48cm93IHI9IjEwIiBzcGFucz0iMToyOSIgaHQ9IjI0IiBjdXN0b21IZWlnaHQ9IjEiIHgxNGFjOmR5RGVzY2VudD0iMC4zIj48YyByPSJBMTAiIHM9IjMzIiB0PSJzIj48dj45PC92PjwvYz48YyByPSJCMTAiIHM9IjMxIi8+PGMgcj0iQzEwIiBzPSI5Ii8+PGMgcj0iRDEwIiBzPSIyNSIvPjxjIHI9IkUxMCIgcz0iMjkiLz48YyByPSJGMTAiIHM9IjciLz48YyByPSJHMTAiIHM9IjgiLz48YyByPSJIMTAiIHM9IjkiLz48YyByPSJJMTAiIHM9IjciLz48YyByPSJKMTAiIHM9IjgiLz48YyByPSJLMTAiIHM9IjkiLz48YyByPSJMMTAiIHM9IjciLz48YyByPSJNMTAiIHM9IjgiLz48YyByPSJOMTAiIHM9IjkiLz48YyByPSJPMTAiIHM9IjciLz48YyByPSJQMTAiIHM9IjgiLz48YyByPSJRMTAiIHM9IjkiLz48YyByPSJSMTAiIHM9IjciLz48YyByPSJTMTAiIHM9IjgiLz48YyByPSJUMTAiIHM9IjEzIi8+PGMgcj0iVTEwIiBzPSI3Ii8+PGMgcj0iVjEwIiBzPSIyOSIvPjxjIHI9IlcxMCIgcz0iOSIvPjxjIHI9IlgxMCIgcz0iNyIvPjxjIHI9IlkxMCIgcz0iMjkiLz48YyByPSJaMTAiIHM9IjkiLz48YyByPSJBQTEwIiBzPSIyNSIvPjwvcm93Pjxyb3cgcj0iMTEiIHNwYW5zPSIxOjI5IiBodD0iMjMuNCIgY3VzdG9tSGVpZ2h0PSIxIiB4MTRhYzpkeURlc2NlbnQ9IjAuMyI+PGMgcj0iQTExIiBzPSIzMiIgdD0icyI+PHY+MTA8L3Y+PC9jPjxjIHI9IkIxMSIgcz0iMzAiLz48YyByPSJDMTEiIHM9IjUiLz48YyByPSJEMTEiIHM9IjI0Ii8+PGMgcj0iRjExIiBzPSI2Ii8+PGMgcj0iRzExIiBzPSI0Ii8+PGMgcj0iSDExIiBzPSI1Ii8+PGMgcj0iSTExIiBzPSI2Ii8+PGMgcj0iSjExIiBzPSI0Ii8+PGMgcj0iSzExIiBzPSI1Ii8+PGMgcj0iTDExIiBzPSI2Ii8+PGMgcj0iTTExIiBzPSI0Ii8+PGMgcj0iTjExIiBzPSI1Ii8+PGMgcj0iTzExIiBzPSI2Ii8+PGMgcj0iUDExIiBzPSI0Ii8+PGMgcj0iUTExIiBzPSI1Ii8+PGMgcj0iUjExIiBzPSI2Ii8+PGMgcj0iUzExIiBzPSI0Ii8+PGMgcj0iVDExIiBzPSIxMiIvPjxjIHI9IlUxMSIgcz0iNiIvPjxjIHI9IlYxMSIgcz0iODkiLz48YyByPSJXMTEiIHM9IjUiLz48YyByPSJYMTEiIHM9IjYiLz48YyByPSJaMTEiIHM9IjUiLz48YyByPSJBQTExIiBzPSIyNCIvPjwvcm93Pjxyb3cgcj0iMTIiIHNwYW5zPSIxOjI5IiBodD0iMjQiIGN1c3RvbUhlaWdodD0iMSIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkExMiIgcz0iMzMiIHQ9InMiPjx2PjExPC92PjwvYz48YyByPSJCMTIiIHM9IjMxIi8+PGMgcj0iQzEyIiBzPSI5Ii8+PGMgcj0iRDEyIiBzPSIyNSIvPjxjIHI9IkUxMiIgcz0iMjkiLz48YyByPSJGMTIiIHM9IjciLz48YyByPSJHMTIiIHM9IjgiLz48YyByPSJIMTIiIHM9IjkiLz48YyByPSJJMTIiIHM9IjciLz48YyByPSJKMTIiIHM9IjgiLz48YyByPSJLMTIiIHM9IjkiLz48YyByPSJMMTIiIHM9IjciLz48YyByPSJNMTIiIHM9IjgiLz48YyByPSJOMTIiIHM9IjkiLz48YyByPSJPMTIiIHM9IjciLz48YyByPSJQMTIiIHM9IjgiLz48YyByPSJRMTIiIHM9IjkiLz48YyByPSJSMTIiIHM9IjciLz48YyByPSJTMTIiIHM9IjgiLz48YyByPSJUMTIiIHM9IjEzIi8+PGMgcj0iVTEyIiBzPSI3Ii8+PGMgcj0iVjEyIiBzPSIyOSIvPjxjIHI9IlcxMiIgcz0iOSIvPjxjIHI9IlgxMiIgcz0iNyIvPjxjIHI9IlkxMiIgcz0iMjkiLz48YyByPSJaMTIiIHM9IjkiLz48YyByPSJBQTEyIiBzPSIyNSIvPjwvcm93Pjxyb3cgcj0iMTMiIHNwYW5zPSIxOjI5IiBodD0iMjQiIGN1c3RvbUhlaWdodD0iMSIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkExMyIgcz0iMzIiIHQ9InMiPjx2PjEyPC92PjwvYz48YyByPSJCMTMiIHM9IjMwIi8+PGMgcj0iQzEzIiBzPSI1Ii8+PGMgcj0iRDEzIiBzPSIyNCIvPjxjIHI9IkYxMyIgcz0iNiIvPjxjIHI9IkcxMyIgcz0iNCIvPjxjIHI9IkgxMyIgcz0iNSIvPjxjIHI9IkkxMyIgcz0iNiIvPjxjIHI9IkoxMyIgcz0iNCIvPjxjIHI9IksxMyIgcz0iNSIvPjxjIHI9IkwxMyIgcz0iNiIvPjxjIHI9Ik0xMyIgcz0iNCIvPjxjIHI9Ik4xMyIgcz0iNSIvPjxjIHI9Ik8xMyIgcz0iNiIvPjxjIHI9IlAxMyIgcz0iNCIvPjxjIHI9IlExMyIgcz0iNSIvPjxjIHI9IlIxMyIgcz0iNiIvPjxjIHI9IlMxMyIgcz0iNCIvPjxjIHI9IlQxMyIgcz0iMTIiLz48YyByPSJVMTMiIHM9IjYiLz48YyByPSJWMTMiIHM9Ijg5Ii8+PGMgcj0iVzEzIiBzPSI1Ii8+PGMgcj0iWDEzIiBzPSI2Ii8+PGMgcj0iWjEzIiBzPSI1Ii8+PGMgcj0iQUExMyIgcz0iMjQiLz48L3Jvdz48cm93IHI9IjE0IiBzcGFucz0iMToyOSIgaHQ9IjI0IiBjdXN0b21IZWlnaHQ9IjEiIHgxNGFjOmR5RGVzY2VudD0iMC4zIj48YyByPSJBMTQiIHM9IjQ1IiB0PSJzIj48dj4xMzwvdj48L2M+PGMgcj0iQjE0IiBzPSI0NiIvPjxjIHI9IkMxNCIgcz0iNTAiLz48YyByPSJEMTQiIHM9IjUyIi8+PGMgcj0iRTE0IiBzPSI0NyIvPjxjIHI9IkYxNCIgcz0iNDgiLz48YyByPSJHMTQiIHM9IjQ5Ii8+PGMgcj0iSDE0IiBzPSI1MCIvPjxjIHI9IkkxNCIgcz0iNDgiLz48YyByPSJKMTQiIHM9IjQ5Ii8+PGMgcj0iSzE0IiBzPSI1MCIvPjxjIHI9IkwxNCIgcz0iNDgiLz48YyByPSJNMTQiIHM9IjQ5Ii8+PGMgcj0iTjE0IiBzPSI1MCIvPjxjIHI9Ik8xNCIgcz0iNDgiLz48YyByPSJQMTQiIHM9IjQ5Ii8+PGMgcj0iUTE0IiBzPSI1MCIvPjxjIHI9IlIxNCIgcz0iNDgiLz48YyByPSJTMTQiIHM9IjQ5Ii8+PGMgcj0iVDE0IiBzPSI1MSIvPjxjIHI9IlUxNCIgcz0iNDgiLz48YyByPSJWMTQiIHM9IjQ3Ii8+PGMgcj0iVzE0IiBzPSI1MCIvPjxjIHI9IlgxNCIgcz0iNDgiLz48YyByPSJZMTQiIHM9IjQ3Ii8+PGMgcj0iWjE0IiBzPSI1MCIvPjxjIHI9IkFBMTQiIHM9IjUyIi8+PC9yb3c+PHJvdyByPSIxNSIgc3BhbnM9IjE6MjkiIGh0PSIyNCIgY3VzdG9tSGVpZ2h0PSIxIiB4MTRhYzpkeURlc2NlbnQ9IjAuMyI+PGMgcj0iQTE1IiBzPSIzNyIgdD0icyI+PHY+MTQ8L3Y+PC9jPjxjIHI9IkIxNSIgcz0iMzgiLz48YyByPSJDMTUiIHM9IjQyIi8+PGMgcj0iRDE1IiBzPSI0NCIvPjxjIHI9IkUxNSIgcz0iMzkiLz48YyByPSJGMTUiIHM9IjQwIi8+PGMgcj0iRzE1IiBzPSI0MSIvPjxjIHI9IkgxNSIgcz0iNDIiLz48YyByPSJJMTUiIHM9IjQwIi8+PGMgcj0iSjE1IiBzPSI0MSIvPjxjIHI9IksxNSIgcz0iNDIiLz48YyByPSJMMTUiIHM9IjQwIi8+PGMgcj0iTTE1IiBzPSI0MSIvPjxjIHI9Ik4xNSIgcz0iNDIiLz48YyByPSJPMTUiIHM9IjQwIi8+PGMgcj0iUDE1IiBzPSI0MSIvPjxjIHI9IlExNSIgcz0iNDIiLz48YyByPSJSMTUiIHM9IjQwIi8+PGMgcj0iUzE1IiBzPSI0MSIvPjxjIHI9IlQxNSIgcz0iNDMiLz48YyByPSJVMTUiIHM9IjQwIi8+PGMgcj0iVjE1IiBzPSIzOSIvPjxjIHI9IlcxNSIgcz0iNDIiLz48YyByPSJYMTUiIHM9IjQwIi8+PGMgcj0iWTE1IiBzPSIzOSIvPjxjIHI9IloxNSIgcz0iNDIiLz48YyByPSJBQTE1IiBzPSI0NCIvPjwvcm93Pjxyb3cgcj0iMTYiIHNwYW5zPSIxOjI5IiBodD0iMjQiIGN1c3RvbUhlaWdodD0iMSIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkExNiIgcz0iMzMiIHQ9InMiPjx2PjE1PC92PjwvYz48YyByPSJCMTYiIHM9IjMxIi8+PGMgcj0iQzE2IiBzPSI5Ii8+PGMgcj0iRDE2IiBzPSIyNSIvPjxjIHI9IkUxNiIgcz0iMjkiLz48YyByPSJGMTYiIHM9IjciLz48YyByPSJHMTYiIHM9IjgiLz48YyByPSJIMTYiIHM9IjkiLz48YyByPSJJMTYiIHM9IjciLz48YyByPSJKMTYiIHM9IjgiLz48YyByPSJLMTYiIHM9IjkiLz48YyByPSJMMTYiIHM9IjciLz48YyByPSJNMTYiIHM9IjgiLz48YyByPSJOMTYiIHM9IjkiLz48YyByPSJPMTYiIHM9IjciLz48YyByPSJQMTYiIHM9IjgiLz48YyByPSJRMTYiIHM9IjkiLz48YyByPSJSMTYiIHM9IjciLz48YyByPSJTMTYiIHM9IjgiLz48YyByPSJUMTYiIHM9IjEzIi8+PGMgcj0iVTE2IiBzPSI3Ii8+PGMgcj0iVjE2IiBzPSIyOSIvPjxjIHI9IlcxNiIgcz0iOSIvPjxjIHI9IlgxNiIgcz0iNyIvPjxjIHI9IlkxNiIgcz0iMjkiLz48YyByPSJaMTYiIHM9IjkiLz48YyByPSJBQTE2IiBzPSIyNSIvPjwvcm93Pjxyb3cgcj0iMTciIHNwYW5zPSIxOjI3IiBodD0iMjQiIGN1c3RvbUhlaWdodD0iMSIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkExNyIgcz0iOTAiIHQ9InMiPjx2PjE2PC92PjwvYz48YyByPSJCMTciIHM9IjkxIi8+PGMgcj0iQzE3IiBzPSI5MiIvPjxjIHI9IkQxNyIgcz0iOTMiLz48YyByPSJFMTciIHM9Ijk0Ii8+PGMgcj0iRjE3IiBzPSI5NSIvPjxjIHI9IkcxNyIgcz0iOTYiLz48YyByPSJIMTciIHM9IjkyIi8+PGMgcj0iSTE3IiBzPSI5NSIvPjxjIHI9IkoxNyIgcz0iOTYiLz48YyByPSJLMTciIHM9IjkyIi8+PGMgcj0iTDE3IiBzPSI5NSIvPjxjIHI9Ik0xNyIgcz0iOTYiLz48YyByPSJOMTciIHM9IjkyIi8+PGMgcj0iTzE3IiBzPSI5NSIvPjxjIHI9IlAxNyIgcz0iOTYiLz48YyByPSJRMTciIHM9IjkyIi8+PGMgcj0iUjE3IiBzPSI5NSIvPjxjIHI9IlMxNyIgcz0iOTYiLz48YyByPSJUMTciIHM9Ijk3Ii8+PGMgcj0iVTE3IiBzPSI5NSIvPjxjIHI9IlYxNyIgcz0iOTQiLz48YyByPSJXMTciIHM9IjkyIi8+PGMgcj0iWDE3IiBzPSI5NSIvPjxjIHI9IlkxNyIgcz0iOTQiLz48YyByPSJaMTciIHM9IjkyIi8+PGMgcj0iQUExNyIgcz0iOTMiLz48L3Jvdz48cm93IHI9IjE4IiBzcGFucz0iMToyNyIgaHQ9IjguNCIgY3VzdG9tSGVpZ2h0PSIxIiB4MTRhYzpkeURlc2NlbnQ9IjAuMyI+PGMgcj0iQTE4IiBzPSIxMSIvPjwvcm93Pjxyb3cgcj0iMTkiIHNwYW5zPSIxOjI3IiBodD0iMTUuNiIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkIxOSIgcz0iMzQiIHQ9InMiPjx2PjE4PC92PjwvYz48YyByPSJFMTkiIHM9Ijg3IiB0PSJzIj48dj4yNTwvdj48L2M+PGMgcj0iRjE5IiBzPSI4OCIvPjxjIHI9IkcxOSIgcz0iODgiLz48YyByPSJIMTkiIHM9Ijg4Ii8+PGMgcj0iSTE5IiBzPSI4OCIvPjxjIHI9IkoxOSIgcz0iODgiLz48YyByPSJLMTkiIHM9Ijg4Ii8+PGMgcj0iTDE5IiBzPSI4OCIvPjxjIHI9Ik0xOSIgcz0iODgiLz48YyByPSJOMTkiIHM9Ijg4Ii8+PGMgcj0iTzE5IiBzPSIyMSIvPjxjIHI9IlAxOSIgcz0iMjEiLz48YyByPSJSMTkiIHM9Ijg3IiB0PSJzIj48dj4yNjwvdj48L2M+PGMgcj0iUzE5IiBzPSI4OCIvPjxjIHI9IlQxOSIgcz0iODgiLz48YyByPSJVMTkiIHM9Ijg4Ii8+PGMgcj0iVjE5IiBzPSI4OCIvPjxjIHI9IlcxOSIgcz0iODgiLz48YyByPSJYMTkiIHM9Ijg4Ii8+PGMgcj0iWTE5IiBzPSI4OCIvPjxjIHI9IloxOSIgcz0iMjIiLz48YyByPSJBQTE5IiBzPSIyMiIvPjwvcm93Pjxyb3cgcj0iMjAiIHNwYW5zPSIxOjI3IiB4MTRhYzpkeURlc2NlbnQ9IjAuMyI+PGMgcj0iQjIwIiBzPSIyMyIvPjxjIHI9IkMyMCIgcz0iMTEiLz48YyByPSJEMjAiIHM9IjEwIi8+PGMgcj0iRTIwIiBzPSIxNSIgdD0icyI+PHY+NDwvdj48L2M+PGMgcj0iRjIwIiBzPSI3MiIvPjxjIHI9IkcyMCIgcz0iNzIiLz48YyByPSJIMjAiIHM9IjczIi8+PGMgcj0iSTIwIiBzPSIxNCIgdD0icyI+PHY+OTwvdj48L2M+PGMgcj0iSjIwIiBzPSI3MiIvPjxjIHI9IksyMCIgcz0iNzIiLz48YyByPSJMMjAiIHM9IjczIi8+PGMgcj0iTTIwIiBzPSIxNCIgdD0icyI+PHY+MTQ8L3Y+PC9jPjxjIHI9Ik4yMCIgcz0iNzQiLz48YyByPSJPMjAiIHM9Ijc0Ii8+PGMgcj0iUDIwIiBzPSI3NSIvPjxjIHI9IlIyMCIgcz0iMTgiIHQ9InMiPjx2PjQ8L3Y+PC9jPjxjIHI9IlMyMCIgcz0iNzQiLz48YyByPSJUMjAiIHM9Ijc0Ii8+PGMgcj0iVTIwIiBzPSI3NCIvPjxjIHI9IlYyMCIgcz0iNzQiLz48YyByPSJXMjAiIHM9Ijc0Ii8+PGMgcj0iWDIwIiBzPSI3NCIvPjxjIHI9IlkyMCIgcz0iNzUiLz48YyByPSJaMjAiIHM9IjUiLz48L3Jvdz48cm93IHI9IjIxIiBzcGFucz0iMToyNyIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkQyMSIgcz0iNCIvPjxjIHI9IkUyMSIgcz0iMTUiIHQ9InMiPjx2PjU8L3Y+PC9jPjxjIHI9IkYyMSIgcz0iNzIiLz48YyByPSJHMjEiIHM9IjcyIi8+PGMgcj0iSDIxIiBzPSI3MyIvPjxjIHI9IkkyMSIgcz0iMTQiIHQ9InMiPjx2PjEwPC92PjwvYz48YyByPSJKMjEiIHM9IjcyIi8+PGMgcj0iSzIxIiBzPSI3MiIvPjxjIHI9IkwyMSIgcz0iNzMiLz48YyByPSJNMjEiIHM9IjE0IiB0PSJzIj48dj4xNTwvdj48L2M+PGMgcj0iTjIxIiBzPSI3NCIvPjxjIHI9Ik8yMSIgcz0iNzQiLz48YyByPSJQMjEiIHM9Ijc1Ii8+PGMgcj0iUjIxIiBzPSIxNCIgdD0icyI+PHY+NTwvdj48L2M+PGMgcj0iUzIxIiBzPSI3NCIvPjxjIHI9IlQyMSIgcz0iNzQiLz48YyByPSJVMjEiIHM9Ijc0Ii8+PGMgcj0iVjIxIiBzPSI3NCIvPjxjIHI9IlcyMSIgcz0iNzQiLz48YyByPSJYMjEiIHM9Ijc0Ii8+PGMgcj0iWTIxIiBzPSI3NSIvPjwvcm93Pjxyb3cgcj0iMjIiIHNwYW5zPSIxOjI3IiB4MTRhYzpkeURlc2NlbnQ9IjAuMyI+PGMgcj0iRDIyIiBzPSI0Ii8+PGMgcj0iRTIyIiBzPSIxNiIgdD0icyI+PHY+Njwvdj48L2M+PGMgcj0iRjIyIiBzPSI3MiIvPjxjIHI9IkcyMiIgcz0iNzIiLz48YyByPSJIMjIiIHM9IjczIi8+PGMgcj0iSTIyIiBzPSIxNCIgdD0icyI+PHY+MTE8L3Y+PC9jPjxjIHI9IkoyMiIgcz0iNzIiLz48YyByPSJLMjIiIHM9IjcyIi8+PGMgcj0iTDIyIiBzPSI3MyIvPjxjIHI9Ik0yMiIgcz0iMTQiIHQ9InMiPjx2PjE2PC92PjwvYz48YyByPSJOMjIiIHM9Ijc0Ii8+PGMgcj0iTzIyIiBzPSI3NCIvPjxjIHI9IlAyMiIgcz0iNzUiLz48YyByPSJSMjIiIHM9IjE5IiB0PSJzIj48dj42PC92PjwvYz48YyByPSJTMjIiIHM9Ijc0Ii8+PGMgcj0iVDIyIiBzPSI3NCIvPjxjIHI9IlUyMiIgcz0iNzQiLz48YyByPSJWMjIiIHM9Ijc0Ii8+PGMgcj0iVzIyIiBzPSI3NCIvPjxjIHI9IlgyMiIgcz0iNzQiLz48YyByPSJZMjIiIHM9Ijc1Ii8+PC9yb3c+PHJvdyByPSIyMyIgc3BhbnM9IjE6MjciIHgxNGFjOmR5RGVzY2VudD0iMC4zIj48YyByPSJEMjMiIHM9IjQiLz48YyByPSJFMjMiIHM9IjE1IiB0PSJzIj48dj43PC92PjwvYz48YyByPSJGMjMiIHM9IjcyIi8+PGMgcj0iRzIzIiBzPSI3MiIvPjxjIHI9IkgyMyIgcz0iNzMiLz48YyByPSJJMjMiIHM9IjE0IiB0PSJzIj48dj4xMjwvdj48L2M+PGMgcj0iSjIzIiBzPSI3MiIvPjxjIHI9IksyMyIgcz0iNzIiLz48YyByPSJMMjMiIHM9IjczIi8+PGMgcj0iTTIzIiBzPSIxNCIgdD0icyI+PHY+MTk8L3Y+PC9jPjxjIHI9Ik4yMyIgcz0iNzQiLz48YyByPSJPMjMiIHM9Ijc0Ii8+PGMgcj0iUDIzIiBzPSI3NSIvPjxjIHI9IlIyMyIgcz0iMTQiIHQ9InMiPjx2Pjc8L3Y+PC9jPjxjIHI9IlMyMyIgcz0iNzQiLz48YyByPSJUMjMiIHM9Ijc0Ii8+PGMgcj0iVTIzIiBzPSI3NCIvPjxjIHI9IlYyMyIgcz0iNzQiLz48YyByPSJXMjMiIHM9Ijc0Ii8+PGMgcj0iWDIzIiBzPSI3NCIvPjxjIHI9IlkyMyIgcz0iNzUiLz48L3Jvdz48cm93IHI9IjI0IiBzcGFucz0iMToyNyIgeDE0YWM6ZHlEZXNjZW50PSIwLjMiPjxjIHI9IkQyNCIgcz0iNCIvPjxjIHI9IkUyNCIgcz0iMTciIHQ9InMiPjx2Pjg8L3Y+PC9jPjxjIHI9IkYyNCIgcz0iNzIiLz48YyByPSJHMjQiIHM9IjcyIi8+PGMgcj0iSDI0IiBzPSI3MyIvPjxjIHI9IkkyNCIgcz0iMTQiIHQ9InMiPjx2PjEzPC92PjwvYz48YyByPSJKMjQiIHM9IjcyIi8+PGMgcj0iSzI0IiBzPSI3MiIvPjxjIHI9IkwyNCIgcz0iNzMiLz48YyByPSJNMjQiIHM9IjE0IiB0PSJzIj48dj4yMDwvdj48L2M+PGMgcj0iTjI0IiBzPSI3NCIvPjxjIHI9Ik8yNCIgcz0iNzQiLz48YyByPSJQMjQiIHM9Ijc1Ii8+PGMgcj0iUjI0IiBzPSIyMCIgdD0icyI+PHY+ODwvdj48L2M+PGMgcj0iUzI0IiBzPSI3NCIvPjxjIHI9IlQyNCIgcz0iNzQiLz48YyByPSJVMjQiIHM9Ijc0Ii8+PGMgcj0iVjI0IiBzPSI3NCIvPjxjIHI9IlcyNCIgcz0iNzQiLz48YyByPSJYMjQiIHM9Ijc0Ii8+PGMgcj0iWTI0IiBzPSI3NSIvPjwvcm93Pjwvc2hlZXREYXRhPjxtZXJnZUNlbGxzIGNvdW50PSIzNSI+PG1lcmdlQ2VsbCByZWY9IkYyNDpIMjQiLz48bWVyZ2VDZWxsIHJlZj0iRjIzOkgyMyIvPjxtZXJnZUNlbGwgcmVmPSJUMzpWMyIvPjxtZXJnZUNlbGwgcmVmPSJKMjQ6TDI0Ii8+PG1lcmdlQ2VsbCByZWY9IkoyMzpMMjMiLz48bWVyZ2VDZWxsIHJlZj0iSjIyOkwyMiIvPjxtZXJnZUNlbGwgcmVmPSJKMjE6TDIxIi8+PG1lcmdlQ2VsbCByZWY9IkoyMDpMMjAiLz48bWVyZ2VDZWxsIHJlZj0iRjIyOkgyMiIvPjxtZXJnZUNlbGwgcmVmPSJTMjQ6WTI0Ii8+PG1lcmdlQ2VsbCByZWY9IloyOkFBMyIvPjxtZXJnZUNlbGwgcmVmPSJFMjpZMiIvPjxtZXJnZUNlbGwgcmVmPSJFMzpHMyIvPjxtZXJnZUNlbGwgcmVmPSJIMzpKMyIvPjxtZXJnZUNlbGwgcmVmPSJLMzpNMyIvPjxtZXJnZUNlbGwgcmVmPSJOMzpQMyIvPjxtZXJnZUNlbGwgcmVmPSJRMzpTMyIvPjxtZXJnZUNlbGwgcmVmPSJTMjI6WTIyIi8+PG1lcmdlQ2VsbCByZWY9IlMyMzpZMjMiLz48bWVyZ2VDZWxsIHJlZj0iUjE5OlkxOSIvPjxtZXJnZUNlbGwgcmVmPSJOMjQ6UDI0Ii8+PG1lcmdlQ2VsbCByZWY9Ik4yMzpQMjMiLz48bWVyZ2VDZWxsIHJlZj0iTjIyOlAyMiIvPjxtZXJnZUNlbGwgcmVmPSJCMjpCNCIvPjxtZXJnZUNlbGwgcmVmPSJBMjpBNCIvPjxtZXJnZUNlbGwgcmVmPSJZMTpBQTEiLz48bWVyZ2VDZWxsIHJlZj0iRjIxOkgyMSIvPjxtZXJnZUNlbGwgcmVmPSJTMjA6WTIwIi8+PG1lcmdlQ2VsbCByZWY9IlMyMTpZMjEiLz48bWVyZ2VDZWxsIHJlZj0iRjIwOkgyMCIvPjxtZXJnZUNlbGwgcmVmPSJDMzpEMyIvPjxtZXJnZUNlbGwgcmVmPSJOMjE6UDIxIi8+PG1lcmdlQ2VsbCByZWY9Ik4yMDpQMjAiLz48bWVyZ2VDZWxsIHJlZj0iRTE5Ok4xOSIvPjxtZXJnZUNlbGwgcmVmPSJDMTpYMSIvPjwvbWVyZ2VDZWxscz48cGhvbmV0aWNQciBmb250SWQ9IjQiIHR5cGU9Im5vQ29udmVyc2lvbiIvPjxwYWdlTWFyZ2lucyBsZWZ0PSIwLjE5Njg1MDM5MzcwMDc4NzQxIiByaWdodD0iMC4xNTc0ODAzMTQ5NjA2Mjk5MiIgdG9wPSIwLjc0ODAzMTQ5NjA2Mjk5MjEzIiBib3R0b209IjAuNzQ4MDMxNDk2MDYyOTkyMTMiIGhlYWRlcj0iMC4zMTQ5NjA2Mjk5MjEyNTk4NCIgZm9vdGVyPSIwLjMxNDk2MDYyOTkyMTI1OTg0Ii8+PHBhZ2VTZXR1cCBwYXBlclNpemU9IjkiIG9yaWVudGF0aW9uPSJsYW5kc2NhcGUiLz48ZXh0THN0PjxleHQgdXJpPSJ7NjQwMDI3MzEtQTZCMC01NkIwLTI2NzAtNzcyMUI3QzA5NjAwfSIgeG1sbnM6bXg9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL21hYy9leGNlbC8yMDA4L21haW4iPjxteDpQTFYgTW9kZT0iMSIgT25lUGFnZT0iMCIgV1NjYWxlPSIxMDAiLz48L2V4dD48L2V4dExzdD48L3dvcmtzaGVldD5QSwMEFAAAAAAAAAAhXPrGxeLyZwAA8mcAAA0AAAB4bC9zdHlsZXMueG1sPD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9InllcyI/Pg0KPHN0eWxlU2hlZXQgeG1sbnM9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9zcHJlYWRzaGVldG1sLzIwMDYvbWFpbiIgeG1sbnM6bWM9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9tYXJrdXAtY29tcGF0aWJpbGl0eS8yMDA2IiBtYzpJZ25vcmFibGU9IngxNGFjIHgxNnIyIHhyIiB4bWxuczp4MTRhYz0iaHR0cDovL3NjaGVtYXMubWljcm9zb2Z0LmNvbS9vZmZpY2Uvc3ByZWFkc2hlZXRtbC8yMDA5LzkvYWMiIHhtbG5zOngxNnIyPSJodHRwOi8vc2NoZW1hcy5taWNyb3NvZnQuY29tL29mZmljZS9zcHJlYWRzaGVldG1sLzIwMTUvMDIvbWFpbiIgeG1sbnM6eHI9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3NwcmVhZHNoZWV0bWwvMjAxNC9yZXZpc2lvbiI+PGZvbnRzIGNvdW50PSIxNSIgeDE0YWM6a25vd25Gb250cz0iMSI+PGZvbnQ+PHN6IHZhbD0iMTEiLz48Y29sb3IgdGhlbWU9IjEiLz48bmFtZSB2YWw9IkNhbGlicmkiLz48ZmFtaWx5IHZhbD0iMiIvPjxjaGFyc2V0IHZhbD0iMjM4Ii8+PHNjaGVtZSB2YWw9Im1pbm9yIi8+PC9mb250Pjxmb250PjxiLz48c3ogdmFsPSIxMSIvPjxjb2xvciB0aGVtZT0iMSIvPjxuYW1lIHZhbD0iQ2FsaWJyaSIvPjxmYW1pbHkgdmFsPSIyIi8+PGNoYXJzZXQgdmFsPSIyMzgiLz48c2NoZW1lIHZhbD0ibWlub3IiLz48L2ZvbnQ+PGZvbnQ+PHN6IHZhbD0iMTIiLz48Y29sb3IgdGhlbWU9IjEiLz48bmFtZSB2YWw9IlZlcmRhbmEiLz48ZmFtaWx5IHZhbD0iMiIvPjxjaGFyc2V0IHZhbD0iMjM4Ii8+PC9mb250Pjxmb250PjxiLz48c3ogdmFsPSIxMiIvPjxjb2xvciB0aGVtZT0iMSIvPjxuYW1lIHZhbD0iVmVyZGFuYSIvPjxmYW1pbHkgdmFsPSIyIi8+PGNoYXJzZXQgdmFsPSIyMzgiLz48L2ZvbnQ+PGZvbnQ+PHN6IHZhbD0iOCIvPjxuYW1lIHZhbD0iQ2FsaWJyaSIvPjxmYW1pbHkgdmFsPSIyIi8+PGNoYXJzZXQgdmFsPSIyMzgiLz48c2NoZW1lIHZhbD0ibWlub3IiLz48L2ZvbnQ+PGZvbnQ+PGIvPjxpLz48c3ogdmFsPSIxMiIvPjxjb2xvciB0aGVtZT0iMSIvPjxuYW1lIHZhbD0iQ2FsaWJyaSIvPjxmYW1pbHkgdmFsPSIyIi8+PHNjaGVtZSB2YWw9Im1pbm9yIi8+PC9mb250Pjxmb250PjxiLz48aS8+PHN6IHZhbD0iMTIiLz48Y29sb3IgdGhlbWU9IjEiLz48bmFtZSB2YWw9IkNhbGlicmkiLz48ZmFtaWx5IHZhbD0iMiIvPjxzY2hlbWUgdmFsPSJtaW5vciIvPjwvZm9udD48Zm9udD48c3ogdmFsPSI1Ii8+PGNvbG9yIHRoZW1lPSIxIi8+PG5hbWUgdmFsPSJWZXJkYW5hIi8+PGZhbWlseSB2YWw9IjIiLz48Y2hhcnNldCB2YWw9IjIzOCIvPjwvZm9udD48Zm9udD48Yi8+PGkvPjxzeiB2YWw9IjEwIi8+PGNvbG9yIHRoZW1lPSIxIi8+PG5hbWUgdmFsPSJDYWxpYnJpIi8+PGZhbWlseSB2YWw9IjIiLz48Y2hhcnNldCB2YWw9IjIzOCIvPjxzY2hlbWUgdmFsPSJtaW5vciIvPjwvZm9udD48Zm9udD48c3ogdmFsPSI4Ii8+PGNvbG9yIHRoZW1lPSIxIi8+PG5hbWUgdmFsPSJWZXJkYW5hIi8+PGZhbWlseSB2YWw9IjIiLz48Y2hhcnNldCB2YWw9IjIzOCIvPjwvZm9udD48Zm9udD48Yi8+PGkvPjxzeiB2YWw9IjExIi8+PGNvbG9yIHRoZW1lPSIxIi8+PG5hbWUgdmFsPSJWZXJkYW5hIi8+PGZhbWlseSB2YWw9IjIiLz48Y2hhcnNldCB2YWw9IjIzOCIvPjwvZm9udD48Zm9udD48Yi8+PGkvPjxzeiB2YWw9IjEyIi8+PGNvbG9yIHRoZW1lPSIxIi8+PG5hbWUgdmFsPSJDYWxpYnJpIi8+PGZhbWlseSB2YWw9IjIiLz48Y2hhcnNldCB2YWw9IjIzOCIvPjxzY2hlbWUgdmFsPSJtaW5vciIvPjwvZm9udD48Zm9udD48c3ogdmFsPSI4Ii8+PGNvbG9yIHRoZW1lPSIxIi8+PG5hbWUgdmFsPSJDYWxpYnJpIExpZ2h0Ii8+PGZhbWlseSB2YWw9IjIiLz48Y2hhcnNldCB2YWw9IjIzOCIvPjxzY2hlbWUgdmFsPSJtYWpvciIvPjwvZm9udD48Zm9udD48c3ogdmFsPSI2Ii8+PGNvbG9yIHRoZW1lPSIxIi8+PG5hbWUgdmFsPSJWZXJkYW5hIi8+PGZhbWlseSB2YWw9IjIiLz48L2ZvbnQ+PGZvbnQ+PHN6IHZhbD0iNiIvPjxjb2xvciB0aGVtZT0iMSIvPjxuYW1lIHZhbD0iVmVyZGFuYSIvPjxmYW1pbHkgdmFsPSIyIi8+PGNoYXJzZXQgdmFsPSIyMzgiLz48L2ZvbnQ+PC9mb250cz48ZmlsbHMgY291bnQ9IjQiPjxmaWxsPjxwYXR0ZXJuRmlsbCBwYXR0ZXJuVHlwZT0ibm9uZSIvPjwvZmlsbD48ZmlsbD48cGF0dGVybkZpbGwgcGF0dGVyblR5cGU9ImdyYXkxMjUiLz48L2ZpbGw+PGZpbGw+PHBhdHRlcm5GaWxsIHBhdHRlcm5UeXBlPSJzb2xpZCI+PGZnQ29sb3IgdGhlbWU9IjYiIHRpbnQ9IjAuNTk5OTYzMzc3Nzg4NjI4ODUiLz48YmdDb2xvciBpbmRleGVkPSI2NCIvPjwvcGF0dGVybkZpbGw+PC9maWxsPjxmaWxsPjxwYXR0ZXJuRmlsbCBwYXR0ZXJuVHlwZT0ic29saWQiPjxmZ0NvbG9yIHRoZW1lPSI2IiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjxiZ0NvbG9yIGluZGV4ZWQ9IjY0Ii8+PC9wYXR0ZXJuRmlsbD48L2ZpbGw+PC9maWxscz48Ym9yZGVycyBjb3VudD0iNTMiPjxib3JkZXI+PGxlZnQvPjxyaWdodC8+PHRvcC8+PGJvdHRvbS8+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wLz48Ym90dG9tLz48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodC8+PHRvcC8+PGJvdHRvbS8+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvcmlnaHQ+PHRvcC8+PGJvdHRvbS8+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3JpZ2h0Pjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L3RvcD48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvbGVmdD48cmlnaHQvPjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L3RvcD48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQvPjx0b3AvPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wIHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQvPjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodC8+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3RvcD48Ym90dG9tLz48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodC8+PHRvcC8+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodC8+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3RvcD48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvYm90dG9tPjxkaWFnb25hbC8+PC9ib3JkZXI+PGJvcmRlcj48bGVmdC8+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9yaWdodD48dG9wLz48Ym90dG9tLz48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3JpZ2h0Pjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodC8+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3RvcD48Ym90dG9tLz48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3JpZ2h0Pjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC90b3A+PGJvdHRvbS8+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3JpZ2h0Pjx0b3AvPjxib3R0b20vPjxkaWFnb25hbC8+PC9ib3JkZXI+PGJvcmRlcj48bGVmdCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvbGVmdD48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvYm90dG9tPjxkaWFnb25hbC8+PC9ib3JkZXI+PGJvcmRlcj48bGVmdCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvbGVmdD48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2xlZnQ+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9yaWdodD48dG9wLz48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvYm90dG9tPjxkaWFnb25hbC8+PC9ib3JkZXI+PGJvcmRlcj48bGVmdC8+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvcmlnaHQ+PHRvcC8+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvcmlnaHQ+PHRvcC8+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2xlZnQ+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjEiLz48L3JpZ2h0Pjx0b3AvPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQvPjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L3RvcD48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3JpZ2h0Pjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3JpZ2h0Pjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC90b3A+PGJvdHRvbS8+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvbGVmdD48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wLz48Ym90dG9tLz48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3JpZ2h0Pjx0b3AvPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvbGVmdD48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvYm90dG9tPjxkaWFnb25hbC8+PC9ib3JkZXI+PGJvcmRlcj48bGVmdCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2xlZnQ+PHJpZ2h0Lz48dG9wLz48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvbGVmdD48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wLz48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQvPjx0b3AvPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2xlZnQ+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9yaWdodD48dG9wLz48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wLz48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L3JpZ2h0Pjx0b3AvPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2xlZnQ+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvcmlnaHQ+PHRvcC8+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvYm90dG9tPjxkaWFnb25hbC8+PC9ib3JkZXI+PGJvcmRlcj48bGVmdCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2xlZnQ+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMSIgdGludD0iMC40OTk5ODQ3NDA3NDUyNjIiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodC8+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMSIgdGludD0iMC40OTk5ODQ3NDA3NDUyNjIiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodC8+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMSIgdGludD0iMC40OTk5ODQ3NDA3NDUyNjIiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2xlZnQ+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9yaWdodD48dG9wIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIxIiB0aW50PSIwLjQ5OTk4NDc0MDc0NTI2MiIvPjwvYm90dG9tPjxkaWFnb25hbC8+PC9ib3JkZXI+PGJvcmRlcj48bGVmdC8+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMSIgdGludD0iMC40OTk5ODQ3NDA3NDUyNjIiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMSIgdGludD0iMC40OTk5ODQ3NDA3NDUyNjIiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2xlZnQ+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMSIgdGludD0iMC40OTk5ODQ3NDA3NDUyNjIiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L2xlZnQ+PHJpZ2h0IHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3RvcD48Ym90dG9tLz48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3JpZ2h0Pjx0b3Agc3R5bGU9InRoaW4iPjxjb2xvciB0aGVtZT0iMCIgdGludD0iLTAuMjQ5OTQ2NTkyNjA4NDE3MDEiLz48L3RvcD48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvYm90dG9tPjxkaWFnb25hbC8+PC9ib3JkZXI+PGJvcmRlcj48bGVmdCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2xlZnQ+PHJpZ2h0Lz48dG9wIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodC8+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0Lz48cmlnaHQgc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9yaWdodD48dG9wIHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC90b3A+PGJvdHRvbSBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L2JvdHRvbT48ZGlhZ29uYWwvPjwvYm9yZGVyPjxib3JkZXI+PGxlZnQvPjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvdG9wPjxib3R0b20gc3R5bGU9InRoaW4iPjxjb2xvciBhdXRvPSIxIi8+PC9ib3R0b20+PGRpYWdvbmFsLz48L2JvcmRlcj48Ym9yZGVyPjxsZWZ0IHN0eWxlPSJ0aGluIj48Y29sb3IgdGhlbWU9IjAiIHRpbnQ9Ii0wLjI0OTk0NjU5MjYwODQxNzAxIi8+PC9sZWZ0PjxyaWdodCBzdHlsZT0idGhpbiI+PGNvbG9yIHRoZW1lPSIwIiB0aW50PSItMC4yNDk5NDY1OTI2MDg0MTcwMSIvPjwvcmlnaHQ+PHRvcCBzdHlsZT0idGhpbiI+PGNvbG9yIGF1dG89IjEiLz48L3RvcD48Ym90dG9tIHN0eWxlPSJ0aGluIj48Y29sb3IgYXV0bz0iMSIvPjwvYm90dG9tPjxkaWFnb25hbC8+PC9ib3JkZXI+PC9ib3JkZXJzPjxjZWxsU3R5bGVYZnMgY291bnQ9IjEiPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIwIi8+PC9jZWxsU3R5bGVYZnM+PGNlbGxYZnMgY291bnQ9IjEwMyI+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjAiIHhmSWQ9IjAiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMCIgeGZJZD0iMCIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMiIgZmlsbElkPSIwIiBib3JkZXJJZD0iMCIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIxIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIwIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjEiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjIiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjMiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjQiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjUiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjYiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjEiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJyaWdodCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjAiIHhmSWQ9IjAiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9InJpZ2h0Ii8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMTMiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjE0IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIxMiIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImxlZnQiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI5IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0ibGVmdCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjAiIHhmSWQ9IjAiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImxlZnQiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI3IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0ibGVmdCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjEwIiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0ibGVmdCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjIiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJsZWZ0Ii8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMTEiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJsZWZ0Ii8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iNSIgZmlsbElkPSIwIiBib3JkZXJJZD0iMCIgeGZJZD0iMCIgYXBwbHlGb250PSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjYiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjAiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIxNSIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMTgiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjE5IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSI3IiBmaWxsSWQ9IjIiIGJvcmRlcklkPSIyNCIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSI3IiBmaWxsSWQ9IjIiIGJvcmRlcklkPSI3IiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjciIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjIyIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjI1IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIyOCIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMzAiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjIiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJyaWdodCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjYiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJyaWdodCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjExIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIwIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMyIgZmlsbElkPSIwIiBib3JkZXJJZD0iMTAiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIzIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIxNiIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjMxIiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0icmlnaHQiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIzMiIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMzMiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjM0IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIzNSIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMzEiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjM2IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIzNyIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMzkiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJyaWdodCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjM4IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI0MCIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iNDEiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjQyIiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIzOSIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iNDMiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjQ0IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIxMCIgZmlsbElkPSIyIiBib3JkZXJJZD0iMTciIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIiB2ZXJ0aWNhbD0iY2VudGVyIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMTIiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjIwIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjEwIiBmaWxsSWQ9IjIiIGJvcmRlcklkPSIxMCIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCB2ZXJ0aWNhbD0iY2VudGVyIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMTAiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjExIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI0NSIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMTMiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjEyIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjEzIiBmaWxsSWQ9IjIiIGJvcmRlcklkPSIyNiIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiIHdyYXBUZXh0PSIxIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMTQiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjciIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIiB2ZXJ0aWNhbD0iY2VudGVyIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMTQiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjIxIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjE0IiBmaWxsSWQ9IjIiIGJvcmRlcklkPSIxMSIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIxNCIgZmlsbElkPSIyIiBib3JkZXJJZD0iMjMiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIiB2ZXJ0aWNhbD0iY2VudGVyIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMTAiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjI3IiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjEwIiBmaWxsSWQ9IjIiIGJvcmRlcklkPSIyOCIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIxMCIgZmlsbElkPSIyIiBib3JkZXJJZD0iMjkiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIiB2ZXJ0aWNhbD0iY2VudGVyIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iOSIgZmlsbElkPSIyIiBib3JkZXJJZD0iMTAiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIiB2ZXJ0aWNhbD0iY2VudGVyIiB0ZXh0Um90YXRpb249IjkwIiB3cmFwVGV4dD0iMSIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjkiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjIiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIiB2ZXJ0aWNhbD0iY2VudGVyIiB0ZXh0Um90YXRpb249IjkwIiB3cmFwVGV4dD0iMSIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjkiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjExIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIgdGV4dFJvdGF0aW9uPSI5MCIgd3JhcFRleHQ9IjEiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIxNiIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImxlZnQiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSIxNyIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImxlZnQiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI5IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0ibGVmdCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjgiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJsZWZ0Ii8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iOSIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjgiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIxMCIgZmlsbElkPSIyIiBib3JkZXJJZD0iMTYiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIiB2ZXJ0aWNhbD0iY2VudGVyIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMSIgZmlsbElkPSIyIiBib3JkZXJJZD0iMTciIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjEwIiBmaWxsSWQ9IjIiIGJvcmRlcklkPSIwIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjEiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjEiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjgiIGZpbGxJZD0iMyIgYm9yZGVySWQ9IjE2IiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjgiIGZpbGxJZD0iMyIgYm9yZGVySWQ9IjE3IiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjIiIGZpbGxJZD0iMyIgYm9yZGVySWQ9IjkiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0iY2VudGVyIiB2ZXJ0aWNhbD0iY2VudGVyIi8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMiIgZmlsbElkPSIzIiBib3JkZXJJZD0iOCIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIyIiBmaWxsSWQ9IjMiIGJvcmRlcklkPSIxMiIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIxMCIgZmlsbElkPSIyIiBib3JkZXJJZD0iMiIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIxMCIgZmlsbElkPSIyIiBib3JkZXJJZD0iMSIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSI1IiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI3IiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJsZWZ0Ii8+PC94Zj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iNiIgZmlsbElkPSIwIiBib3JkZXJJZD0iNyIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0ibGVmdCIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjAiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjQ3IiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgaG9yaXpvbnRhbD0icmlnaHQiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI0NiIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iNDciIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjIwIiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI0OCIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iNDkiIHhmSWQ9IjAiIGFwcGx5Qm9yZGVyPSIxIi8+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjAiIGZpbGxJZD0iMCIgYm9yZGVySWQ9IjUwIiB4ZklkPSIwIiBhcHBseUJvcmRlcj0iMSIvPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIwIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI1MSIgeGZJZD0iMCIgYXBwbHlCb3JkZXI9IjEiLz48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMTQiIGZpbGxJZD0iMiIgYm9yZGVySWQ9IjEyIiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5RmlsbD0iMSIgYXBwbHlCb3JkZXI9IjEiIGFwcGx5QWxpZ25tZW50PSIxIj48YWxpZ25tZW50IGhvcml6b250YWw9ImNlbnRlciIgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjIiIGZpbGxJZD0iMyIgYm9yZGVySWQ9IjkiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjIiIGZpbGxJZD0iMyIgYm9yZGVySWQ9IjgiIHhmSWQ9IjAiIGFwcGx5Rm9udD0iMSIgYXBwbHlGaWxsPSIxIiBhcHBseUJvcmRlcj0iMSIgYXBwbHlBbGlnbm1lbnQ9IjEiPjxhbGlnbm1lbnQgdmVydGljYWw9ImNlbnRlciIvPjwveGY+PHhmIG51bUZtdElkPSIwIiBmb250SWQ9IjE0IiBmaWxsSWQ9IjIiIGJvcmRlcklkPSI1MiIgeGZJZD0iMCIgYXBwbHlGb250PSIxIiBhcHBseUZpbGw9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjx4ZiBudW1GbXRJZD0iMCIgZm9udElkPSIzIiBmaWxsSWQ9IjAiIGJvcmRlcklkPSI5IiB4ZklkPSIwIiBhcHBseUZvbnQ9IjEiIGFwcGx5Qm9yZGVyPSIxIiBhcHBseUFsaWdubWVudD0iMSI+PGFsaWdubWVudCBob3Jpem9udGFsPSJjZW50ZXIiIHZlcnRpY2FsPSJjZW50ZXIiLz48L3hmPjwvY2VsbFhmcz48Y2VsbFN0eWxlcyBjb3VudD0iMSI+PGNlbGxTdHlsZSBuYW1lPSJOb3Jtw6FsbmEiIHhmSWQ9IjAiIGJ1aWx0aW5JZD0iMCIvPjwvY2VsbFN0eWxlcz48ZHhmcyBjb3VudD0iMCIvPjx0YWJsZVN0eWxlcyBjb3VudD0iMCIgZGVmYXVsdFRhYmxlU3R5bGU9IlRhYmxlU3R5bGVNZWRpdW0yIiBkZWZhdWx0UGl2b3RTdHlsZT0iUGl2b3RTdHlsZUxpZ2h0MTYiLz48ZXh0THN0PjxleHQgdXJpPSJ7RUI3OURFRjItODBCOC00M2U1LTk1QkQtNTRDQkRERjkwMjBDfSIgeG1sbnM6eDE0PSJodHRwOi8vc2NoZW1hcy5taWNyb3NvZnQuY29tL29mZmljZS9zcHJlYWRzaGVldG1sLzIwMDkvOS9tYWluIj48eDE0OnNsaWNlclN0eWxlcyBkZWZhdWx0U2xpY2VyU3R5bGU9IlNsaWNlclN0eWxlTGlnaHQxIi8+PC9leHQ+PGV4dCB1cmk9Ins5MjYwQTUxMC1GMzAxLTQ2YTgtODYzNS1GNTEyRDY0QkU1RjV9IiB4bWxuczp4MTU9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3NwcmVhZHNoZWV0bWwvMjAxMC8xMS9tYWluIj48eDE1OnRpbWVsaW5lU3R5bGVzIGRlZmF1bHRUaW1lbGluZVN0eWxlPSJUaW1lU2xpY2VyU3R5bGVMaWdodDEiLz48L2V4dD48L2V4dExzdD48L3N0eWxlU2hlZXQ+UEsDBBQAAAAAAAAAIVzwRv84NAMAADQDAAAUAAAAeGwvc2hhcmVkU3RyaW5ncy54bWw8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCIgc3RhbmRhbG9uZT0ieWVzIj8+DQo8c3N0IHhtbG5zPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvc3ByZWFkc2hlZXRtbC8yMDA2L21haW4iIGNvdW50PSI2NyIgdW5pcXVlQ291bnQ9IjMwIj48c2k+PHQ+UGl2bzwvdD48L3NpPjxzaT48dD5Qb2RuaWs8L3Q+PC9zaT48c2k+PHQ+T2JzbHVoYTwvdD48L3NpPjxzaT48dD5LcsSNbWE8L3Q+PC9zaT48c2k+PHQ+MS48L3Q+PC9zaT48c2k+PHQ+Mi48L3Q+PC9zaT48c2k+PHQ+My48L3Q+PC9zaT48c2k+PHQ+NC48L3Q+PC9zaT48c2k+PHQ+NS48L3Q+PC9zaT48c2k+PHQ+Ni48L3Q+PC9zaT48c2k+PHQ+Ny48L3Q+PC9zaT48c2k+PHQ+OC48L3Q+PC9zaT48c2k+PHQ+OS48L3Q+PC9zaT48c2k+PHQ+MTAuPC90Pjwvc2k+PHNpPjx0PjExLjwvdD48L3NpPjxzaT48dD4xMi48L3Q+PC9zaT48c2k+PHQ+MTMuPC90Pjwvc2k+PHNpPjx0PlN1bcOhcjwvdD48L3NpPjxzaT48dD5NSVNTOjwvdD48L3NpPjxzaT48dD4xNC48L3Q+PC9zaT48c2k+PHQ+MTUuPC90Pjwvc2k+PHNpPjx0PlNwb2x1IFBpdm88L3Q+PC9zaT48c2k+PHQ+Q2Vsa292w6kgc2vDs3JlPC90Pjwvc2k+PHNpPjx0PlBvcmFkaWU8L3Q+PC9zaT48c2k+PHQ+ZMOhdHVtOjwvdD48L3NpPjxzaT48dD5Qb3JhZGllIGtyxI1pZW06PC90Pjwvc2k+PHNpPjx0PlBvcmFkaWUgcMOtdjo8L3Q+PC9zaT48c2k+PHQ+JTwvdD48L3NpPjxzaT48dD7DmsSNYXN0bsOtY2k8L3Q+PC9zaT48c2k+PHQ+VE9VUiBkZSBCRUVSIC0gMTEuIHJvxI1uw61rPC90Pjwvc2k+PC9zc3Q+UEsDBBQAAAAAAAAAIVzzUDq5hBoAAIQaAAATAAAAeGwvdGhlbWUvdGhlbWUxLnhtbDw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjxhOnRoZW1lIHhtbG5zOmE9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9kcmF3aW5nbWwvMjAwNi9tYWluIiBuYW1lPSJPZmZpY2UgVGhlbWUiPjxhOnRoZW1lRWxlbWVudHM+PGE6Y2xyU2NoZW1lIG5hbWU9Ik9mZmljZSI+PGE6ZGsxPjxhOnN5c0NsciB2YWw9IndpbmRvd1RleHQiIGxhc3RDbHI9IjAwMDAwMCIvPjwvYTpkazE+PGE6bHQxPjxhOnN5c0NsciB2YWw9IndpbmRvdyIgbGFzdENscj0iRkZGRkZGIi8+PC9hOmx0MT48YTpkazI+PGE6c3JnYkNsciB2YWw9IjQ0NTQ2QSIvPjwvYTpkazI+PGE6bHQyPjxhOnNyZ2JDbHIgdmFsPSJFN0U2RTYiLz48L2E6bHQyPjxhOmFjY2VudDE+PGE6c3JnYkNsciB2YWw9IjVCOUJENSIvPjwvYTphY2NlbnQxPjxhOmFjY2VudDI+PGE6c3JnYkNsciB2YWw9IkVEN0QzMSIvPjwvYTphY2NlbnQyPjxhOmFjY2VudDM+PGE6c3JnYkNsciB2YWw9IkE1QTVBNSIvPjwvYTphY2NlbnQzPjxhOmFjY2VudDQ+PGE6c3JnYkNsciB2YWw9IkZGQzAwMCIvPjwvYTphY2NlbnQ0PjxhOmFjY2VudDU+PGE6c3JnYkNsciB2YWw9IjQ0NzJDNCIvPjwvYTphY2NlbnQ1PjxhOmFjY2VudDY+PGE6c3JnYkNsciB2YWw9IjcwQUQ0NyIvPjwvYTphY2NlbnQ2PjxhOmhsaW5rPjxhOnNyZ2JDbHIgdmFsPSIwNTYzQzEiLz48L2E6aGxpbms+PGE6Zm9sSGxpbms+PGE6c3JnYkNsciB2YWw9Ijk1NEY3MiIvPjwvYTpmb2xIbGluaz48L2E6Y2xyU2NoZW1lPjxhOmZvbnRTY2hlbWUgbmFtZT0iT2ZmaWNlIj48YTptYWpvckZvbnQ+PGE6bGF0aW4gdHlwZWZhY2U9IkNhbGlicmkgTGlnaHQiIHBhbm9zZT0iMDIwRjAzMDIwMjAyMDQwMzAyMDQiLz48YTplYSB0eXBlZmFjZT0iIi8+PGE6Y3MgdHlwZWZhY2U9IiIvPjxhOmZvbnQgc2NyaXB0PSJKcGFuIiB0eXBlZmFjZT0iWXUgR290aGljIExpZ2h0Ii8+PGE6Zm9udCBzY3JpcHQ9IkhhbmciIHR5cGVmYWNlPSLrp5HsnYAg6rOg65SVIi8+PGE6Zm9udCBzY3JpcHQ9IkhhbnMiIHR5cGVmYWNlPSJEZW5nWGlhbiBMaWdodCIvPjxhOmZvbnQgc2NyaXB0PSJIYW50IiB0eXBlZmFjZT0i5paw57Sw5piO6auUIi8+PGE6Zm9udCBzY3JpcHQ9IkFyYWIiIHR5cGVmYWNlPSJUaW1lcyBOZXcgUm9tYW4iLz48YTpmb250IHNjcmlwdD0iSGViciIgdHlwZWZhY2U9IlRpbWVzIE5ldyBSb21hbiIvPjxhOmZvbnQgc2NyaXB0PSJUaGFpIiB0eXBlZmFjZT0iVGFob21hIi8+PGE6Zm9udCBzY3JpcHQ9IkV0aGkiIHR5cGVmYWNlPSJOeWFsYSIvPjxhOmZvbnQgc2NyaXB0PSJCZW5nIiB0eXBlZmFjZT0iVnJpbmRhIi8+PGE6Zm9udCBzY3JpcHQ9Ikd1anIiIHR5cGVmYWNlPSJTaHJ1dGkiLz48YTpmb250IHNjcmlwdD0iS2htciIgdHlwZWZhY2U9Ik1vb2xCb3JhbiIvPjxhOmZvbnQgc2NyaXB0PSJLbmRhIiB0eXBlZmFjZT0iVHVuZ2EiLz48YTpmb250IHNjcmlwdD0iR3VydSIgdHlwZWZhY2U9IlJhYXZpIi8+PGE6Zm9udCBzY3JpcHQ9IkNhbnMiIHR5cGVmYWNlPSJFdXBoZW1pYSIvPjxhOmZvbnQgc2NyaXB0PSJDaGVyIiB0eXBlZmFjZT0iUGxhbnRhZ2VuZXQgQ2hlcm9rZWUiLz48YTpmb250IHNjcmlwdD0iWWlpaSIgdHlwZWZhY2U9Ik1pY3Jvc29mdCBZaSBCYWl0aSIvPjxhOmZvbnQgc2NyaXB0PSJUaWJ0IiB0eXBlZmFjZT0iTWljcm9zb2Z0IEhpbWFsYXlhIi8+PGE6Zm9udCBzY3JpcHQ9IlRoYWEiIHR5cGVmYWNlPSJNViBCb2xpIi8+PGE6Zm9udCBzY3JpcHQ9IkRldmEiIHR5cGVmYWNlPSJNYW5nYWwiLz48YTpmb250IHNjcmlwdD0iVGVsdSIgdHlwZWZhY2U9IkdhdXRhbWkiLz48YTpmb250IHNjcmlwdD0iVGFtbCIgdHlwZWZhY2U9IkxhdGhhIi8+PGE6Zm9udCBzY3JpcHQ9IlN5cmMiIHR5cGVmYWNlPSJFc3RyYW5nZWxvIEVkZXNzYSIvPjxhOmZvbnQgc2NyaXB0PSJPcnlhIiB0eXBlZmFjZT0iS2FsaW5nYSIvPjxhOmZvbnQgc2NyaXB0PSJNbHltIiB0eXBlZmFjZT0iS2FydGlrYSIvPjxhOmZvbnQgc2NyaXB0PSJMYW9vIiB0eXBlZmFjZT0iRG9rQ2hhbXBhIi8+PGE6Zm9udCBzY3JpcHQ9IlNpbmgiIHR5cGVmYWNlPSJJc2tvb2xhIFBvdGEiLz48YTpmb250IHNjcmlwdD0iTW9uZyIgdHlwZWZhY2U9Ik1vbmdvbGlhbiBCYWl0aSIvPjxhOmZvbnQgc2NyaXB0PSJWaWV0IiB0eXBlZmFjZT0iVGltZXMgTmV3IFJvbWFuIi8+PGE6Zm9udCBzY3JpcHQ9IlVpZ2giIHR5cGVmYWNlPSJNaWNyb3NvZnQgVWlnaHVyIi8+PGE6Zm9udCBzY3JpcHQ9Ikdlb3IiIHR5cGVmYWNlPSJTeWxmYWVuIi8+PC9hOm1ham9yRm9udD48YTptaW5vckZvbnQ+PGE6bGF0aW4gdHlwZWZhY2U9IkNhbGlicmkiIHBhbm9zZT0iMDIwRjA1MDIwMjAyMDQwMzAyMDQiLz48YTplYSB0eXBlZmFjZT0iIi8+PGE6Y3MgdHlwZWZhY2U9IiIvPjxhOmZvbnQgc2NyaXB0PSJKcGFuIiB0eXBlZmFjZT0iWXUgR290aGljIi8+PGE6Zm9udCBzY3JpcHQ9IkhhbmciIHR5cGVmYWNlPSLrp5HsnYAg6rOg65SVIi8+PGE6Zm9udCBzY3JpcHQ9IkhhbnMiIHR5cGVmYWNlPSJEZW5nWGlhbiIvPjxhOmZvbnQgc2NyaXB0PSJIYW50IiB0eXBlZmFjZT0i5paw57Sw5piO6auUIi8+PGE6Zm9udCBzY3JpcHQ9IkFyYWIiIHR5cGVmYWNlPSJBcmlhbCIvPjxhOmZvbnQgc2NyaXB0PSJIZWJyIiB0eXBlZmFjZT0iQXJpYWwiLz48YTpmb250IHNjcmlwdD0iVGhhaSIgdHlwZWZhY2U9IlRhaG9tYSIvPjxhOmZvbnQgc2NyaXB0PSJFdGhpIiB0eXBlZmFjZT0iTnlhbGEiLz48YTpmb250IHNjcmlwdD0iQmVuZyIgdHlwZWZhY2U9IlZyaW5kYSIvPjxhOmZvbnQgc2NyaXB0PSJHdWpyIiB0eXBlZmFjZT0iU2hydXRpIi8+PGE6Zm9udCBzY3JpcHQ9IktobXIiIHR5cGVmYWNlPSJEYXVuUGVuaCIvPjxhOmZvbnQgc2NyaXB0PSJLbmRhIiB0eXBlZmFjZT0iVHVuZ2EiLz48YTpmb250IHNjcmlwdD0iR3VydSIgdHlwZWZhY2U9IlJhYXZpIi8+PGE6Zm9udCBzY3JpcHQ9IkNhbnMiIHR5cGVmYWNlPSJFdXBoZW1pYSIvPjxhOmZvbnQgc2NyaXB0PSJDaGVyIiB0eXBlZmFjZT0iUGxhbnRhZ2VuZXQgQ2hlcm9rZWUiLz48YTpmb250IHNjcmlwdD0iWWlpaSIgdHlwZWZhY2U9Ik1pY3Jvc29mdCBZaSBCYWl0aSIvPjxhOmZvbnQgc2NyaXB0PSJUaWJ0IiB0eXBlZmFjZT0iTWljcm9zb2Z0IEhpbWFsYXlhIi8+PGE6Zm9udCBzY3JpcHQ9IlRoYWEiIHR5cGVmYWNlPSJNViBCb2xpIi8+PGE6Zm9udCBzY3JpcHQ9IkRldmEiIHR5cGVmYWNlPSJNYW5nYWwiLz48YTpmb250IHNjcmlwdD0iVGVsdSIgdHlwZWZhY2U9IkdhdXRhbWkiLz48YTpmb250IHNjcmlwdD0iVGFtbCIgdHlwZWZhY2U9IkxhdGhhIi8+PGE6Zm9udCBzY3JpcHQ9IlN5cmMiIHR5cGVmYWNlPSJFc3RyYW5nZWxvIEVkZXNzYSIvPjxhOmZvbnQgc2NyaXB0PSJPcnlhIiB0eXBlZmFjZT0iS2FsaW5nYSIvPjxhOmZvbnQgc2NyaXB0PSJNbHltIiB0eXBlZmFjZT0iS2FydGlrYSIvPjxhOmZvbnQgc2NyaXB0PSJMYW9vIiB0eXBlZmFjZT0iRG9rQ2hhbXBhIi8+PGE6Zm9udCBzY3JpcHQ9IlNpbmgiIHR5cGVmYWNlPSJJc2tvb2xhIFBvdGEiLz48YTpmb250IHNjcmlwdD0iTW9uZyIgdHlwZWZhY2U9Ik1vbmdvbGlhbiBCYWl0aSIvPjxhOmZvbnQgc2NyaXB0PSJWaWV0IiB0eXBlZmFjZT0iQXJpYWwiLz48YTpmb250IHNjcmlwdD0iVWlnaCIgdHlwZWZhY2U9Ik1pY3Jvc29mdCBVaWdodXIiLz48YTpmb250IHNjcmlwdD0iR2VvciIgdHlwZWZhY2U9IlN5bGZhZW4iLz48L2E6bWlub3JGb250PjwvYTpmb250U2NoZW1lPjxhOmZtdFNjaGVtZSBuYW1lPSJPZmZpY2UiPjxhOmZpbGxTdHlsZUxzdD48YTpzb2xpZEZpbGw+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiLz48L2E6c29saWRGaWxsPjxhOmdyYWRGaWxsIHJvdFdpdGhTaGFwZT0iMSI+PGE6Z3NMc3Q+PGE6Z3MgcG9zPSIwIj48YTpzY2hlbWVDbHIgdmFsPSJwaENsciI+PGE6bHVtTW9kIHZhbD0iMTEwMDAwIi8+PGE6c2F0TW9kIHZhbD0iMTA1MDAwIi8+PGE6dGludCB2YWw9IjY3MDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PGE6Z3MgcG9zPSI1MDAwMCI+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiPjxhOmx1bU1vZCB2YWw9IjEwNTAwMCIvPjxhOnNhdE1vZCB2YWw9IjEwMzAwMCIvPjxhOnRpbnQgdmFsPSI3MzAwMCIvPjwvYTpzY2hlbWVDbHI+PC9hOmdzPjxhOmdzIHBvcz0iMTAwMDAwIj48YTpzY2hlbWVDbHIgdmFsPSJwaENsciI+PGE6bHVtTW9kIHZhbD0iMTA1MDAwIi8+PGE6c2F0TW9kIHZhbD0iMTA5MDAwIi8+PGE6dGludCB2YWw9IjgxMDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PC9hOmdzTHN0PjxhOmxpbiBhbmc9IjU0MDAwMDAiIHNjYWxlZD0iMCIvPjwvYTpncmFkRmlsbD48YTpncmFkRmlsbCByb3RXaXRoU2hhcGU9IjEiPjxhOmdzTHN0PjxhOmdzIHBvcz0iMCI+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiPjxhOnNhdE1vZCB2YWw9IjEwMzAwMCIvPjxhOmx1bU1vZCB2YWw9IjEwMjAwMCIvPjxhOnRpbnQgdmFsPSI5NDAwMCIvPjwvYTpzY2hlbWVDbHI+PC9hOmdzPjxhOmdzIHBvcz0iNTAwMDAiPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIj48YTpzYXRNb2QgdmFsPSIxMTAwMDAiLz48YTpsdW1Nb2QgdmFsPSIxMDAwMDAiLz48YTpzaGFkZSB2YWw9IjEwMDAwMCIvPjwvYTpzY2hlbWVDbHI+PC9hOmdzPjxhOmdzIHBvcz0iMTAwMDAwIj48YTpzY2hlbWVDbHIgdmFsPSJwaENsciI+PGE6bHVtTW9kIHZhbD0iOTkwMDAiLz48YTpzYXRNb2QgdmFsPSIxMjAwMDAiLz48YTpzaGFkZSB2YWw9Ijc4MDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PC9hOmdzTHN0PjxhOmxpbiBhbmc9IjU0MDAwMDAiIHNjYWxlZD0iMCIvPjwvYTpncmFkRmlsbD48L2E6ZmlsbFN0eWxlTHN0PjxhOmxuU3R5bGVMc3Q+PGE6bG4gdz0iNjM1MCIgY2FwPSJmbGF0IiBjbXBkPSJzbmciIGFsZ249ImN0ciI+PGE6c29saWRGaWxsPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIi8+PC9hOnNvbGlkRmlsbD48YTpwcnN0RGFzaCB2YWw9InNvbGlkIi8+PGE6bWl0ZXIgbGltPSI4MDAwMDAiLz48L2E6bG4+PGE6bG4gdz0iMTI3MDAiIGNhcD0iZmxhdCIgY21wZD0ic25nIiBhbGduPSJjdHIiPjxhOnNvbGlkRmlsbD48YTpzY2hlbWVDbHIgdmFsPSJwaENsciIvPjwvYTpzb2xpZEZpbGw+PGE6cHJzdERhc2ggdmFsPSJzb2xpZCIvPjxhOm1pdGVyIGxpbT0iODAwMDAwIi8+PC9hOmxuPjxhOmxuIHc9IjE5MDUwIiBjYXA9ImZsYXQiIGNtcGQ9InNuZyIgYWxnbj0iY3RyIj48YTpzb2xpZEZpbGw+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiLz48L2E6c29saWRGaWxsPjxhOnByc3REYXNoIHZhbD0ic29saWQiLz48YTptaXRlciBsaW09IjgwMDAwMCIvPjwvYTpsbj48L2E6bG5TdHlsZUxzdD48YTplZmZlY3RTdHlsZUxzdD48YTplZmZlY3RTdHlsZT48YTplZmZlY3RMc3QvPjwvYTplZmZlY3RTdHlsZT48YTplZmZlY3RTdHlsZT48YTplZmZlY3RMc3QvPjwvYTplZmZlY3RTdHlsZT48YTplZmZlY3RTdHlsZT48YTplZmZlY3RMc3Q+PGE6b3V0ZXJTaGR3IGJsdXJSYWQ9IjU3MTUwIiBkaXN0PSIxOTA1MCIgZGlyPSI1NDAwMDAwIiBhbGduPSJjdHIiIHJvdFdpdGhTaGFwZT0iMCI+PGE6c3JnYkNsciB2YWw9IjAwMDAwMCI+PGE6YWxwaGEgdmFsPSI2MzAwMCIvPjwvYTpzcmdiQ2xyPjwvYTpvdXRlclNoZHc+PC9hOmVmZmVjdExzdD48L2E6ZWZmZWN0U3R5bGU+PC9hOmVmZmVjdFN0eWxlTHN0PjxhOmJnRmlsbFN0eWxlTHN0PjxhOnNvbGlkRmlsbD48YTpzY2hlbWVDbHIgdmFsPSJwaENsciIvPjwvYTpzb2xpZEZpbGw+PGE6c29saWRGaWxsPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIj48YTp0aW50IHZhbD0iOTUwMDAiLz48YTpzYXRNb2QgdmFsPSIxNzAwMDAiLz48L2E6c2NoZW1lQ2xyPjwvYTpzb2xpZEZpbGw+PGE6Z3JhZEZpbGwgcm90V2l0aFNoYXBlPSIxIj48YTpnc0xzdD48YTpncyBwb3M9IjAiPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIj48YTp0aW50IHZhbD0iOTMwMDAiLz48YTpzYXRNb2QgdmFsPSIxNTAwMDAiLz48YTpzaGFkZSB2YWw9Ijk4MDAwIi8+PGE6bHVtTW9kIHZhbD0iMTAyMDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PGE6Z3MgcG9zPSI1MDAwMCI+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiPjxhOnRpbnQgdmFsPSI5ODAwMCIvPjxhOnNhdE1vZCB2YWw9IjEzMDAwMCIvPjxhOnNoYWRlIHZhbD0iOTAwMDAiLz48YTpsdW1Nb2QgdmFsPSIxMDMwMDAiLz48L2E6c2NoZW1lQ2xyPjwvYTpncz48YTpncyBwb3M9IjEwMDAwMCI+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiPjxhOnNoYWRlIHZhbD0iNjMwMDAiLz48YTpzYXRNb2QgdmFsPSIxMjAwMDAiLz48L2E6c2NoZW1lQ2xyPjwvYTpncz48L2E6Z3NMc3Q+PGE6bGluIGFuZz0iNTQwMDAwMCIgc2NhbGVkPSIwIi8+PC9hOmdyYWRGaWxsPjwvYTpiZ0ZpbGxTdHlsZUxzdD48L2E6Zm10U2NoZW1lPjwvYTp0aGVtZUVsZW1lbnRzPjxhOm9iamVjdERlZmF1bHRzLz48YTpleHRyYUNsclNjaGVtZUxzdC8+PGE6ZXh0THN0PjxhOmV4dCB1cmk9InswNUE0QzI1Qy0wODVFLTQzNDAtODVBMy1BNTUzMUU1MTBEQjJ9Ij48dGhtMTU6dGhlbWVGYW1pbHkgeG1sbnM6dGhtMTU9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3RoZW1lbWwvMjAxMi9tYWluIiBuYW1lPSJPZmZpY2UgVGhlbWUiIGlkPSJ7NjJGOTM5QjYtOTNBRi00REI4LTlDNkItRDZDN0RGREM1ODlGfSIgdmlkPSJ7NEEzQzQ2RTgtNjFDQy00NjAzLUE1ODktNzQyMkE0N0E4RTRBfSIvPjwvYTpleHQ+PC9hOmV4dExzdD48L2E6dGhlbWU+UEsDBBQAAAAAAAAAIVwOFKJcXAEAAFwBAAARAAAAZG9jUHJvcHMvY29yZS54bWw8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCIgc3RhbmRhbG9uZT0ieWVzIj8+PGNwOmNvcmVQcm9wZXJ0aWVzIHhtbG5zOmNwPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvcGFja2FnZS8yMDA2L21ldGFkYXRhL2NvcmUtcHJvcGVydGllcyIgeG1sbnM6ZGM9Imh0dHA6Ly9wdXJsLm9yZy9kYy9lbGVtZW50cy8xLjEvIiB4bWxuczpkY3Rlcm1zPSJodHRwOi8vcHVybC5vcmcvZGMvdGVybXMvIiB4bWxuczp4c2k9Imh0dHA6Ly93d3cudzMub3JnLzIwMDEvWE1MU2NoZW1hLWluc3RhbmNlIj48ZGM6dGl0bGU+VG91ckRlQmVlcjwvZGM6dGl0bGU+PC9jcDpjb3JlUHJvcGVydGllcz5QSwMEFAAAAAAAAAAhXMlbI6HHAAAAxwAAABAAAABkb2NQcm9wcy9hcHAueG1sPD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9InllcyI/PjxQcm9wZXJ0aWVzIHhtbG5zPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9leHRlbmRlZC1wcm9wZXJ0aWVzIj48QXBwbGljYXRpb24+VG91ckRlQmVlcjwvQXBwbGljYXRpb24+PC9Qcm9wZXJ0aWVzPlBLAQIUAxQAAAAAAAAAIVxi7p1okAQAAJAEAAATAAAAAAAAAAAAAACAAQAAAABbQ29udGVudF9UeXBlc10ueG1sUEsBAhQDFAAAAAAAAAAhXLVVMCNMAgAATAIAAAsAAAAAAAAAAAAAAIABwQQAAF9yZWxzLy5yZWxzUEsBAhQDFAAAAAAAAAAhXF03FgMQBgAAEAYAAA8AAAAAAAAAAAAAAIABNgcAAHhsL3dvcmtib29rLnhtbFBLAQIUAxQAAAAAAAAAIVyBPpSXugIAALoCAAAaAAAAAAAAAAAAAACAAXMNAAB4bC9fcmVscy93b3JrYm9vay54bWwucmVsc1BLAQIUAxQAAAAAAAAAIVzEXTR6/UAAAP1AAAAYAAAAAAAAAAAAAACAAWUQAAB4bC93b3Jrc2hlZXRzL3NoZWV0MS54bWxQSwECFAMUAAAAAAAAACFc+sbF4vJnAADyZwAADQAAAAAAAAAAAAAAgAGYUQAAeGwvc3R5bGVzLnhtbFBLAQIUAxQAAAAAAAAAIVzwRv84NAMAADQDAAAUAAAAAAAAAAAAAACAAbW5AAB4bC9zaGFyZWRTdHJpbmdzLnhtbFBLAQIUAxQAAAAAAAAAIVzzUDq5hBoAAIQaAAATAAAAAAAAAAAAAACAARu9AAB4bC90aGVtZS90aGVtZTEueG1sUEsBAhQDFAAAAAAAAAAhXA4UolxcAQAAXAEAABEAAAAAAAAAAAAAAIAB0NcAAGRvY1Byb3BzL2NvcmUueG1sUEsBAhQDFAAAAAAAAAAhXMlbI6HHAAAAxwAAABAAAAAAAAAAAAAAAIABW9kAAGRvY1Byb3BzL2FwcC54bWxQSwUGAAAAAAoACgCAAgAAUNoAAAAA";
var xMsg = "";
var CRCT = null;
function crc32(u) {
  if (!CRCT) {
    CRCT = [];
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRCT[n] = c >>> 0;
    }
  }
  var c = 0xffffffff;
  for (var i = 0; i < u.length; i++) c = CRCT[(c ^ u[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function b64u8(b) {
  var s = atob(b),
    u = new Uint8Array(s.length);
  for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}
function zipRead(u8) {
  var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength),
    f = {},
    i = 0,
    td = new TextDecoder();
  while (i + 30 <= u8.length && dv.getUint32(i, true) === 0x04034b50) {
    var cs = dv.getUint32(i + 18, true),
      nl = dv.getUint16(i + 26, true),
      el = dv.getUint16(i + 28, true),
      nm = td.decode(u8.subarray(i + 30, i + 30 + nl)),
      st = i + 30 + nl + el;
    f[nm] = u8.subarray(st, st + cs);
    i = st + cs;
  }
  return f;
}
function zipWrite(list) {
  var te = new TextEncoder(),
    parts = [],
    cen = [],
    off = 0;
  list.forEach(function (it) {
    var nm = te.encode(it[0]),
      d = it[1],
      crc = crc32(d);
    var h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x0800, true);
    h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, d.length, true);
    h.setUint32(22, d.length, true);
    h.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(h.buffer), nm, d);
    var c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, d.length, true);
    c.setUint32(24, d.length, true);
    c.setUint16(28, nm.length, true);
    c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + d.length;
  });
  var cl = 0;
  cen.forEach(function (x) {
    cl += x.length;
  });
  var e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, list.length, true);
  e.setUint16(10, list.length, true);
  e.setUint32(12, cl, true);
  e.setUint32(16, off, true);
  return new Blob(parts.concat(cen, [new Uint8Array(e.buffer)]), {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
function colN(s) {
  var n = 0;
  for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64;
  return n;
}
function colL(n) {
  var s = "";
  while (n > 0) {
    var m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
function Sheet(xml) {
  this.doc = new DOMParser().parseFromString(xml, "application/xml");
  this.ns = this.doc.documentElement.namespaceURI;
  this.rows = {};
  var rs = this.doc.getElementsByTagName("row");
  for (var i = 0; i < rs.length; i++)
    this.rows[rs[i].getAttribute("r")] = rs[i];
}
Sheet.prototype.cell = function (ref) {
  var m = /^([A-Z]+)(\d+)$/.exec(ref),
    row = this.rows[m[2]];
  if (!row) return null;
  var cs = row.getElementsByTagName("c"),
    cn = colN(m[1]),
    sty = null,
    i;
  for (i = 0; i < cs.length; i++) {
    var cc = colN(/^[A-Z]+/.exec(cs[i].getAttribute("r"))[0]);
    if (cc === cn) return cs[i];
    if ((cc === cn + 3 || cc === cn - 3) && !sty) sty = cs[i].getAttribute("s");
  }
  var c = this.doc.createElementNS(this.ns, "c");
  c.setAttribute("r", ref);
  if (sty) c.setAttribute("s", sty);
  for (i = 0; i < cs.length; i++) {
    if (colN(/^[A-Z]+/.exec(cs[i].getAttribute("r"))[0]) > cn) {
      row.insertBefore(c, cs[i]);
      return c;
    }
  }
  row.appendChild(c);
  return c;
};
Sheet.prototype.set = function (ref, val) {
  var c = this.cell(ref);
  if (!c) return;
  while (c.firstChild) c.removeChild(c.firstChild);
  c.removeAttribute("t");
  if (val == null || val === "") return;
  if (typeof val === "number") {
    var v = this.doc.createElementNS(this.ns, "v");
    v.textContent = String(val);
    c.appendChild(v);
  } else {
    c.setAttribute("t", "inlineStr");
    var is = this.doc.createElementNS(this.ns, "is"),
      t = this.doc.createElementNS(this.ns, "t");
    t.setAttributeNS(
      "http://www.w3.org/XML/1998/namespace",
      "xml:space",
      "preserve",
    );
    t.textContent = String(val);
    is.appendChild(t);
    c.appendChild(is);
  }
};
Sheet.prototype.merge = function (ref) {
  var mc = this.doc.getElementsByTagName("mergeCells")[0],
    m = this.doc.createElementNS(this.ns, "mergeCell");
  m.setAttribute("ref", ref);
  mc.appendChild(m);
  mc.setAttribute("count", String(mc.getElementsByTagName("mergeCell").length));
};
Sheet.prototype.xml = function () {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    new XMLSerializer().serializeToString(this.doc.documentElement)
  );
};
function splitBeer(b) {
  b = String(b || "").trim();
  var m = /^(.*?)\s+(\d{1,2})$/.exec(b);
  if (m) {
    var n = parseInt(m[2], 10);
    if (n >= 6 && n <= 18) return [m[1], n];
  }
  return [b, null];
}
function r2(x) {
  return x == null ? null : Math.round(x * 100) / 100;
}
function exportEd(e) {
  var E = D.ed[e],
    R = D.rt[e] || {},
    K = ["pivo", "krcma", "obsluha"],
    pids = byT(E.pubs || {}),
    mem = {};
  pids.forEach(function (p) {
    K.forEach(function (k) {
      Object.keys((R[p] || {})[k] || {}).forEach(function (m) {
        if (D.mem[m]) mem[m] = 1;
      });
    });
  });
  var ms = Object.keys(mem).sort(function (a, b) {
    return (
      (D.mem[a].t || 0) - (D.mem[b].t || 0) ||
      D.mem[a].name.localeCompare(D.mem[b].name, "sk")
    );
  });
  var S = {};
  pids.forEach(function (p) {
    var all = [],
      pv = [];
    K.forEach(function (k) {
      var v = vals((R[p] || {})[k]);
      all = all.concat(v);
      if (k === "pivo") pv = v;
    });
    S[p] = {
      pv: pv.length ? avgs(pv) : null,
      tot: all.length ? avgs(all) : null,
    };
  });
  var files = zipRead(b64u8(TPL)),
    tpl = new TextDecoder().decode(files["xl/worksheets/sheet1.xml"]),
    td = new TextDecoder(),
    te = new TextEncoder();
  var PR = 13,
    PM = 7,
    pc = Math.max(1, Math.ceil(pids.length / PR)),
    mc = Math.max(1, Math.ceil(ms.length / PM)),
    total = pc * mc,
    pages = [];
  var title =
      "TOUR de BEER " + E.year + (E.no ? " - " + E.no + ". ročník" : ""),
    mt = E.mt || (missWin(E) ? (D.pubs[missWin(E)] || {}).name : "");
  for (var a = 0; a < pc; a++)
    for (var b = 0; b < mc; b++) {
      var sh = new Sheet(tpl),
        n = pages.length + 1,
        first = a === 0 && b === 0;
      if (n > 1) {
        var sv = sh.doc.getElementsByTagName("sheetView")[0];
        if (sv) sv.removeAttribute("tabSelected");
      }
      sh.set(
        "C1",
        title + (total > 1 ? "  (strana " + n + "/" + total + ")" : ""),
      );
      sh.set("Y1", "dátum: " + (E.date || ""));
      var mm = ms.slice(b * PM, b * PM + PM);
      mm.forEach(function (m, j) {
        var c0 = 5 + 3 * j;
        if (j === 6) sh.merge("W3:Y3");
        sh.set(colL(c0) + "3", D.mem[m].name);
      });
      pids.slice(a * PR, a * PR + PR).forEach(function (p, i) {
        var row = 5 + i,
          P = D.pubs[p] || { name: "(zmazaná krčma)" },
          sp = splitBeer(((E.pubs || {})[p] || {}).beer);
        if (a > 0) sh.set("A" + row, a * PR + i + 1 + ".");
        sh.set("B" + row, P.name);
        sh.set("C" + row, sp[0]);
        sh.set("D" + row, sp[1]);
        mm.forEach(function (m, j) {
          K.forEach(function (k, x) {
            var g = ((R[p] || {})[k] || {})[m];
            sh.set(colL(5 + 3 * j + x) + row, typeof g === "number" ? g : null);
          });
        });
        if (first) {
          sh.set("Z" + row, r2(S[p].pv));
          sh.set("AA" + row, r2(S[p].tot));
        }
      });
      if (first) {
        sh.set("B20", mt);
        var rk = pids
          .filter(function (p) {
            return S[p].tot != null;
          })
          .sort(function (x, y) {
            return S[x].tot - S[y].tot;
          });
        rk.slice(0, 15).forEach(function (p, i) {
          sh.set(
            ["F", "J", "N"][Math.floor(i / 5)] + (20 + (i % 5)),
            (D.pubs[p] || {}).name,
          );
        });
        var bk = pids
          .filter(function (p) {
            return S[p].pv != null;
          })
          .sort(function (x, y) {
            return S[x].pv - S[y].pv;
          });
        bk.slice(0, 5).forEach(function (p, i) {
          sh.set("S" + (20 + i), splitBeer(((E.pubs || {})[p] || {}).beer)[0]);
        });
      }
      pages.push(sh);
    }
  var wb = td.decode(files["xl/workbook.xml"]),
    rels = td.decode(files["xl/_rels/workbook.xml.rels"]),
    ct = td.decode(files["[Content_Types].xml"]),
    shs = "",
    rl = "",
    ov = "";
  pages.forEach(function (sh, i) {
    var n = i + 1;
    shs +=
      '<sheet name="Strana ' +
      n +
      '" sheetId="' +
      n +
      '" r:id="rIdS' +
      n +
      '"/>';
    rl +=
      '<Relationship Id="rIdS' +
      n +
      '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' +
      n +
      '.xml"/>';
    ov +=
      '<Override PartName="/xl/worksheets/sheet' +
      n +
      '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
  });
  wb = wb.replace(/<sheets>.*<\/sheets>/, "<sheets>" + shs + "</sheets>");
  rels = rels
    .replace(/<Relationship [^>]*relationships\/worksheet"[^>]*\/>/, "")
    .replace("</Relationships>", rl + "</Relationships>");
  ct = ct.replace(
    /<Override PartName="\/xl\/worksheets\/sheet1.xml"[^>]*\/>/,
    ov,
  );
  var out = [
    ["[Content_Types].xml", te.encode(ct)],
    ["_rels/.rels", files["_rels/.rels"]],
    ["xl/workbook.xml", te.encode(wb)],
    ["xl/_rels/workbook.xml.rels", te.encode(rels)],
  ];
  pages.forEach(function (sh, i) {
    out.push(["xl/worksheets/sheet" + (i + 1) + ".xml", te.encode(sh.xml())]);
  });
  [
    "xl/styles.xml",
    "xl/sharedStrings.xml",
    "xl/theme/theme1.xml",
    "docProps/core.xml",
    "docProps/app.xml",
  ].forEach(function (nm) {
    out.push([nm, files[nm]]);
  });
  var blob = zipWrite(out),
    an = document.createElement("a");
  an.href = URL.createObjectURL(blob);
  an.download =
    "TourDeBeer_" + String(E.year).replace(/[^A-Za-z0-9]+/g, "_") + ".xlsx";
  document.body.appendChild(an);
  an.click();
  setTimeout(function () {
    an.remove();
    URL.revokeObjectURL(an.href);
  }, 3000);
}
var mapTitle = "";
function exportMapJpg() {
  var msg = document.getElementById("mapmsg");
  function say(t) {
    if (msg) msg.textContent = t;
  }
  if (!mapInst) {
    say("Mapa ešte nie je načítaná.");
    return;
  }
  var size = mapInst.getSize(),
    z = mapInst.getZoom(),
    c = mapInst.getCenter(),
    W = size.x,
    H = size.y,
    S = 2,
    z2 = Math.min(z + 1, 19),
    f = Math.pow(2, z2) * 256,
    k = S / Math.pow(2, z2 - z);
  function px(lat, lng) {
    var sn = Math.sin((lat * Math.PI) / 180);
    return [
      ((lng + 180) / 360) * f,
      (0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * f,
    ];
  }
  var cp = px(c.lat, c.lng),
    ox = cp[0] - (W * S) / 2 / k,
    oy = cp[1] - (H * S) / 2 / k,
    cv = document.createElement("canvas");
  cv.width = W * S;
  cv.height = H * S;
  var g = cv.getContext("2d");
  g.fillStyle = "#e9e4dc";
  g.fillRect(0, 0, cv.width, cv.height);
  var x0 = Math.floor(ox / 256),
    x1 = Math.floor((ox + (W * S) / k) / 256),
    y0 = Math.floor(oy / 256),
    y1 = Math.floor((oy + (H * S) / k) / 256),
    n = Math.pow(2, z2),
    jobs = [];
  for (var ty = y0; ty <= y1; ty++)
    for (var tx = x0; tx <= x1; tx++)
      (function (tx, ty) {
        if (ty < 0 || ty >= n) return;
        jobs.push(
          new Promise(function (res) {
            var im = new Image();
            im.crossOrigin = "anonymous";
            im.onload = function () {
              g.drawImage(
                im,
                (tx * 256 - ox) * k,
                (ty * 256 - oy) * k,
                256 * k,
                256 * k,
              );
              res(1);
            };
            im.onerror = function () {
              res(0);
            };
            im.src =
              "https://tile.openstreetmap.org/" +
              z2 +
              "/" +
              (((tx % n) + n) % n) +
              "/" +
              ty +
              ".png";
          }),
        );
      })(tx, ty);
  say("Pripravujem obrázok…");
  Promise.all(jobs)
    .then(function (r) {
      var pts = [];
      mapItemsCur.forEach(function (it) {
        if (it.lat == null) return;
        var q = px(it.lat, it.lng);
        pts.push({ x: (q[0] - ox) * k, y: (q[1] - oy) * k, it: it });
      });
      if (mapRouteCur && pts.length > 1) {
        g.save();
        g.setLineDash([8 * S, 8 * S]);
        g.strokeStyle = "#0e8f66";
        g.lineWidth = 3 * S;
        g.lineJoin = "round";
        g.beginPath();
        pts.forEach(function (q, i) {
          if (i) g.lineTo(q.x, q.y);
          else g.moveTo(q.x, q.y);
        });
        g.stroke();
        g.restore();
      }
      pts.forEach(function (q) {
        var it = q.it;
        g.beginPath();
        g.arc(q.x, q.y, (it.label === "★" ? 7.5 : 10) * S, 0, 7);
        g.fillStyle = it.closed
          ? "#6b7a73"
          : it.geo === "approx"
            ? "#ffffff"
            : "#2fbf8f";
        g.fill();
        g.lineWidth = 1.8 * S;
        g.strokeStyle = it.geo === "approx" ? "#0e8f66" : "#ffffff";
        if (it.geo === "approx") g.setLineDash([4 * S, 3 * S]);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = it.closed ? "#eef2ee" : "#000";
        g.font = "bold " + 11 * S + "px sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(String(it.label), q.x, q.y + S * 0.5);
      });
      g.fillStyle = "rgba(6,17,13,.82)";
      g.fillRect(0, 0, cv.width, 46 * S);
      g.fillStyle = "#eef6f1";
      g.font = "bold " + 18 * S + "px sans-serif";
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText("TourDeBeer  ·  " + mapTitle, 14 * S, 23 * S);
      g.font = 11 * S + "px sans-serif";
      g.textAlign = "right";
      g.textBaseline = "alphabetic";
      var at = "© OpenStreetMap",
        tw = g.measureText(at).width;
      g.fillStyle = "rgba(255,255,255,.8)";
      g.fillRect(
        cv.width - tw - 14 * S,
        cv.height - 20 * S,
        tw + 14 * S,
        20 * S,
      );
      g.fillStyle = "#333";
      g.fillText(at, cv.width - 6 * S, cv.height - 6 * S);
      cv.toBlob(
        function (b) {
          if (!b) {
            say("Export sa nepodaril.");
            return;
          }
          var a = document.createElement("a");
          a.href = URL.createObjectURL(b);
          a.download =
            "TourDeBeer_mapa_" +
            norm(mapTitle).replace(/[^a-z0-9]+/g, "_") +
            ".jpg";
          document.body.appendChild(a);
          a.click();
          setTimeout(function () {
            a.remove();
            URL.revokeObjectURL(a.href);
          }, 3000);
          say("Hotovo, obrázok je stiahnutý.");
        },
        "image/jpeg",
        0.92,
      );
    })
    .catch(function () {
      say("Export sa nepodaril.");
    });
}
function isLiq(it) {
  return it.liq != null
    ? !!it.liq
    : it.type === "l" || /\d\s*cl\b/i.test(it.name || "");
}
function op(x) {
  return x.i && D.items[x.i] ? D.items[x.i].price : x.price;
}
function on(x) {
  return x.i && D.items[x.i] ? D.items[x.i].name : x.name;
}
function sumTable(lists) {
  var rows = {},
    keys = [],
    credit = 0,
    cn = 0,
    n = 0,
    tot = 0;
  lists.forEach(function (ord) {
    Object.keys(ord || {}).forEach(function (k) {
      var x = ord[k],
        p = op(x);
      if (!x.i && p < 0) {
        credit += p;
        cn++;
        return;
      }
      var key = x.i && D.items[x.i] ? x.i : "n:" + on(x);
      if (!rows[key]) {
        rows[key] = { name: on(x), n: 0, s: 0 };
        keys.push(key);
      }
      rows[key].n++;
      rows[key].s += p;
    });
  });
  if (!keys.length && !cn) return "";
  var ord2 = byT(D.items);
  keys.sort(function (a, b) {
    var x = ord2.indexOf(a),
      y = ord2.indexOf(b);
    return (x < 0 ? 999 : x) - (y < 0 ? 999 : y);
  });
  var h =
    '<h2>Súhrn</h2><div class="card"><table class="sumt"><thead><tr><th>Nápoj</th><th>Počet</th><th>Cena</th></tr></thead><tbody>';
  keys.forEach(function (k) {
    var r = rows[k];
    n += r.n;
    tot += r.s;
    h +=
      "<tr><td>" +
      esc(r.name) +
      "</td><td>" +
      r.n +
      "×</td><td>" +
      eur(r.s) +
      "</td></tr>";
  });
  if (cn) {
    tot += credit;
    h +=
      "<tr><td>Odpočty</td><td>" +
      cn +
      "×</td><td>" +
      eur(credit) +
      "</td></tr>";
  }
  return (
    h +
    '<tr class="tt"><td>Spolu</td><td>' +
    n +
    "×</td><td>" +
    eur(tot) +
    "</td></tr></tbody></table></div>"
  );
}
var IC = {
  beer: '<svg viewBox="0 0 24 24"><path d="M6.5 9h8.5v10.5a1 1 0 0 1-1 1H7.5a1 1 0 0 1-1-1z"/><path d="M15 11h2.2a1.8 1.8 0 0 1 1.8 1.8v2.4a1.8 1.8 0 0 1-1.8 1.8H15"/><path d="M6 9a2.2 2.2 0 0 1 1.2-4A3.2 3.2 0 0 1 12 3.8 3 3 0 0 1 15.8 5.4 2.1 2.1 0 0 1 15 9"/><path d="M9.3 12.5v4.5M12.2 12.5v4.5"/></svg>',
  small:
    '<svg viewBox="0 0 24 24"><path d="M8 9h8l-.9 10.2a1.2 1.2 0 0 1-1.2 1.1h-3.8A1.2 1.2 0 0 1 8.9 19.2z"/><path d="M7.6 9.3a2.1 2.1 0 0 1 .6-3.6 2.4 2.4 0 0 1 3.3-1.6 2.6 2.6 0 0 1 4.2 1.1 2.1 2.1 0 0 1 .7 4.1"/><path d="M10.4 12.5v4.5M13.4 12.5v4.5"/></svg>',
  shot: '<svg viewBox="0 0 24 24"><path d="M7 5h10l-1.2 13.2a1.3 1.3 0 0 1-1.3 1.2h-5a1.3 1.3 0 0 1-1.3-1.2z"/><path d="M7.6 10.5h8.8"/></svg>',
  cola: '<svg viewBox="0 0 24 24"><path d="M10 3h4v3l1.8 2.4V19a1.6 1.6 0 0 1-1.6 1.6H9.8A1.6 1.6 0 0 1 8.2 19V8.4L10 6z"/><path d="M8.2 12h7.6"/></svg>',
  wine: '<svg viewBox="0 0 24 24"><path d="M7.5 3.5h9c.3 4-.9 7.2-4.5 7.8C8.4 10.7 7.2 7.5 7.5 3.5z"/><path d="M12 11.3V20M8.5 20.5h7"/></svg>',
  bottle:
    '<svg viewBox="0 0 24 24"><path d="M10.7 3h2.6v6.2l1.9 2.8v7a1.6 1.6 0 0 1-1.6 1.6h-3.2a1.6 1.6 0 0 1-1.6-1.6v-7l1.9-2.8z"/><path d="M8.8 14.5h6.4"/></svg>',
  can: '<svg viewBox="0 0 24 24"><path d="M8 6.5h8V19a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 19z"/><path d="M8 6.5c0-1 1.5-1.6 4-1.6s4 .6 4 1.6M8 10h8M8 16h8"/></svg>',
  fries:
    '<svg viewBox="0 0 24 24"><path d="M6.5 11h11l-1.3 9.2a1 1 0 0 1-1 .8H8.8a1 1 0 0 1-1-.8z"/><path d="M8.5 11V5.5M11 11V3.5M13.5 11V4.5M16 11V6.5"/></svg>',
  bowl: '<svg viewBox="0 0 24 24"><path d="M3.5 12.5h17c0 4.2-3.8 7.2-8.5 7.2s-8.5-3-8.5-7.2z"/><path d="M7.5 12.5c.2-2.4 2-4 4.5-4s4.3 1.6 4.5 4"/><path d="M11 15.8h2"/></svg>',
  gin: '<svg viewBox="0 0 24 24"><path d="M7.5 7.5h9l-1 12.5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1z"/><path d="M12 11l2 2-2 2-2-2z"/><circle cx="17" cy="6" r="2.3"/><path d="M13 7.5l2-5"/></svg>',
  cocktail:
    '<svg viewBox="0 0 24 24"><path d="M5 5h14l-7 8z"/><path d="M12 13v7M8.5 20.5h7"/><path d="M15.5 3.5l-2 3"/></svg>',
};
var ICN = [
  "beer",
  "small",
  "shot",
  "cola",
  "bottle",
  "gin",
  "cocktail",
  "wine",
  "can",
  "fries",
  "bowl",
];
function icoFor(it) {
  if (it.ic && IC[it.ic]) return IC[it.ic];
  var n = norm(it.name || "");
  if (/zemiak|hranol|fries|chips|hranolk/.test(n)) return IC.fries;
  if (/tatar|omack|dip\b|nakladan/.test(n)) return IC.bowl;
  if (/gin|mojito|spritz|aperol|hugo|koktejl|cocktail/.test(n)) return IC.gin;
  if (/nealko|mineral|voda|water/.test(n)) return IC.bottle;
  if (
    /kofola|cola|fanta|sprite|dzus|juice|tonic|limonad|malinov|ice tea/.test(n)
  )
    return IC.cola;
  if (isLiq(it)) return IC.shot;
  if (/0[,.]3|maly|mala|male|small/.test(n)) return IC.small;
  return IC.beer;
}
function archObj(kind, ord, nm, pid) {
  var ks = byT(ord);
  if (!ks.length) return null;
  var rows = {},
    keys = [],
    credit = 0,
    cc = 0,
    tot = 0;
  ks.forEach(function (k) {
    var x = ord[k],
      p = op(x);
    tot += p;
    if (!x.i && p < 0) {
      credit += p;
      cc++;
      return;
    }
    var key = x.i && D.items[x.i] ? x.i : "n:" + on(x);
    if (!rows[key]) {
      rows[key] = { n: on(x), c: 0, s: 0 };
      keys.push(key);
    }
    rows[key].c++;
    rows[key].s += p;
  });
  var lines = {};
  keys.forEach(function (k, i) {
    lines[i] = {
      n: rows[k].n,
      c: rows[k].c,
      s: Math.round(rows[k].s * 100) / 100,
    };
  });
  if (cc)
    lines[keys.length] = {
      n: "Odpočty",
      c: cc,
      s: Math.round(credit * 100) / 100,
    };
  var e = {
    k: kind,
    nm: nm || "",
    t0: ord[ks[0]].t || Date.now(),
    t1: Date.now(),
    lines: lines,
    tot: Math.round(tot * 100) / 100,
  };
  if (accountPlace(kind === "i")) e.place = accountPlace(kind === "i");
  if (kind === "g") e.p = pid;
  else e.o = DEV;
  return e;
}
function dkey(t) {
  var d = new Date(t);
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
function dlab(t) {
  var d = new Date(t);
  return d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear();
}
function splitChips() {
  var S = {};
  Object.keys(D.orders).forEach(function (p) {
    Object.keys(D.orders[p] || {}).forEach(function (k) {
      var x = D.orders[p][k];
      if (x.sp) {
        var q = (S[x.sp] = S[x.sp] || {
          a: x.sa || 0,
          share: -x.price,
          t: x.t,
        });
        q.n = (q.n || 0) + 1;
        var shx = -x.price;
        q.lo = q.lo == null ? shx : Math.min(q.lo, shx);
        q.hi = q.hi == null ? shx : Math.max(q.hi, shx);
      }
    });
  });
  var ks = Object.keys(S).sort(function (a, b) {
    return S[a].t - S[b].t;
  });
  if (!ks.length) return "";
  return (
    '<div class="chipsp">' +
    ks
      .map(function (k) {
        var q = S[k];
        return (
          '<span class="spc">Odpočet ' +
          eur(q.a) +
          " <small>(po " +
          eur(q.lo != null ? q.lo : q.share) +
          (q.hi > q.lo ? "–" + eur(q.hi) : "") +
          ')</small><button data-a="delsp" data-id="' +
          k +
          '" aria-label="Zrušiť odpočet">✕</button></span>'
        );
      })
      .join("") +
    "</div>"
  );
}
function beerOff(pid, name) {
  var P = D.pubs[pid];
  if (!P || !P.beers) return false;
  return Object.keys(P.beers).some(function (b) {
    return P.beers[b].off && norm(P.beers[b].name) === norm(name);
  });
}
function norm(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
function seedObj(pubs) {
  var o = {},
    have = {},
    cnt = {};
  Object.keys(pubs || {}).forEach(function (k) {
    have[norm(pubs[k].name)] = 1;
  });
  SEED.forEach(function (r, i) {
    if (have[norm(r[0])]) return;
    var bs = {};
    r[2].forEach(function (n, j) {
      bs["b" + (j + 1)] = { name: n, t: j };
    });
    var ap = areaPos(r[1], (cnt[r[1]] = (cnt[r[1]] || 0) + 1)),
      pb = { name: r[0], area: r[1], t: 1000 + i, beers: bs };
    if (ap) {
      pb.lat = ap[0];
      pb.lng = ap[1];
      pb.geo = "approx";
    }
    o["pubs/s" + (i < 9 ? "0" : "") + (i + 1)] = pb;
  });
  o["meta/seed1"] = true;
  return o;
}
function mergeObj(n, f, t) {
  var o = {};
  Object.keys(n.rt).forEach(function (e) {
    Object.keys(n.rt[e]).forEach(function (p) {
      Object.keys(n.rt[e][p]).forEach(function (k) {
        var r = n.rt[e][p][k];
        if (r && r[f] != null) {
          if (r[t] == null) o["rt/" + e + "/" + p + "/" + k + "/" + t] = r[f];
          o["rt/" + e + "/" + p + "/" + k + "/" + f] = null;
        }
      });
    });
  });
  Object.keys(n.ed).forEach(function (e) {
    var m = n.ed[e].miss;
    if (m && m[f] != null) {
      if (m[t] == null) o["ed/" + e + "/miss/" + t] = m[f];
      o["ed/" + e + "/miss/" + f] = null;
    }
  });
  Object.keys(n.cv || {}).forEach(function (c) {
    var r = n.cv[c];
    if (r && r[f] != null) {
      if (r[t] == null) o["cv/" + c + "/" + t] = r[f];
      o["cv/" + c + "/" + f] = null;
    }
  });
  Object.keys(n.ct || {}).forEach(function (c) {
    var r = n.ct[c];
    if (r && r[f] != null) {
      if (r[t] == null) o["ct/" + c + "/" + t] = r[f];
      o["ct/" + c + "/" + f] = null;
    }
  });
  if (n.cp && n.cp[f]) {
    o["cp/" + t] = true;
    o["cp/" + f] = null;
  }
  o["mem/" + f] = null;
  return o;
}
function missWin(E) {
  if (E.mw && D.pubs[E.mw]) return E.mw;
  var v = {};
  Object.keys(E.miss || {}).forEach(function (m) {
    var p = E.miss[m];
    if (D.mem[m] && (E.pubs || {})[p]) v[p] = (v[p] || 0) + 1;
  });
  var k = Object.keys(v).sort(function (a, b) {
    return v[b] - v[a];
  });
  return k.length && (k.length < 2 || v[k[0]] > v[k[1]]) ? k[0] : "";
}
function vals(r) {
  return Object.keys(r || {})
    .filter(function (m) {
      return D.mem[m] && r[m] >= 1 && r[m] <= 5;
    })
    .map(function (m) {
      return r[m];
    });
}
function avgs(a) {
  return a.length
    ? a.reduce(function (x, y) {
        return x + y;
      }, 0) / a.length
    : 0;
}
function f1(n) {
  return n.toFixed(1).replace(".", ",");
}
function who() {
  return DEV;
}
function hpin(x) {
  var h = 5381;
  x = String(x) + "tdb";
  for (var i = 0; i < x.length; i++) h = ((h << 5) + h + x.charCodeAt(i)) | 0;
  return String(h);
}
function isAdmin() {
  return !!D.meta.apin && LS.g("adm") === D.meta.apin;
}
function nextNo() {
  var m = 0;
  Object.keys(D.ed).forEach(function (k) {
    m = Math.max(m, parseInt(D.ed[k].no) || 0);
  });
  return m + 1;
}
var umsg = "";
function unlockBlock() {
  var all = edsSorted(),
    lockedE = all.filter(function (e) {
      return D.ed[e].lock;
    }),
    openE = all.length - lockedE.length,
    cl = (D.cm || {}).lock,
    h = '<div class="ct" style="margin-top:18px">Zamykanie</div>';
  h +=
    '<div class="log">Ročníky: ' +
    lockedE.length +
    " z " +
    all.length +
    " zamknutých · Plechovky: " +
    (cl ? "zamknuté" : "odomknuté") +
    "</div>";
  h +=
    '<div class="row"><button data-a="lockeds"' +
    (openE ? "" : " disabled") +
    '>🔒 Zamknúť ročníky</button><button data-a="lockcans"' +
    (cl ? " disabled" : "") +
    ">🔒 Zamknúť plechovky</button></div>";
  if (lockedE.length || cl)
    h +=
      '<div class="log" style="margin-top:12px">Odomknutie: zadaj heslo admina a odomkne sa všetko naraz.</div><div class="add"><input id="upw" data-f="unlockpw" type="password" placeholder="Heslo admina" autocomplete="off"></div>';
  return (
    h +
    (umsg
      ? '<div class="log' +
        (/Nesprávne/.test(umsg) ? " danger" : "") +
        '">' +
        esc(umsg) +
        "</div>"
      : "")
  );
}
function adminCard() {
  var h = '<div class="card"><div class="ct">Admin</div>';
  if (isAdmin())
    h +=
      '<div class="log">Si prihlásený ako admin. Zamykať a odomykať môžeš nižšie v časti Zamykanie.</div><div class="row"><button data-a="adminoff">Odhlásiť admina</button></div>' +
      unlockBlock();
  else if (!D.meta.apin)
    h +=
      '<div class="log">Nastav si admin PIN (aspoň 4 znaky). Kto ho nastaví ako prvý, je admin.</div><div class="add"><input id="apn" data-enter type="password" placeholder="Nový admin PIN" autocomplete="off"><button class="pri" data-a="setpin">Nastaviť</button></div>';
  else
    h +=
      '<div class="log">Odomkni admin režim svojím PIN-om.</div><div class="add"><input id="apn" data-enter type="password" placeholder="Admin PIN" autocomplete="off"><button class="pri" data-a="admin">Odomknúť</button></div>';
  return (
    h +
    (amsg ? '<div class="log danger">' + esc(amsg) + "</div>" : "") +
    "</div>"
  );
}
function edsSorted() {
  return Object.keys(D.ed).sort(function (a, b) {
    return (
      (parseInt(D.ed[b].year) || 0) - (parseInt(D.ed[a].year) || 0) ||
      (D.ed[b].t || 0) - (D.ed[a].t || 0)
    );
  });
}
function curE() {
  if (!D.ed[eid]) {
    var k = edsSorted();
    eid = k.length ? k[0] : "";
  }
  return eid;
}
function pubsAlpha(ids) {
  return ids.sort(function (a, b) {
    var x = D.pubs[a],
      y = D.pubs[b];
    return (
      (x.closed ? 1 : 0) - (y.closed ? 1 : 0) ||
      x.name.localeCompare(y.name, "sk")
    );
  });
}
function pubsSorted(ids) {
  return ids.sort(function (a, b) {
    var x = D.pubs[a],
      y = D.pubs[b];
    return ((x.area || "") + "|" + x.name).localeCompare(
      (y.area || "") + "|" + y.name,
      "sk",
    );
  });
}
var KIND = [
  ["pivo", "Pivo"],
  ["krcma", "Krčma"],
  ["obsluha", "Obsluha"],
];
let stopIndex = demo ? 2 : 0,
  canIndex = demo ? 2 : 0;
function tourHead() {
  const years = edsSorted();
  const current =
    tsub === "map"
      ? mapsc || curE()
      : tsub === "stat"
        ? stsc || curE()
        : curE();
  const year =
    tsub === "cans"
      ? '<button class="round" data-a="canset" aria-label="Nastavenia plechoviek">' +
        ic("settings-2") +
        "</button>"
      : `<select id="year" class="year" aria-label="Ročník">
 ${years.map((id) => `<option value="${id}" ${id === current && !newEd ? "selected" : ""}>${esc(D.ed[id].year)}</option>`).join("")}
 ${tsub === "rate" ? `<option value="new" ${newEd ? "selected" : ""}>+ Nový ročník</option>` : `<option value="all" ${current === "all" ? "selected" : ""}>Všetky</option>`}</select>`;
  return `<header class="h"><h1 class="brand">Tour<span class="g">De</span>Beer</h1>${year}</header><div class="tabs">${[
    ["rate", "Hodnotenie"],
    ["stat", "Štatistika"],
    ["map", "Mapa"],
    ["cans", "Plechovky"],
  ]
    .map(
      ([key, title]) =>
        `<button data-a="seg" data-k="tsub" data-v="${key}" class="${tsub === key ? "sel" : ""}">${title}</button>`,
    )
    .join("")}</div>`;
}
function gradeRow(action, attrs, k, label, own, disabled, scores) {
  const icons = {
    pivo: "beer",
    krcma: "store",
    obsluha: "bell-ring",
    chut: "beer",
    dizajn: "palette",
  };
  return `<div class="grade">${ic(icons[k], 18)}<div>${label}${scores.length ? `<small class="ar">Ø ${f1(avgs(scores))}</small>` : ""}</div><div class="end"></div>${[1, 2, 3, 4, 5].map((i) => `<button class="num n${i} ${i === own ? "sel" : ""}" ${attrs} data-a="${action}" data-k="${k}" data-v="${i}" aria-label="${label} · ${i} · ${GL[i]}" aria-pressed="${own === i}" ${disabled ? "disabled" : ""}>${i}</button>`).join("")}</div>`;
}
function gradesHead(locked) {
  return `<div class="h2 gradehead">${locked ? "Uzavreté hodnotenie" : "Moje hodnotenie"}<span class="sub">1 = najlepšie · 5 = najhoršie</span></div><div class="card gradecard">`;
}
function stepper(i, n, cans = false) {
  return `<div class="next"><button class="btn" aria-label="Späť" data-a="prev" ${i ? "" : "disabled"}>${ic("arrow-left", 21)}</button><button class="cta" data-a="forward">${i + 1 === n ? "Výsledky" : cans ? "Ďalšia plechovka" : "Ďalšia zastávka"} ${ic("arrow-right")}</button></div>`;
}
function pubRate(e, pid, picked) {
  const P = D.pubs[pid] || { name: "Zmazaná krčma" },
    E = D.ed[e],
    cur = E.pubs[pid].beer || "",
    R = D.rt[e]?.[pid] || {},
    lk = E.lock,
    w = who();
  const beers = byT(P.beers)
    .filter((k) => !P.beers[k].off)
    .map((k) => P.beers[k].name);
  if (cur && !beers.includes(cur)) beers.push(cur);
  const fav = E.miss?.[w] === pid;
  const oth = keys(D.mem).filter(
    (m) => m !== w && KIND.some(([k]) => R[k]?.[m]),
  );
  let h = `<section class="swipePage">
 <div class="infohero"><label class="bad">Zastávka ${stopIndex + 1} z ${picked.length} ${ic("chevron-down", 14)}<select class="overlayselect" aria-label="Prejsť na zastávku" id="stopSelect">${picked.map((p, i) => `<option value="${i}" ${i === stopIndex ? "selected" : ""}>${i + 1}. ${esc(D.pubs[p]?.name || "–")}</option>`).join("")}</select></label>
 <button class="round fav ${fav ? "chosen" : ""}" aria-label="Môj tip na Miss krčmy" aria-pressed="${fav}" title="Miss krčmy" data-a="favorite" ${lk || !D.mem[w] ? "disabled" : ""}>${ic("heart")}</button>
 <h2>${esc(P.name)}</h2><div class="flex sub">${ic("map-pin", 16)}${esc(P.area || "Bez oblasti")}</div></div>
 <label class="beerchoice card">${pic(0, 47)}<span class="clip"><span class="sub">Čapované pivo</span><span class="name clip">${esc(cur || "Vybrať pivo")}</span></span><span class="end dim">${ic("chevron-down")}</span><select class="overlayselect" aria-label="Čapované pivo" data-sel="beer" data-e="${e}" data-id="${pid}" ${lk ? "disabled" : ""}><option value="">Vybrať pivo</option>${beers.map((n) => `<option ${n === cur ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
 ${gradesHead(lk)}${KIND.map(([k, label]) => gradeRow("rate", `data-e="${e}" data-id="${pid}"`, k, label, Math.round(R[k]?.[w]), lk || !D.mem[w], vals(R[k] || {}))).join("")}</div>
 <button class="crew flex wide" data-a="oth" data-id="${pid}"><span class="flex">${oth
   .slice(0, 3)
   .map((m, i) => av(D.mem[m].name, i + 1))
   .join(
     "",
   )}</span>Hodnotenia partie (${oth.length})<span class="end dim">${ic(openO[pid] ? "chevron-down" : "chevron-right", 17)}</span></button>`;
  if (openO[pid])
    h += `<div class="card"><div class="log">${oth.length ? "Pivo · Krčma · Obsluha" : "Zatiaľ nikto ďalší nehodnotil."}</div>${oth.map((m) => `<div class="li">${esc(D.mem[m].name)}<b>${KIND.map(([k]) => esc(R[k]?.[m] || "–")).join(" · ")}</b></div>`).join("")}</div>`;
  return h + stepper(stopIndex, picked.length) + "</section>";
}
function canPage(k, rt, I) {
  const sl = "s" + k,
    ans = D.ca[sl],
    gs = D.ct[sl]?.[rt] || "",
    rev = I.lk && ans && D.cans[ans];
  return `<section class="swipePage"><label class="canhero">${pic(7, 166)}<span class="sub">Slepá degustácia</span><h2>Plechovka ${k} z ${I.n}</h2><span class="dots">${Array.from({ length: I.n }, (_, i) => `<span class="${k === i + 1 ? "now" : D.cv["s" + (i + 1)]?.[rt] ? "on" : ""}"></span>`).join("")}</span><select class="overlayselect" id="canSelect" aria-label="Vybrať plechovku">${Array.from({ length: I.n }, (_, i) => `<option value="${i}" ${i + 1 === k ? "selected" : ""}>Plechovka ${i + 1}</option>`).join("")}</select></label>
 ${gradesHead(I.lk)}${["chut", "dizajn"].map((key, i) => gradeRow("crate", `data-id="${sl}"`, key, i ? "Dizajn" : "Chuť", Math.round(D.cv[sl]?.[rt]?.[key]), I.lk || !rt, cVals(sl, key))).join("")}</div>
 <div class="h2">Môj tip</div><div class="card guess flex">${ic("circle-help")}<select data-f="ctip" aria-label="Môj tip" data-s="${sl}" ${!rt || I.lk ? "disabled" : ""}>${cOpts(gs)}</select></div>
 ${rev ? `<div class="log">${gs === ans ? "Správne!" : "Správna odpoveď"} ${esc(cName(ans))}</div>` : ""}
 ${I.adm && !I.lk ? `<label class="thin">Správna odpoveď<select data-f="cansw" data-s="${sl}">${cOpts(ans || "")}</select></label>` : ""}
 ${stepper(k - 1, I.n, true)}</section>`;
}
function ranking(E, pl, bl) {
  const winner = missWin(E),
    mt = E.mt || D.pubs[winner]?.name;
  const votes = Object.values(E.miss || {}),
    hits = votes.filter((p) => p === winner).length;
  const staff = pl
    .filter((o) => o.p.k.obsluha)
    .map((o) => ({ ...o, a: avgs(o.p.k.obsluha) }))
    .sort((a, b) => a.a - b.a);
  const list = rankBy === "pubs" ? pl : rankBy === "beers" ? bl : staff;
  return `<div class="hero winner"><div class="flex gold gap">${ic("crown", 19)}Miss krčmy</div><h2 class="clip">${esc(mt || "Bez víťaza")}</h2><div class="sub">${esc(D.pubs[winner]?.area || E.year)} ${hits ? " · " + hits + " z " + votes.length + " hlasov" : ""}</div>${pic(6, 138)}</div>
 <div class="h2">Rebríček<span class="sub">1 je najlepšia známka</span></div>
 ${seg(
   "rankBy",
   [
     ["pubs", "Krčmy"],
     ["beers", "Pivá"],
     ["staff", "Obsluha"],
   ],
   rankBy,
 )}
 <div class="card flush">${
   list
     .map((r, i) => {
       const detail =
         rankBy === "beers"
           ? esc(r.pub) + " · " + r.n + " hodnotení"
           : KIND.map(
               ([k, n]) => n + " " + (r.p.k[k] ? f1(avgs(r.p.k[k])) : "–"),
             ).join(" · ");
       return `<details><summary class="rank"><span class="place p${i + 1}">${i + 1}</span><span class="name clip ${r.off ? "dim" : ""}">${esc(r.name)}</span><span class="smallbar end"><div style="width:${(5 - r.a) * 25}%;background:hsl(${155 - (r.a - 1) * 38} 66% 63%)"></div></span><span class="price">${f1(r.a)}</span></summary><div class="inset sub">${detail}</div></details>`;
     })
     .join("") || '<div class="inset sub">Zatiaľ bez hodnotení.</div>'
 }</div><div class="log">${E.no ? esc(E.no) + ". ročník · " : ""}${esc(E.year)} ${esc(E.date || "")}</div>`;
}
function selectStop(i, pan = false) {
  stopIndex = Math.max(0, Math.min(i, byT(D.ed[curE()]?.pubs).length - 1));
  render();
  const p = mapItemsCur[stopIndex];
  if (pan && mapInst && p?.lat != null) mapInst.panTo([p.lat, p.lng]);
}
function mapDetails(cur) {
  if (cur === "all" || !mapItemsCur.length) return "";
  stopIndex = Math.min(stopIndex, mapItemsCur.length - 1);
  const p = mapItemsCur[stopIndex];
  const address =
    p.geo !== "approx" && p.lat != null
      ? p.lat + "," + p.lng
      : p.name + " " + (p.area || "") + " Slovensko";
  return `<div class="card mapcard"><div class="flex gap"><div class="thumb"></div><div class="clip"><div class="sub g">Zastávka ${stopIndex + 1} z ${mapItemsCur.length}</div><h2 class="clip">${esc(p.name)}</h2><div class="sub clip">${esc([p.area, D.ed[cur].pubs[p.id].beer].filter(Boolean).join(" · "))}</div></div><div class="flex end"><button data-a="mapPrev" class="round" aria-label="Predošlá zastávka" ${stopIndex ? "" : "disabled"}>${ic("chevron-left", 18)}</button><button data-a="mapNext" class="round" aria-label="Ďalšia zastávka" ${stopIndex + 1 < mapItemsCur.length ? "" : "disabled"}>${ic("chevron-right", 18)}</button></div></div><div class="actions"><a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener noreferrer">${ic("navigation", 17)}Navigovať</a><button class="cta" data-a="toRate">${ic("star", 18)}Ohodnotiť</button></div></div>`;
}
function changePage(delta) {
  if (tsub === "cans") {
    if (canIndex + delta >= D.cm.n) csub = "tot";
    else canIndex = Math.max(0, canIndex + delta);
  } else {
    if (stopIndex + delta >= keys(D.ed[curE()]?.pubs).length) {
      stsc = curE();
      tsub = "stat";
    } else stopIndex = Math.max(0, stopIndex + delta);
  }
  render();
  window.scrollTo(0, 0);
}
let gesture = null;
document.addEventListener(
  "touchstart",
  (ev) => {
    gesture =
      ev.touches.length === 1 &&
      ev.target.closest(".swipePage") &&
      !ev.target.closest("input,select")
        ? ev.touches[0]
        : null;
  },
  { passive: true },
);
document.addEventListener("touchend", (ev) => {
  if (!gesture) return;
  const dx = ev.changedTouches[0].clientX - gesture.clientX,
    dy = ev.changedTouches[0].clientY - gesture.clientY;
  gesture = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2)
    changePage(dx < 0 ? 1 : -1);
});

function nameCard() {
  var ml = Object.keys(D.mem)
    .filter(function (m) {
      return !D.mem[m].hidden && !D.mem[m].inactive;
    })
    .sort(function (a, b) {
      return D.mem[a].name.localeCompare(D.mem[b].name, "sk");
    });
  return (
    '<div class="card"><div class="ct">Tvoje meno</div>' +
    (ml.length
      ? '<div class="cme"><select id="mnsel" aria-label="Vyber meno zo zoznamu"><option value="">vyber meno zo zoznamu</option>' +
        ml
          .map(function (m) {
            return (
              '<option value="' + m + '">' + esc(D.mem[m].name) + "</option>"
            );
          })
          .join("") +
        '</select><button class="pri" data-a="claimsel">Potvrdiť</button></div><div class="log" style="margin:10px 0 6px">alebo napíš nové meno</div>'
      : "") +
    '<div class="add"><input id="mn" data-enter placeholder="Napr. Roman" maxlength="30"><button class="pri" data-a="savename">Uložiť</button></div><div class="log' +
    (msg === "name" ? " danger" : "") +
    '">Meno uvidia ostatní pri hodnoteniach. Najprv ho vyplň.</div></div>'
  );
}
function statView() {
  var all = edsSorted(),
    cur = D.ed[stsc] ? stsc : curE(),
    sel = cur ? [cur] : [];
  let h = "",
    isAll = stsc === "all";
  if (isAll && all.length) return h + allView();
  if (!all.length)
    return h + '<div class="card empty">Zatiaľ žiadne ročníky.</div>';
  var P = {},
    B = {},
    M = {};
  sel.forEach(function (e) {
    var E = D.ed[e],
      R = D.rt[e] || {};
    var mwp = missWin(E);
    if (mwp) M[mwp] = (M[mwp] || 0) + 1;
    Object.keys(R).forEach(function (pid) {
      var pb = D.pubs[pid];
      if (!pb) return;
      var bn = (((E.pubs || {})[pid] || {}).beer || "").trim();
      KIND.forEach(function (k) {
        var v = vals((R[pid] || {})[k[0]]);
        if (!v.length) return;
        var p = (P[pid] = P[pid] || {
            name: pb.name,
            k: {},
            closed: !!pb.closed,
          }),
          c = (p.k[k[0]] = p.k[k[0]] || []);
        v.forEach(function (x) {
          c.push(x);
        });
        if (k[0] === "pivo" && bn) {
          var bk = norm(bn) + "|" + pid,
            b = (B[bk] = B[bk] || {
              name: bn,
              pub: pb.name,
              v: [],
              off: beerOff(pid, bn),
            });
          v.forEach(function (x) {
            b.v.push(x);
          });
        }
      });
    });
  });
  var pl = Object.keys(P)
    .map(function (id) {
      var p = P[id];
      return {
        name: p.name,
        off: p.closed,
        p: p,
        a: avgs(
          Object.keys(p.k).map(function (k) {
            return avgs(p.k[k]);
          }),
        ),
      };
    })
    .sort(function (a, b) {
      return a.a - b.a;
    });
  var bl = Object.keys(B)
    .map(function (k) {
      return {
        name: B[k].name,
        off: B[k].off,
        pub: B[k].pub,
        a: avgs(B[k].v),
        n: B[k].v.length,
      };
    })
    .sort(function (a, b) {
      return a.a - b.a;
    });
  h += `<button type="button" class="link back-stats" data-a="sc" data-id="all">${ic("arrow-left", 16)}Všetky ročníky</button>`;
  if (D.ed[cur].ph) h += photoCard(D.ed[cur], cur, true);
  h += ranking(D.ed[cur], pl, bl);
  h +=
    '<div class="row"><button data-a="exportx" data-e="' +
    cur +
    '">Export do Excelu</button></div>' +
    (xMsg ? '<div class="log danger">' + esc(xMsg) + "</div>" : "");
  return h;
}
function allView() {
  var C = {},
    P = {},
    B = {};
  Object.keys(D.ed).forEach(function (e) {
    var E = D.ed[e],
      R = D.rt[e] || {};
    Object.keys(E.pubs || {}).forEach(function (pid) {
      var pb = D.pubs[pid];
      if (!pb) return;
      C[pid] = (C[pid] || 0) + 1;
      var bn = ((E.pubs[pid] || {}).beer || "").trim();
      if (bn) {
        var bk = norm(bn),
          b = (B[bk] = B[bk] || { name: bn, pubs: {}, n: 0, v: [], off: true });
        b.pubs[pb.name] = 1;
        if (!beerOff(pid, bn)) b.off = false;
        b.n++;
        vals((R[pid] || {}).pivo).forEach(function (x) {
          b.v.push(x);
        });
      }
    });
    Object.keys(R).forEach(function (pid) {
      if (!D.pubs[pid]) return;
      var p = (P[pid] = P[pid] || {});
      KIND.forEach(function (k) {
        var v = vals((R[pid] || {})[k[0]]);
        if (v.length) p[k[0]] = (p[k[0]] || []).concat(v);
      });
    });
  });
  var pl = Object.keys(C).map(function (id) {
    var p = P[id] || {},
      ks = Object.keys(p);
    return {
      name: D.pubs[id].name,
      sub: D.pubs[id].area || "",
      off: D.pubs[id].closed,
      n: C[id],
      a: ks.length
        ? avgs(
            ks.map(function (k) {
              return avgs(p[k]);
            }),
          )
        : null,
    };
  });
  var bl = Object.keys(B).map(function (k) {
    var b = B[k];
    var ps = Object.keys(b.pubs);
    return {
      name: b.name,
      sub: ps.length > 2 ? ps.length + " krčiem" : ps.join(" · "),
      off: b.off,
      n: b.n,
      a: b.v.length ? avgs(b.v) : null,
    };
  });
  function srt(a, b) {
    if (a.a == null && b.a == null) return b.n - a.n;
    if (a.a == null) return 1;
    if (b.a == null) return -1;
    return a.a - b.a || b.n - a.n;
  }
  function tb(t, arr, h1) {
    return (
      '<div class="p"><div class="gh"><span class="nm">' +
      t +
      '</span></div><div style="overflow-x:auto;padding:0 14px 12px">' +
      (arr.length
        ? '<table class="tb"><tr><th>' +
          h1 +
          "</th><th>Účasti</th><th>Ø</th></tr>" +
          arr
            .sort(srt)
            .map(function (x) {
              return (
                "<tr><td>" +
                (x.off
                  ? '<span class="dim">' + esc(x.name) + "</span>"
                  : esc(x.name)) +
                (x.sub ? "<small>" + esc(x.sub) + "</small>" : "") +
                "</td><td>" +
                x.n +
                "×</td><td>" +
                (x.a == null ? "–" : "<b>" + f1(x.a) + "</b>") +
                "</td></tr>"
              );
            })
            .join("") +
          "</table>"
        : '<div class="log">Zatiaľ nič.</div>') +
      "</div></div>"
    );
  }
  const years = edsSorted();
  const labels = years.map((e) => {
    const ed = D.ed[e];
    return `<button data-a="sc" data-id="${e}" class="past-tour${ed.ph ? " has-photo" : ""}">
      ${ed.ph ? `<img data-preview="${e}" alt="" />` : ""}<span>${esc(ed.year)}</span></button>`;
  });
  const overview = `<section class="archive-overview">
    <div><b>${years.length}</b>Ročníkov</div><div><b>${pl.length}</b>Krčiem</div><div><b>${bl.length}</b>Pív</div>
  </section>
  <div class="h2">Ročníky<span class="sub">Vyber ročník</span></div>
  <div class="chips editions">${labels.join("")}</div>`;
  if (pagerNames.join() !== "Krčmy,Pivá") pagerIdx = 0;
  pagerNames = ["Krčmy", "Pivá"];
  pagerIdx = Math.max(0, Math.min(pagerIdx, 1));
  return (
    overview +
    '<div class="h2">Celkové poradie<span class="sub">1 je najlepšia známka</span></div>' +
    '<div class="pgr"><button data-a="pgprev" aria-label="Predošlá tabuľka">‹</button><span id="pgind">' +
    (pagerIdx + 1) +
    " / 2 · " +
    pagerNames[pagerIdx] +
    '</span><button data-a="pgnext" aria-label="Ďalšia tabuľka">›</button></div><div id="pager" class="pager">' +
    tb("Krčmy", pl, "Krčma") +
    tb("Pivá", bl, "Pivo") +
    "</div>"
  );
}
function voteCard(E, e) {
  var adm = isAdmin();
  if (!E.vo) return "";
  var V = {},
    voters = 0;
  Object.keys(E.vote || {}).forEach(function (m) {
    if (!D.mem[m]) return;
    var ps = Object.keys(E.vote[m] || {});
    if (ps.length) voters++;
    ps.forEach(function (p) {
      V[p] = (V[p] || 0) + 1;
    });
  });
  var my = (E.vote || {})[who()] || {},
    ids = Object.keys(D.pubs)
      .filter(function (id) {
        return !D.pubs[id].closed;
      })
      .sort(function (a, b) {
        return (
          (V[b] || 0) - (V[a] || 0) ||
          D.pubs[a].name.localeCompare(D.pubs[b].name, "sk")
        );
      });
  var nmax = E.n || 12,
    mine = Object.keys(my).length,
    tot = 0;
  Object.keys(V).forEach(function (p) {
    tot += V[p];
  });
  var h =
    '<div class="card"><div class="ct">Hlasovanie o krčmách<span>hlasovalo ' +
    voters +
    '</span></div><div class="log">Vybraté ' +
    mine +
    " / " +
    nmax +
    ". Hlasovať môžeš najviac za " +
    nmax +
    " krčiem, koľko ich bude v ročníku.</div>";
  ids.forEach(function (id) {
    var P = D.pubs[id];
    h +=
      '<div class="li"><label class="chk" style="flex:1;margin:0"><input type="checkbox" data-f="vote" data-e="' +
      e +
      '" data-id="' +
      id +
      '"' +
      (my[id] ? " checked" : "") +
      (E.lock || (!my[id] && mine >= nmax) ? " disabled" : "") +
      "><span>" +
      esc(P.name) +
      (P.area ? '<small class="ar">' + esc(P.area) + "</small>" : "") +
      "</span></label><b>" +
      (V[id] || 0) +
      "</b></div>";
  });
  if (adm)
    h +=
      '<div class="row"><button class="pri" data-a="votecfm" data-e="' +
      e +
      '"' +
      (tot ? "" : " disabled") +
      ">" +
      (armed === "vc" + e
        ? "Naozaj? Do ročníka pôjde top " + nmax
        : "Potvrdiť hlasovanie") +
      "</button></div>";
  return h + "</div>";
}
var CANDB = [
  [
    "Zlatý Bažant 10° svetlé výčapné",
    "Zlatý Bažant",
    "Heineken Slovensko",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Zlatý Bažant 12° svetlý ležiak",
    "Zlatý Bažant",
    "Heineken Slovensko",
    "Svetlý ležiak",
    "12°",
    "4,7",
    "500",
    "Slovensko",
  ],
  [
    "Zlatý Bažant ´73",
    "Zlatý Bažant",
    "Heineken Slovensko",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Zlatý Bažant tmavé výčapné",
    "Zlatý Bažant",
    "Heineken Slovensko",
    "Tmavé výčapné",
    "",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Corgoň 10° svetlé výčapné",
    "Corgoň",
    "Heineken Slovensko",
    "Svetlé výčapné",
    "10°",
    "3,8",
    "550",
    "Slovensko",
  ],
  [
    "Corgoň 12° svetlý ležiak",
    "Corgoň",
    "Heineken Slovensko",
    "Svetlý ležiak",
    "12°",
    "",
    "550",
    "Slovensko",
  ],
  [
    "Šariš Iskrivá 10°",
    "Šariš",
    "Plzeňský Prazdroj Slovensko",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Šariš Žiarivá 12°",
    "Šariš",
    "Plzeňský Prazdroj Slovensko",
    "Svetlý ležiak",
    "12°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Šariš tmavý ležiak",
    "Šariš",
    "Plzeňský Prazdroj Slovensko",
    "Tmavý ležiak",
    "",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Urpiner Classic 10°",
    "Urpiner",
    "Banskobystrický pivovar",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Urpiner Premium 12°",
    "Urpiner",
    "Banskobystrický pivovar",
    "Svetlý ležiak",
    "12°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Urpiner IPL 13°",
    "Urpiner",
    "Banskobystrický pivovar",
    "India Pale Lager",
    "13°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Urpiner špeciálny ležiak 14°",
    "Urpiner",
    "Banskobystrický pivovar",
    "Špeciálny svetlý ležiak",
    "14°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Urpiner Exclusive 16°",
    "Urpiner",
    "Banskobystrický pivovar",
    "Špeciálny svetlý ležiak",
    "16°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Urpiner Dark 11°",
    "Urpiner",
    "Banskobystrický pivovar",
    "Tmavý ležiak",
    "11°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Steiger 10° svetlé výčapné",
    "Steiger",
    "Pivovar Steiger",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Steiger 12° svetlý ležiak",
    "Steiger",
    "Pivovar Steiger",
    "Svetlý ležiak",
    "12°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Bradáč Slobodné pivo",
    "Bradáč",
    "Pivovar Bradáč",
    "Svetlé pivo",
    "",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Urpín 93 11°",
    "Urpín",
    "Pivovar Urpín",
    "Svetlé výčapné/ležiak",
    "11°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Kelt 10° svetlé výčapné",
    "Kelt",
    "Heineken Slovensko",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Smädný Mních konzumné svetlé",
    "Smädný Mních",
    "Plzeňský Prazdroj Slovensko",
    "Svetlé konzumné",
    "",
    "",
    "550",
    "Slovensko",
  ],
  [
    "Rastinger konzumné svetlé",
    "Rastinger",
    "Rastinger",
    "Svetlé konzumné",
    "",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Rastinger špeciálny ležiak",
    "Rastinger",
    "Rastinger",
    "Špeciálny ležiak",
    "",
    "",
    "500",
    "Slovensko",
  ],
  [
    "Krušovice Královský originál 10°",
    "Krušovice",
    "Heineken ČR",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Česko",
  ],
  [
    "Krušovice Královský ležák 12°",
    "Krušovice",
    "Heineken ČR",
    "Svetlý ležiak",
    "12°",
    "",
    "500",
    "Česko",
  ],
  [
    "Krušovice Bohém",
    "Krušovice",
    "Heineken ČR",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Česko",
  ],
  [
    "Kozel 10° svetlé",
    "Velkopopovický Kozel",
    "Plzeňský Prazdroj",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Česko",
  ],
  [
    "Kozel 11° svetlé",
    "Velkopopovický Kozel",
    "Plzeňský Prazdroj",
    "Svetlý ležiak",
    "11°",
    "",
    "500",
    "Česko",
  ],
  [
    "Kozel 12° svetlé",
    "Velkopopovický Kozel",
    "Plzeňský Prazdroj",
    "Svetlý ležiak",
    "12°",
    "",
    "500",
    "Česko",
  ],
  [
    "Budvar Výčepní svetlé",
    "Budvar",
    "Budějovický Budvar",
    "Svetlé výčapné",
    "",
    "",
    "500",
    "Česko",
  ],
  [
    "Budvar Original svetlý ležiak",
    "Budvar",
    "Budějovický Budvar",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Česko",
  ],
  [
    "Gambrinus Originál 10°",
    "Gambrinus",
    "Plzeňský Prazdroj",
    "Svetlé výčapné",
    "10°",
    "4,3",
    "500",
    "Česko",
  ],
  [
    "Gambrinus Plná 12°",
    "Gambrinus",
    "Plzeňský Prazdroj",
    "Svetlý ležiak",
    "12°",
    "",
    "500",
    "Česko",
  ],
  [
    "Radegast Rázná 10°",
    "Radegast",
    "Plzeňský Prazdroj",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Česko",
  ],
  [
    "Radegast Ryze hořká 12°",
    "Radegast",
    "Plzeňský Prazdroj",
    "Svetlý ležiak",
    "12°",
    "5,1",
    "500",
    "Česko",
  ],
  [
    "Radegast Ratar",
    "Radegast",
    "Plzeňský Prazdroj",
    "Svetlý ležiak",
    "",
    "4,3",
    "500",
    "Česko",
  ],
  [
    "Staropramen Smíchov",
    "Staropramen",
    "Pivovary Staropramen",
    "Svetlé výčapné",
    "",
    "4,0",
    "500",
    "Česko",
  ],
  [
    "Staropramen Jedenáctka 11°",
    "Staropramen",
    "Pivovary Staropramen",
    "Svetlý ležiak",
    "11°",
    "",
    "500",
    "Česko",
  ],
  [
    "Staropramen Premium",
    "Staropramen",
    "Pivovary Staropramen",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Česko",
  ],
  [
    "Starobrno 10°",
    "Starobrno",
    "Heineken ČR",
    "Svetlé výčapné",
    "10°",
    "",
    "500",
    "Česko",
  ],
  [
    "Pilsner Urquell",
    "Pilsner Urquell",
    "Plzeňský Prazdroj",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Česko",
  ],
  [
    "Svijanský Máz",
    "Svijany",
    "Pivovar Svijany",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Česko",
  ],
  [
    "Ostravar Černá Barbora",
    "Ostravar",
    "Pivovary Staropramen",
    "Tmavé pivo",
    "",
    "",
    "500",
    "Česko",
  ],
  [
    "Heineken svetlý ležiak",
    "Heineken",
    "Heineken",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Holandsko",
  ],
  [
    "Stella Artois",
    "Stella Artois",
    "AB InBev",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Belgicko",
  ],
  [
    "Tucher svetlé kvasinkové pšeničné",
    "Tucher",
    "Tucher Bräu",
    "Pšeničné pivo",
    "",
    "",
    "500",
    "Nemecko",
  ],
  [
    "Volfas Engelman IPA",
    "Volfas Engelman",
    "Volfas Engelman",
    "IPA",
    "",
    "",
    "568",
    "Litva",
  ],
  [
    "Volfas Engelman APA",
    "Volfas Engelman",
    "Volfas Engelman",
    "APA",
    "",
    "",
    "568",
    "Litva",
  ],
  [
    "Volfas Engelman Baltic Porter",
    "Volfas Engelman",
    "Volfas Engelman",
    "Baltic Porter",
    "",
    "",
    "568",
    "Litva",
  ],
  [
    "Harboe Premium Bear Xtra Strong",
    "Harboe",
    "Harboes Bryggeri",
    "Silné svetlé pivo",
    "",
    "",
    "500",
    "Dánsko",
  ],
  [
    "Harboe Premium Bear IPA",
    "Harboe",
    "Harboes Bryggeri",
    "IPA",
    "",
    "",
    "500",
    "Dánsko",
  ],
  [
    "Harboe Gold Premium Lager",
    "Harboe",
    "Harboes Bryggeri",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Dánsko",
  ],
  [
    "Pragus svetlý ležiak",
    "Pragus",
    "Pragus",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Česko",
  ],
  [
    "Unikát slovenský ležiak",
    "Unikát",
    "Unikát",
    "Svetlý ležiak",
    "",
    "",
    "500",
    "Slovensko",
  ],
  [
    "ARGUS Original Pils 10°",
    "Argus",
    "Lidl – privátna značka",
    "Svetlé výčapné",
    "10°",
    "4,8",
    "500",
    "Nemecko / značka Lidl",
  ],
  [
    "Budvar 10°",
    "Budvar",
    "Budějovický Budvar",
    "Svetlé výčapné",
    "10°",
    "5,0",
    "500",
    "Česko",
  ],
  [
    "Bruncvík svetlé pivo",
    "Bruncvík",
    "Kaufland – privátna značka",
    "Svetlé pivo",
    "",
    "3,9",
    "500",
    "Česko",
  ],
];
function canFrom(r, t) {
  var c = { name: r[0], t: t };
  if (r[6]) c.vol = String(r[6]);
  if (r[5]) c.abv = String(r[5]);
  return c;
}
function canInfo(c) {
  return [c.vol ? c.vol + " ml" : "", c.abv ? c.abv + " %" : ""]
    .filter(Boolean)
    .join(" · ");
}
function cansAlpha(ids) {
  return ids.sort(function (a, b) {
    return D.cans[a].name.localeCompare(D.cans[b].name, "sk");
  });
}
var csub = "rate",
  openC = null,
  crater = "",
  CK = [
    ["chut", "Chuť"],
    ["dizajn", "Dizajn plechovky"],
    ["tip", "Tip"],
  ];
function cRater() {
  return D.mem[DEV] && !D.mem[DEV].hidden ? DEV : "";
}
function exportCansList() {
  var ids = cansAlpha(Object.keys(D.cans));
  if (!ids.length) throw new Error("Zoznam plechoviek je prázdny.");
  var te = new TextEncoder(),
    xe = function (t) {
      return String(t == null ? "" : t)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    };
  var num = function (v) {
    var n = parseFloat(String(v == null ? "" : v).replace(",", "."));
    return isNaN(n) ? "" : n;
  };
  var rows = [["Názov", "Objem (ml)", "Alkohol (%)"]].concat(
    ids.map(function (i) {
      var c = D.cans[i];
      return [c.name, num(c.vol), num(c.abv)];
    }),
  );
  var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
    NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',
    RN = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  var sd = rows
    .map(function (r, ri) {
      return (
        '<row r="' +
        (ri + 1) +
        '">' +
        r
          .map(function (v, ci) {
            var ref = colL(ci + 1) + (ri + 1),
              st = ri === 0 ? 1 : 0;
            if (typeof v === "number")
              return '<c r="' + ref + '" s="' + st + '"><v>' + v + "</v></c>";
            return v === ""
              ? '<c r="' + ref + '" s="' + st + '"/>'
              : '<c r="' +
                  ref +
                  '" s="' +
                  st +
                  '" t="inlineStr"><is><t xml:space="preserve">' +
                  xe(v) +
                  "</t></is></c>";
          })
          .join("") +
        "</row>"
      );
    })
    .join("");
  var longest = ids.reduce(function (m, i) {
    return Math.max(m, D.cans[i].name.length);
  }, 8);
  var files = [
    [
      "[Content_Types].xml",
      te.encode(
        H +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      ),
    ],
    [
      "_rels/.rels",
      te.encode(
        H +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
          RN +
          '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      ),
    ],
    [
      "xl/workbook.xml",
      te.encode(
        H +
          "<workbook " +
          NS +
          ' xmlns:r="' +
          RN +
          '"><sheets><sheet name="Plechovky" sheetId="1" r:id="rId1"/></sheets></workbook>',
      ),
    ],
    [
      "xl/_rels/workbook.xml.rels",
      te.encode(
        H +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
          RN +
          '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' +
          RN +
          '/styles" Target="styles.xml"/></Relationships>',
      ),
    ],
    [
      "xl/styles.xml",
      te.encode(
        H +
          "<styleSheet " +
          NS +
          '><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
      ),
    ],
    [
      "xl/worksheets/sheet1.xml",
      te.encode(
        H +
          "<worksheet " +
          NS +
          '><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="' +
          Math.min(60, longest + 4) +
          '" customWidth="1"/><col min="2" max="3" width="14" customWidth="1"/></cols><sheetData>' +
          sd +
          '</sheetData><autoFilter ref="A1:C' +
          rows.length +
          '"/></worksheet>',
      ),
    ],
  ];
  var blob = zipWrite(files),
    an = document.createElement("a");
  an.href = URL.createObjectURL(blob);
  an.download = "TourDeBeer_plechovky_zoznam.xlsx";
  document.body.appendChild(an);
  an.click();
  setTimeout(function () {
    an.remove();
    URL.revokeObjectURL(an.href);
  }, 3000);
}
function cansSet() {
  var adm = isAdmin(),
    ids = cansAlpha(Object.keys(D.cans)),
    have = {};
  ids.forEach(function (i) {
    have[norm(D.cans[i].name)] = 1;
  });
  var miss = CANDB.filter(function (r) {
    return !have[norm(r[0])];
  }).length;
  var h =
    '<div class="card"><div class="ct">Pridať plechovku</div><div class="add"><input id="canq" list="candl" placeholder="Hľadaj alebo napíš názov" autocomplete="off"><button class="pri" data-a="canadd">Pridať</button></div><datalist id="candl">' +
    CANDB.map(function (r) {
      return '<option value="' + esc(r[0]) + '">';
    }).join("") +
    "</datalist>";
  h +=
    '</div><div class="card"><div class="ct">Plechovky<span>' +
    ids.length +
    "</span></div>";
  if (!ids.length)
    h +=
      '<div class="log">Zatiaľ žiadne. Vyber z databázy alebo napíš vlastný názov.</div>';
  else
    h +=
      '<div class="log">Ťukni na plechovku a doplň objem a alkohol. Zoradené sú podľa abecedy.' +
      (adm ? " Potiahni riadok doľava = zmazať." : "") +
      "</div>";
  ids.forEach(function (i) {
    var c = D.cans[i],
      op = openC === i;
    var inn =
      '<div class="cbox"><div class="crow"><button class="cnb" data-a="cano" data-id="' +
      i +
      '" aria-expanded="' +
      op +
      '"><b>' +
      esc(c.name) +
      '</b><span class="chv">' +
      (op ? "⌃" : "⌄") +
      "</span></button></div>";
    if (op)
      inn +=
        '<div class="cedit"><label class="cw">Názov<input data-f="cname" data-id="' +
        i +
        '" value="' +
        esc(c.name) +
        '"></label><label>Objem (ml)<input data-f="cvol" data-id="' +
        i +
        '" inputmode="numeric" value="' +
        esc(c.vol || "") +
        '" placeholder="500"></label><label>Alkohol (%)<input data-f="cabv" data-id="' +
        i +
        '" inputmode="decimal" value="' +
        esc(c.abv || "") +
        '" placeholder="4,7"></label></div>';
    inn += "</div>";
    h +=
      '<div class="sw">' +
      (adm
        ? '<button class="swa" data-a="swdel" data-t="can" data-id="' +
          i +
          '">Zmazať</button>'
        : "") +
      '<div class="swr">' +
      inn +
      "</div></div>";
  });
  h +=
    '<div class="row" style="margin-top:12px"><button data-a="exportcl"' +
    (ids.length ? "" : " disabled") +
    ">Export plechoviek do Excelu</button></div>" +
    (xMsg ? '<div class="log danger">' + esc(xMsg) + "</div>" : "");
  return h + "</div>";
}
function cVals(sl, k) {
  return Object.keys(D.cp || {})
    .filter(function (m) {
      return D.mem[m];
    })
    .map(function (m) {
      return (((D.cv || {})[sl] || {})[m] || {})[k];
    })
    .filter(function (v) {
      return v >= 1 && v <= 5;
    });
}
function cInfo() {
  var cm = D.cm || {},
    n = Math.min(30, Math.max(0, parseInt(cm.n, 10) || 0)),
    parts = Object.keys(D.cp || {})
      .filter(function (m) {
        return D.mem[m];
      })
      .sort(function (a, b) {
        return D.mem[a].name.localeCompare(D.mem[b].name, "sk");
      });
  return { cm: cm, lk: !!cm.lock, n: n, parts: parts, adm: isAdmin() };
}
function cName(id) {
  return D.cans[id] ? D.cans[id].name : "?";
}
function cOpts(sel) {
  return (
    '<option value="">— vyber plechovku —</option>' +
    cansAlpha(Object.keys(D.cans))
      .map(function (i) {
        return (
          '<option value="' +
          i +
          '"' +
          (i === sel ? " selected" : "") +
          ">" +
          esc(D.cans[i].name) +
          "</option>"
        );
      })
      .join("")
  );
}
function cPoints(I) {
  var res = {},
    total = 0;
  for (var k = 1; k <= I.n; k++)
    if ((D.ca || {})["s" + k] && D.cans[D.ca["s" + k]]) total++;
  I.parts.forEach(function (m) {
    var p = 0;
    for (var k = 1; k <= I.n; k++) {
      var sl = "s" + k,
        ans = (D.ca || {})[sl];
      if (ans && D.cans[ans] && ((D.ct || {})[sl] || {})[m] === ans) p++;
    }
    res[m] = p;
  });
  return { res: res, total: total };
}
function cansRate(I) {
  var cm = I.cm,
    lk = I.lk,
    n = I.n,
    parts = I.parts,
    rt = cRater(),
    h = "";
  if (!cm.ok && !lk)
    h +=
      '<div class="card"><div class="ct">Plechovky</div><div class="rt"><span class="rl">Počet plechoviek</span><input class="nn" inputmode="numeric" data-f="cmn" value="' +
      (n || "") +
      '" placeholder="napr. 5" aria-label="Počet plechoviek"><button class="pri" data-a="cmok">OK</button></div></div>';
  else if (lk)
    h +=
      '<div class="log" style="margin:0 0 10px">🔒 Hodnotenie plechoviek je zamknuté.</div>';
  if (!n)
    return (
      h +
      '<div class="card empty">Zadaj počet plechoviek, ktoré budete hodnotiť.</div>'
    );
  canIndex = Math.min(canIndex, n - 1);
  h += canPage(canIndex + 1, rt, I);
  if (I.adm && !lk)
    h +=
      '<div class="row"><button data-a="cmlock">🔒 Zamknúť</button>' +
      (cm.ok ? '<button data-a="cmedit">Zmeniť počet</button>' : "") +
      "</div>";
  h +=
    '<div class="row"><button data-a="cexport">Export do Excelu</button></div>' +
    (xMsg ? '<div class="log danger">' + esc(xMsg) + "</div>" : "");
  return h;
}
function cansRows(I) {
  var rows = [];
  for (var k = 1; k <= I.n; k++) {
    var sl = "s" + k,
      ch = cVals(sl, "chut"),
      dz = cVals(sl, "dizajn"),
      all = ch.concat(dz),
      ans = (D.ca || {})[sl];
    rows.push({
      k: k,
      name: ans && D.cans[ans] ? D.cans[ans].name : "",
      abv: ans && D.cans[ans] ? D.cans[ans].abv || "" : "",
      ch: ch.length ? avgs(ch) : null,
      dz: dz.length ? avgs(dz) : null,
      a: all.length ? avgs(all) : null,
      n: Math.max(ch.length, dz.length),
    });
  }
  return rows;
}
function cansTot(I) {
  if (!I.n)
    return '<div class="card empty">Zatiaľ nie je zadaný počet plechoviek.</div>';
  var rows = cansRows(I),
    vis = I.lk || I.adm,
    pt = cPoints(I);
  rows.sort(function (a, b) {
    if (a.a == null && b.a == null) return a.k - b.k;
    if (a.a == null) return 1;
    if (b.a == null) return -1;
    return a.a - b.a || a.k - b.k;
  });
  var ri = function (x) {
    return x == null ? "–" : String(Math.round(x));
  };
  var h =
    '<h2>Celkové hodnotenie plechoviek</h2><div class="card"><table class="tb tight"><colgroup><col><col style="width:44px"><col style="width:38px"><col style="width:46px"><col style="width:36px"></colgroup><tr><th>Plechovka</th><th>Alk. %</th><th>Chuť</th><th>Dizajn</th><th>Ø</th></tr>' +
    rows
      .map(function (r) {
        return (
          '<tr><td><span class="sn">' +
          r.k +
          "</span>" +
          (vis && r.name ? esc(r.name) : "Plechovka " + r.k) +
          "</td><td>" +
          (vis && r.abv ? esc(r.abv) : "–") +
          "</td><td>" +
          ri(r.ch) +
          "</td><td>" +
          ri(r.dz) +
          "</td><td>" +
          (r.a == null ? "–" : "<b>" + f1(r.a) + "</b>") +
          "</td></tr>"
        );
      })
      .join("") +
    "</table></div>";
  h += '<h2>Tipovanie</h2><div class="card" style="overflow-x:auto">';
  if (!pt.total)
    h += '<div class="log">Admin zatiaľ nezadal správne odpovede.</div>';
  else if (!vis)
    h += '<div class="log">Body sa zobrazia po zamknutí hodnotenia.</div>';
  else {
    var ps = I.parts.slice().sort(function (a, b) {
      return (
        pt.res[b] - pt.res[a] ||
        D.mem[a].name.localeCompare(D.mem[b].name, "sk")
      );
    });
    h +=
      '<table class="tb"><tr><th>Účastník</th><th>Body</th></tr>' +
      ps
        .map(function (m) {
          return (
            "<tr><td>" +
            esc(D.mem[m].name) +
            "</td><td><b>" +
            pt.res[m] +
            "</b> / " +
            pt.total +
            "</td></tr>"
          );
        })
        .join("") +
      "</table>";
  }
  return h + "</div>";
}
function cansTab() {
  var I = cInfo(),
    h = seg(
      "csub",
      [
        ["rate", "Degustácia"],
        ["tot", "Výsledky"],
      ],
      csub,
    );
  if (!D.mem[DEV]) h += nameCard();
  if (!Object.keys(D.cans).length)
    return (
      h +
      (I.cm.ph ? photoCard(I.cm, "cans") : "") +
      '<div class="card empty">Zatiaľ nemáš žiadne plechovky. Pridaj ich v Nastaveniach, v časti Plechovky.</div>'
    );
  return (
    h + (csub === "tot" ? cansTot(I) : cansRate(I) + photoCard(I.cm, "cans"))
  );
}
function exportCans() {
  var I = cInfo(),
    te = new TextEncoder(),
    xe = function (t) {
      return String(t == null ? "" : t)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    },
    pt = cPoints(I),
    rows = cansRows(I);
  var s1 = [
    ["#", "Správna plechovka", "Alkohol %", "Chuť Ø", "Dizajn Ø", "Ø spolu"],
  ].concat(
    rows.map(function (r) {
      return [
        r.k,
        r.name,
        r.abv || "",
        r.ch == null ? "" : Math.round(r.ch * 100) / 100,
        r.dz == null ? "" : Math.round(r.dz * 100) / 100,
        r.a == null ? "" : Math.round(r.a * 100) / 100,
      ];
    }),
  );
  var s2 = [["Účastník", "Body", "Z"]].concat(
    I.parts
      .slice()
      .sort(function (a, b) {
        return pt.res[b] - pt.res[a];
      })
      .map(function (m) {
        return [D.mem[m].name, pt.res[m], pt.total];
      }),
  );
  var s3 = [["Účastník", "Plechovka", "Chuť", "Dizajn", "Tip", "Správne"]];
  I.parts.forEach(function (m) {
    for (var k = 1; k <= I.n; k++) {
      var sl = "s" + k,
        r = ((D.cv || {})[sl] || {})[m] || {},
        g = ((D.ct || {})[sl] || {})[m],
        ans = (D.ca || {})[sl];
      s3.push([
        D.mem[m].name,
        "Plechovka " + k,
        r.chut || "",
        r.dizajn || "",
        g && D.cans[g] ? D.cans[g].name : "",
        ans && D.cans[ans] ? D.cans[ans].name : "",
      ]);
    }
  });
  var sheets = [
    { n: "Plechovky", r: s1, w: [6, 34, 11, 10, 10, 10] },
    { n: "Body", r: s2, w: [26, 8, 6] },
    { n: "Hodnotenia", r: s3, w: [24, 16, 8, 8, 30, 30] },
  ];
  var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
    NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',
    RN = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  var files = [
    [
      "[Content_Types].xml",
      te.encode(
        H +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          sheets
            .map(function (x, i) {
              return (
                '<Override PartName="/xl/worksheets/sheet' +
                (i + 1) +
                '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
              );
            })
            .join("") +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      ),
    ],
    [
      "_rels/.rels",
      te.encode(
        H +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
          RN +
          '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      ),
    ],
    [
      "xl/workbook.xml",
      te.encode(
        H +
          "<workbook " +
          NS +
          ' xmlns:r="' +
          RN +
          '"><sheets>' +
          sheets
            .map(function (x, i) {
              return (
                '<sheet name="' +
                x.n +
                '" sheetId="' +
                (i + 1) +
                '" r:id="rId' +
                (i + 1) +
                '"/>'
              );
            })
            .join("") +
          "</sheets></workbook>",
      ),
    ],
    [
      "xl/_rels/workbook.xml.rels",
      te.encode(
        H +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          sheets
            .map(function (x, i) {
              return (
                '<Relationship Id="rId' +
                (i + 1) +
                '" Type="' +
                RN +
                '/worksheet" Target="worksheets/sheet' +
                (i + 1) +
                '.xml"/>'
              );
            })
            .join("") +
          '<Relationship Id="rId' +
          (sheets.length + 1) +
          '" Type="' +
          RN +
          '/styles" Target="styles.xml"/></Relationships>',
      ),
    ],
    [
      "xl/styles.xml",
      te.encode(
        H +
          "<styleSheet " +
          NS +
          '><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
      ),
    ],
  ];
  sheets.forEach(function (x, i) {
    var sd = x.r
      .map(function (r, ri) {
        return (
          '<row r="' +
          (ri + 1) +
          '">' +
          r
            .map(function (v, ci) {
              var ref = colL(ci + 1) + (ri + 1),
                st = ri === 0 ? 1 : 0;
              if (typeof v === "number")
                return '<c r="' + ref + '" s="' + st + '"><v>' + v + "</v></c>";
              return v === "" || v == null
                ? '<c r="' + ref + '" s="' + st + '"/>'
                : '<c r="' +
                    ref +
                    '" s="' +
                    st +
                    '" t="inlineStr"><is><t xml:space="preserve">' +
                    xe(v) +
                    "</t></is></c>";
            })
            .join("") +
          "</row>"
        );
      })
      .join("");
    files.push([
      "xl/worksheets/sheet" + (i + 1) + ".xml",
      te.encode(
        H +
          "<worksheet " +
          NS +
          '><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
          x.w
            .map(function (w, ci) {
              return (
                '<col min="' +
                (ci + 1) +
                '" max="' +
                (ci + 1) +
                '" width="' +
                w +
                '" customWidth="1"/>'
              );
            })
            .join("") +
          "</cols><sheetData>" +
          sd +
          "</sheetData></worksheet>",
      ),
    ]);
  });
  var blob = zipWrite(files),
    an = document.createElement("a");
  an.href = URL.createObjectURL(blob);
  an.download = "TourDeBeer_plechovky.xlsx";
  document.body.appendChild(an);
  an.click();
  setTimeout(function () {
    an.remove();
    URL.revokeObjectURL(an.href);
  }, 3000);
}
function edPast(E) {
  var m = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec((E && E.date) || "");
  if (!m) return false;
  var d = new Date(+m[3], +m[2] - 1, +m[1]),
    t = new Date();
  t.setHours(0, 0, 0, 0);
  return d < t;
}
function tdbView() {
  var h = tourHead();
  if (tsub === "cans") return h + cansTab();
  if (tsub === "stat") return h + statView();
  if (tsub === "map") return h + mapView();
  var all = edsSorted(),
    e = curE();
  if (!e && !newEd)
    h += '<button class="cta wide" data-a="newed">+ Nový ročník</button>';
  if (newEd)
    return (
      h +
      '<div class="card"><div class="ct">Nový ročník</div><div class="pr"><input id="nno" inputmode="numeric" placeholder="Č. ročníka" value="' +
      nextNo() +
      '"><input id="ney" inputmode="numeric" placeholder="Rok" value="' +
      new Date().getFullYear() +
      '"><input id="nen" inputmode="numeric" placeholder="Počet krčiem" value="12"></div><div class="pr"><span class="rl">Dátum akcie</span><input id="ned" type="date" value="' +
      new Date().toISOString().slice(0, 10) +
      '"></div><div class="row"><button class="pri" data-a="mked">Vytvoriť</button><button data-a="newed">Zrušiť</button></div></div>'
    );
  if (!e)
    return (
      h +
      '<div class="card empty">Zatiaľ žiadny ročník. Vytvor ho tlačidlom Nový ročník. Minulé ročníky môžeš doplniť spätne.</div>'
    );
  var E = D.ed[e],
    w = who(),
    picked = byT(E.pubs || {}),
    n = E.n || 12;
  if (E.ph) h += photoCard(E, e);
  if (!D.mem[DEV] && !E.lock) h += nameCard();
  if (picked.length) {
    stopIndex = Math.min(stopIndex, picked.length - 1);
    h += pubRate(e, picked[stopIndex], picked);
  }
  h +=
    '<div class="log">' +
    (E.no ? esc(E.no) + ". ročník · " : "") +
    esc(E.year) +
    (E.date ? " · " + esc(E.date) : "") +
    (E.lock ? " · Uzavretý" : "") +
    "</div>";
  h += voteCard(E, e);
  if (!E.lock && !edPast(E)) {
    var free = pubsSorted(
      Object.keys(D.pubs).filter(function (id) {
        return !(E.pubs || {})[id] && !D.pubs[id].closed;
      }),
    );
    h +=
      '<div class="card"><div class="ct">Vybrané krčmy<span>' +
      picked.length +
      "/" +
      n +
      '</span></div><div class="add"><select id="psel"><option value="">vyber krčmu zo zoznamu</option>' +
      free
        .map(function (id) {
          var P = D.pubs[id];
          return (
            '<option value="' +
            id +
            '">' +
            esc(P.name) +
            (P.area ? " (" + esc(P.area) + ")" : "") +
            "</option>"
          );
        })
        .join("") +
      '</select><button class="pri" data-a="pick" data-e="' +
      e +
      '"' +
      (picked.length >= n ? " disabled" : "") +
      ">Pridať</button></div>";
    h +=
      '<div class="pr"><span class="rl">Počet krčiem v ročníku</span><input class="c" style="max-width:90px" inputmode="numeric" data-f="en" data-e="' +
      e +
      '" value="' +
      n +
      '"></div></div>';
    if (picked.length)
      h += `<div class="row"><input aria-label="Poradie krčmy" class="pgn" data-f="ppos" data-e="${e}" value="${stopIndex + 1}" inputmode="numeric"><button data-a="unpick" data-e="${e}" data-id="${picked[stopIndex]}" class="danger">${armed === "up" + picked[stopIndex] ? "Naozaj odobrať?" : "Odobrať zastávku"}</button></div>`;
  }
  if (!picked.length)
    h +=
      '<div class="card empty">Vyber krčmy, ktoré sa budú hodnotiť. Zoznam krčiem spravuješ v Nastaveniach.</div>';
  if (picked.length) {
    var votes = {},
      myv = (E.miss || {})[w] || "";
    Object.keys(E.miss || {}).forEach(function (m) {
      var pid = E.miss[m];
      if (D.mem[m] && (E.pubs || {})[pid]) votes[pid] = (votes[pid] || 0) + 1;
    });
    var vk = Object.keys(votes).sort(function (a, b) {
      return votes[b] - votes[a];
    });
    h +=
      '<h2>Miss krčmy</h2><div class="card"><div class="add"><select data-sel="miss" data-e="' +
      e +
      '"' +
      (E.lock ? " disabled" : "") +
      '><option value="">môj tip na Miss krčmy</option>' +
      picked
        .map(function (pid) {
          return (
            '<option value="' +
            pid +
            '"' +
            (pid === myv ? " selected" : "") +
            ">" +
            esc((D.pubs[pid] || {}).name || "?") +
            "</option>"
          );
        })
        .join("") +
      "</select></div>" +
      (E.mt || missWin(E)
        ? '<div class="log">Víťaz: <b>' +
          esc(E.mt || (D.pubs[missWin(E)] || {}).name || "?") +
          "</b></div>"
        : "") +
      (vk.length
        ? '<div class="log">' +
          vk
            .map(function (pid) {
              return (
                "<span>" +
                esc((D.pubs[pid] || {}).name || "?") +
                " " +
                votes[pid] +
                "</span>"
              );
            })
            .join("") +
          "</div>"
        : '<div class="log">Zatiaľ žiadne hlasy.</div>') +
      "</div>";
  }
  if (!E.ph) h += photoCard(E, e);
  if (isAdmin() && !E.lock)
    h +=
      '<div class="row"><button data-a="lock" data-e="' +
      e +
      '">🔒 Zamknúť ročník</button><button class="danger" data-a="deled" data-e="' +
      e +
      '">' +
      (armed === "ed" + e ? "Naozaj zmazať?" : "Zmazať ročník") +
      "</button></div>";
  h +=
    '<div class="row"><button data-a="exportx" data-e="' +
    e +
    '">Export do Excelu</button></div>' +
    (xMsg ? '<div class="log danger">' + esc(xMsg) + "</div>" : "");
  return h;
}
function profView() {
  var adm = isAdmin(),
    me = D.mem[DEV],
    ms = Object.keys(D.mem)
      .filter(function (k) {
        return !D.mem[k].hidden;
      })
      .sort(function (a, b) {
        return (
          (D.mem[a].inactive ? 1 : 0) - (D.mem[b].inactive ? 1 : 0) ||
          (D.mem[a].t || 0) - (D.mem[b].t || 0)
        );
      });
  var h =
    '<div class="card"><div class="ct">Môj profil</div><div class="add"><input id="mn" data-enter placeholder="Tvoje meno" maxlength="30" data-orig="' +
    esc(me ? me.name : "") +
    '" value="' +
    esc(me ? me.name : "") +
    '"><button class="pri" data-a="savename"' +
    (me ? ' style="display:none"' : "") +
    '>Uložiť</button></div><div class="log">Meno uvidia ostatní pri hodnoteniach.</div><div class="log" style="margin:12px 0 6px">alebo vyber svoje meno zo zoznamu</div><div class="cme"><select id="mnsel" aria-label="Vyber svoje meno"><option value="">vyber meno zo zoznamu</option>' +
    ms
      .filter(function (m) {
        return !D.mem[m].inactive;
      })
      .sort(function (a, b) {
        return D.mem[a].name.localeCompare(D.mem[b].name, "sk");
      })
      .map(function (m) {
        return (
          '<option value="' +
          m +
          '"' +
          (m === DEV ? " selected" : "") +
          ">" +
          esc(D.mem[m].name) +
          "</option>"
        );
      })
      .join("") +
    '</select><button class="pri" data-a="claimsel">Potvrdiť</button></div></div>';
  h += adminCard();
  h +=
    '<div class="card"><div class="ct">Účastníci<span>' +
    ms.length +
    "</span></div>" +
    '<div class="log">Podrž meno a potiahni hore alebo dole = poradie. Dvakrát ťukni na meno = to som ja.' +
    (adm
      ? " Zaškrtnuté políčko = už sa nezúčastňuje. Riadok potiahnutý doľava zmažeš."
      : "") +
    "</div>";
  ms.forEach(function (m) {
    var inn =
      '<div class="li mrow" data-m="' +
      m +
      '"><input data-f="mname" data-m="' +
      m +
      '" value="' +
      esc(D.mem[m].name) +
      '" aria-label="Meno" class="fitw' +
      (D.mem[m].inactive ? " dim" : "") +
      '" style="' +
      fw(D.mem[m].name) +
      '">' +
      (adm
        ? '<label class="ishl"><input type="checkbox" class="mchk" data-f="minactive" data-m="' +
          m +
          '"' +
          (D.mem[m].inactive ? " checked" : "") +
          ' aria-label="Už sa nezúčastňuje" title="Už sa nezúčastňuje"></label>'
        : "") +
      "</div>";
    h +=
      '<div class="sw" data-dg="mem" data-did="' +
      m +
      '">' +
      (adm
        ? '<button class="swa" data-a="swdel" data-t="mem" data-id="' +
          m +
          '">Zmazať</button>'
        : "") +
      '<div class="swr">' +
      inn +
      "</div></div>";
  });
  return (
    h +
    '<div class="add" style="margin-top:10px"><input id="mn2" data-enter placeholder="Pridať účastníka bez apky" maxlength="30"><button class="pri" data-a="addmem">Pridať</button></div></div>'
  );
}
function exportPubs() {
  var xe = function (t) {
      return String(t == null ? "" : t)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    },
    te = new TextEncoder();
  var ids = Object.keys(D.pubs)
    .filter(function (id) {
      return !D.pubs[id].closed;
    })
    .sort(function (a, b) {
      var x = D.pubs[a],
        y = D.pubs[b],
        xa = (x.area || "").trim(),
        ya = (y.area || "").trim();
      return (
        (xa ? 0 : 1) - (ya ? 0 : 1) ||
        xa.localeCompare(ya, "sk") ||
        x.name.localeCompare(y.name, "sk")
      );
    });
  var rows = ids.map(function (id) {
    var P = D.pubs[id];
    return {
      n: P.name.trim(),
      a: (P.area || "").trim(),
      b: byT(P.beers || {})
        .filter(function (k) {
          return !P.beers[k].off;
        })
        .map(function (k) {
          return P.beers[k].name.trim();
        }),
    };
  });
  var nb = Math.max(
      4,
      rows.reduce(function (m, r) {
        return Math.max(m, r.b.length);
      }, 0),
    ),
    LC = 3 + nb,
    N = rows.length + 1;
  var KN = {
      bojnice: "AEAEAE",
      bojnickacesta: "FFFF00",
      mesto: "FB8879",
      necpaly: "FFC000",
      sever: "C84300",
      sidlisko: "84E291",
      zabnik: "E59EDD",
      zapotocky: "A6CAEC",
      zapotocky2: "A6CAEC",
    },
    PAL = [
      "F4B183",
      "C5E0B3",
      "BDD7EE",
      "FFE699",
      "D9B3E6",
      "B4C7E7",
      "F8CBAD",
      "E2F0D9",
      "FFD966",
      "9DC3E6",
    ],
    ac = {},
    pi = 0;
  rows.forEach(function (r) {
    if (!r.a || ac[r.a]) return;
    var k = norm(r.a).replace(/[^a-z0-9]/g, ""),
      kk = KN[k] || KN[k.replace(/y$/, "")];
    ac[r.a] = kk || PAL[pi++ % PAL.length];
  });
  var fills = [],
    borders = [],
    xfs = [],
    fcache = {},
    bcache = {},
    xcache = {};
  function fl(hex) {
    if (!hex) return 0;
    if (fcache[hex] == null) {
      fcache[hex] = fills.length + 2;
      fills.push(
        '<fill><patternFill patternType="solid"><fgColor rgb="FF' +
          hex +
          '"/><bgColor indexed="64"/></patternFill></fill>',
      );
    }
    return fcache[hex];
  }
  function bd(l, r, t, b) {
    var k = [l, r, t, b].join();
    if (bcache[k] == null) {
      bcache[k] = borders.length;
      var e = function (n, v) {
        return v
          ? "<" + n + ' style="' + v + '"><color auto="1"/></' + n + ">"
          : "<" + n + "/>";
      };
      borders.push(
        "<border>" +
          e("left", l) +
          e("right", r) +
          e("top", t) +
          e("bottom", b) +
          "<diagonal/></border>",
      );
    }
    return bcache[k];
  }
  function xf(f, fi, bi, al) {
    var k = [f, fi, bi, al].join();
    if (xcache[k] == null) {
      xcache[k] = xfs.length;
      xfs.push(
        '<xf numFmtId="0" fontId="' +
          f +
          '" fillId="' +
          fi +
          '" borderId="' +
          bi +
          '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="' +
          (al === "c" ? "center" : "general") +
          '" vertical="center"/></xf>',
      );
    }
    return xcache[k];
  }
  function cell(r, c, v, f, fi, al) {
    var l = c === 1 ? "medium" : "thin",
      rr = c === LC ? "medium" : "thin",
      t = r <= 2 ? "medium" : "thin",
      b = r === 1 || r === N ? "medium" : "thin";
    return (
      '<c r="' +
      colL(c) +
      r +
      '" s="' +
      xf(f, fi, bd(l, rr, t, b), al) +
      '"' +
      (v === "" || v == null
        ? "/>"
        : ' t="inlineStr"><is><t xml:space="preserve">' +
          xe(v) +
          "</t></is></c>")
    );
  }
  var mx = function (arr, min, k, add) {
    return Math.max(
      min,
      arr.reduce(function (m, x) {
        return Math.max(m, String(x).length);
      }, 0) *
        k +
        add,
    );
  };
  var wB = mx(
      rows.map(function (r) {
        return r.n;
      }),
      17.2,
      1.1,
      2,
    ),
    wC = mx(
      rows.map(function (r) {
        return r.a;
      }),
      12.9,
      1.1,
      3,
    ),
    wD = mx(
      [].concat.apply(
        [],
        rows.map(function (r) {
          return r.b;
        }),
      ),
      12.8,
      1.05,
      2,
    );
  var sd = '<row r="1" ht="26.4" customHeight="1">';
  for (var c = 1; c <= LC; c++)
    sd += cell(
      1,
      c,
      c === 2 ? "Krčma" : c === 3 ? "Oblasť" : c === 4 ? "Pivo" : "",
      1,
      0,
      "c",
    );
  sd += "</row>";
  rows.forEach(function (r, i) {
    var rn = i + 2;
    sd += '<row r="' + rn + '" ht="19.95" customHeight="1">';
    for (var c = 1; c <= LC; c++) {
      var v = c === 2 ? r.n : c === 3 ? r.a : c >= 4 ? r.b[c - 4] || "" : "";
      sd +=
        c === 3
          ? cell(rn, c, v, 2, fl(ac[r.a]), "l")
          : cell(rn, c, v, 0, 0, "l");
    }
    sd += "</row>";
  });
  var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
    NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',
    RN = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  var styles =
    H +
    "<styleSheet " +
    NS +
    '><fonts count="3"><font><sz val="10"/><name val="Aptos Narrow"/><family val="2"/></font><font><b/><sz val="10"/><name val="Georgia"/><family val="1"/></font><font><i/><sz val="10"/><name val="Aptos Narrow"/><family val="2"/></font></fonts><fills count="' +
    (fills.length + 2) +
    '"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    fills.join("") +
    '</fills><borders count="' +
    borders.length +
    '">' +
    borders.join("") +
    '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' +
    xfs.length +
    '">' +
    xfs.join("") +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  var cols =
    '<col min="1" max="1" width="3.89" customWidth="1"/><col min="2" max="2" width="' +
    wB.toFixed(2) +
    '" customWidth="1"/><col min="3" max="3" width="' +
    wC.toFixed(2) +
    '" customWidth="1"/><col min="4" max="' +
    LC +
    '" width="' +
    wD.toFixed(2) +
    '" customWidth="1"/>';
  var files = [
    [
      "[Content_Types].xml",
      te.encode(
        H +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      ),
    ],
    [
      "_rels/.rels",
      te.encode(
        H +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
          RN +
          '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      ),
    ],
    [
      "xl/workbook.xml",
      te.encode(
        H +
          "<workbook " +
          NS +
          ' xmlns:r="' +
          RN +
          '"><sheets><sheet name="Krčmy" sheetId="1" r:id="rId1"/></sheets></workbook>',
      ),
    ],
    [
      "xl/_rels/workbook.xml.rels",
      te.encode(
        H +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
          RN +
          '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' +
          RN +
          '/styles" Target="styles.xml"/></Relationships>',
      ),
    ],
    ["xl/styles.xml", te.encode(styles)],
    [
      "xl/worksheets/sheet1.xml",
      te.encode(
        H +
          "<worksheet " +
          NS +
          '><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:' +
          colL(LC) +
          N +
          '"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' +
          cols +
          "</cols><sheetData>" +
          sd +
          '</sheetData><mergeCells count="1"><mergeCell ref="D1:' +
          colL(LC) +
          '1"/></mergeCells><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>',
      ),
    ],
  ];
  var blob = zipWrite(files),
    an = document.createElement("a");
  an.href = URL.createObjectURL(blob);
  an.download = "TourDeBeer_krcmy.xlsx";
  document.body.appendChild(an);
  an.click();
  setTimeout(function () {
    an.remove();
    URL.revokeObjectURL(an.href);
  }, 3000);
}
function pubsView() {
  var adm = isAdmin(),
    ids = pubsAlpha(Object.keys(D.pubs)),
    h =
      '<div class="card"><div class="ct">Pridať krčmu</div><div class="pr"><input id="pn" placeholder="Názov krčmy" maxlength="40"><input id="pa" placeholder="Oblasť" maxlength="30"></div><div class="row"><button class="pri" data-a="addpub">Pridať krčmu</button></div></div>';
  h +=
    '<div class="card"><div class="ct">Zoznam krčiem<span>' +
    ids.length +
    '</span></div><div class="log">Ťukni na krčmu a uprav ju.' +
    (adm ? " Potiahni krčmu doľava = zmazať." : "") +
    "</div>";
  ids.forEach(function (id) {
    var P = D.pubs[id],
      bs = byT(P.beers || {}),
      o = openP === id;
    h +=
      '<div class="sw">' +
      (adm
        ? '<button class="swa" data-a="swdel" data-t="pub" data-id="' +
          id +
          '">Zmazať</button>'
        : "") +
      '<div class="swr"><div class="cbox"><div class="crow"><button class="cnb" data-a="pubtog" data-id="' +
      id +
      '" aria-expanded="' +
      o +
      '"><b' +
      (P.closed ? ' class="dim"' : "") +
      ">" +
      esc(P.name) +
      '</b><span class="chv">' +
      (o ? "⌃" : "⌄") +
      "</span></button></div>";
    if (o) {
      h +=
        '<div class="oth">' +
        (adm
          ? '<label class="chk"><input type="checkbox" data-f="pclosed" data-id="' +
            id +
            '"' +
            (P.closed ? " checked" : "") +
            "> Už neexistuje</label>"
          : "") +
        '<div class="pr"><input data-f="pname" data-id="' +
        id +
        '" value="' +
        esc(P.name) +
        '" aria-label="Názov krčmy"><input data-f="parea" data-id="' +
        id +
        '" value="' +
        esc(P.area || "") +
        '" placeholder="Oblasť" aria-label="Oblasť"></div>';
      var pos =
        P.lat != null
          ? P.geo === "set"
            ? "nastavená"
            : P.geo === "osm"
              ? "nájdená automaticky, skontroluj"
              : "približná, podľa oblasti"
          : "chýba";
      h +=
        '<div class="log">Poloha: <b>' +
        pos +
        "</b></div>" +
        (adm
          ? '<div class="row" style="margin:0 0 8px"><button class="sm" data-a="geoone" data-id="' +
            id +
            '">Nájsť v OpenStreetMap</button><button class="sm" data-a="pickpos" data-id="' +
            id +
            '">' +
            (pickPub === id ? "Zavrieť mapu" : "Nastaviť na mape") +
            "</button></div>"
          : "");
      if (adm && pickPub === id)
        h +=
          '<div id="pmap" class="mapbox pm"></div><div class="log">Ťukni na mapu tam, kde krčma stojí. Marker môžeš aj potiahnuť.</div><div class="row" style="margin:0 0 8px"><button class="pri" data-a="savepos" data-id="' +
          id +
          '">Uložiť polohu</button><button data-a="cancelpos">Zrušiť</button></div>';
      h +=
        '<div class="log">Zaškrtnuté pivo sa ešte čapuje. Podrž a potiahni = poradie.' +
        (adm ? " Potiahni doľava = zmazať." : "") +
        "</div>";
      bs.forEach(function (b) {
        var off = P.beers[b].off,
          inn =
            '<div class="li"><input data-f="bname" data-id="' +
            id +
            '" data-b="' +
            b +
            '" value="' +
            esc(P.beers[b].name) +
            '" aria-label="Názov piva" class="fitw' +
            (off ? " dim" : "") +
            '" style="' +
            fw(P.beers[b].name) +
            '"><label class="chk tapc"><input type="checkbox" data-f="btap" data-id="' +
            id +
            '" data-b="' +
            b +
            '"' +
            (off ? "" : " checked") +
            ' aria-label="Čapuje sa"></label></div>';
        h +=
          '<div class="sw" data-dg="beer:' +
          id +
          '" data-did="' +
          b +
          '">' +
          (adm
            ? '<button class="swa" data-a="swdel" data-t="beer" data-p="' +
              id +
              '" data-id="' +
              b +
              '">Zmazať</button>'
            : "") +
          '<div class="swr">' +
          inn +
          "</div></div>";
      });
      h +=
        '<div class="add" style="margin-top:8px"><input id="bn" data-enter placeholder="Pridať čapované pivo" maxlength="40"><button class="pri" data-a="addbeer" data-id="' +
        id +
        '">Pridať</button></div>' +
        "</div>";
    }
    h += "</div></div></div>";
  });
  h +=
    '<div class="row" style="margin-top:12px"><button data-a="exportp">Export krčiem do Excelu</button></div>' +
    (xMsg ? '<div class="log danger">' + esc(xMsg) + "</div>" : "");
  if (adm)
    h +=
      '<div class="row" style="margin-top:12px"><button data-a="geoall">Nájsť polohy automaticky</button></div>' +
      (geoMsg ? '<div class="log">' + esc(geoMsg) + "</div>" : "");
  return h + "</div>";
}
var SVGA =
    'viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"',
  LKC =
    "<svg " +
    SVGA +
    '><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  LKO =
    "<svg " +
    SVGA +
    '><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-1.9"/></svg>',
  XI = "<svg " + SVGA + '><path d="M6 6l12 12M18 6L6 18"/></svg>';
function fw(v) {
  return "width:" + Math.max(4, String(v).length + 2) + "ch";
}
function priceView() {
  var h =
    '<div class="card"><div class="ct">Alkohol a ceny</div><div class="log">Zaškrtnuté = zobrazuje sa v účte. Podrž položku a potiahni = poradie.' +
    (isAdmin() ? " Potiahni riadok doľava = zmazať." : "") +
    "</div>";
  Object.keys(D.items)
    .sort(function (a, b) {
      return (D.items[a].t || 0) - (D.items[b].t || 0);
    })
    .forEach(function (i) {
      var it = D.items[i];
      var inn =
        '<div class="pr ip"><button class="icb" data-a="icopick" data-i="' +
        i +
        '" aria-label="Ikonka"><span class="ib">' +
        icoFor(it) +
        '</span></button><input class="n" data-f="name" data-i="' +
        i +
        '" value="' +
        esc(it.name) +
        '" aria-label="Názov"><input class="c" inputmode="decimal" data-f="price" data-i="' +
        i +
        '" value="' +
        String(it.price).replace(".", ",") +
        '" aria-label="Cena v eurách"><label class="ishl"><input type="checkbox" class="ishow" data-f="ishow" data-i="' +
        i +
        '"' +
        (it.show === false ? "" : " checked") +
        ' aria-label="Zobrazovať v účte"></label></div>';
      h +=
        '<div class="sw" data-dg="item" data-did="' +
        i +
        '">' +
        (isAdmin()
          ? '<button class="swa" data-a="swdel" data-t="item" data-id="' +
            i +
            '">Zmazať</button>'
          : "") +
        '<div class="swr">' +
        inn +
        "</div></div>" +
        (pickIco === i
          ? '<div class="icp">' +
            ICN.map(function (k) {
              return (
                '<button data-a="icoset" data-i="' +
                i +
                '" data-k="' +
                k +
                '" class="' +
                (it.ic === k ? "on" : "") +
                '" aria-label="' +
                k +
                '"><span class="ib">' +
                IC[k] +
                "</span></button>"
              );
            }).join("") +
            '<button class="sm" data-a="icoset" data-i="' +
            i +
            '" data-k="">Auto</button></div>'
          : "");
    });
  return (
    h +
    '<div class="row"><button data-a="addi" data-t="b">+ Položka</button></div></div>'
  );
}
function settingsView() {
  var h =
    titleBar("Nastavenia") +
    seg(
      "ssub",
      [
        ["prof", "Profil"],
        ["room", "Miestnosť"],
        ["pubs", "Krčmy"],
        ["cans", "Plechovky"],
        ["price", "Ceny"],
      ],
      ssub,
    );
  return (
    h +
    (ssub === "prof"
      ? profView()
      : ssub === "pubs"
        ? pubsView()
        : ssub === "cans"
          ? cansSet()
          : ssub === "price"
            ? priceView()
            : roomCard())
  );
}
function sharedCard() {
  return (
    '<div class="card"><div class="log">Kód miestnosti: <b>' +
    esc(room) +
    '</b></div><div class="row"><button data-a="share">' +
    (msg === "copied" ? "Odkaz skopírovaný" : "Zdieľať odkaz") +
    '</button><button data-a="switch" data-id="local">Lokálny účet</button></div><div class="row"><button data-a="backup">Export skupiny V2</button></div><div class="qrbox">' +
    qrSvg(roomLink()) +
    '</div><div class="log" style="text-align:center">Naskenuj fotoaparátom, odkaz na miestnosť sa hneď otvorí.</div></div>'
  );
}
var DR = null,
  drSup = false,
  SW = null,
  swOpen = null,
  swSup = false,
  SWW = 88;
function swClose() {
  if (swOpen) {
    var w = swOpen,
      r = w.querySelector(".swr");
    if (r) {
      r.style.transition = "";
      r.style.transform = "";
    }
    w.classList.remove("open");
    setTimeout(function () {
      if (!w.classList.contains("open")) w.classList.remove("swing");
    }, 240);
    swOpen = null;
  }
}
function drCancel() {
  if (DR) {
    clearTimeout(DR.t);
    if (DR.on) {
      DR.cards.forEach(function (c) {
        c.style.transform = "";
        c.classList.remove("dshift");
      });
      DR.el.classList.remove("dragging");
      setTimeout(function () {
        drSup = false;
      }, 350);
    }
  }
  DR = null;
}
function drDown(t, x, y) {
  if (DR || !t || !t.closest) return;
  if (t.closest("select,textarea,input,.swa")) return;
  var el = t.closest("[data-dg]");
  if (!el) return;
  DR = {
    el: el,
    g: el.dataset.dg,
    x0: x,
    y0: y,
    on: false,
    t: setTimeout(drOn, 450),
  };
}
function drOn() {
  if (!DR) return;
  var g = DR.g,
    els = Array.prototype.filter.call(
      app.querySelectorAll("[data-dg]"),
      function (c) {
        return c.dataset.dg === g;
      },
    );
  DR.cards = els;
  DR.rects = els.map(function (c) {
    var r = c.getBoundingClientRect();
    return { top: r.top, h: r.height };
  });
  DR.from = els.indexOf(DR.el);
  if (DR.from < 0 || els.length < 2) {
    DR = null;
    return;
  }
  DR.to = DR.from;
  DR.on = true;
  swClose();
  try {
    if (document.activeElement && document.activeElement.blur)
      document.activeElement.blur();
  } catch (e) {}
  DR.el.classList.add("dragging");
  els.forEach(function (c) {
    if (c !== DR.el) c.classList.add("dshift");
  });
  drSup = true;
  try {
    navigator.vibrate && navigator.vibrate(15);
  } catch (e) {}
}
function drMove(x, y) {
  if (!DR) return;
  var dy = y - DR.y0;
  if (!DR.on) {
    if (Math.abs(dy) > 10 || Math.abs(x - DR.x0) > 10) drCancel();
    return;
  }
  DR.el.style.transform = "translateY(" + dy + "px)";
  var r = DR.rects[DR.from],
    c = r.top + r.h / 2 + dy,
    to = DR.from;
  DR.rects.forEach(function (q, j) {
    if (j === DR.from) return;
    var m = q.top + q.h / 2;
    if (j < DR.from && c < m) to = Math.min(to, j);
    if (j > DR.from && c > m) to = Math.max(to, j);
  });
  DR.to = to;
  var hh = r.h;
  DR.cards.forEach(function (cd, j) {
    if (j === DR.from) return;
    var sh = 0;
    if (DR.from < to && j > DR.from && j <= to) sh = -hh;
    if (DR.from > to && j < DR.from && j >= to) sh = hh;
    cd.style.transform = sh ? "translateY(" + sh + "px)" : "";
  });
}
function dgColl(g) {
  if (g === "ppl") return [D.people, "people/"];
  if (g === "mem") return [D.mem, "mem/"];
  if (g === "can") return [D.cans, "cans/"];
  if (g === "cs") return [D.cs, "cs/"];
  if (g === "item") return [D.items, "items/"];
  if (g.indexOf("beer:") === 0) {
    var pid = g.slice(5);
    return [(D.pubs[pid] || {}).beers || {}, "pubs/" + pid + "/beers/"];
  }
  return null;
}
function drUp() {
  if (!DR) return;
  var d = DR;
  if (!d.on) {
    drCancel();
    return;
  }
  clearTimeout(d.t);
  d.cards.forEach(function (c) {
    c.style.transform = "";
    c.classList.remove("dshift");
  });
  d.el.classList.remove("dragging");
  DR = null;
  setTimeout(function () {
    drSup = false;
  }, 350);
  var cl = d.to !== d.from ? dgColl(d.g) : null;
  if (cl) {
    var ids = d.cards.map(function (c) {
        return c.dataset.did;
      }),
      mvd = ids.splice(d.from, 1)[0];
    ids.splice(d.to, 0, mvd);
    var coll = cl[0],
      base = Math.min.apply(
        null,
        ids.map(function (i) {
          return (coll[i] || {}).t || 0;
        }),
      ),
      ob = {};
    ids.forEach(function (i, j) {
      if (coll[i] && (coll[i].t || 0) !== base + j)
        ob[cl[1] + i + "/t"] = base + j;
    });
    if (Object.keys(ob).length) W(ob);
    else render();
  } else render();
}
function swDown(t, x, y) {
  if (!t || !t.closest) return;
  if (t.closest(".swa")) return;
  var w = t.closest(".sw");
  if (swOpen && swOpen !== w) swClose();
  if (!w || !w.querySelector(".swa")) return;
  SW = {
    w: w,
    x0: x,
    y0: y,
    h: false,
    base: w.classList.contains("open") ? -SWW : 0,
  };
}
function swMove(x, y, e) {
  if (!SW) return;
  var dx = x - SW.x0,
    dy = y - SW.y0;
  if (!SW.h) {
    if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
      SW.h = true;
      SW.w.classList.add("swing");
      drCancel();
      var f = document.activeElement;
      if (f && f.blur && f.closest && f.closest(".sw")) f.blur();
      SW.w.querySelector(".swr").style.transition = "none";
    } else if (Math.abs(dy) > 8) {
      SW = null;
      return;
    }
  }
  if (SW.h) {
    if (e && e.cancelable) e.preventDefault();
    var p = Math.max(-SWW - 24, Math.min(0, SW.base + dx));
    SW.p = p;
    SW.w.querySelector(".swr").style.transform = "translateX(" + p + "px)";
  }
}
function swUp() {
  if (!SW) return;
  var d = SW;
  SW = null;
  if (!d.h) return;
  swSup = true;
  setTimeout(function () {
    swSup = false;
  }, 350);
  var r = d.w.querySelector(".swr");
  r.style.transition = "";
  if ((d.p || 0) < -SWW / 2) {
    r.style.transform = "translateX(" + -SWW + "px)";
    d.w.classList.add("open");
    swOpen = d.w;
  } else {
    r.style.transform = "";
    d.w.classList.remove("open");
    if (swOpen === d.w) swOpen = null;
    setTimeout(function () {
      if (!d.w.classList.contains("open")) d.w.classList.remove("swing");
    }, 240);
  }
}
document.addEventListener(
  "touchstart",
  function (e) {
    if (e.touches.length === 1) {
      var q = e.touches[0];
      swDown(e.target, q.clientX, q.clientY);
      drDown(e.target, q.clientX, q.clientY);
    }
  },
  { passive: true },
);
document.addEventListener(
  "touchmove",
  function (e) {
    var q = e.touches[0];
    if (DR && DR.on) e.preventDefault();
    if (DR) drMove(q.clientX, q.clientY);
    if (SW) swMove(q.clientX, q.clientY, e);
  },
  { passive: false },
);
document.addEventListener("touchend", function () {
  drUp();
  swUp();
});
document.addEventListener("touchcancel", function () {
  drCancel();
  if (SW) {
    var d = SW;
    SW = null;
    if (d.h) {
      var r = d.w.querySelector(".swr");
      r.style.transition = "";
      r.style.transform = d.w.classList.contains("open")
        ? "translateX(" + -SWW + "px)"
        : "";
      if (!d.w.classList.contains("open"))
        setTimeout(function () {
          d.w.classList.remove("swing");
        }, 240);
    }
  }
});
document.addEventListener("mousedown", function (e) {
  if (e.button === 0) {
    swDown(e.target, e.clientX, e.clientY);
    drDown(e.target, e.clientX, e.clientY);
  }
});
document.addEventListener("mousemove", function (e) {
  if (DR) drMove(e.clientX, e.clientY);
  if (SW) swMove(e.clientX, e.clientY, e);
});
document.addEventListener("mouseup", function () {
  drUp();
  swUp();
});
document.addEventListener("input", function (e) {
  var t = e.target;
  if (t && t.classList && t.classList.contains("fitw"))
    t.style.width = Math.max(4, t.value.length + 2) + "ch";
});
var lastTap = { id: "", t: 0 };
document.addEventListener(
  "click",
  function (e) {
    if (drSup || swSup) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (swOpen && !(e.target.closest && e.target.closest(".swa"))) {
      swClose();
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    var r = e.target.closest && e.target.closest(".mrow[data-m]");
    if (!r || e.target.closest("button,label,.swa")) return;
    var id = r.dataset.m,
      n = Date.now();
    if (lastTap.id === id && n - lastTap.t < 420) {
      lastTap = { id: "", t: 0 };
      try {
        if (document.activeElement && document.activeElement.blur)
          document.activeElement.blur();
      } catch (x) {}
      DEV = id;
      LS.s("dev", id);
      as = "";
      armed = null;
      render();
      return;
    }
    lastTap = { id: id, t: n };
  },
  true,
);
document.addEventListener("contextmenu", function (e) {
  if (DR && DR.on) e.preventDefault();
});
var PH = {},
  phMsg = "",
  phBig = false;
function phLoad() {
  if (tab !== "tdb") return;
  // Preview images are populated in place, keeping the scroll position
  // and any active fields when photo downloads finish.
  for (const img of app.querySelectorAll("img[data-preview]")) {
    const id = img.dataset.preview;
    loadImage(id, D.ed[id].ph).then((src) => {
      if (!img.isConnected) return;
      if (src) img.src = src;
      else img.remove();
    });
  }
  if (!["rate", "stat", "cans"].includes(tsub)) return;
  const id = tsub === "cans" ? "cans" : tsub === "stat" ? stsc : curE();
  const owner = id === "cans" ? D.cm : D.ed[id];
  if (
    !owner?.ph ||
    !app.querySelector(".phc") ||
    (PH[id]?.t === owner.ph && !PH[id].pending)
  )
    return;
  loadImage(id, owner.ph).then(() => {
    if (tab === "tdb" && app.querySelector(".phc")) render();
  });
}
async function loadImage(id, version) {
  const current = PH[id];
  if (current?.t === version) return current.pending || current.d;
  const entry = (PH[id] = { t: version });
  entry.pending = photo(id)
    .then((r) => (r.ok ? r.json() : null))
    .then((v) => v?.d || null)
    .catch(() => null);
  entry.d = await entry.pending;
  delete entry.pending;
  return entry.d;
}
function phUpload(inp) {
  var e = inp.dataset.e,
    f = inp.files && inp.files[0];
  inp.value = "";
  if (!f || !(e === "cans" ? D.cm : D.ed[e])) return;
  phMsg = "Nahrávam fotku…";
  render();
  var url = URL.createObjectURL(f),
    im = new Image();
  im.onload = function () {
    var M = 1280,
      sc = Math.min(1, M / Math.max(im.width, im.height)),
      cv = document.createElement("canvas");
    cv.width = Math.round(im.width * sc);
    cv.height = Math.round(im.height * sc);
    cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    var d = cv.toDataURL("image/jpeg", 0.8),
      t = Date.now();
    photo(e, { method: "PUT", body: JSON.stringify({ d: d, t: t }) })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        PH[e] = { d: d, t: t };
        phMsg = "";
        var o = {};
        o[e === "cans" ? "cm/ph" : "ed/" + e + "/ph"] = t;
        W(o);
      })
      .catch(function (x) {
        phMsg =
          "Fotku sa nepodarilo uložiť (" +
          x.message +
          "). Skontroluj pravidlá databázy.";
        render();
      });
  };
  im.onerror = function () {
    URL.revokeObjectURL(url);
    phMsg = "Obrázok sa nepodarilo načítať.";
    render();
  };
  im.src = url;
}
function photoCard(E, e, viewOnly = false) {
  var c = PH[e],
    adm = !viewOnly && isAdmin(),
    inp =
      '<input type="file" accept="image/*" id="phf" data-f="phf" data-e="' +
      e +
      '" hidden>',
    h = '<div class="phc">';
  if (!E.ph) {
    h +=
      '<div class="row"><button data-a="phpick">📷 Pridať fotku</button></div>' +
      inp;
  } else if (c?.t === E.ph && c.d) {
    h +=
      '<img class="phi' +
      (phBig ? " big" : "") +
      '" data-a="phbig" src="' +
      esc(c.d) +
      '" alt="Fotka ročníka">' +
      (adm
        ? '<div class="row" style="margin-top:8px"><button data-a="phpick">Vymeniť fotku</button><button class="danger" data-a="phdel" data-e="' +
          e +
          '">' +
          (armed === "phd" + e ? "Naozaj odstrániť?" : "Odstrániť") +
          "</button></div>" +
          inp
        : "");
  } else if (c?.t === E.ph && !c.pending) {
    h += `<div class="log">Fotku sa nepodarilo načítať.</div><button class="btn wide" data-a="${shared ? "retryPhoto" : "rooms"}" data-id="${e}">${shared ? "Skúsiť znova" : "Načítať miestnosť V1 znova"}</button>`;
  } else h += '<div class="log">Načítavam fotku…</div>';
  if (phMsg) h += '<div class="log">' + esc(phMsg) + "</div>";
  return h + "</div>";
}
function render() {
  if (DR && DR.on) return;
  swOpen = null;
  if (loading) {
    app.innerHTML = loadingError
      ? `<h1>TourDeBeer</h1><p class="log">${loadingError}</p><button class="btn wide" data-a="switch" data-id="local">Otvoriť lokálny účet</button>`
      : "<h1>TourDeBeer</h1><p>Načítavam V2…</p>";
    return;
  }
  const sheetTop = app.querySelector(".sheet")?.scrollTop || 0;
  const activeDetails = [...app.querySelectorAll("details[open]")]
    .map((d) => d.id)
    .filter(Boolean);

  Array.prototype.forEach.call(
    document.querySelectorAll("nav [data-t]"),
    function (n) {
      n.classList.toggle("on", n.dataset.t === tab);
    },
  );
  if (mapEl && mapEl.parentNode) mapEl.parentNode.removeChild(mapEl);
  var chs = Array.prototype.map.call(
    document.querySelectorAll(".chips"),
    function (c) {
      return c.scrollLeft;
    },
  );
  app.innerHTML =
    tab === "acc" ? accView() : tab === "set" ? settingsView() : tdbView();
  activeDetails.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.open = true;
  });
  const modal = app.querySelector(".sheet");
  document.body.classList.toggle("modal", !!modal);
  if (modal) modal.scrollTop = sheetTop;
  Array.prototype.forEach.call(
    document.querySelectorAll(".chips"),
    function (c, i) {
      if (chs[i]) c.scrollLeft = chs[i];
    },
  );
  status();
  try {
    afterRender();
  } catch (e) {
    console.error(e);
  }
}
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && (open || panel)) {
    open = null;
    panel = "";
    armed = null;
    render();
  }
});
document.addEventListener("input", function (e) {
  var t = e.target;
  if (t.id === "mn" && t.dataset.orig !== undefined) {
    var b = t.parentNode.querySelector("button.pri"),
      v = t.value.trim();
    if (b) b.style.display = v && v !== t.dataset.orig ? "" : "none";
  }
});
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-a]");
  if (!b) return;
  var a = b.dataset.a,
    id = b.dataset.id,
    now = Date.now(),
    o = {};
  if (a === "switch") {
    if (
      id === "local" ||
      (id === "demo" && hasOldDemo) ||
      copies().some((c) => c.id === id)
    )
      chain.then(() => selectSession(id));
    return;
  }
  if (loading) return;
  if (a === "join" || a === "clone" || a === "remembered") {
    changeMode(a, b);
    return;
  }
  if (a === "original") {
    backup(session).catch((err) => alert(err.message));
    return;
  }
  if (a === "rooms" || a === "canset") {
    tab = "set";
    ssub = a === "rooms" ? "room" : "cans";
    armed = null;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (a === "close") {
    panel = "";
    open = null;
    armed = null;
    render();
    return;
  }
  if (a === "discount") {
    splitOpen = !splitOpen;
    render();
    return;
  }
  if (a === "months" || a === "summary" || a === "addPerson") {
    panel = a === "addPerson" ? "add" : a;
    armed = null;
    render();
    return;
  }
  if (a === "month") {
    month = id;
    panel = "";
    render();
    return;
  }
  if (a === "guest") {
    const name = (
      D.mem[id]?.name || document.getElementById("guest").value
    ).trim();
    if (!name) return;
    if (keys(D.people).some((k) => norm(D.people[k].name) === norm(name))) {
      alert("Tento člen je už pri stole.");
      return;
    }
    const mid =
      id ||
      keys(D.mem).find((k) => norm(D.mem[k].name) === norm(name)) ||
      uid();
    if (!D.mem[mid]) o["mem/" + mid] = { name, t: now };
    panel = "";
    open = uid();
    o["people/" + open] = { name, mid, t: now };
    W(o);
    return;
  }
  if (a === "more" || a === "less") {
    changeDrink(id, b.dataset.i, a === "more");
    return;
  }
  if (a === "favorite") {
    const ed = D.ed[curE()],
      p = byT(ed.pubs)[stopIndex];
    if (ed.lock || !D.mem[DEV] || !p) return;
    W({ ["ed/" + eid + "/miss/" + DEV]: ed.miss?.[DEV] === p ? null : p });
    return;
  }
  if (a === "mapPrev" || a === "mapNext") {
    selectStop(stopIndex + (a === "mapPrev" ? -1 : 1), true);
    return;
  }
  if (a === "toRate") {
    tsub = "rate";
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (a === "prev" || a === "forward") {
    changePage(a === "prev" ? -1 : 1);
    return;
  }
  if (a === "nav" || a === "seg") {
    if (b.dataset.k === "rankBy") {
      rankBy = b.dataset.v;
      render();
      return;
    }
    panel = "";
    open = null;
    accMsg = "";
    newEd = false;
  }
  if (a === "paid" && armed === "paid" + id) open = null;
  if ((a === "paidall" || a === "ipaid") && armed === a) {
    panel = "";
    month = "";
  }

  if (
    (a === "geoone" ||
      a === "geoall" ||
      a === "pickpos" ||
      a === "savepos" ||
      a === "delpub" ||
      a === "delmem" ||
      a === "deled" ||
      a === "delh" ||
      a === "delp" ||
      a === "deli" ||
      a === "delbeer" ||
      a === "candel" ||
      a === "swdel") &&
    !isAdmin()
  )
    return;
  if (
    (a === "rate" || a === "unpick" || a === "pick" || a === "votecfm") &&
    D.ed[b.dataset.e] &&
    D.ed[b.dataset.e].lock
  )
    return;
  if (a === "nav") {
    tab = b.dataset.t;
    armed = null;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (a === "seg") {
    if (b.dataset.k === "tsub") tsub = b.dataset.v;
    else if (b.dataset.k === "acsub") {
      acsub = b.dataset.v;
      LS.s("acsub", acsub);
    } else if (b.dataset.k === "hsub") hsub = b.dataset.v;
    else if (b.dataset.k === "csub") csub = b.dataset.v;
    else ssub = b.dataset.v;
    armed = null;
    render();
    return;
  }
  if (a === "share") {
    var link = roomLink();
    if (navigator.share) {
      navigator.share({ title: "TourDeBeer", url: link }).catch(function () {});
    } else {
      try {
        navigator.clipboard.writeText(link);
        msg = "copied";
        render();
        setTimeout(function () {
          msg = "";
          render();
        }, 2000);
      } catch (x) {}
    }
    return;
  } else if (a === "tog") {
    open = open === id ? null : id;
    armed = null;
    render();
    return;
  } else if (a === "undo") {
    var ks = byT(D.orders[id] || {});
    if (!ks.length) return;
    o["orders/" + id + "/" + ks[ks.length - 1]] = null;
    armed = null;
  } else if (a === "paid") {
    if (armed === "paid" + id) {
      var ar = archObj("g", D.orders[id] || {}, (D.people[id] || {}).name, id);
      if (ar) o["hist/" + uid()] = ar;
      o["orders/" + id] = null;
      if (
        !Object.keys(D.people).some(function (p) {
          return p !== id && Object.keys(D.orders[p] || {}).length;
        })
      )
        o["meta/accountPlace"] = null;
      month = "";
      armed = null;
    } else {
      armed = "paid" + id;
      render();
      return;
    }
  } else if (a === "delp") {
    if (armed === "del" + id) {
      o["people/" + id] = null;
      o["orders/" + id] = null;
      open = null;
      armed = null;
    } else {
      armed = "del" + id;
      render();
      return;
    }
  } else if (a === "split") {
    var sv = Number(document.getElementById("sp").value.replace(",", "."));
    var pk = byT(D.people);
    if (!Number.isFinite(sv) || sv < 0.01 || !pk.length) {
      alert("Zadaj platnú sumu od 0,01 €.");
      return;
    }
    var C = Math.round(sv * 100),
      nB = Math.floor(C / pk.length),
      rem = C - nB * pk.length,
      sid = uid();
    pk.forEach(function (k, ix) {
      var sh = (nB + (ix < rem ? 1 : 0)) / 100;
      o["orders/" + k + "/" + uid()] = {
        name: "Odpočet " + eur(sh),
        price: -sh,
        t: now,
        sp: sid,
        sa: Math.round(sv * 100) / 100,
      };
    });
    armed = null;
  } else if (a === "ilock") {
    if (!isAdmin() || !D.items[b.dataset.i]) return;
    o["items/" + b.dataset.i + "/lock"] = D.items[b.dataset.i].lock
      ? null
      : true;
  } else if (a === "addi") {
    o["items/" + uid()] = { name: "Nová položka", price: 2, type: "b", t: now };
  } else if (a === "deli") {
    if (D.items[b.dataset.i] && D.items[b.dataset.i].lock) return;
    o["items/" + b.dataset.i] = null;
  } else if (a === "backup") {
    try {
      var bl = new Blob(
          [
            JSON.stringify(
              {
                room: room,
                date: new Date().toISOString(),
                data: (function () {
                  var c = JSON.parse(JSON.stringify(D));
                  c.ind = {};
                  Object.keys(c.hist).forEach(function (k) {
                    if (c.hist[k].k === "i") delete c.hist[k];
                  });
                  return c;
                })(),
              },
              null,
              1,
            ),
          ],
          { type: "application/json" },
        ),
        an = document.createElement("a");
      an.href = URL.createObjectURL(bl);
      an.download =
        "tourdebeer-zaloha-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(an);
      an.click();
      an.remove();
    } catch (x) {}
    return;
  } else if (a === "lock") {
    if (!isAdmin()) return;
    var le = b.dataset.e;
    if (!D.ed[le] || D.ed[le].lock) return;
    o["ed/" + le + "/lock"] = true;
    armed = null;
  } else if (a === "setpin") {
    var pv3 = document.getElementById("apn").value.trim();
    if (pv3.length < 4) {
      amsg = "Zadaj aspoň 4 znaky.";
      render();
      return;
    }
    if (D.meta.apin) return;
    var hp = hpin(pv3);
    o["meta/apin"] = hp;
    LS.s("adm", hp);
    amsg = "";
  } else if (a === "admin") {
    var pv4 = document.getElementById("apn").value.trim();
    if (hpin(pv4) === D.meta.apin) {
      LS.s("adm", D.meta.apin);
      amsg = "";
    } else amsg = "Nesprávny PIN.";
    render();
    return;
  } else if (a === "adminoff") {
    LS.s("adm", "");
    amsg = "";
    render();
    return;
  } else if (a === "exportcl") {
    try {
      exportCansList();
      xMsg = "";
    } catch (x) {
      xMsg = "Export sa nepodaril: " + x.message;
    }
    render();
    return;
  } else if (a === "exportp") {
    try {
      exportPubs();
      xMsg = "";
    } catch (x) {
      xMsg = "Export sa nepodaril: " + x.message;
    }
    render();
    return;
  } else if (a === "exportx") {
    try {
      exportEd(b.dataset.e);
      xMsg = "";
    } catch (x) {
      xMsg = "Export sa nepodaril: " + x.message;
    }
    render();
    return;
  } else if (a === "mapjpg") {
    exportMapJpg();
    return;
  } else if (a === "accjpg") {
    accMsg = "";
    exportAccJpg();
    return;
  } else if (a === "mroute") {
    mapRoute = !mapRoute;
    render();
    return;
  } else if (a === "mc") {
    mapsc = id;
    render();
    return;
  } else if (a === "pickpos") {
    pickPub = pickPub === id ? null : id;
    tmpPos = null;
    render();
    return;
  } else if (a === "cancelpos") {
    pickPub = null;
    render();
    return;
  } else if (a === "savepos") {
    if (!tmpPos) return;
    o["pubs/" + id + "/lat"] = tmpPos[0];
    o["pubs/" + id + "/lng"] = tmpPos[1];
    o["pubs/" + id + "/geo"] = "set";
    pickPub = null;
  } else if (a === "geoone") {
    geoOne(id);
    return;
  } else if (a === "geoall") {
    geoAll();
    return;
  } else if (a === "iundo") {
    var ik = byT((D.ind[DEV] || {}).orders || {});
    if (!ik.length) return;
    o["ind/" + DEV + "/orders/" + ik[ik.length - 1]] = null;
    armed = null;
  } else if (a === "ipaid") {
    if (armed === "ipaid") {
      var ar2 = archObj("i", (D.ind[DEV] || {}).orders || {});
      if (ar2) o["hist/" + uid()] = ar2;
      o["ind/" + DEV + "/orders"] = null;
      o["ind/" + DEV + "/accountPlace"] = null;
      armed = null;
    } else {
      armed = "ipaid";
      render();
      return;
    }
  } else if (a === "delh") {
    var he = D.hist[id];
    if (!he || !(isAdmin() || he.o === DEV)) return;
    if (armed === "dh" + id) {
      o["hist/" + id] = null;
      armed = null;
    } else {
      armed = "dh" + id;
      render();
      return;
    }
  } else if (a === "delsp") {
    Object.keys(D.orders).forEach(function (pp) {
      Object.keys(D.orders[pp] || {}).forEach(function (kk) {
        if (D.orders[pp][kk].sp === id) o["orders/" + pp + "/" + kk] = null;
      });
    });
  } else if (a === "paidall") {
    if (armed !== "paidall") {
      armed = "paidall";
      render();
      return;
    }
    var anyP = false;
    Object.keys(D.people).forEach(function (pp) {
      var ar3 = archObj("g", D.orders[pp] || {}, D.people[pp].name, pp);
      if (ar3) {
        anyP = true;
        o["hist/" + uid()] = ar3;
        o["orders/" + pp] = null;
      }
    });
    armed = null;
    if (!anyP) {
      render();
      return;
    }
    o["meta/accountPlace"] = null;
  } else if (a === "hday") {
    openH[id] = !openH[id];
    render();
    return;
  } else if (a === "icopick") {
    pickIco = pickIco === b.dataset.i ? null : b.dataset.i;
    render();
    return;
  } else if (a === "icoset") {
    o["items/" + b.dataset.i + "/ic"] = b.dataset.k || null;
    pickIco = null;
  } else if (a === "pgprev") {
    pgGo(pagerIdx - 1);
    return;
  } else if (a === "pgnext") {
    pgGo(pagerIdx + 1);
    return;
  } else if (a === "oth") {
    openO[id] = !openO[id];
    render();
    return;
  } else if (a === "ed") {
    eid = id;
    newEd = false;
    pagerIdx = 0;
    armed = null;
    render();
    return;
  } else if (a === "sc") {
    stsc = id;
    if (id !== "all") {
      eid = id;
      mapsc = id;
      stopIndex = 0;
      mapLast = null;
    }
    phBig = false;
    render();
    window.scrollTo(0, 0);
    return;
  } else if (a === "newed") {
    newEd = !newEd;
    render();
    return;
  } else if (a === "mked") {
    var yr = document.getElementById("ney").value.trim(),
      cn = parseInt(document.getElementById("nen").value, 10);
    if (!yr) return;
    var neid = uid();
    o["ed/" + neid] = {
      year: yr,
      n: cn >= 1 && cn <= 40 ? cn : 12,
      no: parseInt(document.getElementById("nno").value, 10) || nextNo(),
      vo: true,
      t: now,
    };
    var dv = document.getElementById("ned").value;
    if (dv) {
      var dp = dv.split("-");
      o["ed/" + neid].date =
        parseInt(dp[2], 10) + ". " + parseInt(dp[1], 10) + ". " + dp[0];
    }
    eid = neid;
    stsc = mapsc = neid;
    stopIndex = 0;
    newEd = false;
  } else if (a === "deled") {
    var de = b.dataset.e;
    if (armed === "ed" + de) {
      o["ed/" + de] = null;
      o["rt/" + de] = null;
      eid = "";
      armed = null;
    } else {
      armed = "ed" + de;
      render();
      return;
    }
  } else if (a === "votetog") {
    if (!isAdmin()) return;
    var vg = D.ed[b.dataset.e];
    if (!vg) return;
    o["ed/" + b.dataset.e + "/vo"] = vg.vo ? null : true;
  } else if (a === "votecfm") {
    if (!isAdmin()) return;
    var vt = D.ed[b.dataset.e];
    if (!vt) return;
    var VV = {};
    Object.keys(vt.vote || {}).forEach(function (m) {
      if (!D.mem[m]) return;
      Object.keys(vt.vote[m] || {}).forEach(function (p) {
        if (D.pubs[p] && !D.pubs[p].closed) VV[p] = (VV[p] || 0) + 1;
      });
    });
    if (!Object.keys(VV).length) return;
    if (armed !== "vc" + b.dataset.e) {
      armed = "vc" + b.dataset.e;
      render();
      return;
    }
    armed = null;
    var left = (vt.n || 12) - Object.keys(vt.pubs || {}).length,
      tp = Object.keys(VV)
        .filter(function (p) {
          return !(vt.pubs || {})[p];
        })
        .sort(function (x, y) {
          return (
            VV[y] - VV[x] || D.pubs[x].name.localeCompare(D.pubs[y].name, "sk")
          );
        })
        .slice(0, Math.max(0, left));
    tp.forEach(function (p, ix) {
      var bb = D.pubs[p].beers
        ? Object.keys(D.pubs[p].beers).filter(function (q) {
            return !D.pubs[p].beers[q].off;
          })
        : [];
      o["ed/" + b.dataset.e + "/pubs/" + p] = {
        t: now + ix,
        beer: bb.length === 1 ? D.pubs[p].beers[bb[0]].name : "",
      };
    });
    o["ed/" + b.dataset.e + "/vo"] = null;
    pagerIdx = 0;
  } else if (a === "phpick") {
    var fi = document.getElementById("phf");
    if (fi) fi.click();
    return;
  } else if (a === "retryPhoto") {
    delete PH[id];
    render();
    return;
  } else if (a === "phbig") {
    phBig = !phBig;
    render();
    return;
  } else if (a === "phdel") {
    if (!isAdmin()) return;
    var phe = b.dataset.e;
    if (armed !== "phd" + phe) {
      armed = "phd" + phe;
      render();
      return;
    }
    armed = null;
    photo(phe, { method: "DELETE" }).catch(function () {});
    delete PH[phe];
    o[phe === "cans" ? "cm/ph" : "ed/" + phe + "/ph"] = null;
  } else if (a === "canadd") {
    var cq = ((document.getElementById("canq") || {}).value || "").trim();
    if (!cq) return;
    var nq = norm(cq),
      dbr = CANDB.filter(function (r) {
        return norm(r[0]) === nq;
      })[0];
    if (
      Object.keys(D.cans).some(function (i) {
        return norm(D.cans[i].name) === nq;
      })
    )
      return;
    o["cans/" + uid()] = canFrom(dbr || [cq], now);
  } else if (a === "canall") {
    var hv = {};
    Object.keys(D.cans).forEach(function (i) {
      hv[norm(D.cans[i].name)] = 1;
    });
    CANDB.filter(function (r) {
      return !hv[norm(r[0])];
    }).forEach(function (r, ix) {
      o["cans/" + uid()] = canFrom(r, now + ix);
    });
  } else if (a === "candel") {
    if (!isAdmin()) return;
    if (armed !== "cd" + id) {
      armed = "cd" + id;
      render();
      return;
    }
    armed = null;
    o["cans/" + id] = null;
  } else if (a === "cano") {
    openC = openC === id ? null : id;
    render();
    return;
  } else if (a === "cmeok") {
    if ((D.cm || {}).lock) return;
    var cm0 = document.getElementById("cme"),
      cmv = cm0 ? cm0.value : "",
      old0 = LS.g("cme");
    if (
      !cmv ||
      !D.mem[cmv] ||
      (cmv === old0 && D.cp[cmv]) ||
      (D.cp[cmv] && cmv !== old0)
    )
      return;
    if (old0 && D.cp[old0]) o["cp/" + old0] = null;
    LS.s("cme", cmv);
    o["cp/" + cmv] = true;
  } else if (a === "cmeclr") {
    if ((D.cm || {}).lock) return;
    var me0 = LS.g("cme");
    LS.s("cme", "");
    if (!me0) {
      render();
      return;
    }
    o["cp/" + me0] = null;
  } else if (a === "cprem") {
    if ((D.cm || {}).lock || !isAdmin()) return;
    if (LS.g("cme") === id) LS.s("cme", "");
    o["cp/" + id] = null;
  } else if (a === "crate") {
    var crt = cRater();
    if (!crt || (D.cm || {}).lock) return;
    var cvv = parseInt(b.dataset.v, 10),
      ck = b.dataset.k,
      cur = (((D.cv || {})[id] || {})[crt] || {})[ck];
    o["cv/" + id + "/" + crt + "/" + ck] = cur === cvv ? null : cvv;
    if (!D.cp[crt]) o["cp/" + crt] = true;
  } else if (a === "cmok") {
    if ((D.cm || {}).lock) return;
    var cin = document.querySelector('[data-f="cmn"]'),
      cnn = cin ? parseInt(cin.value, 10) : parseInt((D.cm || {}).n, 10);
    if (isNaN(cnn) || cnn < 1) return;
    if (cnn > 30) cnn = 30;
    o["cm/n"] = cnn;
    o["cm/ok"] = true;
  } else if (a === "cmedit") {
    if (!isAdmin() || (D.cm || {}).lock) return;
    o["cm/ok"] = null;
  } else if (a === "lockeds") {
    if (!isAdmin()) return;
    Object.keys(D.ed).forEach(function (e) {
      if (!D.ed[e].lock) o["ed/" + e + "/lock"] = true;
    });
    umsg = "Ročníky zamknuté.";
  } else if (a === "lockcans") {
    if (!isAdmin() || (D.cm || {}).lock) return;
    o["cm/lock"] = true;
    umsg = "Plechovky zamknuté.";
  } else if (a === "cmlock") {
    if (!isAdmin() || (D.cm || {}).lock) return;
    o["cm/lock"] = true;
  } else if (a === "cexport") {
    try {
      exportCans();
      xMsg = "";
    } catch (x) {
      xMsg = "Export sa nepodaril: " + x.message;
    }
    render();
    return;
  } else if (a === "swdel") {
    if (!isAdmin()) return;
    var sty = b.dataset.t;
    if (sty === "pub") {
      o["pubs/" + id] = null;
      if (openP === id) openP = null;
    } else if (sty === "mem") {
      if (!isAdmin()) return;
      o["mem/" + id] = null;
    } else if (sty === "item") {
      if (!D.items[id]) return;
      o["items/" + id] = null;
    } else if (sty === "can") {
      if (!isAdmin()) return;
      o["cans/" + id] = null;
    } else if (sty === "beer") {
      o["pubs/" + b.dataset.p + "/beers/" + id] = null;
    } else if (sty === "hist") {
      var he2 = D.hist[id];
      if (!he2 || !(isAdmin() || he2.o === DEV)) return;
      o["hist/" + id] = null;
    } else if (sty === "ppl") {
      o["people/" + id] = null;
      o["orders/" + id] = null;
      if (open === id) open = null;
    } else return;
  } else if (a === "pick") {
    var pv = document.getElementById("psel").value;
    if (!pv) return;
    var pbs =
      D.pubs[pv] && D.pubs[pv].beers
        ? Object.keys(D.pubs[pv].beers).filter(function (bb) {
            return !D.pubs[pv].beers[bb].off;
          })
        : [];
    o["ed/" + b.dataset.e + "/pubs/" + pv] = {
      t: now,
      beer: pbs.length === 1 ? D.pubs[pv].beers[pbs[0]].name : "",
    };
  } else if (a === "unpick") {
    var ue = b.dataset.e;
    if (armed === "up" + id) {
      o["ed/" + ue + "/pubs/" + id] = null;
      o["rt/" + ue + "/" + id] = null;
      armed = null;
    } else {
      armed = "up" + id;
      render();
      return;
    }
  } else if (a === "rate") {
    var w = who();
    if (!D.mem[w]) {
      msg = "name";
      render();
      return;
    }
    var rv = parseInt(b.dataset.v, 10),
      rr = ((D.rt[b.dataset.e] || {})[id] || {})[b.dataset.k] || {};
    o["rt/" + b.dataset.e + "/" + id + "/" + b.dataset.k + "/" + w] =
      rr[w] === rv ? null : rv;
  } else if (a === "claim") {
    DEV = id;
    LS.s("dev", id);
    as = "";
    armed = null;
    render();
    return;
  } else if (a === "claimsel") {
    var mcs = document.getElementById("mnsel"),
      mcv = mcs ? mcs.value : "";
    if (!mcv || !D.mem[mcv]) return;
    DEV = mcv;
    LS.s("dev", mcv);
    as = "";
    msg = "";
    render();
    return;
  } else if (a === "savename") {
    var nm = document.getElementById("mn").value.trim();
    if (!nm) return;
    var ex =
      !D.mem[DEV] &&
      Object.keys(D.mem).filter(function (k) {
        return norm(D.mem[k].name) === norm(nm);
      })[0];
    if (ex) {
      DEV = ex;
      LS.s("dev", ex);
      as = "";
      msg = "";
      render();
      return;
    }
    o["mem/" + DEV + "/name"] = nm;
    if (!D.mem[DEV]) o["mem/" + DEV + "/t"] = now;
    msg = "";
  } else if (a === "addmem") {
    var m2 = document.getElementById("mn2").value.trim();
    if (!m2) return;
    o["mem/" + uid()] = { name: m2, t: now };
  } else if (a === "delmem") {
    if (armed === "dm" + id) {
      o["mem/" + id] = null;
      armed = null;
    } else {
      armed = "dm" + id;
      render();
      return;
    }
  } else if (a === "addpub") {
    var pn = document.getElementById("pn").value.trim();
    if (!pn) return;
    var np2 = uid();
    o["pubs/" + np2] = {
      name: pn,
      area: document.getElementById("pa").value.trim(),
      t: now,
    };
    openP = np2;
  } else if (a === "pubtog") {
    openP = openP === id ? null : id;
    armed = null;
    render();
    return;
  } else if (a === "addbeer") {
    var bv = document.getElementById("bn").value.trim();
    if (!bv) return;
    o["pubs/" + id + "/beers/" + uid()] = { name: bv, t: now };
  } else if (a === "delbeer") {
    o["pubs/" + id + "/beers/" + b.dataset.b] = null;
  } else if (a === "delpub") {
    if (armed === "pb" + id) {
      o["pubs/" + id] = null;
      openP = null;
      armed = null;
    } else {
      armed = "pb" + id;
      render();
      return;
    }
  } else if (a === "reseed") {
    o = seedObj(D.pubs);
  } else return;
  W(o);
});
document.addEventListener("change", function (e) {
  var t = e.target,
    sl = t.dataset.sel,
    o2 = {};
  if (t.id === "year") {
    phBig = false;
    const id = t.value;
    newEd = id === "new";
    if (!newEd) {
      if (id !== "all") {
        eid = id;
        mapsc = id;
        stsc = id;
        stopIndex = 0;
      } else if (tsub === "map") mapsc = "all";
      else stsc = "all";
    }
    mapLast = null;
    armed = null;
    render();
    if (mapInst) mapFill(mapInst, true);
    return;
  }
  if (t.id === "stopSelect") {
    selectStop(Number(t.value));
    return;
  }
  if (t.id === "canSelect") {
    canIndex = Number(t.value);
    render();
    return;
  }
  if (t.id === "historyType") {
    hsub = t.value;
    month = "";
    render();
    return;
  }
  if (t.id === "accountPlace") {
    W(
      {
        [(acsub === "ind" ? "ind/" + DEV : "meta") + "/accountPlace"]:
          t.value.trim() || null,
      },
      false,
    );
    return;
  }

  if (
    (sl === "beer" || sl === "miss" || t.dataset.f === "en") &&
    D.ed[t.dataset.e] &&
    D.ed[t.dataset.e].lock
  ) {
    render();
    return;
  }
  if (sl) {
    if (sl === "crater") {
      crater = t.value;
      render();
      return;
    }
    if (sl === "as") {
      as = t.value;
      render();
      return;
    }
    if (sl === "merge") {
      var to = t.value,
        fr = t.dataset.m;
      if (!to || !D.mem[to] || !D.mem[fr]) {
        render();
        return;
      }
      if (
        !confirm(
          "Zlúčiť „" +
            D.mem[fr].name +
            "“ do „" +
            D.mem[to].name +
            "“? Hodnotenia sa presunú a pôvodné meno zmizne.",
        )
      ) {
        render();
        return;
      }
      if (DEV === fr) {
        DEV = to;
        LS.s("dev", to);
      }
      W(mergeObj(D, fr, to));
      return;
    }
    if (sl === "beer")
      o2["ed/" + t.dataset.e + "/pubs/" + t.dataset.id + "/beer"] =
        t.value || null;
    else if (sl === "miss") {
      if (!D.mem[who()]) {
        msg = "name";
        render();
        return;
      }
      o2["ed/" + t.dataset.e + "/miss/" + who()] = t.value || null;
    }
    W(o2);
    return;
  }
  if (t.dataset.f === "unlockpw") {
    if (!isAdmin()) {
      render();
      return;
    }
    var upv = t.value.trim();
    if (!upv) {
      return;
    }
    if (hpin(upv) !== D.meta.apin) {
      umsg = "Nesprávne heslo.";
      render();
      return;
    }
    umsg = "Odomknuté.";
    Object.keys(D.ed).forEach(function (e) {
      if (D.ed[e].lock) o2["ed/" + e + "/lock"] = null;
    });
    if ((D.cm || {}).lock) o2["cm/lock"] = null;
    if (Object.keys(o2).length) W(o2);
    else render();
    return;
  }
  if (t.dataset.f === "cmn") {
    return;
  }
  if (t.dataset.f === "ctip") {
    var ctr = cRater();
    if (!ctr || (D.cm || {}).lock) {
      render();
      return;
    }
    o2["ct/" + t.dataset.s + "/" + ctr] = t.value || null;
    if (!D.cp[ctr]) o2["cp/" + ctr] = true;
    W(o2);
    return;
  }
  if (t.dataset.f === "cansw") {
    if (!isAdmin()) {
      render();
      return;
    }
    o2["ca/" + t.dataset.s] = t.value || null;
    W(o2);
    return;
  }
  if (
    t.dataset.f === "cname" ||
    t.dataset.f === "cvol" ||
    t.dataset.f === "cabv"
  ) {
    var cid = t.dataset.id,
      fv = t.value.trim();
    if (!D.cans[cid]) {
      render();
      return;
    }
    if (t.dataset.f === "cname") {
      if (!fv) {
        render();
        return;
      }
      o2["cans/" + cid + "/name"] = fv;
    } else {
      var nn = fv.replace(",", ".");
      if (fv && isNaN(parseFloat(nn))) {
        render();
        return;
      }
      o2["cans/" + cid + "/" + (t.dataset.f === "cvol" ? "vol" : "abv")] = fv
        ? t.dataset.f === "cvol"
          ? String(Math.round(parseFloat(nn)))
          : String(parseFloat(nn)).replace(".", ",")
        : null;
    }
    W(o2);
    return;
  }
  if (t.dataset.f === "phf") {
    phUpload(t);
    return;
  }
  if (t.dataset.f === "ppos") {
    var pe = t.dataset.e,
      Ep = D.ed[pe];
    if (!Ep || Ep.lock) {
      render();
      return;
    }
    var ord = byT(Ep.pubs || {}),
      ix = stopIndex,
      nv = parseInt(t.value, 10);
    if (isNaN(nv) || !ord[ix]) {
      render();
      return;
    }
    nv = Math.max(1, Math.min(ord.length, nv)) - 1;
    if (nv === ix) {
      render();
      return;
    }
    ord.splice(nv, 0, ord.splice(ix, 1)[0]);
    var base = Math.min.apply(
      null,
      ord.map(function (p) {
        return Ep.pubs[p].t || 0;
      }),
    );
    ord.forEach(function (p, j) {
      if ((Ep.pubs[p].t || 0) !== base + j)
        o2["ed/" + pe + "/pubs/" + p + "/t"] = base + j;
    });
    stopIndex = nv;
    W(o2);
    return;
  }
  if (t.dataset.f === "vote") {
    var ve = D.ed[t.dataset.e];
    if (!ve || ve.lock) {
      render();
      return;
    }
    if (!D.mem[who()]) {
      msg = "name";
      render();
      return;
    }
    if (
      t.checked &&
      Object.keys((ve.vote || {})[who()] || {}).length >= (ve.n || 12)
    ) {
      render();
      return;
    }
    o2["ed/" + t.dataset.e + "/vote/" + who() + "/" + t.dataset.id] = t.checked
      ? true
      : null;
    W(o2);
    return;
  }
  if (t.dataset.f === "en") {
    var cn = parseInt(t.value, 10);
    if (cn >= 1 && cn <= 40) {
      o2["ed/" + t.dataset.e + "/n"] = cn;
      W(o2);
    } else render();
    return;
  }
  if (t.dataset.f === "bname") {
    var nv = t.value.trim(),
      pb = D.pubs[t.dataset.id],
      ob = pb && pb.beers && pb.beers[t.dataset.b];
    if (!nv || !ob) {
      render();
      return;
    }
    var old = ob.name;
    o2["pubs/" + t.dataset.id + "/beers/" + t.dataset.b + "/name"] = nv;
    Object.keys(D.ed).forEach(function (e) {
      var sp = (D.ed[e].pubs || {})[t.dataset.id];
      if (sp && norm(sp.beer || "") === norm(old))
        o2["ed/" + e + "/pubs/" + t.dataset.id + "/beer"] = nv;
    });
    W(o2);
    return;
  }
  if (
    (t.dataset.f === "pclosed" || t.dataset.f === "minactive") &&
    !isAdmin()
  ) {
    render();
    return;
  }
  if (t.dataset.f === "liq") {
    o2["items/" + t.dataset.i + "/liq"] = !!t.checked;
    W(o2);
    return;
  }
  if (t.dataset.f === "btap") {
    o2["pubs/" + t.dataset.id + "/beers/" + t.dataset.b + "/off"] = t.checked
      ? null
      : true;
    W(o2);
    return;
  }
  if (t.dataset.f === "pclosed") {
    o2["pubs/" + t.dataset.id + "/closed"] = t.checked ? true : null;
    W(o2);
    return;
  }
  if (t.dataset.f === "pname" || t.dataset.f === "parea") {
    var pv2 = t.value.trim();
    if (t.dataset.f === "pname" && !pv2) {
      render();
      return;
    }
    o2[
      "pubs/" + t.dataset.id + "/" + (t.dataset.f === "pname" ? "name" : "area")
    ] = pv2;
    W(o2);
    return;
  }
  if (t.dataset.f === "minactive") {
    o2["mem/" + t.dataset.m + "/inactive"] = t.checked ? true : null;
    W(o2);
    return;
  }
  if (t.dataset.f === "mname") {
    var mv = t.value.trim();
    if (mv) {
      o2["mem/" + t.dataset.m + "/name"] = mv;
      W(o2);
    } else render();
    return;
  }
  if (t.dataset.f === "ishow" && D.items[t.dataset.i]) {
    o2["items/" + t.dataset.i + "/show"] = t.checked ? null : false;
    W(o2);
    return;
  }
  var f = e.target.dataset.f,
    i = e.target.dataset.i;
  if (!f || !D.items[i]) return;
  var o = {};
  if (f === "name") {
    var n = e.target.value.trim();
    if (!n) return;
    o["items/" + i + "/name"] = n;
  } else {
    var v = Number(e.target.value.replace(",", "."));
    if (!e.target.value.trim() || !Number.isFinite(v) || v < 0) {
      render();
      return;
    }
    o["items/" + i + "/price"] = v;
  }
  W(o);
});
document.addEventListener("keydown", function (e) {
  if (
    e.key === "Enter" &&
    e.target.hasAttribute &&
    e.target.hasAttribute("data-enter")
  ) {
    var r = e.target.closest(".add") || e.target.closest(".card"),
      b = r && r.querySelector("button.pri");
    if (b) b.click();
  }
});
start();
