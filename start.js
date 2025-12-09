console.log('Démarrage du serveur...');

const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ message: 'API YouthHub fonctionnelle' }));
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n=== Serveur démarré ===`);
  console.log(`🌍 URL: http://localhost:${PORT}`);
  console.log('======================\n');
});

// Gestion des erreurs
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`❌ Le port ${PORT} est déjà utilisé.`);
  } else {
    console.error('❌ Erreur lors du démarrage du serveur:', error);
  }
  process.exit(1);
});
