import dotenv from 'dotenv';
import path from 'path';

// Charger les variables d'environnement depuis le fichier .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Interface pour les variables d'environnement
interface EnvVars {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_COOKIE_EXPIRES_IN: number;
  EMAIL_HOST?: string;
  EMAIL_PORT?: number;
  EMAIL_USERNAME?: string;
  EMAIL_PASSWORD?: string;
  EMAIL_FROM?: string;
}

// Validation des variables d'environnement requises
const getEnvVar = (key: keyof EnvVars): string => {
  const value = process.env[key];
  if (value === undefined) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`La variable d'environnement ${key} est requise`);
    }
    console.warn(`Attention: La variable d'environnement ${key} n'est pas définie`);
    return '';
  }
  return value;
};

// Configuration des variables d'environnement
export const env: EnvVars = {
  NODE_ENV: (process.env.NODE_ENV as EnvVars['NODE_ENV']) || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  DATABASE_URL: getEnvVar('DATABASE_URL'),
  JWT_SECRET: getEnvVar('JWT_SECRET'),
  JWT_EXPIRES_IN: getEnvVar('JWT_EXPIRES_IN'),
  JWT_COOKIE_EXPIRES_IN: parseInt(process.env.JWT_COOKIE_EXPIRES_IN || '90', 10),
  EMAIL_HOST: process.env.EMAIL_HOST,
  EMAIL_PORT: process.env.EMAIL_PORT ? parseInt(process.env.EMAIL_PORT, 10) : undefined,
  EMAIL_USERNAME: process.env.EMAIL_USERNAME,
  EMAIL_PASSWORD: process.env.EMAIL_PASSWORD,
  EMAIL_FROM: process.env.EMAIL_FROM,
};

// Vérification des variables requises en production
if (env.NODE_ENV === 'production') {
  const requiredVars: (keyof EnvVars)[] = [
    'DATABASE_URL',
    'JWT_SECRET',
    'JWT_EXPIRES_IN',
  ];
  
  requiredVars.forEach((key) => {
    if (!process.env[key]) {
      throw new Error(`La variable d'environnement ${key} est requise en production`);
    }
  });
}
