// Notificações do Dayly. Carregado pelo service worker (importScripts).
self.addEventListener('push', event => {
  let d = { title: 'Dayly', body: '', tag: 'dayly' };
  try { d = Object.assign(d, event.data ? event.data.json() : {}); } catch (e) { d.body = event.data ? event.data.text() : ''; }
  event.waitUntil(self.registration.showNotification(d.title, {
    body: d.body, tag: d.tag, icon: '/icon-192.png', badge: '/icon-192.png', data: { tag: d.tag }
  }));
});

// Toque na notificação: abre (ou traz para frente) o app na aba certa.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const tag = (event.notification.data && event.notification.data.tag) || '';
  const tab = tag.startsWith('cardio') ? 'cardio' : { agua: 'agua', peso: 'hoje', treino: 'treino', ciclo: 'ciclo', semana: 'prog' }[tag] || 'hoje';
  const url = '/?abrir=' + tab;
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      c.postMessage({ abrir: tab });
      if ('focus' in c) return c.focus();
    }
    return self.clients.openWindow(url);
  })());
});
