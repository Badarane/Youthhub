import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../utils/appError';

// Schéma pour l'inscription
export const registerSchema = z.object({
  body: z.object({
    email: z
      .string()
      .email('Veuillez fournir un email valide')
      .min(5, 'L\'email doit contenir au moins 5 caractères')
      .max(100, 'L\'email ne peut pas dépasser 100 caractères'),
    password: z
      .string()
      .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
      .max(50, 'Le mot de passe ne peut pas dépasser 50 caractères')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
        'Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial'
      ),
    fullName: z
      .string()
      .min(2, 'Le nom complet doit contenir au moins 2 caractères')
      .max(100, 'Le nom complet ne peut pas dépasser 100 caractères'),
    role: z.enum(['ADMIN', 'USER']).optional().default('USER'),
  }),
});

// Schéma pour la connexion
export const loginSchema = z.object({
  body: z.object({
    email: z
      .string()
      .email('Veuillez fournir un email valide')
      .min(5, 'L\'email doit contenir au moins 5 caractères'),
    password: z.string().min(1, 'Le mot de passe est requis'),
  }),
});

// Interface pour la requête étendue
interface RequestWithValidation extends Express.Request {
  [key: string]: any;
}

// Middleware de validation
export const validate = (schema: z.ZodSchema) => {
  return (req: RequestWithValidation, res: Response, next: NextFunction) => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        const formattedError = err.format();
        const errors: Record<string, string[]> = {};
        
        // Parcourir les erreurs formatées
        Object.entries(formattedError).forEach(([key, value]) => {
          if (key !== '_errors' && typeof value === 'object' && value !== null) {
            const fieldErrors = (value as any)._errors || [];
            if (fieldErrors.length > 0) {
              // Enlever le préfixe 'body.' des clés
              const cleanKey = key.replace(/^body\.?/, '');
              errors[cleanKey] = fieldErrors;
            }
          }
        });
        
        next(new ValidationError(errors));
      } else {
        next(err);
      }
    }
  };
};
