import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../App.jsx";
import api from "../api.js";

export default function Spots() {
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite } = useApp();
  const [list, setList] = useState([]);
  const [keyword, setKeyword] = useState("");

  useEffect(() => {
    api
      .get("/spots")
      .then((r) => setList(r.data))
      .catch(() => {});
  }, []);

  const filtered = list.filter(
    (s) => s.name.includes(keyword) || s.type.includes(keyword),
  );

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>景点</h1>
      </div>
      <div className="search-bar">
        <input
          placeholder="搜索景点名称或类型"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      </div>
      <div className="section" style={{ paddingTop: 16 }}>
        {filtered.length === 0 ? (
          <div className="empty">没有找到相关景点</div>
        ) : (
          <div className="card-list">
            {filtered.map((s) => (
              <div
                key={s.id}
                className="item-card"
                onClick={() => navigate(`/spot/${s.id}`)}
              >
                <div className="cover">
                  <img src={s.cover_image} alt="" />
                </div>
                <div className="info">
                  <div>
                    <div className="title-row">
                      <div className="title">{s.name}</div>
                      <button
                        className={`fav ${isFavorited("spot", s.id) ? "active" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite("spot", s.id);
                        }}
                      >
                        {isFavorited("spot", s.id) ? "❤️" : "🤍"}
                      </button>
                    </div>
                    <span className="tag">{s.type}</span>
                  </div>
                  <div className="meta">
                    <span className="rating">
                      ⭐ {s.rating} ({s.review_count})
                    </span>
                    <span className="price">
                      {s.price > 0 ? `¥${s.price}` : "免费"}
                      <span className="small">/人</span>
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
