import express from "express";
import { createAuthSchema } from "./db/auth_schema.js";
import { createTemplateSchema } from "./db/template_schema.js";
import { createUserPrefSchema } from "./db/user_pref_schema.js";
import { initUserPrefTopics } from "./kafka/init-userPref-topics.js";
import { errorHandler } from "./middleware/error_handler.js";
import { authRouter } from "./routes/auth_routes.js";
import { templateRouter } from "./routes/templateRoutes.js";
import { userPrefRouter } from "./routes/userPrefRoutes.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json());

app.get("/health", (_req, res) => {
  res.type("text/plain").send("ok");
});

app.use(authRouter);
app.use(templateRouter);
app.use(userPrefRouter);

app.use(errorHandler);

const port = Number(process.env.PORT ?? 3000);

async function start(): Promise<void> {
  await Promise.all([
    createAuthSchema(),
    createTemplateSchema(),
    createUserPrefSchema(),
  ]);
  await initUserPrefTopics();

  app.listen(port, () => {
    console.log(`api listening on :${port}`);
  });
}

start().catch((err: unknown) => {
  console.error("API startup failed:", err);
  process.exit(1);
});
