import express from 'express';
import * as authController from '../controllers/auth.controller';
import { protect } from '../middlewares/auth';

const router = express.Router();

// Routes d'authentification
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/logout', authController.logout);

// Route protégée pour obtenir les informations de l'utilisateur connecté
router.get('/me', protect, authController.getCurrentUser);

export default router;
