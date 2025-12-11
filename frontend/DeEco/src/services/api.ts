import type { SensorData } from "../types/sensor";

const BASE_URL = "https://roometric.onrender.com";

export const fetchLatestSensor = async (): Promise<SensorData | null> => {
  // Функція для fetch з таймаутом
  const fetchWithTimeout = async (url: string, timeout = 1500) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);

    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: SensorData = await res.json();
      return data;
    } finally {
      clearTimeout(id);
    }
  };

  try {
    return await fetchWithTimeout(`${BASE_URL}/api/sensors/latest`);
  } catch (err) {
    console.error("API failed:", err);
    return null;
  }
};
