import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '..';
import { UnauthorizedError, ForbiddenError } from '../utils/appError';
import { env } from '../config/env';

// Interface pour le payload JWT
export interface JwtPayload {
  id: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

// Déclaration du type pour la requête avec utilisateur
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}

// Vérifier si l'utilisateur est authentifié
export const protect = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 1) Vérifier si le token existe
    let token: string | undefined;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.jwt) {
      token = req.cookies.jwt;
    }

    if (!token) {
      return next(
        new UnauthorizedError('Vous n\'êtes pas connecté. Veuillez vous connecter pour accéder à cette ressource.')
      );
    }

    // 2) Vérifier la validité du token
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    // 3) Vérifier si l'utilisateur existe toujours
    const currentUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    if (!currentUser) {
      return next(
        new UnauthorizedError('Le compte associé à ce token n\'existe plus.')
      );
    }

    // 4) Vérifier si l'utilisateur a changé son mot de passe après l'émission du token
    // (à implémenter si nécessaire avec un champ passwordChangedAt)

    // 5) Ajouter l'utilisateur à la requête
    req.user = currentUser;
    next();
  } catch (error) {
    next(error);
  }
};

// Vérifier les rôles autorisés
const restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new ForbiddenError('Vous n\'avez pas la permission d\'effectuer cette action')
      );
    }
    next();
  };
};

export const adminOnly = restrictTo('ADMIN');

// Générer un token JWT
export const signToken = (id: string, email: string, role: string): string => {
  return jwt.sign(
    { id, email, role },
    env.JWT_SECRET,
    {
      expiresIn: parseInt(env.JWT_EXPIRES_IN, 10)
    }
  );
};

// Créer et envoyer un token
export const createSendToken = (
  user: { id: string; email: string; role: string },
  statusCode: number,
  res: Response
) => {
  const token = signToken(user.id, user.email, user.role);
  const cookieOptions = {
    expires: new Date(
      Date.now() + env.JWT_COOKIE_EXPIRES_IN * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  };

  res.cookie('jwt', token, cookieOptions);

  // Retirer les champs sensibles de la sortie
  const { password, ...userWithoutPassword } = user as any;
  const sanitizedUser = userWithoutPassword;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user: sanitizedUser,
    },
  });
};
