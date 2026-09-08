// ChatCRM Service Worker - Native System Push Notifications & Tab Visibility Sync

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle incoming Web Push notifications from server
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch (e) {
    try {
      payload = { title: 'ChatCRM', body: event.data.text() };
    } catch (e2) {
      payload = { title: 'ChatCRM', body: 'New message received' };
    }
  }

  const data = payload.data || {};

  // Handle silent notification clear event sent when conversation is read on another device
  if (payload.action === 'clear_notification' || data.action === 'clear_notification') {
    const targetTag = payload.tag || data.tag;
    event.waitUntil(
      self.registration.getNotifications({ tag: targetTag }).then((notifications) => {
        notifications.forEach((notification) => notification.close());
      })
    );
    return;
  }

  const title = payload.title || data.sender_name || 'ChatCRM';
  const body = payload.body || 'New message received';
  const icon = payload.icon || data.sender_avatar || '/icon.png';
  const badge = payload.badge || '/icon.png';
  const image = payload.image || null;
  const tag = payload.tag || (data.conversation_id ? `conv_${data.conversation_id}` : 'chatcrm_msg');

  const notificationOptions = {
    body: body,
    icon: icon,
    badge: badge,
    tag: tag,
    data: data,
    vibrate: [250, 100, 250],
    renotify: true,
    requireInteraction: false,
    silent: false,
  };

  if (image) {
    notificationOptions.image = image;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      let isActivelyViewingChatOnScreen = false;

      for (const client of windowClients) {
        const isFocused = client.focused;
        const isVisible = client.visibilityState === 'visible';
        if (isVisible) {
          try {
            const clientUrl = new URL(client.url);
            const isChatPath = clientUrl.pathname.includes('/chat') || clientUrl.pathname === '/';
            const currentConvId = clientUrl.searchParams.get('conversation_id');
            if (isChatPath && (isFocused || String(currentConvId) === String(data.conversation_id))) {
              isActivelyViewingChatOnScreen = true;
              break;
            }
          } catch (e) {}
        }
      }

      // Notify open window clients for in-app UI updates
      windowClients.forEach((client) => {
        client.postMessage({
          type: 'PUSH_NOTIFICATION_RECEIVED',
          payload: payload,
        });
      });

      // If user is actively on the chat page with ChatCRM on screen, suppress native OS bar notification
      if (isActivelyViewingChatOnScreen) {
        return;
      }

      // If user does not have ChatCRM on screen (another tab, backgrounded, phone locked, or PWA in background) -> trigger native system bar notification
      return self.registration.showNotification(title, notificationOptions);
    })
  );
});

// Handle notification tap / click event
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const targetUrl = data.url || (data.conversation_id ? `/?conversation_id=${data.conversation_id}` : '/');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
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
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
