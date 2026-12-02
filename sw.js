// Service worker do MoLeDo: só cuida da notificação da secretária.
// Não guarda nem intercepta nada do app (sem cache).
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  e.waitUntil(
    self.registration.showNotification('📲 Secretária MoLeDo', {
      body: 'Novo atendimento passado para o técnico. Toque para ver.',
      tag: 'secretaria',
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 100, 200],
    }).then(function () {
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    }).then(function (lista) {
      lista.forEach(function (c) { c.postMessage('secretaria-aviso'); });
    })
  );
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (lista) {
      for (var i = 0; i < lista.length; i++) {
        if ('focus' in lista[i]) {
          lista[i].postMessage('secretaria-aviso');
          return lista[i].focus();
        }
      }
      return self.clients.openWindow('./#secretaria');
    })
  );
});
