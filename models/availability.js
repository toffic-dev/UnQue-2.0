
import mongoose from "mongoose";

const availabilitySchema = new mongoose.Schema(
  {
  professorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  startTime: {
    type: Date,
    required: true,
  },
  endTime: {
    type: Date,
    required: true,
    validate: {
      validator: function (value) {
        return value > this.startTime;
      },
      message: "End time must be later than start time",
    },
  },
},
{ timestamps: true }
);

const Availability = mongoose.model("Availability", availabilitySchema);

export { Availability };
