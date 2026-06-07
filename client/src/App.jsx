import React, { useState, useEffect, createContext, useContext } from "react";
import {
  Routes,
  Route,
  useLocation,
  useNavigate,
  Navigate,
} from "react-router-dom";
import Home from "./pages/Home.jsx";
import TourCode from "./pages/TourCode.jsx";
import Timeline from "./pages/Timeline.jsx";
import Orders from "./pages/Orders.jsx";
import Favorites from "./pages/Favorites.jsx";
import Spots from "./pages/Spots.jsx";
import SpotDetail from "./pages/SpotDetail.jsx";
import Homestays from "./pages/Homestays.jsx";
import HomestayDetail from "./pages/HomestayDetail.jsx";
import Activities from "./pages/Activities.jsx";
import ActivityDetail from "./pages/ActivityDetail.jsx";
import Bus from "./pages/Bus.jsx";
import ReviewPage from "./pages/ReviewPage.jsx";
import Admin from "./pages/Admin.jsx";
import api from "./api.js";

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [tourCode, setTourCode] = useState(null);
  const [toast, setToast] = useState(null);
  const [favorites, setFavorites] = useState([]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  useEffect(() => {
    api
      .get("/user")
      .then((r) => {
        setUser(r.data?.user || null);
        setTourCode(r.data?.tourCode || null);
      })
      .catch(() => showToast("服务连接失败"));
    api
      .get("/favorites")
      .then((r) => {
        const data = Array.isArray(r.data) ? r.data : [];
        const safe = data.filter(
          (f) => f && f.item_type && f.item_id && f.item,
        );
        setFavorites(safe);
      })
      .catch(() => setFavorites([]));
  }, []);

  const refreshFavorites = () => {
    api
      .get("/favorites")
      .then((r) => {
        const data = Array.isArray(r.data) ? r.data : [];
        const safe = data.filter(
          (f) => f && f.item_type && f.item_id && f.item,
        );
        setFavorites(safe);
      })
      .catch(() => setFavorites([]));
  };

  const isFavorited = (type, id) => {
    if (!Array.isArray(favorites)) return false;
    return favorites.some((f) => f && f.item_type === type && f.item_id === id);
  };

  const toggleFavorite = async (type, id) => {
    try {
      const r = await api.post("/favorites/toggle", {
        item_type: type,
        item_id: id,
      });
      refreshFavorites();
      showToast(r.data.favorited ? "已收藏" : "已取消收藏");
    } catch (e) {
      showToast(e.response?.data?.error || "操作失败");
    }
  };

  const isAdmin = location.pathname.startsWith("/admin");
  const hideNav =
    isAdmin ||
    ["/spot/", "/homestay/", "/activity/", "/review/", "/bus"].some((p) =>
      location.pathname.startsWith(p),
    );

  const tabs = [
    { key: "/", icon: "🏝️", label: "首页" },
    { key: "/code", icon: "📱", label: "游览码" },
    { key: "/timeline", icon: "📅", label: "行程" },
    { key: "/orders", icon: "📋", label: "订单" },
    { key: "/favorites", icon: "⭐", label: "收藏" },
  ];

  if (isAdmin) {
    return (
      <AppContext.Provider
        value={{
          user,
          tourCode,
          showToast,
          isFavorited,
          toggleFavorite,
          refreshFavorites,
        }}
      >
        <div className="app admin-app">
          <Routes>
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/admin" />} />
          </Routes>
          {toast && <div className="toast">{toast}</div>}
        </div>
      </AppContext.Provider>
    );
  }

  return (
    <AppContext.Provider
      value={{
        user,
        tourCode,
        showToast,
        isFavorited,
        toggleFavorite,
        refreshFavorites,
      }}
    >
      <div className="app">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/code" element={<TourCode />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/spots" element={<Spots />} />
          <Route path="/spot/:id" element={<SpotDetail />} />
          <Route path="/homestays" element={<Homestays />} />
          <Route path="/homestay/:id" element={<HomestayDetail />} />
          <Route path="/activities" element={<Activities />} />
          <Route path="/activity/:id" element={<ActivityDetail />} />
          <Route path="/bus" element={<Bus />} />
          <Route path="/review/:orderId" element={<ReviewPage />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
        {!hideNav && (
          <div className="nav">
            {tabs.map((t) => (
              <button
                key={t.key}
                className={`nav-item ${location.pathname === t.key ? "active" : ""}`}
                onClick={() => navigate(t.key)}
              >
                <span className="icon">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        )}
        {toast && <div className="toast">{toast}</div>}
      </div>
    </AppContext.Provider>
  );
}
