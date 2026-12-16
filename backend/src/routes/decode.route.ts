import { metric } from "@vercel/functions";
import { Router } from "express";
import { uploadImageMiddleware } from "../middleware/upload.middleware.js";
import {
  decodeLabReportImage,
  decodePrescriptionImage,
} from "../services/gemini.service.js";
import { historyStore } from "../services/history.service.js";
import { AppError } from "../utils/errors.js";

export const decodeRouter = Router();

function shouldAutoSave(saveParam: unknown): boolean {
  return saveParam === "true" || saveParam === "1";
}

decodeRouter.post(
  "/prescription",
  uploadImageMiddleware.single("image"),
  async (req, res, next) => {
    const startedAt = performance.now();
    try {
      if (!req.file) {
        throw new AppError(
          400,
          "MISSING_IMAGE",
          'No image uploaded. Send a multipart/form-data request with field "image".',
          "অনুগ্রহ করে প্রেসক্রিপশনের একটি ছবি আপলোড করুন।"
        );
      }

      const result = await decodePrescriptionImage(
        req.file.buffer,
        req.file.mimetype
      );

      if (shouldAutoSave(req.query.save)) {
        await historyStore.save(result);
      }

      metric("decode.completed", 1, {
        documentType: "prescription",
        outcome: "success",
      });
      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      metric("decode.completed", 1, {
        documentType: "prescription",
        outcome: "error",
      });
      next(err);
    } finally {
      metric("decode.duration_ms", performance.now() - startedAt, {
        documentType: "prescription",
      });
    }
  }
);

decodeRouter.post(
  "/lab-report",
  uploadImageMiddleware.single("image"),
  async (req, res, next) => {
    const startedAt = performance.now();
    try {
      if (!req.file) {
        throw new AppError(
          400,
          "MISSING_IMAGE",
          'No image uploaded. Send a multipart/form-data request with field "image".',
          "অনুগ্রহ করে ল্যাব রিপোর্টের একটি ছবি আপলোড করুন।"
        );
      }

      const result = await decodeLabReportImage(
        req.file.buffer,
        req.file.mimetype
      );

      if (shouldAutoSave(req.query.save)) {
        await historyStore.save(result);
      }

      metric("decode.completed", 1, {
        documentType: "lab_report",
        outcome: "success",
      });
      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      metric("decode.completed", 1, {
        documentType: "lab_report",
        outcome: "error",
      });
      next(err);
    } finally {
      metric("decode.duration_ms", performance.now() - startedAt, {
        documentType: "lab_report",
      });
    }
  }
);
