export type StatusLevel = 0 | 1 | 2 | 3;

export const getStatusConfig = (level: StatusLevel) => {
  switch (level) {
    case 3:
      return { label: "ВІДМІННО", color: "#4caf50" };
    case 2:
      return { label: "ДОБРЕ", color: "#2196f3" };
    case 1:
      return { label: "НОРМАЛЬНО", color: "#ff9800" };
    case 0:
      return { label: "ПОГАНО", color: "#f44336" };
    default:
      return { label: "НЕВІДОМО", color: "#9e9e9e" };
  }
};

export const getProgress = (
  value: number,
  min: number,
  max: number
): number => {
  const clamped = Math.max(min, Math.min(max, value));
  return ((clamped - min) / (max - min)) * 100;
};

export const getSensorStatus = (title: string, value: number): StatusLevel => {
  switch (title) {
    case "Температура":
      if (value < 16 || value > 28) return 0;
      if (value < 18 || value > 27) return 1;
      if (value < 20 || value > 26) return 2;
      return 3;

    case "Вологість":
      if (value < 20 || value > 80) return 0;
      if (value < 30 || value > 70) return 1;
      if (value < 40 || value > 60) return 2;
      return 3;

    case "CO₂":
    case "Небезпечні гази":
      if (value < 400) return 2; // Прогрівається
      if (value <= 800) return 3; // Відмінно
      if (value <= 1000) return 2; // Добре
      if (value <= 1500) return 1; // Нормально (провітріть)
      return 0; // Погано (>1500)

    case "Світло":
      if (value < 20 || value > 95) return 0;
      if (value < 30 || value > 90) return 1;
      if (value < 40 || value > 80) return 2;
      return 3;

    case "Шум":
      if (value > 90) return 0;
      if (value > 75) return 1;
      if (value > 60) return 2;
      return 3;

    case "Тиск":
      if (value < 950 || value > 1050) return 0;
      if (value < 970 || value > 1030) return 1;
      if (value < 990 || value > 1010) return 2;
      return 3;

    default:
      return 3;
  }
};

export const getRecommendation = (title: string, value: number): string => {
  switch (title) {
    case "Температура":
      if (value < 18) return "Холодно";
      if (value <= 26) return "Комфортно";
      return "Жарко";

    case "Вологість":
      if (value < 30) return "Сухо";
      if (value <= 60) return "Нормально";
      return "Волого";

    case "CO₂":
    case "Небезпечні гази":
      if (value < 0) return "Прогрівається";
      if (value <= 600) return "Чисте";
      if (value <= 1000) return "Нормально";
      if (value <= 1500) return "Провітріть";
      return "Погано!";

    case "Світло":
      if (value < 20) return "Темно";
      if (value < 40) return "Тьмяно";
      if (value < 60) return "Нормально";
      if (value < 85) return "Яскраво, комфортно для роботи ";
      if (value < 100) return "Яскраво, рекомендується зменшити світло";
      return "Дуже-дуже яскраво!, рекомендується зменшити світло";

    case "Шум":
      if (value < 50) return "Тихо";
      if (value < 70) return "Комфортно";
      if (value < 85) return "Шумно";
      return "Гучно!";

    case "Тиск":
      return "Стабільний тиск";

    default:
      return "OK";
  }
};
