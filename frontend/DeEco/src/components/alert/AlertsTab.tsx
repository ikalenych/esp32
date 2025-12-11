import { useState } from "react";
import { useSensorAlerts } from "../../hooks/useSensorAlerts";
import "./AlertsTab.css";

export function AlertsTab() {
  const {
    alerts,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMore,
    deleteAlert,
  } = useSensorAlerts();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (loading) {
    return <div className="alerts-loading">Завантаження алертів...</div>;
  }

  if (error) {
    return <div className="alerts-error">Помилка: {error}</div>;
  }

  if (alerts.length === 0) {
    return <div className="alerts-empty">Все добре!</div>;
  }

  const getSensorIcon = (type: string) => {
    switch (type) {
      case "temperature":
        return "🌡️";
      case "humidity":
        return "💧";
      case "light":
        return "💡";
      case "co2":
        return "⚠️";

      default:
        return "⚠️";
    }
  };

  const getSensorLabel = (type: string) => {
    switch (type) {
      case "temperature":
        return "Температура";
      case "humidity":
        return "Вологість";
      case "light":
        return "Освітлення";
      case "co2":
        return "Небезпечні гази";
      default:
        return type;
    }
  };

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "щойно";
    if (diffMins < 60) return `${diffMins} хв тому`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)} год тому`;

    return date.toLocaleDateString("uk-UA", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleDelete = (id: string, message: string) => {
    const confirmed = window.confirm(
      `Ви впевнені, що хочете видалити цей алерт?\n\n"${message}"`
    );

    if (confirmed) {
      deleteAlert(id);
    }
  };

  return (
    <div className="alerts-tab">
      <div className="alerts-header">
        <h2>Сповіщення</h2>
        <span className="alerts-count">{alerts.length} сповіщень</span>
      </div>

      <div className="alerts-list">
        {alerts.map((alert) => (
          <div
            key={alert._id}
            className={`alert-card`}
            onMouseEnter={() => setHoveredId(alert._id)}
            onMouseLeave={() => setHoveredId(null)}
          >
            <div className="alert-icon">{getSensorIcon(alert.sensorType)}</div>
            <div className="alert-content">
              <div className="alert-sensor">
                {getSensorLabel(alert.sensorType)}
              </div>
              <div className="alert-message">{alert.message}</div>
              <div className="alert-meta">
                <span className="alert-value">{alert.value.toFixed(1)}</span>
                <span className="alert-time">
                  {formatDate(alert.timestamp)}
                </span>
              </div>
            </div>

            <button
              className={`alert-delete-btn ${
                hoveredId === alert._id ? "visible" : ""
              }`}
              onClick={() => handleDelete(alert._id, alert.message)}
              title="Видалити"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {hasMore && (
        <button
          className="load-more-btn"
          onClick={loadMore}
          disabled={loadingMore}
        >
          {loadingMore ? "Завантаження..." : "Завантажити більше"}
        </button>
      )}
    </div>
  );
}
