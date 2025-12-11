import { useState, useEffect } from "react";

export interface SensorRecord {
  timestamp: string;
  pressure: number;
  co2: number;
  temperature: number;
  hour?: number;
  date?: string;
}

const PRIMARY_API_HISTORY = "http://10.196.250.178:3000/api/sensors";
const SECONDARY_API_HISTORY = "https://roometric.onrender.com/api/sensors";

const fetchWithFallback = async <T>(
  primary: string,
  secondary: string
): Promise<T> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);

  try {
    const res = await fetch(primary, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (errPrimary) {
    console.warn("Primary API failed, fallback to secondary", errPrimary);
    try {
      const res = await fetch(secondary);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (errSecondary) {
      console.error("Secondary API failed", errSecondary);
      throw errSecondary;
    }
  } finally {
    clearTimeout(timeout);
  }
};

export const useSensorHistory = (mode: "live" | "day" | "week" = "live") => {
  const [history, setHistory] = useState<SensorRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const fetchHistory = async () => {
      try {
        const res = await fetchWithFallback<SensorRecord[]>(
          `${PRIMARY_API_HISTORY}?mode=${mode}`,
          `${SECONDARY_API_HISTORY}?mode=${mode}`
        );
        if (!mounted) return;

        const sorted = res
          .map((r) => ({ ...r }))
          .sort(
            (a, b) =>
              new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          );

        setHistory(sorted);
        setLoading(false);
      } catch (err) {
        console.error("Помилка завантаження даних:", err);
        setLoading(false);
      }
    };

    fetchHistory();
    const interval = setInterval(fetchHistory, 10000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [mode]);

  return { history, loading };
};
