import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useApp } from "../App.jsx";
import api from "../api.js";

export default function Activities() {
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite } = useApp();
  const [list, setList] = useState([]);
  const [params] = useSearchParams();
  const typeParam = params.get("type");
  const [tab, setTab] = useState(typeParam || "all");

  useEffect(() => {
    const url = tab === "all" ? "/activities" : `/activities?type=${tab}`;
    api
      .get(url)
      .then((r) => setList(r.data))
      .catch(() => {});
  }, [tab]);

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>研学 & 康养</h1>
      </div>
      <div className="tabs">
        {[
          { k: "all", n: "全部" },
          { k: "研学", n: "研学" },
          { k: "康养", n: "康养" },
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
        {list.length === 0 ? (
          <div className="empty">暂无相关项目</div>
        ) : (
          <div className="card-list">
            {list.map((a) => (
              <div
                key={a.id}
                className="item-card"
                onClick={() => navigate(`/activity/${a.id}`)}
              >
                <div className="cover">
                  <img src={a.cover_image} alt="" />
                </div>
                <div className="info">
                  <div>
                    <div className="title-row">
                      <div className="title">{a.name}</div>
                      <button
                        className={`fav ${isFavorited("activity", a.id) ? "active" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite("activity", a.id);
                        }}
                      >
                        {isFavorited("activity", a.id) ? "❤️" : "🤍"}
                      </button>
                    </div>
                    <span className={`tag ${a.type === "研学" ? "" : "green"}`}>
                      {a.type}
                    </span>
                  </div>
                  <div className="meta">
                    <span className="rating">
                      ⭐ {a.rating} ({a.review_count})
                    </span>
                    <span className="price">
                      ¥{a.price}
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
