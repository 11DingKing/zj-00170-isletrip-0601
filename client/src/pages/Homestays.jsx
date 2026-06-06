import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../App.jsx";
import api from "../api.js";

export default function Homestays() {
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite } = useApp();
  const [list, setList] = useState([]);

  useEffect(() => {
    api
      .get("/homestays")
      .then((r) => setList(r.data))
      .catch(() => {});
  }, []);

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>民宿</h1>
      </div>
      <div className="section" style={{ paddingTop: 16 }}>
        {list.length === 0 ? (
          <div className="empty">暂无民宿</div>
        ) : (
          <div className="card-list">
            {list.map((h) => (
              <div
                key={h.id}
                className="item-card"
                onClick={() => navigate(`/homestay/${h.id}`)}
              >
                <div className="cover">
                  <img src={h.cover_image} alt="" />
                </div>
                <div className="info">
                  <div>
                    <div className="title-row">
                      <div className="title">{h.name}</div>
                      <button
                        className={`fav ${isFavorited("homestay", h.id) ? "active" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite("homestay", h.id);
                        }}
                      >
                        {isFavorited("homestay", h.id) ? "❤️" : "🤍"}
                      </button>
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--text-light)",
                        marginTop: 4,
                      }}
                    >
                      {h.rooms.length} 种房型
                    </div>
                  </div>
                  <div className="meta">
                    <span className="rating">
                      ⭐ {h.rating} ({h.review_count})
                    </span>
                    <span className="price">
                      ¥{h.lowest_price}
                      <span className="small">/晚起</span>
                    </span>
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
