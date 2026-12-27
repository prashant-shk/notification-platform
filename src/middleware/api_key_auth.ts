import type { NextFunction, Request, Response } from "express";
import { verifyKey } from "../services/auth_service.js";

export async function apiKeyAuth(req: Request, res: Response, next: NextFunction) {
  delete req.headers["x-client-id"];

  const authHeader = req.header("authorization") ?? "";
  const rawKey = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : (req.header("x-api-key") ?? "").trim();

  let auth;
  try {
    auth = await verifyKey(rawKey);
  } catch (err) {
    return next(err);
  }

  if (!auth) return res.status(401).json({ error: "invalid_api_key" });
  if (auth.status !== "active") return res.status(403).json({ error: "client_inactive" });

  req.headers["x-client-id"] = auth.clientId;
  next();
}
