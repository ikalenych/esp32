import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { useSensorHistory } from "../../hooks/useSensorHistory";
import "./SensorGraphs.css";

type Mode = "live" | "day" | "week";

export const SensorGraphs = () => {
  const [mode, setMode] = useState<Mode>("live");
  const { history, loading } = useSensorHistory(mode);

  const formatData = () => {
    if (!history || history.length === 0) return [];

    if (mode === "live") {
      return history.slice(-20).map((r) => ({
        name: new Date(r.timestamp).toLocaleTimeString("uk-UA", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        pressure: r.pressure,
        co2: r.co2,
        temperature: r.temperature, // ДОДАНО
      }));
    }

    if (mode === "day") {
      return history.map((r) => ({
        name: `${(r.hour || 0).toString().padStart(2, "0")}:00`,
        pressure: r.pressure,
        co2: r.co2,
        temperature: r.temperature, // ДОДАНО
      }));
    }

    if (mode === "week") {
      return history.map((r) => ({
        name:
          r.date ||
          new Date(r.timestamp).toLocaleDateString("uk-UA", {
            day: "2-digit",
            month: "2-digit",
          }),
        pressure: r.pressure,
        co2: r.co2,
        temperature: r.temperature, // ДОДАНО
      }));
    }

    return [];
  };

  const data = formatData();

  const renderChart = (
    dataKey: "pressure" | "co2" | "temperature", // ДОДАНО temperature
    color: string,
    label: string
  ) => (
    <div className="chartWrapper">
      <h3>{label}</h3>
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="name"
            angle={mode === "live" ? -45 : 0}
            textAnchor={mode === "live" ? "end" : "middle"}
            height={mode === "live" ? 80 : 50}
          />
          <YAxis />
          <Tooltip />
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div className="graphsContainer">
      <div className="modeButtons">
        <button
          onClick={() => setMode("live")}
          className={mode === "live" ? "active" : ""}
        >
          Live
        </button>
        <button
          onClick={() => setMode("day")}
          className={mode === "day" ? "active" : ""}
        >
          Day
        </button>
        <button
          onClick={() => setMode("week")}
          className={mode === "week" ? "active" : ""}
        >
          Week
        </button>
      </div>

      {loading ? (
        <div>Завантаження...</div>
      ) : history.length === 0 ? (
        <div>Немає даних для графіків (режим: {mode})</div>
      ) : (
        <>
          {renderChart("temperature", "#ff7300", "Температура (°C)")}
          {renderChart("pressure", "#8884d8", "Тиск (hPa)")}
          {renderChart("co2", "#82ca9d", "CO₂ (ppm)")}
          <div style={{ marginTop: "10px", fontSize: "12px", color: "#666" }}>
            Записів: {history.length} | Режим: {mode}
          </div>
        </>
      )}
    </div>
  );
};
