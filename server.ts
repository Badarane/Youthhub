import express from 'express';
import dotenv from 'dotenv';

// Charger les variables d'environnement
dotenv.config();

const app = express();
const port = parseInt(process.env.PORT || '5000', 10);

// Middleware de base
app.use(express.json());

// Route de test
app.get('/', (req, res) => {
  res.json({ message: 'API YouthHub en cours d\'exécution' });
});

// Démarrer le serveur
app.listen(port, '0.0.0.0', () => {
  console.log(`\n=== Serveur démarré ===`);
  console.log(`🌍 URL: http://localhost:${port}`);
  console.log(`⚙️  Mode: ${process.env.NODE_ENV || 'development'}`);
  console.log('======================\n');
});

// Gestion des erreurs de port déjà utilisé
process.on('unhandledRejection', (err) => {
  console.error('Erreur non gérée:', err);
  process.exit(1);
});
