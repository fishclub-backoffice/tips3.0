// Tip calculator – offline support.
// Network first (so updates arrive when online), cached copy when offline.
var CACHE = 'cdv-tip-v1';
var INDEX = new URL('index.html', self.registration.scope).href;
var ROOT = self.registration.scope;

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return fetch(INDEX, { cache: 'reload' }).then(function (r) {
        if (r.ok) { c.put(INDEX, r.clone()); c.put(ROOT, r); }
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function fromNetwork(req, ms) {
  return new Promise(function (resolve, reject) {
    var t = setTimeout(reject, ms);
    fetch(req).then(function (r) { clearTimeout(t); resolve(r); }, function (err) { clearTimeout(t); reject(err); });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // The page itself
  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith(
      fromNetwork(req, 4000).then(function (r) {
        if (r && r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(INDEX, copy); }); }
        return r;
      }).catch(function () {
        return caches.match(INDEX).then(function (hit) { return hit || caches.match(ROOT); });
      })
    );
    return;
  }

  // Fonts: use cache, refresh in background (fall back to system fonts if never cached)
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(CACHE).then(function (c) {
        return c.match(req).then(function (hit) {
          var net = fetch(req).then(function (r) { c.put(req, r.clone()); return r; }).catch(function () { return hit; });
          return hit || net;
        });
      })
    );
  }
});
