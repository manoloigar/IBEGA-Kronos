export function formatWhen(iso: string, timeZone: string, withZone = false) {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    ...(withZone ? { timeZoneName: "short" as const } : {}),
  }).format(new Date(iso));
}

export function formatWhenShort(iso: string, timeZone: string, withZone = false) {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    ...(withZone ? { timeZoneName: "short" as const } : {}),
  }).format(new Date(iso));
}

export function zoneName(date: Date, timeZone: string) {
  if (timeZone === "America/Mexico_City") return "CST";
  return (
    new Intl.DateTimeFormat("es-MX", { timeZone, timeZoneName: "short" })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value ?? timeZone
  );
}

export function formatDay(iso: string, timeZone: string) {
  const text = new Intl.DateTimeFormat("es-MX", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatIsoDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const text = new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function weekdayShort(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const text = new Intl.DateTimeFormat("es-MX", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)));
  return text.replace(".", "");
}
