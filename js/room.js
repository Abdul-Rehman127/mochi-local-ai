// The room around Mochi changes with the time of day.

export function timeOfDay(date = new Date()) {
  const h = date.getHours();
  if (h >= 6 && h < 11) return "morning";
  if (h >= 11 && h < 17) return "day";
  if (h >= 17 && h < 20) return "evening";
  return "night";
}

export function isBedtime(date = new Date()) {
  const h = date.getHours();
  return h >= 22 || h < 5;
}

export function updateRoom() {
  document.body.dataset.time = timeOfDay();
}
