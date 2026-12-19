/* 図面道場：現場で電波が弱くても開けるよう、ファイルを端末に保存する */
const CACHE = 'zumen-v10';
const FILES = ['./', 'index.html', 'css/style.css', 'js/figures.js', 'js/data-lessons.js', 'js/data-quiz.js', 'js/data-play.js', 'js/data-ref.js', 'js/courses.js', 'js/solids.js', 'js/drawings.js', 'js/sheets2.js', 'js/job.js', 'js/works.js', 'js/data-shiji.js', 'js/course-ar.js', 'js/course-bz.js', 'js/course-ex.js', 'js/course-ka.js', 'js/course-kj.js', 'js/course-lw.js', 'js/course-me.js', 'js/course-pj.js', 'js/course-rc.js', 'js/course-sf.js', 'js/course-sj.js', 'js/course-st.js', 'js/course-wd.js', 'js/app.js', 'genba/index.html', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const same = new URL(req.url).origin === self.location.origin;
  e.respondWith(caches.open(CACHE).then(cache => cache.match(req, { ignoreSearch: same }).then(hit => {
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; });
    if (same) return net.catch(() => hit || cache.match('index.html'));  // 自分のファイルは新しいものを優先し、つながらない時は保存分
    return hit || net;                                                    // フォントなどは保存分を優先
  })));
});
