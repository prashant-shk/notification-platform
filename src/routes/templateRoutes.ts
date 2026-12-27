import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { apiKeyAuth } from "../middleware/api_key_auth.js";
import { createTemplate, getTemplates } from "../services/TemplateService.js";
import { createTemplateBodySchema } from "../types/template.js";

export const templateRouter = Router();

templateRouter.post(
  "/api/v1/templates",
  apiKeyAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    const clientId = req.header("x-client-id");
    if (!clientId) {
      res.status(401).json({ error: "invalid_api_key" });
      return;
    }

    const parsed = createTemplateBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_template_payload" });
      return;
    }

    try {
      const template = await createTemplate({ ...parsed.data, client_id: clientId });
      res.status(201).json(template);
    } catch (err) {
      next(err);
    }
  }
);

templateRouter.get(
  "/api/v1/templates",
  apiKeyAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    const clientId = req.header("x-client-id");
    if (!clientId) {
      res.status(401).json({ error: "invalid_api_key" });
      return;
    }

    try {
      const templates = await getTemplates(clientId);
      res.status(200).json(templates);
    } catch (err) {
      next(err);
    }
  }
);
