const express = require('express');
const admin = require('firebase-admin');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Initialiser Firebase Admin SDK
const serviceAccount = require('./service-account-key.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://theo1d.firebaseio.com"
});

// Clé privée VAPID
const VAPID_PRIVATE_KEY = "9N4IWnFhXaAqnIrVceIrltkwT1BoFVRoJrY2EJIiRv8";

// Route pour envoyer des notifications
app.post('/api/send-notification', async (req, res) => {
  try {
    const { token, title, body, data } = req.body;
    
    if (!token) {
      return res.status(400).json({ error: 'Token FCM requis' });
    }
    
    const message = {
      token: token,
      notification: {
        title: title || 'CS La Colombe',
        body: body || 'Nouvelle notification'
      },
      data: data || {},
      webpush: {
        notification: {
          icon: 'https://your-domain.com/icon-192x192.png',
          badge: 'https://your-domain.com/icon-72x72.png',
          vibrate: [100, 50, 100]
        },
        fcmOptions: {
          link: data?.url || 'https://your-domain.com'
        }
      }
    };
    
    const response = await admin.messaging().send(message);
    
    console.log('Notification envoyée avec succès:', response);
    res.json({ success: true, messageId: response });
    
  } catch (error) {
    console.error('Erreur envoi notification:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route pour envoyer des notifications à un groupe de parents
app.post('/api/send-notification-to-parents', async (req, res) => {
  try {
    const { parentMatricules, title, body, data } = req.body;
    
    if (!parentMatricules || !Array.isArray(parentMatricules)) {
      return res.status(400).json({ error: 'Liste de matricules parents requise' });
    }
    
    // Récupérer les tokens FCM des parents
    const tokens = [];
    // Ici vous devriez récupérer les tokens depuis votre base de données
    
    if (tokens.length === 0) {
      return res.status(400).json({ error: 'Aucun token FCM trouvé' });
    }
    
    const message = {
      tokens: tokens,
      notification: {
        title: title || 'CS La Colombe',
        body: body || 'Nouvelle notification'
      },
      data: data || {},
      webpush: {
        notification: {
          icon: 'https://your-domain.com/icon-192x192.png',
          badge: 'https://your-domain.com/icon-72x72.png'
        }
      }
    };
    
    const response = await admin.messaging().sendMulticast(message);
    
    console.log(`Notifications envoyées: ${response.successCount} succès, ${response.failureCount} échecs`);
    res.json({ 
      success: true, 
      successCount: response.successCount, 
      failureCount: response.failureCount 
    });
    
  } catch (error) {
    console.error('Erreur envoi notifications groupées:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route pour les notifications de nouvelles notes
app.post('/api/notify-new-grades', async (req, res) => {
  try {
    const { studentMatricule, subject, teacherName, className } = req.body;
    
    // Récupérer le parent de l'élève
    // Récupérer le token FCM du parent
    // Envoyer la notification
    
    const message = {
      token: 'parent_fcm_token_here',
      notification: {
        title: '📊 Nouvelle note publiée',
        body: `${studentName} a une nouvelle note en ${subject}`
      },
      data: {
        type: 'grades',
        page: 'grades',
        studentMatricule: studentMatricule,
        timestamp: new Date().toISOString()
      }
    };
    
    await admin.messaging().send(message);
    
    res.json({ success: true });
    
  } catch (error) {
    console.error('Erreur notification nouvelles notes:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route pour les notifications d'incidents
app.post('/api/notify-incident', async (req, res) => {
  try {
    const { studentMatricule, incidentType, severity } = req.body;
    
    // Même logique que pour les notes
    
    res.json({ success: true });
    
  } catch (error) {
    console.error('Erreur notification incident:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route pour les rappels de paiement
app.post('/api/notify-payment-reminder', async (req, res) => {
  try {
    const { studentMatricule, amount, dueDate } = req.body;
    
    const message = {
      token: 'parent_fcm_token_here',
      notification: {
        title: '💰 Rappel de paiement',
        body: `Paiement de ${amount} FCFA dû le ${dueDate}`
      },
      data: {
        type: 'payments',
        page: 'payments',
        studentMatricule: studentMatricule
      }
    };
    
    await admin.messaging().send(message);
    
    res.json({ success: true });
    
  } catch (error) {
    console.error('Erreur notification rappel paiement:', error);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Serveur de notifications démarré sur le port ${PORT}`);
});