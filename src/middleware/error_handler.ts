import type { NextFunction, Request, Response } from "express";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) return next(err);

  const raw =
    typeof err === "object" && err !== null
      ? (err as { status?: number; statusCode?: number; code?: string }).status ??
        (err as { statusCode?: number }).statusCode
      : undefined;
  const status = typeof raw === "number" && raw >= 400 && raw < 600 ? raw : 500;

  if (status >= 500) console.error("[api]", err);
  res.status(status).json({ error: status >= 500 ? "internal_server_error" : "request_failed" });
}
