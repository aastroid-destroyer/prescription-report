import { Router } from "express";
import { SaveHistoryRequestSchema } from "../schemas/medical.schema.js";
import { historyStore } from "../services/history.service.js";
import { AppError } from "../utils/errors.js";

export const historyRouter = Router();

historyRouter.get("/", async (req, res, next) => {
  try {
    const rawLimit =
      typeof req.query.limit === "string"
        ? Number.parseInt(req.query.limit, 10)
        : 50;
    const limit = Number.isFinite(rawLimit) ? rawLimit : 50;
    const records = await historyStore.list(limit);

    res.json({
      success: true,
      data: records,
    });
  } catch (err) {
    next(err);
  }
});

historyRouter.get("/:id", async (req, res, next) => {
  try {
    const item = await historyStore.getById(req.params.id);
    if (!item) {
      throw new AppError(
        404,
        "HISTORY_NOT_FOUND",
        `Record "${req.params.id}" not found.`,
        "সংরক্ষিত রেকর্ডটি পাওয়া যায়নি।"
      );
    }

    res.json({
      success: true,
      data: item,
    });
  } catch (err) {
    next(err);
  }
});

historyRouter.post("/", async (req, res, next) => {
  try {
    const parsed = SaveHistoryRequestSchema.parse(req.body);
    const saved = await historyStore.save(parsed);

    res.status(201).json({
      success: true,
      data: saved,
    });
  } catch (err) {
    next(err);
  }
});

historyRouter.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await historyStore.deleteById(req.params.id);
    if (!deleted) {
      throw new AppError(
        404,
        "HISTORY_NOT_FOUND",
        `Record "${req.params.id}" not found.`,
        "সংরক্ষিত রেকর্ডটি পাওয়া যায়নি।"
      );
    }

    res.json({
      success: true,
      data: { id: req.params.id, deleted: true },
    });
  } catch (err) {
    next(err);
  }
});
