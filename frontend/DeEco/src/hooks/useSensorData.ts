import { useState, useEffect } from "react";
import { fetchLatestSensor } from "../services/api";
import type { SensorData } from "../types/sensor";

export const useSensorData = () => {
  const [data, setData] = useState<SensorData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const result = await fetchLatestSensor();
    if (result) setData(result);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, []);

  return { data, loading, error: !data && !loading };
};
