
import { HttpError } from "../models/error.js";
import { Availability } from "../models/availability.js";
import { Appointment } from "../models/appointment.js";
import mongoose from "mongoose";

// Validate the availability time range.
const validateTimeRange = (startTime, endTime) => {
  if (!startTime || !endTime) {
    return null;
  }

  const start = new Date(startTime);
  const end = new Date(endTime);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start >= end
  ) {
    return null;
  }

  return { start, end };
};

// Create professor availability.
const setAvailability = async (req, res, next) => {
  try {
    const professorId = req.user?.id;
    const { startTime, endTime } = req.body;

    if (!professorId) {
      return next(new HttpError("No professor ID found", 401));
    }

    const timeRange = validateTimeRange(startTime, endTime);

    if (!timeRange) {
      return next(
        new HttpError(
          "Valid start and end times are required. Start must be before end.",
          400
        )
      );
    }

    const existingAvailability = await Availability.findOne({
      professorId,
      startTime: { $lt: timeRange.end },
      endTime: { $gt: timeRange.start },
    });

    if (existingAvailability) {
      return next(
        new HttpError("This time slot overlaps an existing availability", 409)
      );
    }

    const availability = await Availability.create({
      professorId,
      startTime: timeRange.start,
      endTime: timeRange.end,
    });

    return res.status(201).json({
      message: "Availability added successfully",
      availability: {
        ...availability.toObject(),
        startTime: availability.startTime.toISOString(),
        endTime: availability.endTime.toISOString(),
      },
    });
  } catch (error) {
    console.error("Error adding availability:", error);
    return next(new HttpError("Adding availability failed", 500));
  }
};

// Update an existing availability record.
const updateAvailability = async (req, res, next) => {
  try {
    const professorId = req.user?.id;
    const { availabilityId } = req.params;
    const { startTime, endTime } = req.body;

    if (!mongoose.Types.ObjectId.isValid(availabilityId)) {
      return next(new HttpError("Invalid availability ID", 400));
    }

    if (!professorId) {
      return next(new HttpError("No professor ID found", 401));
    }

    const timeRange = validateTimeRange(startTime, endTime);

    if (!timeRange) {
      return next(
        new HttpError(
          "Valid start and end times are required. Start must be before end.",
          400
        )
      );
    }

    // Only the owning professor can update this record.
    const availability = await Availability.findOne({
      _id: availabilityId,
      professorId,
    });

    if (!availability) {
      return next(new HttpError("Availability not found", 404));
    }

    // Prevent overlapping availability records.
    const overlappingAvailability = await Availability.findOne({
      _id: { $ne: availabilityId },
      professorId,
      startTime: { $lt: timeRange.end },
      endTime: { $gt: timeRange.start },
    });

    if (overlappingAvailability) {
      return next(
        new HttpError("This time range overlaps another availability", 409)
      );
    }

    // Find booked appointments within the existing availability window.
    const bookedAppointments = await Appointment.find({
      professorId,
      status: "booked",
      time: {
        $gte: availability.startTime,
        $lt: availability.endTime,
      },
    });

    // Do not exclude an existing booking from the new time range.
    const affectedAppointment = bookedAppointments.some(
      (appointment) =>
        appointment.time < timeRange.start ||
        appointment.time >= timeRange.end
    );

    if (affectedAppointment) {
      return next(
        new HttpError(
          "Cannot update availability because an existing booked appointment would fall outside the new time range",
          400
        )
      );
    }

    // Update the existing document without deleting and recreating it.
    availability.startTime = timeRange.start;
    availability.endTime = timeRange.end;

    await availability.save();

    return res.status(200).json({
      message: "Availability updated successfully",
      availability: {
        id: availability._id,
        professorId: availability.professorId,
        startTime: availability.startTime.toISOString(),
        endTime: availability.endTime.toISOString(),
      },
    });
  } catch (error) {
    console.error("Error updating availability:", error);
    return next(new HttpError("Failed to update availability", 500));
  }
};

// Cancel booked appointments between a professor and student.
const cancelAppointments = async (req, res, next) => {
  try {
    const studentId = req.params.studentId;
    const professorId = req.user?.id;

    if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
      return next(new HttpError("Invalid or missing student ID", 400));
    }

    if (!professorId || !mongoose.Types.ObjectId.isValid(professorId)) {
      return next(new HttpError("Invalid professor ID", 400));
    }

    const result = await Appointment.updateMany(
      {
        studentId: new mongoose.Types.ObjectId(studentId),
        professorId: new mongoose.Types.ObjectId(professorId),
        status: "booked",
      },
      { $set: { status: "cancelled" } }
    );

    if (result.modifiedCount === 0) {
      return next(
        new HttpError("No booked appointments found to cancel", 404)
      );
    }

    return res.status(200).json({
      message: "Appointments cancelled successfully",
      cancelledCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Error cancelling appointments:", error);
    return next(new HttpError("Failed to cancel appointments", 500));
  }
};

export { setAvailability, updateAvailability, cancelAppointments };
