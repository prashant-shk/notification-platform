import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { apiKeyAuth } from "../middleware/api_key_auth.js";
import { publishUserPref } from "../services/userPrefSvc/userPrefProducer.js";
import { userPrefSchema } from "../types/userPref.js";

export const userPrefRouter = Router();

userPrefRouter.put(
  "/v1/preferences",
  apiKeyAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    const clientId = req.header("x-client-id");
    if (!clientId) {
      res.status(401).json({ error: "invalid_api_key" });
      return;
    }

    const parsed = userPrefSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_preferences_payload" });
      return;
    }

    try {
      await publishUserPref(parsed.data, clientId);
      res.status(202).json({ status: "accepted" });
    } catch (err) {
      next(err);
    }
  }
);
