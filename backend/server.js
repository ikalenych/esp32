require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { Bonjour } = require("bonjour-service");

const bonjour = new Bonjour();
const app = express();

// === Middleware ===
app.use(cors());
app.use(express.json({ limit: "10kb" }));

// === MongoDB ===
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB підключено: sensorhub"))
  .catch((err) => console.error("MongoDB помилка:", err));

// === СХЕМА SENSOR ===
const sensorSchema = new mongoose.Schema({
  temperature: { type: Number, required: true },
  humidity: { type: Number, required: true },
  pressure: { type: Number, required: true },
  co2: { type: Number, required: true },
  sound: { type: Number, required: true },
  light: { type: Number, required: true },
  status: { type: Number, required: true, min: 0, max: 3 },
  comfortIndex: { type: Number, required: true, min: 0, max: 100 },
  timestamp: { type: Date, default: Date.now },
});

const Sensor = mongoose.model("Sensor", sensorSchema);

// === НОВА СХЕМА ALERT ===
const alertSchema = new mongoose.Schema({
  sensorType: {
    type: String,
    required: true,
    enum: ["temperature", "humidity", "light", "co2"],
  },
  message: { type: String, required: true },
  value: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
  read: { type: Boolean, default: false },
});

const Alert = mongoose.model("Alert", alertSchema);

// === POST: ESP32 → Sensor Data ===
app.post("/api/sensors", async (req, res) => {
  try {
    const data = req.body;

    if (
      typeof data.temperature !== "number" ||
      typeof data.humidity !== "number" ||
      typeof data.pressure !== "number" ||
      typeof data.co2 !== "number" ||
      typeof data.sound !== "number" ||
      typeof data.light !== "number" ||
      typeof data.status !== "number" ||
      typeof data.comfortIndex !== "number" ||
      data.status < 0 ||
      data.status > 3 ||
      data.comfortIndex < 0 ||
      data.comfortIndex > 100
    ) {
      return res.status(400).json({ error: "Invalid data" });
    }

    const reading = new Sensor(data);
    await reading.save();

    console.log("Дані збережено:", {
      temp: data.temperature,
      hum: data.humidity,
      pressure: data.pressure,
      co2: data.co2,
      light: data.light,
      status: ["ПОГАНО", "НОРМАЛЬНО", "ДОБРЕ", "ВІДМІННО"][data.status],
      comfort: data.comfortIndex,
    });

    res.status(201).json({ message: "OK" });
  } catch (err) {
    console.error("Помилка збереження:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/alerts", async (req, res) => {
  try {
    const { sensorType, message, value } = req.body;

    if (!sensorType || !message || typeof value !== "number") {
      return res.status(400).json({ error: "Invalid alert data" });
    }

    const alert = new Alert({ sensorType, message, value });
    await alert.save();

    console.log("🚨 ALERT:", message, `(${sensorType}: ${value})`);

    res.status(201).json({ message: "Alert saved" });
  } catch (err) {
    console.error("Alert error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// === GET: Останні алерти з пагінацією ===
app.get("/api/alerts", async (req, res) => {
  try {
    const { limit = 10, skip = 0 } = req.query;

    const alerts = await Alert.find()
      .sort({ timestamp: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip))
      .select("-__v");

    const total = await Alert.countDocuments();

    res.json({
      alerts,
      total,
      hasMore: parseInt(skip) + alerts.length < total,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// === GET: остання запись ===
app.get("/api/sensors/latest", async (req, res) => {
  try {
    const latest = await Sensor.findOne().sort({ timestamp: -1 });
    res.json(latest || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// === GET: історія з агрегацією ===
app.get("/api/sensors", async (req, res) => {
  try {
    const { mode } = req.query;

    if (mode === "day") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const data = await Sensor.aggregate([
        { $match: { timestamp: { $gte: today } } },
        {
          $group: {
            _id: { $hour: "$timestamp" },
            pressure: { $avg: "$pressure" },
            co2: { $avg: "$co2" },
            temperature: { $avg: "$temperature" },
            timestamp: { $first: "$timestamp" },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            hour: "$_id",
            pressure: { $round: ["$pressure", 1] },
            co2: { $round: ["$co2", 0] },
            temperature: { $round: ["$temperature", 1] },
            timestamp: 1,
            _id: 0,
          },
        },
      ]);

      return res.json(data);
    }

    if (mode === "week") {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      weekAgo.setHours(0, 0, 0, 0);

      const data = await Sensor.aggregate([
        { $match: { timestamp: { $gte: weekAgo } } },
        {
          $group: {
            _id: {
              year: { $year: "$timestamp" },
              month: { $month: "$timestamp" },
              day: { $dayOfMonth: "$timestamp" },
            },
            pressure: { $avg: "$pressure" },
            co2: { $avg: "$co2" },
            temperature: { $avg: "$temperature" },
            timestamp: { $first: "$timestamp" },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 } },
        {
          $project: {
            date: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$timestamp",
              },
            },
            pressure: { $round: ["$pressure", 1] },
            co2: { $round: ["$co2", 0] },
            temperature: { $round: ["$temperature", 1] },
            timestamp: 1,
            _id: 0,
          },
        },
      ]);

      return res.json(data);
    }

    // Live mode - останні 100 записів
    const data = await Sensor.find()
      .sort({ timestamp: -1 })
      .limit(100)
      .select("pressure co2 temperature timestamp -_id");
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// === Health ===
app.get("/health", (req, res) => {
  res.json({ status: "OK", time: new Date().toISOString() });
});

app.delete("/api/alerts/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid ID" });
    }

    const result = await Alert.findByIdAndDelete(id);

    if (!result) {
      return res.status(404).json({ error: "Alert not found" });
    }

    console.log(`🗑️ Alert deleted: ${id}`);
    res.json({ message: "Alert deleted", id });
  } catch (err) {
    console.error("Delete error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`\nБЕКЕНД ЗАПУЩЕНО: http://localhost:${PORT}`);

  bonjour.publish({
    name: "sensorhub",
    type: "http",
    port: PORT,
  });
  console.log(`📡 mDNS: sensorhub.local:${PORT}`);

  console.log(`POST → /api/sensors`);
  console.log(`POST → /api/alerts`);
  console.log(`GET  → /api/alerts?limit=10&skip=0`);
  console.log(`GET  → /api/sensors/latest`);
  console.log(`GET  → /api/sensors?mode=live|day|week`);
  console.log(`Health: http://localhost:${PORT}/health\n`);
});
