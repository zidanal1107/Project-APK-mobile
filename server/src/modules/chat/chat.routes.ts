import { Router } from "express";
import { sendChatMessage } from "./chat.controller.js";
import { authenticateToken } from "../auth/auth.middleware.js";
import { requireActivePayment } from "../auth/payment.middleware.js";

const router = Router();

// Akses AI hanya untuk user dengan langganan aktif. Status dicek ulang
// dari database di setiap request, jadi tidak bisa dipalsukan dari client.
router.post("/", authenticateToken, requireActivePayment, sendChatMessage);

export default router;
