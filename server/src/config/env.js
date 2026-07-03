import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/navision',
  JWT_SECRET: process.env.JWT_SECRET || 'navision-dev-secret-change-me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',
  MFA_ISSUER: process.env.MFA_ISSUER || 'NAVISION-TBL',
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Mock Core Banking System settings
  CBS_BASE_URL: process.env.CBS_BASE_URL || 'mock',
  CBS_MAX_RETRIES: parseInt(process.env.CBS_MAX_RETRIES || '3', 10),
  UPLOAD_DIR: process.env.UPLOAD_DIR || 'uploads',
};

export default env;
