import { useEffect, useRef } from "react";
import { Card } from "../card/card";
import { ComfortRing } from "../comfortIndex/ComfortRing";

interface SensorData {
  temperature: number;
  humidity: number;
  pressure: number;
  co2: number;
  sound: number;
  light: number;
  status: number;
  comfortIndex: number;
}

interface DashboardProps {
  data: SensorData;
  getRecommendation: (title: string, value: number) => string;
}

export const Dashboard = ({ data, getRecommendation }: DashboardProps) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false);

  useEffect(() => {
    // Ініціалізація аудіо
    if (!audioRef.current) {
      audioRef.current = new Audio("/alert.mp3");
      audioRef.current.volume = 1.0;
      audioRef.current.loop = true; // Зациклити для постійного звуку
    }

    const audio = audioRef.current;

    if (data.comfortIndex < 50) {
      // Якщо ще не грає — запустити
      if (!isPlayingRef.current) {
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              isPlayingRef.current = true;
            })
            .catch((err) =>
              console.warn("Cannot play sound automatically:", err)
            );
        }
      }
    } else {
      // Якщо індекс >= 50 — зупинити звук
      if (isPlayingRef.current) {
        audio.pause();
        audio.currentTime = 0; // Скинути на початок
        isPlayingRef.current = false;
      }
    }
  }, [data.comfortIndex]);

  // Cleanup при демонтажі компонента
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    };
  }, []);

  if (!data) return null;

  const sensors = [
    {
      title: "Температура",
      value: data.temperature,
      unit: "°C",
      min: 10,
      max: 40,
    },
    { title: "Вологість", value: data.humidity, unit: "%", min: 0, max: 100 },
    { title: "Тиск", value: data.pressure, unit: "hPa", min: 900, max: 1100 },
    {
      title: "Небезпечні гази",
      value: Math.round(data.co2),
      unit: "ppm",
      min: 300,
      max: 2000,
    },
    { title: "Світло", value: data.light, unit: "%", min: 0, max: 100 },
    { title: "Шум", value: data.sound, unit: "дБ", min: 30, max: 120 },
  ];

  return (
    <div className="dashboard">
      <div className="cardContainer">
        {sensors.map((sensor) => (
          <Card
            key={sensor.title}
            title={sensor.title}
            value={sensor.value}
            unit={sensor.unit}
            min={sensor.min}
            max={sensor.max}
            recommendation={getRecommendation(sensor.title, sensor.value)}
          />
        ))}
      </div>

      <div className="comfortCenter">
        <ComfortRing value={data.comfortIndex} />
      </div>
    </div>
  );
};
