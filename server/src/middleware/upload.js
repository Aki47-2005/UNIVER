import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { ATTACHMENT } from '../config/constants.js';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadRoot = path.resolve(__dirname, '../../', env.UPLOAD_DIR);
fs.mkdirSync(uploadRoot, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadRoot),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

// FR-09: PDF/JPEG/PNG, max 10MB.
export const uploadAttachment = multer({
  storage,
  limits: { fileSize: ATTACHMENT.MAX_SIZE_BYTES },
  fileFilter: (req, file, cb) => {
    if (ATTACHMENT.ALLOWED_MIME.includes(file.mimetype)) return cb(null, true);
    return cb(Object.assign(new Error('Only PDF, JPEG and PNG files are allowed'), { status: 400 }));
  },
});

export { uploadRoot };
export default uploadAttachment;
