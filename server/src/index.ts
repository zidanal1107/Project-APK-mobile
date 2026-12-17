import express from "express";
import type { NextFunction, Request, Response } from "express";
import cors, { type CorsOptions } from "cors";

import { env } from "./config/env.js";
import { db, testConnection } from "./database/connection.js";

import chatRoutes from "./modules/chat/chat.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import scheduleRoutes from "./modules/schedule/schedule.routes.js";
import financeRoutes from "./modules/finance/finance.routes.js";

const app = express();

// `true` membuat CORS mereflect origin request (dipakai untuk wildcard "*").
// Array kosong berarti tidak ada origin yang diizinkan.
const allowedOrigins = env.corsOrigin;
const corsOptions: CorsOptions = {
    origin: allowedOrigins.includes("*")
        ? true
        : allowedOrigins.length > 0
          ? allowedOrigins
          : false,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.use(express.json());

app.get("/", async (req, res) => {
    res.json({ success: true, message: "Server is running!" });
});

app.use("/api/chat", chatRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/schedules", scheduleRoutes);
app.use("/api/finances", financeRoutes);

app.get("/api/health/db", async (req, res) => {
    try {
        await db.query("SELECT 1");
        res.json({ success: true, message: "Database connection is healthy!" });
    } catch (error) {
        console.error("Database connection failed:", error);
        res.status(500).json({
            success: false,
            message: "Database connection failed!",
        });
    }
});

// Endpoint API yang tidak ditemukan tetap balas JSON, supaya client
// tidak gagal saat memanggil response.json().
app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint tidak ditemukan.",
    });
});

// Body JSON rusak juga balas JSON (bukan HTML default dari Express).
app.use(
    (
        error: unknown,
        req: Request,
        res: Response,
        next: NextFunction,
    ) => {
        if (error instanceof SyntaxError && "body" in error) {
            res.status(400).json({
                success: false,
                message: "Body JSON tidak valid.",
            });
            return;
        }

        next(error);
    },
);

async function startServer(): Promise<void> {
    try {
        await testConnection();

        app.listen(env.port, () => {
            console.log(`Server running at http://localhost:${env.port}`);
        });
    } catch (error) {
        console.error("Failed to start server:", error);

        await db.end();

        process.exitCode = 1;
    }
}

startServer();