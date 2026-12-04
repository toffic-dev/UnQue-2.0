
import express from "express";
import {
  authMiddleware,
  studentMiddleware,
} from "../middleware/auth.js";

import {
  getAvailableSlots,
  bookAppointment,
  getStudentAppointments,
} from "../controllers/general.js";

const router = express.Router();

// Authenticated users can view professor availability.
router.get(
  "/professor/:professorId/availability",
  authMiddleware,
  getAvailableSlots
);

// Only authenticated students can book appointments.
router.post(
  "/book",
  authMiddleware,
  studentMiddleware,
  bookAppointment
);

// Only authenticated students can view their appointments.
router.get(
  "/appointments",
  authMiddleware,
  studentMiddleware,
  getStudentAppointments
);

export default router;
