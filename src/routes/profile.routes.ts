import { Router } from 'express';
import { body } from 'express-validator';
import { authenticate } from '../middlewares/auth.middleware';
import { 
  getProfile, 
  updateProfile, 
  changePassword 
} from '../controllers/profile.controller';
import { upload } from '../middlewares/upload.middleware';

const router = Router();

// Middleware d'authentification requis pour toutes les routes
router.use(authenticate);

// Obtenir le profil de l'utilisateur connecté
router.get('/me', getProfile);

// Mettre à jour le profil
router.put(
  '/me',
  upload.single('avatar'),
  [
    body('fullName').optional().trim().isLength({ min: 2 }),
    body('bio').optional().trim(),
    body('phone').optional().trim(),
    body('address').optional().trim(),
  ],
  updateProfile
);

// Changer le mot de passe
router.post(
  '/change-password',
  [
    body('currentPassword').notEmpty().withMessage('Le mot de passe actuel est requis'),
    body('newPassword')
      .isLength({ min: 8 })
      .withMessage('Le mot de passe doit contenir au moins 8 caractères')
      .matches(/\d/)
      .withMessage('Le mot de passe doit contenir au moins un chiffre'),
  ],
  changePassword
);

export default router;
