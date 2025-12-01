// Version de l'application - À MODIFIER à chaque mise à jour
const APP_VERSION = '2.2.0';
const CACHE_NAME = `colombe-cache-v${APP_VERSION}`;

// Fichiers à mettre en cache pour le fonctionnement offline
const STATIC_CACHE_URLS = [
  '/',
  './index.html',
  './manifest.json',
  './icon-72x72.png',
  './icon-96x96.png',
  './icon-128x128.png',
  './icon-144x144.png',
  './icon-152x152.png',
  './icon-192x192.png',
  './icon-384x384.png',
  './icon-512x512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.28/jspdf.plugin.autotable.min.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-firestore.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-storage.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-messaging.js'
];

// Clé publique VAPID
const VAPID_PUBLIC_KEY = 'BFc44CIL4VykUiY8_17s_HbUm5pRqhNhlFcy35H0XKuyFIq-2472MTfMZBfKMxW81DCHTkRB4xy_WaH-f3Ik2TM';

// Installation du Service Worker
self.addEventListener('install', (event) => {
  console.log(`🔄 Service Worker installé - Version ${APP_VERSION}`);
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('📦 Mise en cache des ressources statiques');
        return cache.addAll(STATIC_CACHE_URLS);
      })
      .then(() => {
        console.log('✅ Toutes les ressources sont en cache');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('❌ Erreur lors de l\'installation du cache:', error);
      })
  );
});

// Activation du Service Worker
self.addEventListener('activate', (event) => {
  console.log('🚀 Service Worker activé');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          // Supprimer les anciens caches
          if (cacheName !== CACHE_NAME) {
            console.log(`🗑️ Suppression de l'ancien cache: ${cacheName}`);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('✅ Nettoyage des anciens caches terminé');
      // Prendre le contrôle de toutes les pages
      return self.clients.claim();
    })
  );
});

// Interception des requêtes
self.addEventListener('fetch', (event) => {
  // Ignorer les requêtes non-GET et les requêtes Firebase
  if (event.request.method !== 'GET' || 
      event.request.url.includes('firebase') ||
      event.request.url.includes('googleapis')) {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        // Retourner la réponse en cache si elle existe
        if (cachedResponse) {
          return cachedResponse;
        }

        // Sinon, faire la requête réseau
        return fetch(event.request)
          .then((response) => {
            // Vérifier si la réponse est valide
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // Cloner la réponse pour la mettre en cache
            const responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          })
          .catch(() => {
            // En cas d'erreur réseau, on pourrait retourner une page offline personnalisée
            // Pour l'instant, on laisse l'erreur se propager
            console.log('🌐 Mode hors ligne - Requête échouée:', event.request.url);
          });
      })
  );
});

// Gestion des messages depuis l'application
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'GET_VERSION') {
    event.ports[0].postMessage(APP_VERSION);
  }
  
  if (event.data && event.data.type === 'GET_VAPID_PUBLIC_KEY') {
    event.ports[0].postMessage(VAPID_PUBLIC_KEY);
  }
});

// Gestion des notifications push
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch (error) {
    data = {
      title: 'CS La Colombe',
      body: 'Nouvelle notification',
      icon: '/icon-192x192.png'
    };
  }

  const options = {
    body: data.body || 'Nouvelle notification hubrilink',
    icon: data.icon || 'icon-192x192.png',
    badge: 'icon-72x72.png',
    vibrate: [100, 50, 100],
    data: data.data || { url: '/' },
    actions: [
      {
        action: 'open',
        title: 'Ouvrir'
      },
      {
        action: 'close',
        title: 'Fermer'
      }
    ],
    tag: data.tag || 'notification',
    renotify: true,
    requireInteraction: data.requireInteraction || false
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'CS La Colombe', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'open') {
    event.waitUntil(
      clients.matchAll({ 
        type: 'window',
        includeUncontrolled: true 
      }).then((clientList) => {
        // Si une fenêtre est déjà ouverte, la mettre au premier plan
        for (const client of clientList) {
          if (client.url.includes('index.html') && 'focus' in client) {
            return client.focus();
          }
        }
        
        // Sinon, ouvrir une nouvelle fenêtre
        if (clients.openWindow) {
          const url = event.notification.data?.url || '/';
          return clients.openWindow(url);
        }
      })
    );
  }
});

// Gestion des abonnements push
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('🔄 Abonnement push modifié');
  
  event.waitUntil(
    self.registration.pushManager.getSubscription()
      .then((subscription) => {
        if (subscription) {
          // Envoyer le nouvel abonnement au serveur
          return fetch('/api/update-subscription', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              oldSubscription: event.oldSubscription,
              newSubscription: subscription
            })
          });
        }
      })
      .catch((error) => {
        console.error('❌ Erreur mise à jour abonnement:', error);
      })
  );
});

// Vérification des mises à jour en arrière-plan
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    console.log('🔄 Synchronisation en arrière-plan');
    event.waitUntil(doBackgroundSync());
  }
});

async function doBackgroundSync() {
  try {
    // Synchroniser les données hors ligne
    const cache = await caches.open(CACHE_NAME);
    const requests = await cache.keys();
    
    console.log(`🔄 Synchronisation de ${requests.length} requêtes`);
    
    // Ici vous pouvez implémenter la synchronisation des données
    // avec Firebase lorsque la connexion est rétablie
    return Promise.resolve();
    
  } catch (error) {
    console.error('❌ Erreur synchronisation arrière-plan:', error);
    return Promise.reject(error);
  }
}

// Gestionnaire pour les événements de périodicité (pour les mises à jour périodiques)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-updates') {
    console.log('🔄 Vérification périodique des mises à jour');
    event.waitUntil(checkForUpdates());
  }
});

async function checkForUpdates() {
  try {
    // Vérifier les mises à jour de l'application
    const response = await fetch('/manifest.json', {
      cache: 'no-store'
    });
    
    if (response.ok) {
      const manifest = await response.json();
      // Comparer avec la version actuelle
      console.log('🔍 Vérification version:', manifest.version);
    }
    
    return Promise.resolve();
  } catch (error) {
    console.error('❌ Erreur vérification mises à jour:', error);
    return Promise.reject(error);
  }
}

// Fonction pour afficher des notifications de fond
function showBackgroundNotification(title, options) {
  self.registration.showNotification(title, {
    body: options.body,
    icon: options.icon || '/icon-192x192.png',
    badge: '/icon-72x72.png',
    tag: options.tag || 'background',
    silent: options.silent || false,
    requireInteraction: options.requireInteraction || false,
    data: options.data || {}
  });
}

// Écouter les messages depuis les pages
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    showBackgroundNotification(event.data.title, event.data.options);
  }
});

// Gestion des erreurs
self.addEventListener('error', (event) => {
  console.error('❌ Erreur Service Worker:', event.error);
});

self.addEventListener('unhandledrejection', (event) => {
  console.error('❌ Rejet non géré Service Worker:', event.reason);
});