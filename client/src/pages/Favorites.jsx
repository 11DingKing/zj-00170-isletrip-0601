import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../App.jsx";

export default function Favorites() {
  const navigate = useNavigate();
  const { favorites, isFavorited, toggleFavorite, showToast } = useApp();
  const [tab, setTab] = useState("all");

  const safeFavorites = Array.isArray(favorites)
    ? favorites.filter((f) => f && f.item_type && f.item_id && f.item)
    : [];

  const filtered =
    tab === "all"
      ? safeFavorites
      : safeFavorites.filter((f) => f.item_type === tab);

  const goDetail = (f) => {
    if (!f || !f.item_type || !f.item_id) return;
    const map = {
      spot: "/spot/",
      homestay: "/homestay/",
      activity: "/activity/",
    };
    const prefix = map[f.item_type];
    if (!prefix) {
      showToast("无效的收藏类型");
      return;
    }
    navigate(`${prefix}${f.item_id}`);
  };

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>我的收藏</h1>
      </div>

      <div className="tabs">
        {[
          { k: "all", n: "全部" },
          { k: "spot", n: "景点" },
          { k: "homestay", n: "民宿" },
          { k: "activity", n: "研学康养" },
        ].map((t) => (
          <button
            key={t.k}
            className={`tab ${tab === t.k ? "active" : ""}`}
            onClick={() => setTab(t.k)}
          >
            {t.n}
          </button>
        ))}
      </div>

      <div className="section" style={{ paddingTop: 16 }}>
        {filtered.length === 0 ? (
          <div className="empty">
            <div style={{ fontSize: 40, marginBottom: 12 }}>⭐</div>
            还没有收藏内容
          </div>
        ) : (
          <div className="card-list">
            {filtered.map((f) => {
              const item = f.item || {};
              const favorited = isFavorited(f.item_type, f.item_id);
              return (
                <div
                  key={f.id || f.item_id}
                  className="item-card"
                  onClick={() => goDetail(f)}
                >
                  <div className="cover">
                    {item.cover_image ? (
                      <img src={item.cover_image} alt="" />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          background:
                            "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 32,
                        }}
                      >
                        🏝️
                      </div>
                    )}
                  </div>
                  <div className="info">
                    <div>
                      <div className="title-row">
                        <div className="title">{item.name || "未命名项目"}</div>
                        <button
                          className={`fav ${favorited ? "active" : ""}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(f.item_type, f.item_id);
                          }}
                        >
                          {favorited ? "❤️" : "🤍"}
                        </button>
                      </div>
                      {item.type && <span className="tag">{item.type}</span>}
                    </div>
                    <div className="meta">
                      <span className="rating">
                        ⭐{" "}
                        {typeof item.rating === "number"
                          ? item.rating.toFixed(1)
                          : "0.0"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
