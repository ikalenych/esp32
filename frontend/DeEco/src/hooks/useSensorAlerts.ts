import { useState, useEffect, useCallback } from "react";

export interface Alert {
  _id: string;
  sensorType: "temperature" | "humidity" | "light" | "co2";
  message: string;
  value: number;
  timestamp: string;
  read: boolean;
}

interface AlertsResponse {
  alerts: Alert[];
  total: number;
  hasMore: boolean;
}

const BASE_URL = "https://roometric.onrender.com";

// ===== Простий fetch з таймаутом =====
const fetchWithTimeout = async <T>(url: string, timeout = 1500): Promise<T> => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(id);
  }
};

export function useSensorAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAlerts = useCallback(async (skip = 0, limit = 10) => {
    try {
      const data = await fetchWithTimeout<AlertsResponse>(
        `${BASE_URL}/api/alerts?limit=${limit}&skip=${skip}`
      );
      return data;
    } catch (err) {
      throw err;
    }
  }, []);

  const loadInitial = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchAlerts(0, 10);
      setAlerts(data.alerts);
      setHasMore(data.hasMore);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [fetchAlerts]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    try {
      setLoadingMore(true);
      const data = await fetchAlerts(alerts.length, 5);
      setAlerts((prev) => [...prev, ...data.alerts]);
      setHasMore(data.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoadingMore(false);
    }
  }, [alerts.length, loadingMore, hasMore, fetchAlerts]);

  const deleteAlert = useCallback(async (id: string) => {
    try {
      const res = await fetch(`${BASE_URL}/api/alerts/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
      setAlerts((prev) => prev.filter((alert) => alert._id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }, []);

  useEffect(() => {
    loadInitial();
    const interval = setInterval(loadInitial, 10000);
    return () => clearInterval(interval);
  }, [loadInitial]);

  return {
    alerts,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMore,
    deleteAlert,
    refresh: loadInitial,
  };
}
