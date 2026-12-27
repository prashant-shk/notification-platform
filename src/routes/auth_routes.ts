import { Router } from "express";
import { revokeClientKeys, signupOrg, verifyKey } from "../services/auth_service.js";

export const authRouter = Router();

authRouter.post("/orgs/signup", async (req, res) => {
  const { name, slug } = req.body ?? {};
  if (!name || !slug) return res.status(400).json({ error: "name_and_slug_required" });
  try {
    res.status(201).json(await signupOrg(String(name), String(slug)));
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "23505") {
      return res.status(409).json({ error: "slug_already_exists" });
    }
    res.status(500).json({ error: "signup_failed" });
  }
});

authRouter.post("/internal/keys/verify", async (req, res) => {
  const key = String(req.body?.apiKey ?? req.header("x-api-key") ?? "");
  const auth = await verifyKey(key);
  if (!auth) return res.status(401).json({ error: "invalid_api_key" });
  if (auth.status !== "active") return res.status(403).json({ error: "client_suspended" });
  res.json(auth);
});

authRouter.post("/orgs/:client_id/disable-key", async (req, res) => {
  const revoked = await revokeClientKeys(req.params.client_id);
  res.json({ client_id: req.params.client_id, revoked_keys: revoked });
});
