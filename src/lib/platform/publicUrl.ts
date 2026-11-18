// URL of a file under public/ (served next to index.html), respecting a sub-path deploy such as
// GitHub Pages (expo "experiments.baseUrl", which Expo inlines as EXPO_BASE_URL).

export function publicUrl(path: string): string {
  const base = (process.env.EXPO_BASE_URL ?? "").replace(/\/+$/, "");
  return `${base}/${path.replace(/^\/+/, "")}`;
}
