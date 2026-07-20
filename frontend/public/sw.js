// ChatCRM Service Worker - Push Notifications & Offline Sync

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle incoming Web Push notifications from server
self.addEventListener('push', (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const { title, body, icon, badge, tag, data } = payload;

    // Handle silent notification clear event sent when conversation is read on another device
    if (payload.action === 'clear_notification' || (data && data.action === 'clear_notification')) {
      const targetTag = payload.tag || (data && data.tag);
      event.waitUntil(
        self.registration.getNotifications({ tag: targetTag }).then((notifications) => {
          notifications.forEach((notification) => notification.close());
        })
      );
      return;
    }

    // Check if the user is actively viewing this specific conversation in a focused window
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
        let isFocusedInSameRoom = false;

        for (const client of windowClients) {
          if (client.focused) {
            const clientUrl = new URL(client.url);
            const currentConvId = clientUrl.searchParams.get('conversation_id');
            if (data && data.conversation_id && String(currentConvId) === String(data.conversation_id)) {
              isFocusedInSameRoom = true;
              break;
            }
          }
        }

        // Send message to active clients for in-app sync / audio cue
        windowClients.forEach((client) => {
          client.postMessage({
            type: 'PUSH_NOTIFICATION_RECEIVED',
            payload: payload,
          });
        });

        // If user is actively viewing this room, suppress native OS push notification
        if (isFocusedInSameRoom) {
          return;
        }

        const notificationOptions = {
          body: body || 'New message received',
          icon: icon || '/icon.png',
          badge: badge || '/icon.png',
          tag: tag || (data && data.conversation_id ? `conv_${data.conversation_id}` : 'chatcrm_msg'),
          data: data || {},
          vibrate: [100, 50, 100],
          renotify: true,
          requireInteraction: false,
          actions: [
            {
              action: 'open',
              title: 'Open Chat',
            },
          ],
        };

        return self.registration.showNotification(title || 'ChatCRM', notificationOptions);
      })
    );
  } catch (err) {
    console.error('[SW] Error parsing push event payload:', err);
  }
});

// Handle notification tap / click event
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const targetUrl = data.url || (data.conversation_id ? `/?conversation_id=${data.conversation_id}` : '/');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // If a matching window client is already open, focus it and navigate
      for (const client of windowClients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client && targetUrl) {
            client.navigate(targetUrl);
          } else {
            client.postMessage({
              type: 'NAVIGATE_CONVERSATION',
              conversation_id: data.conversation_id,
            });
          }
          return;
        }
      }
      // If no window is open, open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
