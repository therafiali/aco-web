self.addEventListener('push', (event) => {
  let payload = { title: "Today's tip", body: '' }
  try {
    payload = { ...payload, ...(event.data ? event.data.json() : {}) }
  } catch {
    payload.body = event.data ? event.data.text() : ''
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || "Today's tip", {
      body: payload.body || '',
      icon: '/icon-192.png',
      data: { url: '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = event.notification.data?.url || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const windowClient of windows) {
        if ('focus' in windowClient) return windowClient.focus()
      }
      return self.clients.openWindow(target)
    }),
  )
})
