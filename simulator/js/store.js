// Browser storage. Everything still works when storage is not available.
const at = (k, s) => ({ get(d) { try { return JSON.parse(s().getItem(k)) ?? d; } catch { return d; } }, set(v) { try { s().setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }, clear() { try { s().removeItem(k); } catch { /* idem */ } } });
export const archive = at('fas2-archive', () => localStorage), equation = at('fas2-equation', () => localStorage), observer = at('fas2-observer', () => localStorage), figures = at('fas2-figures', () => localStorage), session = at('fas2-session', () => sessionStorage);
