
import { Appointment } from "./models/appointment.js";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import morgan from "morgan";
import { notFound, errorMiddleware } from "./middleware/error.js";

import userRoutes from "./routes/user.js";
import professorRoutes from "./routes/proff.js";
import generalRoutes from "./routes/general.js";

dotenv.config();

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));
app.use(morgan("common"));
app.use(cors());

app.use("/users", userRoutes);
app.use("/professor", professorRoutes);
app.use("/general", generalRoutes);

app.use(notFound);
app.use(errorMiddleware);


const PORT = process.env.PORT || 5001;

let server;
let shuttingDown = false;

const shutdown = async (signal) => {
  if (shuttingDown) return;

  shuttingDown = true;
  console.log(`${signal} received. Starting graceful shutdown...`);

  try {
    // Stop accepting new requests and wait for active requests to finish.
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    // Close the MongoDB connection.
    await mongoose.disconnect();

    console.log("HTTP server and database connection closed.");
    process.exit(0);
  } catch (error) {
    console.error("Error during shutdown:", error.message);
    process.exit(1);
  }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

const startServer = async () => {
  try {
    if (!process.env.MONGO_URL) {
      throw new Error("MONGO_URL is not configured");
    }

    if (!process.env.DOCDB_CA_FILE) {
      throw new Error("DOCDB_CA_FILE is not configured");
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    await mongoose.connect(process.env.MONGO_URL, {
      tls: true,
      tlsCAFile: process.env.DOCDB_CA_FILE,
      serverSelectionTimeoutMS: 10000,
    });

    console.log("DocumentDB connected successfully");

    await Appointment.createIndexes();

    console.log("Appointment indexes created successfully");

    server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Application startup failed:", error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
};

startServer();
