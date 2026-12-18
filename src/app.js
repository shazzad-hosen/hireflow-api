import express from "express";
import authRoutes from "./routes/auth.routes.js";
import ApiError from "./utils/ApiError.js";
import errorHandler from "./middlewares/error.middleware.js";
import cookieParser from "cookie-parser";
import applicationRoutes from "./routes/application.routes.js";
import helmet from "helmet";
import { ALLOWED_ORIGINS, IS_PRODUCTION } from "./config/env.js";
import cors from "cors";

const app = express();

if (IS_PRODUCTION) {
  app.set("trust proxy", 1);
}

app.use(cookieParser());
app.use(helmet());

const normalizeOrigin = (origin) => origin.replace(/\/+$/, "");

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGINS.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.status(200).json({ message: "API is running successfully" });
});

app.use("/api/auth", authRoutes);
app.use("/api/applications", applicationRoutes);

app.use((req, res, next) => {
  next(new ApiError(404, "Route not found"));
});

app.use(errorHandler);

export default app;
