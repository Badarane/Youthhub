import { Response } from 'express';

type DataType = Record<string, any> | any[] | string | number | boolean | null;

interface ApiResponse<T = DataType> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const sendResponse = <T = DataType>(
  res: Response,
  statusCode: number,
  data?: T,
  message?: string,
  meta?: {
    page: number;
    limit: number;
    total: number;
  }
): void => {
  const response: ApiResponse<T> = {
    success: statusCode >= 200 && statusCode < 300,
  };

  if (message) {
    response.message = message;
  }

  if (data !== undefined) {
    response.data = data;
  }

  if (meta) {
    response.meta = {
      page: meta.page,
      limit: meta.limit,
      total: meta.total,
      totalPages: Math.ceil(meta.total / meta.limit),
    };
  }

  res.status(statusCode).json(response);
};

// Helpers pour les réponses courantes
export const successResponse = <T = DataType>(
  res: Response,
  data: T,
  message = 'Opération réussie',
  statusCode = 200
) => {
  sendResponse(res, statusCode, data, message);
};

export const createdResponse = <T = DataType>(
  res: Response,
  data: T,
  message = 'Ressource créée avec succès'
) => {
  sendResponse(res, 201, data, message);
};

export const noContentResponse = (res: Response) => {
  res.status(204).send();
};

export const paginatedResponse = <T = DataType>(
  res: Response,
  data: T[], 
  meta: {
    page: number;
    limit: number;
    total: number;
  },
  message = 'Liste récupérée avec succès'
) => {
  sendResponse(res, 200, data, message, meta);
};
