import { Router } from "express";
import { sendSuccess } from "../shared/utils/apiResponse";

const router = Router();

router.get("/health", (req, res) => {
  return sendSuccess(res, { ok: true, uptime: process.uptime() }, "Healthy");
});

export default router;
