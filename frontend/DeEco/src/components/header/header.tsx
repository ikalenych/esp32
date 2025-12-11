import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./header.module.css";
import {
  MdOutlineDashboard,
  MdNotifications,
  MdInsights,
  MdDarkMode,
  MdLightMode,
} from "react-icons/md";
import { useTheme } from "../../context/ThemeContext"; // ДОДАЙ ЦЕЙ ІМПОРТ

interface HeaderProps {
  activeTab: "dashboard" | "insights" | "alerts";
  setActiveTab: (tab: "dashboard" | "insights" | "alerts") => void;
  selectedSensor: string;
}

const allSensors = Array.from({ length: 999 }, (_, i) => (i + 1).toString());

export const Header = ({
  activeTab,
  setActiveTab,
  selectedSensor,
}: HeaderProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filteredSensors, setFilteredSensors] = useState<string[]>([]);
  const navigate = useNavigate();
  const searchRef = useRef<HTMLDivElement>(null);
  const { theme, toggleTheme } = useTheme(); // ДОДАЙ ЦЕЙ РЯД

  useEffect(() => {
    if (search.trim() === "") {
      setFilteredSensors([]);
      return;
    }
    const filtered = allSensors.filter((id) => id.includes(search)).slice(0, 5);
    setFilteredSensors(filtered);
  }, [search]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
        setSearch("");
        setFilteredSensors([]);
      }
    };

    if (searchOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [searchOpen]);

  const handleSelectSensor = (id: string) => {
    setSearch("");
    setFilteredSensors([]);
    setSearchOpen(false);
    navigate(`/id=${id}`);
  };

  const handleTabClick = (tab: "dashboard" | "insights" | "alerts") => {
    setActiveTab(tab);
    setMenuOpen(false);
  };

  return (
    <>
      <header className={`${styles.header} ${menuOpen ? styles.dimmed : ""}`}>
        <div
          className={styles.logo}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "15px",
            position: "relative",
          }}
        >
          <h1
            className={styles.title}
            onClick={() => setSearchOpen(!searchOpen)}
            style={{ cursor: "pointer", margin: 0 }}
          >
            Датчик №{selectedSensor}
          </h1>

          {searchOpen && (
            <div ref={searchRef} style={{ position: "relative" }}>
              <input
                type="text"
                placeholder="Введіть ID"
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value.replace(/[^0-9]/g, ""))
                }
                className={styles.sensorSearch}
                autoFocus
                style={{ width: "180px" }}
              />
              {search && filteredSensors.length > 0 && (
                <div className={styles.sensorList}>
                  {filteredSensors.map((id) => (
                    <button
                      key={id}
                      onClick={() => handleSelectSensor(id)}
                      className={styles.sensorItem}
                    >
                      Датчик {id}
                    </button>
                  ))}
                </div>
              )}
              {search && filteredSensors.length === 0 && (
                <div className={styles.noSensors}>Немає таких датчиків</div>
              )}
            </div>
          )}
        </div>

        <nav className={`${styles.nav} ${menuOpen ? styles.open : ""}`}>
          <button
            className={`${styles.navButton} ${
              activeTab === "dashboard" ? styles.active : ""
            }`}
            onClick={() => handleTabClick("dashboard")}
          >
            <MdOutlineDashboard /> Dashboard
          </button>

          <button
            className={`${styles.navButton} ${
              activeTab === "insights" ? styles.active : ""
            }`}
            onClick={() => handleTabClick("insights")}
          >
            <MdInsights /> Insights
          </button>

          <button
            className={`${styles.navButton} ${
              activeTab === "alerts" ? styles.active : ""
            }`}
            onClick={() => handleTabClick("alerts")}
          >
            <MdNotifications /> Alerts
          </button>
        </nav>
        <div>
          <button
            onClick={toggleTheme}
            className={styles.themeToggle}
            aria-label="Перемкнути тему"
          >
            {theme === "light" ? <MdDarkMode /> : <MdLightMode />}
          </button>{" "}
        </div>
        <button
          className={`${styles.hamburger} ${menuOpen ? styles.open : ""}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </header>

      <div
        className={`${styles.overlay} ${menuOpen ? styles.open : ""}`}
        onClick={() => setMenuOpen(false)}
      />
    </>
  );
};
