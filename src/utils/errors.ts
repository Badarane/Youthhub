export class AppError extends Error {
  statusCode: number;
  status: string;
  isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Requête invalide') {
    super(message, 400);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Non autorisé') {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Accès refusé') {
    super(message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Ressource non trouvée') {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflit de données') {
    super(message, 409);
  }
}

export class ValidationError extends AppError {
  errors: any;
  
  constructor(message = 'Erreur de validation', errors: any) {
    super(message, 400);
    this.errors = errors;
  }
}

// Gestionnaire d'erreurs global
export const globalErrorHandler = (err: any, req: any, res: any, next: any) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(err, req, res);
  } else if (process.env.NODE_ENV === 'production') {
    let error = { ...err };
    error.message = err.message;

    if (error.name === 'CastError') error = handleCastErrorDB(error);
    if (error.code === 11000) error = handleDuplicateFieldsDB(error);
    if (error.name === 'ValidationError') error = handleValidationErrorDB(error);
    if (error.name === 'JsonWebTokenError') error = handleJWTError();
    if (error.name === 'TokenExpiredError') error = handleJWTExpiredError();

    sendErrorProd(error, req, res);
  }
};

// Fonctions utilitaires pour la gestion des erreurs
const handleCastErrorDB = (err: any) => {
  const message = `Valeur invalide pour ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

const handleDuplicateFieldsDB = (err: any) => {
  const value = err.errmsg.match(/(["'])(?:(?=(\\?))\2.)*?\1/)[0];
  const message = `Valeur en double: ${value}. Veuillez utiliser une autre valeur.`;
  return new AppError(message, 400);
};

const handleValidationErrorDB = (err: any) => {
  const errors = Object.values(err.errors).map((el: any) => el.message);
  const message = `Données d'entrée invalides. ${errors.join('. ')}`;
  return new AppError(message, 400);
};

const handleJWTError = () =>
  new UnauthorizedError('Token invalide. Veuillez vous reconnecter.');

const handleJWTExpiredError = () =>
  new UnauthorizedError('Votre session a expiré. Veuillez vous reconnecter.');

const sendErrorDev = (err: any, req: any, res: any) => {
  // API
  if (req.originalUrl.startsWith('/api')) {
    return res.status(err.statusCode).json({
      status: err.status,
      error: err,
      message: err.message,
      stack: err.stack,
    });
  }

  // Rendu du site web
  console.error('ERROR 💥', err);
  return res.status(err.statusCode).render('error', {
    title: 'Quelque chose a mal tourné!',
    msg: err.message,
  });
};

const sendErrorProd = (err: any, req: any, res: any) => {
  // API
  if (req.originalUrl.startsWith('/api')) {
    // Erreurs opérationnelles, de confiance : envoyer le message au client
    if (err.isOperational) {
      return res.status(err.statusCode).json({
        status: err.status,
        message: err.message,
      });
    }
    
    // Erreurs de programmation ou autres erreurs inconnues : ne pas divulguer les détails
    console.error('ERROR 💥', err);
    return res.status(500).json({
      status: 'error',
      message: 'Quelque chose a mal tourné!',
    });
  }

  // Rendu du site web
  if (err.isOperational) {
    return res.status(err.statusCode).render('error', {
      title: 'Quelque chose a mal tourné!',
      msg: err.message,
    });
  }
  
  console.error('ERROR 💥', err);
  return res.status(err.statusCode).render('error', {
    title: 'Quelque chose a mal tourné!',
    msg: 'Veuillez réessayer plus tard.',
  });
};
