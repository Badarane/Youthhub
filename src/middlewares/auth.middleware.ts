import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '..';
import { UnauthorizedError } from '../utils/errors';

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 1) Récupérer le token depuis le header Authorization
    let token;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return next(new UnauthorizedError('Vous devez être connecté pour accéder à cette ressource'));
    }

    // 2) Vérifier le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: string };

    // 3) Vérifier si l'utilisateur existe toujours
    const currentUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
      },
    });

    if (!currentUser) {
      return next(new UnauthorizedError("L'utilisateur associé à ce token n'existe plus"));
    }

    // 4) Ajouter l'utilisateur à l'objet request
    req.user = currentUser;
    next();
  } catch (error) {
    next(new UnauthorizedError('Token invalide ou expiré'));
  }
};

// Middleware pour restreindre l'accès à certains rôles
export const restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new UnauthorizedError("Vous n'avez pas les droits nécessaires pour effectuer cette action")
      );
    }
    next();
  };
};

// Middleware pour vérifier la propriété
export const checkOwnership = (model: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const resource = await (prisma as any)[model].findUnique({
        where: { id: req.params.id },
      });

      if (!resource) {
        return next(new Error('Ressource non trouvée'));
      }

      // Vérifier si l'utilisateur est le propriétaire ou un administrateur
      if (resource.userId !== req.user?.id && req.user?.role !== 'ADMIN') {
        return next(
          new UnauthorizedError("Vous n'êtes pas autorisé à effectuer cette action")
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
