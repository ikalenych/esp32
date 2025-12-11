import styles from "./card.module.css";
import { memo } from "react";
import {
  getProgress,
  getStatusConfig,
  getSensorStatus,
} from "../../utils/sensorLogic";

interface CardProps {
  title: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  recommendation: string;
}

export const Card = memo(
  ({ title, value, unit, min, max, recommendation }: CardProps) => {
    const status = getSensorStatus(title, value);
    const { label, color } = getStatusConfig(status);
    const progress = getProgress(value, min, max);

    return (
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.title}>{title}</div>
          <div
            className={styles.status}
            style={{ backgroundColor: `${color}20`, color }}
          >
            {label}
          </div>
        </div>

        <div className={styles.value}>
          {value}
          <span className={styles.unit}>{unit}</span>
        </div>

        <div className={styles.progressContainer}>
          <div
            className={styles.progress}
            style={{
              width: `${progress}%`,
              backgroundColor: color,
              transition: "width 0.6s ease, background-color 0.4s ease",
            }}
          />
        </div>

        <div className={styles.recommendation}>{recommendation}</div>
      </div>
    );
  }
);

Card.displayName = "Card";
