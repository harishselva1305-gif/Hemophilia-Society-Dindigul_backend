import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { webhook } from "./controllers/donationController";
import { errorHandler } from "./middleware/errorHandler";
import { apiLimiter } from "./middleware/rateLimit";
import routes from "./routes";
import { uploadDir } from "./utils/storage";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.get("/", (_req, res) => res.redirect(302, env.CLIENT_ORIGIN.split(",")[0].trim()));
  app.post("/api/payments/webhook", express.raw({ type: "application/json" }), webhook);
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use("/uploads", express.static(uploadDir, { index: false }));
  app.use("/api", apiLimiter, routes);
  app.use(errorHandler);
  return app;
}
