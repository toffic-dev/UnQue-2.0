
import { Availability } from "../models/availability.js";
import { Appointment } from "../models/appointment.js";
import { User } from "../models/user.js";
import { HttpError } from "../models/error.js";
import mongoose from "mongoose";

// Get a professor's available time windows
const getAvailableSlots = async (req, res, next) => {
  try {
    const { professorId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(professorId)) {
      return next(new HttpError("Invalid professor ID format", 400));
    }

    const professor = await User.findOne({
      _id: professorId,
      role: "professor",
    });

    if (!professor) {
      return next(new HttpError("Professor not found", 404));
    }

    const availability = await Availability.find({
      professorId: new mongoose.Types.ObjectId(professorId),
    }).sort({ startTime: 1 });

    if (availability.length === 0) {
      return next(
        new HttpError("No availability found for this professor", 404)
      );
    }

    const availableSlots = availability.map((slot) => ({
      startTime: slot.startTime.toISOString(),
      endTime: slot.endTime.toISOString(),
    }));

    return res.status(200).json({ availableSlots });
  } catch (error) {
    console.error("Error fetching availability:", error);
    return next(new HttpError("Failed to fetch availability", 500));
  }
};

// Book an appointment
const bookAppointment = async (req, res, next) => {
  try {
    const { professorId, time } = req.body;
    const studentId = req.user.id;

    if (!professorId || !time) {
      return next(
        new HttpError("Professor ID and time are required", 400)
      );
    }

    if (
      !mongoose.Types.ObjectId.isValid(professorId) ||
      !mongoose.Types.ObjectId.isValid(studentId)
    ) {
      return next(new HttpError("Invalid user ID", 400));
    }

    const appointmentTime = new Date(time);

    if (Number.isNaN(appointmentTime.getTime())) {
      return next(new HttpError("Invalid appointment time", 400));
    }

    const professorObjectId = new mongoose.Types.ObjectId(professorId);
    const studentObjectId = new mongoose.Types.ObjectId(studentId);

    // Confirm that the selected account is a professor.
    const professor = await User.findOne({
      _id: professorObjectId,
      role: "professor",
    });

    if (!professor) {
      return next(new HttpError("Professor not found", 404));
    }

    // Confirm that the requested time falls within availability.
    const availability = await Availability.findOne({
      professorId: professorObjectId,
      startTime: { $lte: appointmentTime },
      endTime: { $gt: appointmentTime },
    });

    if (!availability) {
      return next(
        new HttpError("Selected time is not available for booking", 400)
      );
    }

    // Check whether the professor's time is already booked.
    const existingAppointment = await Appointment.findOne({
      professorId: professorObjectId,
      time: appointmentTime,
      status: "booked",
    });

    if (existingAppointment) {
      const message =
        existingAppointment.studentId.toString() === studentId
          ? "You already have an appointment for this time"
          : "This appointment slot has already been booked";

      return next(new HttpError(message, 409));
    }

    const appointment = new Appointment({
      studentId: studentObjectId,
      professorId: professorObjectId,
      time: appointmentTime,
    });

    await appointment.save();

    return res.status(201).json({
      message: "Appointment booked successfully",
      appointment: {
        id: appointment._id,
        studentId: appointment.studentId,
        professorId: appointment.professorId,
        time: appointment.time.toISOString(),
        status: appointment.status,
      },
    });
  } catch (error) {
    console.error("Error booking appointment:", error);

    if (error.code === 11000) {
      return next(
        new HttpError("This appointment slot has already been booked", 409)
      );
    }

    return next(new HttpError("Failed to book appointment", 500));
  }
};

// Get a student's pending appointments
const getStudentAppointments = async (req, res, next) => {
  try {
    const studentId = req.user.id;

    const appointments = await Appointment.find({
      studentId: new mongoose.Types.ObjectId(studentId),
      status: "booked",
    }).populate("professorId", "name");

    if (appointments.length === 0) {
      return res.status(200).json({
        message: "You have no pending appointments",
        appointments: [],
      });
    }

    const formattedAppointments = appointments.map((appointment) => ({
      professor: appointment.professorId?.name || "Unknown professor",
      appointmentTime: appointment.time.toISOString(),
      status: appointment.status,
    }));

    return res.status(200).json({
      message: "Your upcoming appointments:",
      appointments: formattedAppointments,
    });
  } catch (error) {
    console.error("Error fetching appointments:", error);
    return next(new HttpError("Failed to retrieve appointments", 500));
  }
};

export {
  getAvailableSlots,
  bookAppointment,
  getStudentAppointments,
};
