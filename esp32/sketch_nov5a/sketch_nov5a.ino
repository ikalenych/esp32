#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_AHTX0.h>
#include <Adafruit_BMP280.h>
#include <math.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>

const char* ssid = "POCO";       
const char* password = "12345678";       
const char* serverURL = "https://roometric.onrender.com/api/sensors";
const char* alertURL = "https://roometric.onrender.com/api/alerts";

// ====== Піни ======
#define MQ135_PIN 32
#define MIC_PIN   33
#define LDR_PIN   34
#define RGB_R     25
#define RGB_G     26
#define RGB_B     27

// ====== Константи ======
const float ADC_MAX = 4095.0f;
const float V_REF = 3.3f;
const float VCC_SENSOR = 5.0f;
const float DIV_R1 = 5100.0f;
const float DIV_R2 = 10000.0f;
const float V_DIV_FACTOR = (DIV_R1 + DIV_R2) / DIV_R2;
const int LIGHT_OFFSET = -10;
const int LIGHT_MAX_RAW = 110;
const float RL_OHM = 10000.0f;
float R0_MQ = 30000.0f;
bool mq_ready = false;
unsigned long mq_start_time = 0;
const unsigned long MQ_PREHEAT_MS = 10UL * 1000UL;

// ====== ТАЙМЕРИ ======
unsigned long lastSendTime = 0;
const unsigned long SEND_INTERVAL = 2000;

// ====== АЛЕРТИ ======
const unsigned long ALERT_COOLDOWN_MS = 60000UL;
const unsigned long ALERT_STARTUP_DELAY_MS = 120000UL;

struct AlertTimer {
  unsigned long lastSent;
  AlertTimer() : lastSent(0) {}
};

AlertTimer alert_temp, alert_hum, alert_light, alert_co2;
unsigned long system_start_time = 0;

// ====== HTTP КЛІЄНТИ (ОДИН SECURE ДЛЯ ВСЬОГО) ======
WiFiClientSecure wifiClientSecure;
HTTPClient httpData;
HTTPClient httpAlert;

Adafruit_AHTX0 aht;
Adafruit_BMP280 bmp;

// ====== RGB ======
const int PWM_FREQ = 5000;
const int PWM_RESOLUTION = 8;

void setRGB(uint8_t r, uint8_t g, uint8_t b) {
  ledcWrite(RGB_R, r);
  ledcWrite(RGB_G, g);
  ledcWrite(RGB_B, b);
}
void rgbOff() { setRGB(0, 0, 0); }

int comfortToLevel(int ci) {
  if (ci <= 25) return 0;
  else if (ci <= 50) return 1;
  else if (ci <= 75) return 2;
  else return 3;
}

void setRGBByStatus(int level) {
  switch (level) {
    case 0: setRGB(255, 0, 0);   break;
    case 1: setRGB(250, 10, 0);  break;
    case 2: setRGB(0, 100, 255); break;
    case 3: setRGB(0, 255, 0);   break;
    default: setRGB(255, 255, 255); break;
  }
}

// ====== ADC ======
int readAdcAvg(int pin, int samples = 8) {
  long sum = 0;
  for (int i = 0; i < samples; i++) {
    sum += analogRead(pin);
    delayMicroseconds(50);
  }
  return (int)(sum / samples);
}

// ====== MQ-135 ======
float readRsOhm() {
  int raw = readAdcAvg(MQ135_PIN, 8);
  float v_adc = raw * V_REF / ADC_MAX;
  float v_sensor = v_adc * V_DIV_FACTOR;
  if (v_sensor <= 0.001f) return -1.0f;
  return RL_OHM * (VCC_SENSOR - v_sensor) / v_sensor;
}

float mq135_ppm(float rs_ohm) {
  if (rs_ohm <= 0) return -1.0f;
  float ratio = rs_ohm / R0_MQ;
  float ppm = 116.6020682f * powf(ratio, -2.769034857f);
  if (ppm > 10000.0f) ppm = 10000.0f;
  return ppm;
}

void calibrateMQManual() {
  Serial.println(">> КАЛІБРУВАННЯ MQ-135 (20 вибірок)...");
  float sumRs = 0.0f;
  int count = 0;
  for (int i = 0; i < 20; i++) {
    float rs = readRsOhm();
    if (rs > 0 && rs < 1e6) {
      sumRs += rs;
      count++;
      Serial.printf(" %2d: Rs = %.2f Ω\n", i + 1, rs);
    }
    delay(1000);
  }
  if (count > 0) {
    R0_MQ = (sumRs / count) / 3.6f;
    Serial.printf(">> R0 = %.2f Ω\n", R0_MQ);
  }
}

// ====== Звук ======
float readSoundDB() {
  const int SAMPLES = 100;
  long sum = 0;
  for (int i = 0; i < SAMPLES; i++) {
    sum += analogRead(MIC_PIN);
    delayMicroseconds(80);
  }
  float mean = sum / (float)SAMPLES;

  float rms_sum = 0.0f;
  for (int i = 0; i < SAMPLES; i++) {
    float diff = analogRead(MIC_PIN) - mean;
    rms_sum += diff * diff;
    delayMicroseconds(80);
  }
  float rms = sqrtf(rms_sum / SAMPLES);
  float v_rms = rms * V_REF / ADC_MAX;

  if (v_rms < 0.00001f) return 30.0f;
  float db = 20.0f * log10f(v_rms / 0.006f) + 50.0f;
  return constrain(db, 30.0f, 130.0f);
}

// ====== LDR ======
int readLightPercent() {
  int adcValue = readAdcAvg(LDR_PIN, 6);
  int adjusted = constrain(adcValue + LIGHT_OFFSET, 0, LIGHT_MAX_RAW * 37); // ✅ Зсув -10
  return map(adjusted, 0, LIGHT_MAX_RAW * 37, 100, 0);
}

String evalLight(int adcValue) {
  if (adcValue < 500) return "Дуже яскраво";
  if (adcValue < 1500) return "Яскраво";
  if (adcValue < 2500) return "Нормально";
  if (adcValue < 3500) return "Тьмяно";
  return "Темно";
}

// ====== Інші датчики ======
float readTemp() {
  sensors_event_t h, t;
  aht.getEvent(&h, &t);
  return isnan(t.temperature) ? -99.9f : t.temperature;
}

float readHum() {
  sensors_event_t h, t;
  aht.getEvent(&h, &t);
  return isnan(h.relative_humidity) ? -99.9f : h.relative_humidity;
}

float readPress() { return bmp.readPressure() / 100.0f; }

// ====== Оцінки ======
String evalTemp(float t) {
  if (t < 18) return "Холодно";
  if (t <= 26) return "Комфортно";
  return "Жарко";
}

String evalHum(float h) {
  if (h < 30) return "Сухо";
  if (h <= 60) return "Нормально";
  return "Волого";
}

String evalCO2(float c) {
  if (c < 0) return "Прогрівається";
  if (c <= 600) return "Чисте";
  if (c <= 1000) return "Нормально";
  if (c <= 1500) return "Провітри";
  return "Погано!";
}

String evalSound(float d) {
  if (d < 50) return "Тихо";
  if (d < 70) return "Комфортно";
  if (d < 85) return "Шумно";
  return "Гучно!";
}

// ====== ІНДЕКС КОМФОРТУ ======
int calculateComfortIndex(float temp, float hum, float co2, float sound, int lightPercent) {
  if (co2 > 5000) return 0;
  if (co2 > 2000) return 10;

  float tempScore = 1.0f - (fabs(temp - 22.0f) / 10.0f);
  tempScore = constrain(tempScore, 0.0f, 1.0f);

  float humScore = 1.0f - (fabs(hum - 50.0f) / 50.0f);
  humScore = constrain(humScore, 0.0f, 1.0f);

  float co2Score = 1.0f - ((co2 - 400.0f) / 2000.0f);
  co2Score = constrain(co2Score, 0.0f, 1.0f);

  float sndScore = 1.0f - ((sound - 35.0f) / 60.0f);
  sndScore = constrain(sndScore, 0.0f, 1.0f);

  float lightScore = 1.0f - (fabs(lightPercent - 50.0f) / 50.0f);
  lightScore = constrain(lightScore, 0.0f, 1.0f);

  float comfort =
      tempScore * 0.25f +
      humScore  * 0.15f +
      co2Score  * 0.40f +
      sndScore  * 0.10f +
      lightScore * 0.10f;

  if (co2 > 1500) comfort *= 0.5f;

  return round(constrain(comfort * 100.0f, 0.0f, 100.0f));
}

// ====== ПРІОРИТЕТНА СИСТЕМА ======
int getWorstStatus(float temp, float hum, float co2, int lightPercent, float sound) {
  int worstLevel = 3;
  
  int tempLevel = 3;
  if (temp < 16 || temp > 28) tempLevel = 0;
  else if (temp < 18 || temp > 27) tempLevel = 1;
  else if (temp < 20 || temp > 26) tempLevel = 2;
  else tempLevel = 3;
  if (tempLevel < worstLevel) worstLevel = tempLevel;
  
  int humLevel = 3;
  if (hum < 20 || hum > 80) humLevel = 0;
  else if (hum < 30 || hum > 70) humLevel = 1;
  else if (hum < 40 || hum > 60) humLevel = 2;
  else humLevel = 3;
  if (humLevel < worstLevel) worstLevel = humLevel;
  
  int co2Level = 3;
  if (co2 > 0) {
    if (co2 > 2000) co2Level = 0;
    else if (co2 > 1500) co2Level = 1;
    else if (co2 > 1000) co2Level = 2;
    else co2Level = 3;
  } else co2Level = 2;
  if (co2Level < worstLevel) worstLevel = co2Level;
  
  int lightLevel = 3;
  if (lightPercent < 10 || lightPercent > 95) lightLevel = 0;
  else if (lightPercent < 20 || lightPercent > 90) lightLevel = 1;
  else if (lightPercent < 30 || lightPercent > 80) lightLevel = 2;
  else lightLevel = 3;
  if (lightLevel < worstLevel) worstLevel = lightLevel;
  
  int soundLevel = 3;
  if (sound > 90) soundLevel = 0;
  else if (sound > 75) soundLevel = 1;
  else if (sound > 60) soundLevel = 2;
  else soundLevel = 3;
  if (soundLevel < worstLevel) worstLevel = soundLevel;
  
  return worstLevel;
}

String getStatusText(int level) {
  switch(level) {
    case 0: return "ПОГАНО";
    case 1: return "НОРМАЛЬНО";
    case 2: return "ДОБРЕ";
    case 3: return "ВІДМІННО";
    default: return "Невідомо";
  }
}

void connectWiFi() {
  Serial.println("\nConnecting to WiFi...");
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(ssid, password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi connected!");
    Serial.print("IP: "); Serial.println(WiFi.localIP());
    Serial.print("Signal: "); Serial.print(WiFi.RSSI()); Serial.println(" dBm");
  } else {
    Serial.println("\nWiFi connection failed!");
  }
}

// ====== Setup ======
void setup() {
  Serial.begin(115200);
  delay(50);

  system_start_time = millis();

  ledcAttach(RGB_R, PWM_FREQ, PWM_RESOLUTION);
  ledcAttach(RGB_G, PWM_FREQ, PWM_RESOLUTION);
  ledcAttach(RGB_B, PWM_FREQ, PWM_RESOLUTION);
  setRGB(250, 10, 0);
  connectWiFi();

  // ✅ ОДИН HTTPS КЛІЄНТ ДЛЯ ВСЬОГО
  wifiClientSecure.setInsecure();  // Render.com SSL
  httpData.setReuse(true);
  httpData.setTimeout(5000);
  httpAlert.setReuse(true);
  httpAlert.setTimeout(1500);

  Wire.begin(21, 22);
  Wire.setClock(100000);

  if (!aht.begin()) Serial.println("AHT20 not found");
  else Serial.println("AHT20 OK");

  if (!bmp.begin(0x76) && !bmp.begin(0x77)) Serial.println("BMP280 not found");
  else {
    Serial.println("BMP280 OK");
    bmp.setSampling(Adafruit_BMP280::MODE_NORMAL,
                    Adafruit_BMP280::SAMPLING_X2,
                    Adafruit_BMP280::SAMPLING_X16,
                    Adafruit_BMP280::FILTER_X16,
                    Adafruit_BMP280::STANDBY_MS_500);
  }

  analogReadResolution(12);
  mq_start_time = millis();
  Serial.println("\nMQ-135 прогрів: 10 сек...\n");
  rgbOff();
}

// ====== Надсилання даних (Виправлено) ======
void sendDataToServer(float temp, float hum, float press, float co2, float sound, int light, int status, int comfort) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi disconnected!");
    return;
  }
  
  httpData.begin(wifiClientSecure, serverURL);  // ✅ Secure для HTTPS
  httpData.addHeader("Content-Type", "application/json");
  
  StaticJsonDocument<256> doc;
  doc["temperature"] = round(temp * 10) / 10.0;
  doc["humidity"] = round(hum * 10) / 10.0;
  doc["pressure"] = round(press * 10) / 10.0;
  doc["co2"] = round(co2);
  doc["sound"] = round(sound * 10) / 10.0;
  doc["light"] = light;
  doc["status"] = status;
  doc["comfortIndex"] = comfort;
  
  String jsonData;
  serializeJson(doc, jsonData);
  
  int httpCode = httpData.POST(jsonData);
  
  if (httpCode == 201 || httpCode == 200) {
    Serial.printf("✓ Data sent! HTTP %d\n", httpCode);
  } else if (httpCode > 0) {
    Serial.printf("✗ Server error: HTTP %d\n", httpCode);
  } else {
    Serial.printf("✗ Failed: %s\n", httpData.errorToString(httpCode).c_str());
  }
  httpData.end();  // ✅ Правильно закриваємо
}

// ====== Надсилання алертів (Виправлено) ======
void sendAlert(String sensorType, String message, float value) {
  if (millis() - system_start_time < ALERT_STARTUP_DELAY_MS) return;
  if (WiFi.status() != WL_CONNECTED) return;

  AlertTimer* timer = nullptr;
  if (sensorType == "temperature") timer = &alert_temp;
  else if (sensorType == "humidity") timer = &alert_hum;
  else if (sensorType == "light") timer = &alert_light;
  else if (sensorType == "co2") timer = &alert_co2;

  if (timer && (millis() - timer->lastSent < ALERT_COOLDOWN_MS)) return;
  
  httpAlert.begin(wifiClientSecure, alertURL);  // ✅ ОДИН правильний begin
  httpAlert.addHeader("Content-Type", "application/json");

  StaticJsonDocument<256> doc;
  doc["sensorType"] = sensorType;
  doc["message"] = message;
  doc["value"] = round(value * 10) / 10.0;

  String jsonData;
  serializeJson(doc, jsonData);

  int httpCode = httpAlert.POST(jsonData);

  if (httpCode == 201 || httpCode == 200) {
    Serial.printf("🚨 ALERT: %s\n", message.c_str());
    if (timer) timer->lastSent = millis();
  }
  httpAlert.end();  // ✅ Правильно закриваємо
}

// ====== Перевірка критичних умов ======
void checkAlerts(float temp, float hum, float co2, int lightPercent) {
  if (temp < 15.0f) {
    sendAlert("temperature", "⚠️ Занадто холодно!", temp);
  } else if (temp > 28.0f) {
    sendAlert("temperature", "⚠️ Занадто жарко!", temp);
  }

  if (hum < 35.0f) {
    sendAlert("humidity", "⚠️ Повітря надто сухе!", hum);
  } else if (hum > 70.0f) {
    sendAlert("humidity", "⚠️ Висока вологість!", hum);
  }

  if (lightPercent < 20) {
    sendAlert("light", "⚠️ Занадто темно!", lightPercent);
  } else if (lightPercent > 90) {
    sendAlert("light", "⚠️ Занадто яскраво!", lightPercent);
  }

  if (co2 > 2000.0f) {
    sendAlert("co2", "🚨 НЕБЕЗПЕЧНА кількість газів в ПОВІТРІ!", co2);
  }
}

// ====== Loop ======
void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c == 'c') calibrateMQManual();
  }

  if (!mq_ready) {
    if (millis() - mq_start_time >= MQ_PREHEAT_MS) {
      mq_ready = true;
      Serial.println("MQ-135 готовий!\n");
      setRGB(0, 255, 0);
      delay(500);
    } else {
      long rem = (MQ_PREHEAT_MS - (millis() - mq_start_time)) / 1000;
      Serial.printf("MQ прогрів: %ld сек\r", rem);
      delay(500);
      return;
    }
  }

  unsigned long currentTime = millis();
  if (currentTime - lastSendTime >= SEND_INTERVAL) {
    lastSendTime = currentTime;

    float temp = readTemp();
    float hum = readHum();
    float press = readPress();
    float co2 = mq135_ppm(readRsOhm());
    float sound = readSoundDB();
    int lightPercent = readLightPercent();
    int rawLdr = readAdcAvg(LDR_PIN, 4);

    int comfortIndex = calculateComfortIndex(temp, hum, co2, sound, lightPercent);
    int statusLevel = getWorstStatus(temp, hum, co2, lightPercent, sound);
    String statusText = getStatusText(statusLevel);

    sendDataToServer(temp, hum, press, co2, sound, lightPercent, statusLevel, comfortIndex);
    checkAlerts(temp, hum, co2, lightPercent);

    int comfortLevel = comfortToLevel(comfortIndex);
    setRGBByStatus(comfortLevel);

    Serial.println("\nCLIMATE:");
    Serial.printf("  Temperature: %.1f °C → %s\n", temp, evalTemp(temp).c_str());
    Serial.printf("  Humidity:    %.1f %% → %s\n", hum, evalHum(hum).c_str());
    Serial.printf("  Pressure:    %.1f hPa\n", press);

    Serial.println("\nAIR QUALITY:");
    Serial.printf("  CO₂:         %.0f ppm → %s\n", co2, evalCO2(co2).c_str());

    Serial.println("\nSOUND:");
    Serial.printf("  Level:       %.1f dB → %s\n", sound, evalSound(sound).c_str());

    Serial.println("\nLIGHT:");
    Serial.printf("  Brightness:  %d%% → %s\n", lightPercent, evalLight(rawLdr).c_str());

    Serial.printf("\nCOMFORT INDEX: %d/100\n", comfortIndex);
    Serial.printf("OVERALL STATUS: %s\n", statusText.c_str());
    Serial.println("\n════════════════════════════════════════════════════\n");
  }
}
