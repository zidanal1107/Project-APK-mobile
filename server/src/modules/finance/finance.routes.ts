import { Router } from "express";

import { authenticateToken } from "../auth/auth.middleware.js";
import {
  getFinances,
  postFinance,
  putFinance,
  removeFinance,
} from "./finance.controller.js";

const router = Router();

router.use(authenticateToken);

router.get("/", getFinances);
router.post("/", postFinance);
router.put("/:id", putFinance);
router.delete("/:id", removeFinance);

export default router;
