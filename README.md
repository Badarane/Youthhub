# YouthHub API

API backend pour l'application YouthHub, une plateforme de gestion d'événements pour les groupes de jeunes.

## Fonctionnalités

- Authentification utilisateur (inscription, connexion, déconnexion)
- Gestion des profils utilisateurs
- Création et gestion d'événements
- Inscription aux événements
- Gestion des paiements
- Système de notifications
- API RESTful complète

## Prérequis

- Node.js (v18 ou supérieur)
- PostgreSQL (v14 ou supérieur)
- npm (v9 ou supérieur) ou yarn (v1.22 ou supérieur)

## Installation

1. **Cloner le dépôt**
   ```bash
   git clone https://github.com/votre-username/youth-hub.git
   cd youth-hub/backend
   ```

2. **Installer les dépendances**
   ```bash
   npm install
   # ou
   yarn
   ```

3. **Configurer l'environnement**
   - Copier le fichier `.env.example` vers `.env`
   - Mettre à jour les variables d'environnement selon votre configuration

4. **Configurer la base de données**
   ```bash
   npx prisma migrate dev --name init
   ```

5. **Générer le client Prisma**
   ```bash
   npx prisma generate
   ```

## Démarrage en mode développement

```bash
# Démarrer le serveur en mode développement
npm run dev

# L'API sera disponible à l'adresse : http://localhost:5000
```

## Déploiement en production

1. **Construire l'application**
   ```bash
   npm run build
   ```

2. **Démarrer l'application**
   ```bash
   npm start
   ```

## Structure du projet

```
backend/
├── src/
│   ├── config/           # Configuration de l'application
│   ├── controllers/      # Contrôleurs pour les routes API
│   ├── middlewares/      # Middlewares personnalisés
│   ├── routes/           # Définition des routes
│   ├── services/         # Logique métier
│   ├── types/            # Définitions de types TypeScript
│   ├── utils/            # Utilitaires et helpers
│   └── validations/      # Schémas de validation
├── prisma/               # Schéma Prisma et migrations
├── .env.example          # Exemple de fichier d'environnement
├── .eslintrc.js          # Configuration ESLint
├── .prettierrc           # Configuration Prettier
├── package.json          # Dépendances et scripts
├── tsconfig.json         # Configuration TypeScript
└── README.md             # Ce fichier
```

## Variables d'environnement

Créez un fichier `.env` à la racine du projet avec les variables suivantes :

```env
# Configuration du serveur
PORT=5000
NODE_ENV=development

# Base de données
DATABASE_URL="postgresql://user:password@localhost:5432/youthhub?schema=public"

# JWT
JWT_SECRET=votre_clé_secrète_très_longue_et_sécurisée
JWT_EXPIRES_IN=90d
JWT_COOKIE_EXPIRES_IN=90

# Email (optionnel pour les fonctionnalités futures)
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_USERNAME=votre_email@exemple.com
EMAIL_PASSWORD=votre_mot_de_passe
EMAIL_FROM=no-reply@youthhub.example.com
```

## API Documentation

Une fois l'application démarrée, vous pouvez accéder à la documentation de l'API à l'adresse :
- `/api-docs` (en développement)

## Tests

```bash
# Lancer les tests
npm test

# Lancer les tests avec couverture de code
npm test -- --coverage
```

## Linting

```bash
# Vérifier le code avec ESLint
npm run lint

# Corriger automatiquement les problèmes de formatage
npm run format
```

## Contribution

1. Forkez le projet
2. Créez une branche pour votre fonctionnalité (`git checkout -b feature/ma-nouvelle-fonctionnalite`)
3. Committez vos changements (`git commit -am 'Ajouter une nouvelle fonctionnalité'`)
4. Poussez vers la branche (`git push origin feature/ma-nouvelle-fonctionnalite`)
5. Créez une Pull Request

## Licence

Ce projet est sous licence MIT - voir le fichier [LICENSE](LICENSE) pour plus de détails.

## Auteurs

- [Votre Nom](https://github.com/votre-username)

---

Développé avec ❤️ pour les groupes de jeunes
