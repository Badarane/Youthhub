import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { PrismaClient } from './generated/prisma/index.js'; // Ajustez l'extension si nécessaire (.js, .ts, pas d'extension)
import { config as dotenvConfig } from 'dotenv';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import authRoutes from './routes/auth.routes';
import { env } from './config/env';
import { setupSwagger } from './config/swagger';

// Charger les variables d'environnement
console.log('Chargement des variables d\'environnement...');
dotenvConfig();

// Vérifier les variables d'environnement requises
console.log('Vérification des variables d\'environnement...');
console.log('NODE_ENV:', env.NODE_ENV);
console.log('PORT:', env.PORT);
console.log('DATABASE_URL:', env.DATABASE_URL ? '***' : 'non défini');
console.log('JWT_SECRET:', env.JWT_SECRET ? '***' : 'non défini');

// Initialiser l'application Express
console.log('Initialisation de l\'application Express...');
const app = express();
const port = env.PORT;

// Initialiser Prisma Client
console.log('Initialisation du client Prisma...');
export const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
});

// Tester la connexion à la base de données
async function testDatabaseConnection() {
  try {
    console.log('Test de connexion à la base de données...');
    await prisma.$connect();
    console.log('✅ Connexion à la base de données établie avec succès');
  } catch (error) {
    console.error('❌ Erreur de connexion à la base de données:', error);
    process.exit(1);
  }
}

testDatabaseConnection();

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: true, // À remplacer par votre domaine en production
    credentials: true,
  })
);
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

if (env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Routes
app.get('/', (req, res) => {
  res.json({ 
    status: 'success',
    message: 'Bienvenue sur l\'API YouthHub',
    version: '1.0.0',
    environment: env.NODE_ENV,
  });
});

// Routes d'API
app.use('/api/v1/auth', authRoutes);

// Configuration de la documentation Swagger
if (env.NODE_ENV !== 'production') {
  setupSwagger(app);
}

// Gestion des routes non trouvées
app.all('*', notFoundHandler);

// Gestion des erreurs globales
app.use(errorHandler);

// Démarrer le serveur
const server = app.listen(port, '0.0.0.0', () => {
  console.log('\n=== Configuration du serveur ===');
  console.log(`🚀 Serveur démarré sur http://localhost:${port}`);
  console.log(`🌍 Mode: ${env.NODE_ENV}`);
  console.log(`📚 Documentation API: http://localhost:${port}/api-docs`);
  console.log('==============================\n');
});

// Gestion des erreurs de port déjà utilisé
server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`❌ Le port ${port} est déjà utilisé.`);
  } else {
    console.error('❌ Erreur lors du démarrage du serveur:', error);
  }
  process.exit(1);
});

// Gestion de la fermeture propre du serveur
const shutdown = async () => {
  console.log('🛑 Arrêt du serveur...');
  
  // Fermer le serveur
  server.close(async () => {
    console.log('🔌 Serveur arrêté');
    
    // Fermer la connexion à la base de données
    await prisma.$disconnect();
    console.log('🔌 Connexion à la base de données fermée');
    
    process.exit(0);
  });
};

// Gestion des signaux d'arrêt
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Gestion des erreurs non capturées
process.on('unhandledRejection', (err: Error) => {
  console.error('UNHANDLED REJECTION! 💥 Shutting down...');
  console.error(err.name, err.message);
  server.close(() => {
    process.exit(1);
  });
});

process.on('uncaughtException', (err: Error) => {
  console.error('UNCAUGHT EXCEPTION! 💥 Shutting down...');
  console.error(err.name, err.message);
  server.close(() => {
    process.exit(1);
  });
});
