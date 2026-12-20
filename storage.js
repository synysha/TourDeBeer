// V1 uses lower-case keys only. Keep both photo and room writes in a disjoint namespace.
const firebase =
  "https://pivny-ucet-default-rtdb.europe-west1.firebasedatabase.app";
const prefix = "TourDeBeer:v2:";
const code = /^[a-z0-9_-]{1,120}$/;
function pref(k) {
  try {
    return localStorage.getItem(prefix + k) || "";
  } catch {
    return "";
  }
}
function remember(k, v) {
  try {
    localStorage.setItem(prefix + k, v);
  } catch {}
}
function validateData(payload) {
  // Identifiers in the original dataset also appear as HTML data attributes.
  if (payload !== null && typeof payload === "object") {
    for (const [key, value] of Object.entries(payload)) {
      if (
        /["'<>\u0000-\u001f]/.test(key) ||
        Object.hasOwn(Object.prototype, key) ||
        key === "prototype"
      )
        throw Error("Neplatný identifikátor v údajoch miestnosti.");
      validateData(value);
    }
  }
  return payload;
}
const requested = new URLSearchParams(location.search).get("r");
const saved = pref("session");
export const session =
  requested && code.test(requested)
    ? "shared:" + requested
    : /^(shared:[a-z0-9_-]{1,120}|copy:[\da-f-]{36})$/.test(saved)
      ? saved
      : "demo";
export const shared = session.startsWith("shared:");
export const demo = session === "demo";
export const room = shared ? session.slice(7) : session;
export const LS = {
  g: (k) => pref(session + ":" + k),
  s: (k, v) => remember(session + ":" + k, v),
};
const cloudKey = "V2_" + room;
const url = firebase + "/rooms/" + cloudKey + ".json";
export function selectSession(id) {
  remember("session", id);
  const next =
    location.pathname + (id.startsWith("shared:") ? "?r=" + id.slice(7) : "");
  if (location.pathname + location.search === next) location.reload();
  else location.replace(next);
}
let connection;
function database() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const req = indexedDB.open("TourDeBeer-V2", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("records");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  return connection;
}
async function record(key, data) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      "records",
      data === undefined ? "readonly" : "readwrite",
    );
    const store = tx.objectStore("records");
    const req =
      data === undefined
        ? store.get(key)
        : data === null
          ? store.delete(key)
          : store.put(data, key);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
async function request(path, options = {}) {
  const res = await fetch(path, {
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout?.(20000),
    ...options,
  });
  if (!res.ok) throw Error("Chyba pripojenia " + res.status);
  return validateData(await res.json());
}
export async function readData() {
  return shared ? request(url) : record(session);
}
export async function writeData(patch, data) {
  if (!shared) return record(session, data);
  return request(url, { method: "PATCH", body: JSON.stringify(patch) });
}
export async function joinRoom(value, defaults) {
  let id = value.trim().toLowerCase();
  if (!code.test(id))
    throw Error("Použi písmená bez diakritiky, čísla, - alebo _.");
  const path = firebase + "/rooms/V2_" + id + ".json";
  if (!(await request(path))) {
    if (!confirm("Miestnosť V2 neexistuje. Vytvoriť novú?")) return;
    await request(path, {
      method: "PUT",
      headers: { "if-match": "null_etag" },
      body: JSON.stringify(defaults),
    });
  }
  selectSession("shared:" + id);
}
export async function photo(id, opts) {
  if (!code.test(id.toLowerCase())) throw Error("Neplatný identifikátor");
  if (shared)
    return fetch(
      firebase + "/photos/" + cloudKey + "/" + encodeURIComponent(id) + ".json",
      { cache: "no-store", referrerPolicy: "no-referrer", ...opts },
    );
  const key = session + "/photo/" + id;
  const v = await record(
    key,
    !opts ? undefined : opts.method === "DELETE" ? null : JSON.parse(opts.body),
  );
  return { ok: true, json: async () => v };
}
export function copies() {
  return JSON.parse(pref("copies") || "[]");
}
export async function backup(id) {
  const v = await record(id + "/archive");
  if (!v) throw Error("Záloha v tomto prehliadači chýba.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(v)], { type: "application/json" }),
  );
  a.download = "TourDeBeer-V1-" + v.date.slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
// Import is strictly read-only against the original Firebase location. The immutable
// snapshot and the editable working data live in separate browser records.
export async function cloneV1(value) {
  const key = value.trim().toLowerCase();
  if (!code.test(key)) throw Error("Skontroluj kód pôvodnej miestnosti.");
  const data = await request(firebase + "/rooms/" + key + ".json");
  if (!data || (!data.items && !data.mem && !data.ed))
    throw Error("Miestnosť V1 sa nenašla.");
  const photos = {};
  const ids = Object.keys(data.ed || {}).filter((id) => data.ed[id].ph);
  if (data.cm?.ph) ids.push("cans");
  for (const e of ids) {
    if (!code.test(e.toLowerCase())) throw Error("Neplatný názov fotky");
    photos[e] = await request(
      firebase + "/photos/" + key + "/" + encodeURIComponent(e) + ".json",
    );
    if (!photos[e]?.d) throw Error("Chýba fotka vo V1. Kópia sa neuložila.");
  }
  const id = "copy:" + crypto.randomUUID(),
    date = new Date().toISOString();
  const db = await database();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("records", "readwrite");
    const store = tx.objectStore("records");
    store.add({ data, photos, date }, id + "/archive");
    store.add(data, id);
    for (const e of ids) store.add(photos[e], id + "/photo/" + e);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  localStorage.setItem(
    prefix + "copies",
    JSON.stringify([{ id, date }, ...copies()]),
  );
  selectSession(id);
}
export function rememberRoom() {
  remember("session", session);
}
