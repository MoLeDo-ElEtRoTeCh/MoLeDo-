// Service worker do MoLeDo: só cuida da notificação da secretária.
// Não guarda nem intercepta nada do app (sem cache).
// v3.7: a notificação já mostra o aviso (o Worker manda cifrado, o navegador abre sozinho)
// e o URGENTE vibra mais forte. Celular inscrito antes da v3.7 recebe só o toque: aí a
// notificação pergunta ao Worker apenas se o aviso mais novo é urgente (sem nome nem telefone).
var SINAL_URL = 'https://moledo-secretaria.moledoeletrotech.workers.dev/sinal';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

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
