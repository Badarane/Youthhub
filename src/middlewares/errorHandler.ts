import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/appError';
import { env } from '../config/env';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // En production, ne pas envoyer le stack trace au client
  if (env.NODE_ENV === 'production') {
    let error = { ...err };
    error.message = err.message;

    // Gestion des erreurs de validation de Prisma
    if (err.code === 'P2002') {
      const target = err.meta?.target?.[0] || 'champ';
      error = new AppError(
        `La valeur du champ '${target}' existe déjà. Veuillez en choisir une autre.`,
        400
      );
    }

    // Gestion des erreurs de clé étrangère
    if (err.code === 'P2003') {
      error = new AppError(
        'Opération impossible : référence introuvable',
        400
      );
    }

    // Gestion des erreurs de validation
    if (err.code === 'P2025') {
      error = new AppError(
        err.meta?.cause || 'Ressource non trouvée',
        404
      );
    }

    // Envoyer l'erreur au client
    if (error.isOperational) {
      res.status(error.statusCode).json({
        status: error.status,
        message: error.message,
      });
    } else {
      // 1) Log l'erreur
      console.error('ERROR 💥', err);

      // 2) Envoyer un message générique
      res.status(500).json({
        status: 'error',
        message: 'Quelque chose a mal tourné!',
      });
    }
  } else {
    // En développement, envoyer le stack trace
    res.status(err.statusCode).json({
      status: err.status,
      error: err,
      message: err.message,
      stack: err.stack,
    });
  }
};

export const notFoundHandler = (req: Request, res: Response, next: NextFunction) => {
  next(new AppError(`Impossible de trouver ${req.originalUrl} sur ce serveur!`, 404));
};
