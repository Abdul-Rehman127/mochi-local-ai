// Mochi's pet side: hunger, mood, stars and little unlockables.
// Gentle by design: Mochi can get hungry and sleepy, but nothing bad ever happens.

const KEY = "mochi.pet.v1";

export const ITEMS = [
  { id: "bow", name: "Pink bow", cost: 5 },
  { id: "leaf", name: "Leaf sprout", cost: 10 },
  { id: "party", name: "Party hat", cost: 15 },
  { id: "star", name: "Star clip", cost: 25 },
];

const HUNGER_PER_HOUR = 4; // full to hungry in about 19 hours
const HUNGER_FLOOR = 10;

const fresh = () => ({
  hunger: 80,
  stars: 0,
  owned: [],
  equipped: null,
  lastSeen: Date.now(),
  lastDay: "",
  streak: 0,
  fed: 0,
  species: "mochi",
  picked: false,
});

export function loadPet() {
  try {
    const raw = localStorage.getItem(KEY);
    const p = raw ? { ...fresh(), ...JSON.parse(raw) } : fresh();
    if (p.species === "pip") p.species = "boo"; // Pip the duckling became Boo the ghost
    return p;
  } catch {
    return fresh();
  }
}

export function savePet(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage blocked */ }
}

const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// Apply time that passed since last visit. Returns what happened so the UI can react.
export function checkIn(p, now = Date.now()) {
  const hours = Math.max(0, (now - p.lastSeen) / 3_600_000);
  const before = p.hunger;
  p.hunger = Math.max(HUNGER_FLOOR, p.hunger - hours * HUNGER_PER_HOUR);
  p.lastSeen = now;

  let bonus = 0;
  const today = dayKey(new Date(now));
  if (p.lastDay !== today) {
    const yesterday = dayKey(new Date(now - 86_400_000));
    p.streak = p.lastDay === yesterday ? p.streak + 1 : 1;
    p.lastDay = today;
    bonus = 3;
    p.stars += bonus;
  }
  savePet(p);
  return { hoursAway: hours, hungerLost: before - p.hunger, bonus, streak: p.streak };
}

export function tick(p, minutes = 1) {
  p.hunger = Math.max(HUNGER_FLOOR, p.hunger - (minutes / 60) * HUNGER_PER_HOUR);
  p.lastSeen = Date.now();
  savePet(p);
}

export function feed(p, amount) {
  p.hunger = Math.min(100, p.hunger + amount);
  p.fed += 1;
  savePet(p);
}

export function addStars(p, n) {
  p.stars += n;
  savePet(p);
}

export const isHungry = (p) => p.hunger < 30;

export function moodWord(p) {
  if (p.hunger < 30) return "hungry";
  if (p.hunger < 60) return "peckish";
  return "happy";
}

export function buy(p, id) {
  const item = ITEMS.find((i) => i.id === id);
  if (!item || p.owned.includes(id) || p.stars < item.cost) return false;
  p.stars -= item.cost;
  p.owned.push(id);
  p.equipped = id;
  savePet(p);
  return true;
}

export function equip(p, id) {
  if (id !== null && !p.owned.includes(id)) return false;
  p.equipped = id;
  savePet(p);
  return true;
}
