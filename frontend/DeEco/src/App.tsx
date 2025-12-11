import "./App.css";
import { useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useParams,
  Navigate,
} from "react-router-dom";
import { Header } from "./components/header/header";
import { Dashboard } from "./components/dashboard/dashboard";
import { AlertsTab } from "./components/alert/AlertsTab";
import { getRecommendation } from "./utils/sensorLogic";
import { useSensorData } from "./hooks/useSensorData";
import { useSensorHistory } from "./hooks/useSensorHistory";
import { SensorGraphs } from "./components/graph/SensorGraphs";
import "./styles/theme.css";
import { ThemeProvider } from "./context/ThemeContext";

type Tab = "dashboard" | "insights" | "alerts";

function SensorPage() {
  const params = useParams();

  const fullPath = params["*"] || "";
  const sensorId = fullPath.startsWith("id=") ? fullPath.substring(3) : "1";

  const [activeTab, setActiveTab] = useState<Tab>("dashboard");

  const { data, loading } = useSensorData();
  const { loading: loadingHistory } = useSensorHistory();

  const hasData = sensorId === "1" && data;

  return (
    <div className="App">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        selectedSensor={sensorId}
      />

      <main>
        {loading || loadingHistory ? (
          <div>Завантаження...</div>
        ) : (
          <>
            {activeTab === "dashboard" && (
              <>
                {hasData ? (
                  <Dashboard
                    data={data}
                    getRecommendation={getRecommendation}
                  />
                ) : (
                  <div
                    style={{
                      padding: "20px",
                      textAlign: "center",
                      fontSize: "18px",
                    }}
                  >
                    Немає даних для датчика №{sensorId}
                  </div>
                )}
              </>
            )}

            {activeTab === "insights" && (
              <>
                {hasData ? (
                  <div className="insightsTab">
                    <h2>Графіки сенсорів</h2>
                    <SensorGraphs />
                  </div>
                ) : (
                  <div
                    style={{
                      padding: "20px",
                      textAlign: "center",
                      fontSize: "18px",
                    }}
                  >
                    Немає даних для датчика №{sensorId}
                  </div>
                )}
              </>
            )}

            {activeTab === "alerts" && (
              <>
                {hasData ? (
                  <AlertsTab />
                ) : (
                  <div
                    style={{
                      padding: "20px",
                      textAlign: "center",
                      fontSize: "18px",
                    }}
                  >
                    Немає даних для датчика №{sensorId}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <Router>
        <Routes>
          <Route path="/*" element={<SensorPage />} />
          <Route path="/" element={<Navigate to="/id=1" replace />} />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}

export default App;
