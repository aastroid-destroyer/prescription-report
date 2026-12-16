import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../utils/errors.js";

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.messageBn ? { messageBn: err.messageBn } : {}),
      },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const isTooLarge = err.code === "LIMIT_FILE_SIZE";
    res.status(400).json({
      success: false,
      error: {
        code: isTooLarge ? "FILE_TOO_LARGE" : "UPLOAD_ERROR",
        message: isTooLarge
          ? "Uploaded image exceeds the 8MB limit."
          : err.message,
        messageBn: isTooLarge
          ? "ছবির সাইজ ৮ মেগাবাইটের বেশি হওয়া যাবে না।"
          : "ছবি আপলোড করতে সমস্যা হয়েছে।",
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request payload.",
        messageBn: "প্রদত্ত তথ্য সঠিক নয়।",
        details: err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  const message =
    err instanceof Error ? err.message : "An unexpected server error occurred.";
  console.error("[RxBangla Backend Error]", err);

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message,
      messageBn: "সার্ভারে একটি অপ্রত্যাশিত সমস্যা হয়েছে।",
    },
  });
}
