// Service worker do MoLeDo: notificação da secretária e (v3.14) cópia do app no celular.
// v3.14: guarda os arquivos do app (HTML, JS, CSS, imagens, Firebase, fontes) no celular.
// Abre na hora com a cópia guardada e, por trás, baixa a versão nova para a próxima abertura.
// Dados (Firestore, login, Worker, Zebra) NUNCA passam pela cópia: vão sempre direto pela internet.
// v3.7: a notificação já mostra o aviso (o Worker manda cifrado, o navegador abre sozinho)
// e o URGENTE vibra mais forte. Celular inscrito antes da v3.7 recebe só o toque: aí a
// notificação pergunta ao Worker apenas se o aviso mais novo é urgente (sem nome nem telefone).
var SINAL_URL = 'https://moledo-secretaria.moledoeletrotech.workers.dev/sinal';

// v3.20: o nome da cópia muda a cada versão. Ao chegar versão nova, a cópia antiga é apagada inteira,
// para nunca misturar tela nova com arquivo velho (foi o erro do bloco de nota na 3.19).
// Ao subir versão, troque também este número.
var CACHE_APP = 'moledo-app-v3.20';

// Busca na internet conferindo com o GitHub (sem usar arquivo velho do navegador; se não mudou, vem rápido).
function buscarFresco(req, url) {
  if (url.origin === self.location.origin && req.mode !== 'navigate') return fetch(url.href, { cache: 'no-cache' });
  return fetch(req);
}

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.map(function (n) {
        if (n.indexOf('moledo-app-') === 0 && n !== CACHE_APP) return caches.delete(n);
      }));
    }).catch(function () {}).then(function () { return self.clients.claim(); })
  );
});

function podeGuardar(url) {
  if (url.origin === self.location.origin) return url.pathname.slice(-6) !== '/sw.js';
  if (url.href.indexOf('https://www.gstatic.com/firebasejs/') === 0) return true;
  return url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com';
}

// Na primeira vez o app abre antes do service worker existir: a página manda a lista
// dos arquivos que acabou de usar e eles são guardados (vêm do cache do navegador, sem gastar internet).
self.addEventListener('message', function (e) {
  var d = e.data;
  if (!d || d.tipo !== 'guardar-app' || !Array.isArray(d.urls)) return;
  e.waitUntil(caches.open(CACHE_APP).then(function (cache) {
    return Promise.all(d.urls.slice(0, 400).map(function (u) {
      var url;
      try { url = new URL(u, self.registration.scope); } catch (err) { return null; }
      if (!podeGuardar(url)) return null;
      var pagina = url.origin === self.location.origin && url.pathname === new URL(self.registration.scope).pathname;
      var chave = pagina ? self.registration.scope : url.href;
      return cache.match(chave, pagina ? { ignoreSearch: true } : undefined).then(function (ja) {
        if (ja) return null;
        return fetch(url.href, url.origin === self.location.origin ? { cache: 'no-cache' } : undefined).then(function (r) {
          if (r && (r.ok || r.type === 'opaque') && !r.redirected) return cache.put(chave, r);
        }).catch(function () {});
      });
    }));
  }).catch(function () {}));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (!podeGuardar(url)) return;
  var navegacao = req.mode === 'navigate';
  // A página do app é guardada numa chave só (o QR abre com ?robo=..., o resto da URL é igual).
  // v3.18: a página do técnico (tecnico.html) tem chave própria, para não trocar a página do app.
  var raiz = new URL(self.registration.scope).pathname;
  var ehApp = url.pathname === raiz || url.pathname === raiz + 'index.html';
  var chave = navegacao ? (ehApp ? self.registration.scope : url.origin + url.pathname) : req;
  e.respondWith(
    caches.open(CACHE_APP).then(function (cache) {
      return cache.match(chave, navegacao ? { ignoreSearch: true } : undefined).then(function (guardado) {
        var daRede = buscarFresco(req, url).then(function (r) {
          if (r && (r.ok || r.type === 'opaque') && !(navegacao && r.redirected)) cache.put(chave, r.clone()).catch(function () {});
          return r;
        });
        if (guardado) {
          e.waitUntil(daRede.catch(function () {}));
          return guardado;
        }
        return daRede;
      });
    }).catch(function () { return fetch(req); })
  );
});

function lerAviso(e) {
  if (!e.data) return null;
  try {
    var j = e.data.json();
    if (j && typeof j === 'object' && (j.t || j.b)) return j;
  } catch (err) {}
  return null;
}

function buscarSinal() {
  var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  var limite = setTimeout(function () { if (ctrl) ctrl.abort(); }, 4000);
  return fetch(SINAL_URL, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .catch(function () { return {}; })
    .then(function (j) { clearTimeout(limite); return j && j.u ? { u: 1 } : null; });
}

self.addEventListener('push', function (e) {
  var aviso = lerAviso(e);
  e.waitUntil(
    (aviso ? Promise.resolve(aviso) : buscarSinal()).then(function (a) {
      var urgente = !!(a && a.u);
      var titulo = a && a.t ? String(a.t).slice(0, 120) : (urgente ? '🔴 URGENTE · Secretária MoLeDo' : '📲 Secretária MoLeDo');
      if (a && a.t && !urgente) titulo = '📲 ' + titulo;
      var corpo = a && a.b ? String(a.b).slice(0, 200) : 'Novo atendimento passado para o técnico. Toque para ver.';
      var id = a && typeof a.id === 'string' ? a.id.slice(0, 120) : '';
      return self.registration.showNotification(titulo, {
        body: corpo,
        tag: id ? 'secretaria-' + id : 'secretaria',
        renotify: true,
        requireInteraction: true,
        vibrate: urgente ? [400, 150, 400, 150, 400, 150, 800] : [200, 100, 200],
        data: { id: id },
      }).then(function () {
        return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      }).then(function (lista) {
        // O app aberto mostra o aviso na hora (a lista da nuvem pode demorar até 1 minuto).
        var msg = id ? { tipo: 'secretaria-aviso', aviso: { id: id, t: a.t || '', b: a.b || '', u: urgente ? 1 : 0 } } : 'secretaria-aviso';
        lista.forEach(function (c) { c.postMessage(msg); });
      });
    })
  );
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var id = e.notification.data && e.notification.data.id ? e.notification.data.id : '';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (lista) {
      for (var i = 0; i < lista.length; i++) {
        if ('focus' in lista[i]) {
          lista[i].postMessage({ tipo: 'secretaria-aviso', abrir: true, id: id });
          return lista[i].focus();
        }
      }
      return self.clients.openWindow('./#secretaria');
    })
  );
});
