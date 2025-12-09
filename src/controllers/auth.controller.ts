import { Request, Response, NextFunction } from 'express';
import { prisma } from '..';
import { BadRequestError, UnauthorizedError } from '../utils/appError';
import { createSendToken } from '../middlewares/auth';
import bcrypt from 'bcryptjs';

/**
 * @swagger
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       required:
 *         - id
 *         - email
 *         - fullName
 *         - role
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *           description: L'ID unique de l'utilisateur
 *         email:
 *           type: string
 *           format: email
 *           description: L'adresse email de l'utilisateur
 *         fullName:
 *           type: string
 *           description: Le nom complet de l'utilisateur
 *         role:
 *           type: string
 *           enum: [ADMIN, USER]
 *           description: Le rôle de l'utilisateur
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: La date de création du compte
 *
 *     RegisterInput:
 *       type: object
 *       required:
 *         - email
 *         - password
 *         - fullName
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *           description: L'adresse email de l'utilisateur
 *         password:
 *           type: string
 *           format: password
 *           minLength: 8
 *           description: Le mot de passe (minimum 8 caractères, doit contenir une majuscule, une minuscule, un chiffre et un caractère spécial)
 *         fullName:
 *           type: string
 *           description: Le nom complet de l'utilisateur
 *         role:
 *           type: string
 *           enum: [ADMIN, USER]
 *           default: USER
 *           description: Le rôle de l'utilisateur (optionnel, USER par défaut)
 *
 *     LoginInput:
 *       type: object
 *       required:
 *         - email
 *         - password
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *           description: L'adresse email de l'utilisateur
 *         password:
 *           type: string
 *           format: password
 *           description: Le mot de passe de l'utilisateur
 *
 *     AuthResponse:
 *       type: object
 *       properties:
 *         status:
 *           type: string
 *           example: success
 *         token:
 *           type: string
 *           description: Le token JWT pour l'authentification
 *         data:
 *           type: object
 *           properties:
 *             user:
 *               $ref: '#/components/schemas/User'
 *
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         status:
 *           type: string
 *           example: error
 *         message:
 *           type: string
 *           description: Le message d'erreur
 *         error:
 *           type: object
 *           description: Détails supplémentaires sur l'erreur (uniquement en développement)
 */

type RegisterInput = {
  email: string;
  password: string;
  fullName: string;
  role?: 'ADMIN' | 'USER';
};

type LoginInput = {
  email: string;
  password: string;
};

/**
 * @swagger
 * /api/v1/auth/register:
 *   post:
 *     summary: Créer un nouveau compte utilisateur
 *     tags: [Authentification]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterInput'
 *     responses:
 *       201:
 *         description: Compte créé avec succès
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Erreur de validation ou email déjà utilisé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Erreur serveur
 */
export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, fullName, role = 'USER' }: RegisterInput = req.body;

    // Vérifier si l'utilisateur existe déjà
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new BadRequestError('Un compte avec cet email existe déjà');
    }

    // Hasher le mot de passe
    const hashedPassword = await bcrypt.hash(password, 12);

    // Créer l'utilisateur
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        fullName,
        role,
      },
    });

    // Créer le profil membre
    await prisma.memberProfile.create({
      data: {
        userId: user.id,
      },
    });

    // Connecter automatiquement l'utilisateur après l'inscription
    createSendToken(
      {
        id: user.id,
        email: user.email,
        role: user.role as 'ADMIN' | 'USER',
      },
      201,
      res
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Connecter un utilisateur
 *     tags: [Authentification]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginInput'
 *     responses:
 *       200:
 *         description: Connexion réussie
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Données manquantes
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Email ou mot de passe incorrect
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password }: LoginInput = req.body;

    // 1) Vérifier si l'email et le mot de passe existent
    if (!email || !password) {
      throw new BadRequestError('Veuillez fournir un email et un mot de passe');
    }

    // 2) Vérifier si l'utilisateur existe et si le mot de passe est correct
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        password: true,
        role: true,
      },
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedError('Email ou mot de passe incorrect');
    }

    // 3) Si tout est OK, envoyer le token au client
    createSendToken(
      {
        id: user.id,
        email: user.email,
        role: user.role as 'ADMIN' | 'USER',
      },
      200,
      res
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/v1/auth/logout:
 *   get:
 *     summary: Déconnecter l'utilisateur
 *     tags: [Authentification]
 *     responses:
 *       200:
 *         description: Déconnexion réussie
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 */
export const logout = (req: Request, res: Response) => {
  res.cookie('jwt', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });
  res.status(200).json({ status: 'success' });
};

/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     summary: Récupérer les informations de l'utilisateur connecté
 *     tags: [Authentification]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Informations de l'utilisateur
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *       401:
 *         description: Non autorisé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
export const getCurrentUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user?.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        memberProfile: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('Utilisateur non trouvé');
    }

    res.status(200).json({
      status: 'success',
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};
