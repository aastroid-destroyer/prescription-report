import multer from "multer";
import { AppError } from "../utils/errors.js";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;

export const uploadImageMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(
        new AppError(
          400,
          "INVALID_FILE_TYPE",
          `Unsupported file type "${file.mimetype}". Only JPG, PNG, and WebP images are allowed.`,
          "শুধুমাত্র JPG, PNG অথবা WebP ছবি আপলোড করা যাবে।"
        )
      );
      return;
    }
    cb(null, true);
  },
});

/** HematoScan: up to 3 captures × (raw + calibrated) small ROI crops. */
export const uploadScreeningImagesMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 3 * 1024 * 1024,
    files: 6,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(
        new AppError(
          400,
          "INVALID_FILE_TYPE",
          `Unsupported file type "${file.mimetype}". Only JPG, PNG, and WebP images are allowed.`,
          "শুধুমাত্র JPG, PNG অথবা WebP ছবি আপলোড করা যাবে।"
        )
      );
      return;
    }
    cb(null, true);
  },
});
