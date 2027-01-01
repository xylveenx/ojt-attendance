// Shows the last loaded data at once, then replaces it if the server has something newer.
const read = key => { try { return JSON.parse(localStorage.getItem(`c:${key}`)); } catch { return null; } };
export async function swr(key, fetcher, show) {
  const old = read(key);
  if (old !== null) show(old);
  const fresh = await fetcher();
  if (JSON.stringify(fresh) !== JSON.stringify(old)) {
    try { localStorage.setItem(`c:${key}`, JSON.stringify(fresh)); } catch { /* storage full: just show it */ }
    show(fresh);
  }
}
