import { Router } from "express";

import { authenticateToken } from "../auth/auth.middleware.js";
import {
  getSchedules,
  postSchedule,
  putSchedule,
  removeSchedule,
} from "./schedule.controller.js";

const router = Router();

router.use(authenticateToken);

router.get("/", getSchedules);
router.post("/", postSchedule);
router.put("/:id", putSchedule);
router.delete("/:id", removeSchedule);

export default router;
