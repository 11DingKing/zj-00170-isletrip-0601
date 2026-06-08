import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

function fmtTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 7 * 86400000) return `${Math.floor(diff / 86400000)} 天前`;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export default function Community() {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [sort, setSort] = useState("hot");
  const [notes, setNotes] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userStats, setUserStats] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [r1, r2, r3] = await Promise.all([
        api.get("/travel-notes", { params: { sort, page_size: 20 } }),
        api.get("/travel-notes/featured", { params: { limit: 6 } }),
        api.get("/user/travel-notes"),
      ]);
      setNotes(r1.data);
      setFeatured(r2.data);
      setUserStats(r3.data.stats);
    } catch (e) {
      showToast("加载失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [sort]);

  return (
    <div className="pg" style={{ paddingBottom: 80 }}>
      <div className="header">
        <h1>📝 游记社区</h1>
        <div className="sub">分享海岛故事 · 发现精彩旅程</div>
      </div>

      {userStats && (
        <div
          className="user-bar"
          onClick={() => navigate("/orders")}
          style={{ marginBottom: 16 }}
        >
          <div className="avatar" style={{ background: "linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)", color: "white", fontSize: 18 }}>
            🏆
          </div>
          <div className="user-info">
            <div className="name">我的游记</div>
            <div className="code">
              共 {userStats.total_notes || 0} 篇 · 获赞 {userStats.total_likes || 0}
              {userStats.featured_count > 0 && ` · ${userStats.featured_count}篇精选`}
            </div>
          </div>
          <span style={{ color: "var(--text-light)" }}>查看 ›</span>
        </div>
      )}

      <div style={{ padding: "0 16px" }}>
        <button
          className="btn btn-primary"
          style={{ width: "100%", padding: "12px", fontSize: 15, marginBottom: 16 }}
          onClick={() => navigate("/travel-note/publish")}
        >
          ✍️ 发布我的游记
        </button>

        {featured.length > 0 && (
          <div className="featured-banner">
            <h2>✨ 精选游记</h2>
            <p>运营推荐的优质内容</p>
          </div>
        )}

        {featured.length > 0 && (
          <div className="horizontal-scroll" style={{ marginBottom: 20 }}>
            {featured.map((f) => (
              <div
                key={f.id}
                className="featured-mini-card"
                onClick={() => navigate(`/travel-note/${f.id}`)}
              >
                <div className="cover">
                  <img src={f.cover_image} alt="" />
                </div>
                <div className="info">
                  <div className="title">{f.title}</div>
                  <div className="meta">
                    <span>👁️ {f.view_count}</span>
                    <span>❤️ {f.like_count}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="chip-row">
          <div
            className={`chip ${sort === "hot" ? "active" : ""}`}
            onClick={() => setSort("hot")}
          >
            🔥 热门
          </div>
          <div
            className={`chip ${sort === "newest" ? "active" : ""}`}
            onClick={() => setSort("newest")}
          >
            🆕 最新
          </div>
          <div
            className={`chip ${sort === "featured" ? "active" : ""}`}
            onClick={() => setSort("featured")}
          >
            ⭐ 精选
          </div>
        </div>

        {loading ? (
          <div className="empty">加载中...</div>
        ) : notes.length === 0 ? (
          <div className="empty">还没有游记，快来发布第一篇吧！</div>
        ) : (
          notes.map((n) => (
            <div
              key={n.id}
              className="note-card"
              onClick={() => navigate(`/travel-note/${n.id}`)}
            >
              <div className="cover">
                <img src={n.cover_image} alt="" />
                {n.is_featured && <span className="featured-badge">✨ 精选</span>}
              </div>
              <div className="body">
                <div className="user-row">
                  <div className="avatar">
                    {n.user_avatar ? <img src={n.user_avatar} alt="" /> : "👤"}
                  </div>
                  <span className="name">{n.user_name}</span>
                  <span className="time">{fmtTime(n.submitted_at)}</span>
                </div>
                <div className="title">{n.title}</div>
                <div className="content">{n.content}</div>
                <div className="meta-row">
                  <span className="item">👁️ {n.view_count}</span>
                  <span className="item">❤️ {n.like_count}</span>
                  <span className="item">💬 {n.comment_count}</span>
                  <span className="item">⭐ {n.favorite_count}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
