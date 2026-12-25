// The home page. Every demonstration is loaded when its section comes near: before that nothing is asked for but the sky of tonight.
const $ = id => document.getElementById(id), root = document.documentElement;
/** Calls f once, when el is less than m pixels away from the window. */
const near = (el, f, m = 500) => { const o = new IntersectionObserver(L => { if (L.some(e => e.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: `${m}px 0px` }); o.observe(el); };
const fail = e => console.error(e);

// photograph
{ const a = $('photo'), d = $('big'), i = d.querySelector('img'); a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey || !d.showModal) return; e.preventDefault(); i.src = a.href; d.showModal(); }); d.addEventListener('click', () => d.close()); }
// citation
const plain = id => $(id).textContent;
for (const b of document.querySelectorAll('[data-copy]')) b.onclick = async () => { const t = plain(b.dataset.copy); try { await navigator.clipboard.writeText(t); $('copied').textContent = 'Copied.'; } catch { if (b.dataset.copy === 'bib') $('bib').closest('details').open = true; const r = document.createRange(); r.selectNodeContents($(b.dataset.copy)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); $('copied').textContent = 'Selected: copy it with the keyboard or the menu.'; } };

const quiet = () => new Promise(r => 'requestIdleCallback' in window ? requestIdleCallback(r, { timeout: 900 }) : setTimeout(r, 200));
const first = async () => { if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true })); await quiet(); const m = await import('./skies.js'); m.tonight($('sky'), { az: 178, fov: 80 }); };
first().catch(fail);
near($('end'), () => import('./skies.js').then(m => m.tonight($('sky2'), { az: 88, fov: 84 })).catch(fail));
near($('night'), () => { root.classList.add('hand'); import('./skies.js').then(m => m.trails($('trails'))).catch(fail); });
near($('circle'), () => import('./circles.js').then(m => m.mount()).catch(fail));
near($('time'), () => import('./watch.js').then(m => m.mount()).catch(fail));
near($('press'), () => import('./press.js').then(m => m.mount()).catch(fail));
near($('target'), () => import('./target.js').then(m => m.mount()).catch(fail));
document.body.dataset.ready = '1';
