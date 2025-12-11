// src/components/comfort-ring/ComfortRing.tsx
import styles from "./ComfortRing.module.css";

interface ComfortRingProps {
  value: number;
}

export const ComfortRing = ({ value }: ComfortRingProps) => {
  const percentage = Math.min(100, Math.max(0, value));
  const radius = 140;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - percentage / 100);

  // Градієнтний перехід yellow → green → red
  const getColor = () => {
    const p = percentage;

    if (p <= 50) {
      const t = p / 50;
      return `rgb(255, ${Math.round(255 * t)}, 0)`;
    }

    const t = (p - 50) / 50;
    return `rgb(${Math.round(255 * (1 - t))}, 255, 0)`;
  };

  const getStatusText = () => {
    if (percentage >= 90) return "ВІДМІННО";
    if (percentage >= 70) return "ДОБРЕ";
    if (percentage >= 40) return "НОРМАЛЬНО";
    return "ПОГАНО";
  };

  const ringColor = getColor();

  return (
    <div className={styles.container}>
      <svg className={styles.svg} viewBox="0 0 400 400">
        {/* Фон кільця */}
        <circle
          cx="200"
          cy="200"
          r={radius}
          fill="none"
          stroke="var(--ring-bg)"
          strokeWidth="26"
        />

        {/* Активне кільце */}
        <circle
          cx="200"
          cy="200"
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth="26"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          style={{
            transform: "rotate(-90deg)",
            transformOrigin: "200px 200px",
            transition: "stroke-dashoffset 0.8s ease, stroke 0.5s ease",
          }}
        />
      </svg>

      <div className={styles.content}>
        <div
          className={styles.value}
          style={{
            backgroundImage: `linear-gradient(135deg, ${ringColor}, #4caf50)`,
          }}
        >
          {percentage}
        </div>
        <div className={styles.label}>Індекс комфорту</div>
        <div className={styles.status} style={{ color: ringColor }}>
          • {getStatusText()}
        </div>
      </div>
    </div>
  );
};
