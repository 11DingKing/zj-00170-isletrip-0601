import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../App.jsx";

export default function Favorites() {
  const navigate = useNavigate();
  const { favorites, isFavorited, toggleFavorite } = useApp();
  const [tab, setTab] = useState("all");

  const filtered =
    tab === "all" ? favorites : favorites.filter((f) => f.item_type === tab);

  const goDetail = (f) => {
    const map = {
      spot: "/spot/",
      homestay: "/homestay/",
      activity: "/activity/",
    };
    navigate(`${map[f.item_type]}${f.item_id}`);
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
            {filtered.map((f) => (
              <div key={f.id} className="item-card" onClick={() => goDetail(f)}>
                <div className="cover">
                  <img src={f.item?.cover_image} alt="" />
                </div>
                <div className="info">
                  <div>
                    <div className="title-row">
                      <div className="title">{f.item?.name}</div>
                      <button
                        className={`fav ${isFavorited(f.item_type, f.item_id) ? "active" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(f.item_type, f.item_id);
                        }}
                      >
                        {isFavorited(f.item_type, f.item_id) ? "❤️" : "🤍"}
                      </button>
                    </div>
                    {f.item?.type && <span className="tag">{f.item.type}</span>}
                  </div>
                  <div className="meta">
                    <span className="rating">⭐ {f.item?.rating}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
