import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

export default function Profile() {
  const navigate = useNavigate();
  const { user, tourCode } = useApp();
  const [tab, setTab] = useState("notes");
  const [myNotes, setMyNotes] = useState([]);
  const [noteFavorites, setNoteFavorites] = useState([]);
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    load();
  }, [tab]);

  const load = () => {
    if (tab === "notes") {
      api
        .get("/user/travel-notes")
        .then((r) => setMyNotes(r.data || []))
        .catch(() => setMyNotes([]));
    }
    if (tab === "favorites") {
      api
        .get("/user/travel-note-favorites")
        .then((r) => setNoteFavorites(r.data || []))
        .catch(() => setNoteFavorites([]));
    }
    if (tab === "activity") {
      api
        .get("/user/travel-note-activity")
        .then((r) => setActivities(r.data || []))
        .catch(() => setActivities([]));
    }
  };

  const getStatusText = (s) => {
    const map = {
      pending: "待审核",
      approved: "已发布",
      rejected: "未通过",
      offline: "已下架",
    };
    return map[s] || s;
  };

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>个人中心</h1>
      </div>

      <div
        style={{
          padding: 20,
          background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 28,
            }}
          >
            👤
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 600 }}>
              {user?.name || "游客用户"}
            </div>
            <div style={{ fontSize: 12, opacity: 0.9, marginTop: 2 }}>
              一码通：{tourCode || "----"}
            </div>
            {user?.phone && (
              <div style={{ fontSize: 12, opacity: 0.9, marginTop: 2 }}>
                📱 {user.phone}
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 20,
            background: "rgba(255,255,255,0.15)",
            borderRadius: 12,
            padding: 14,
            justifyContent: "space-around",
          }}
        >
          <div style={{ textAlign: "center", cursor: "pointer" }} onClick={() => setTab("notes")}>
            <div style={{ fontSize: 20, fontWeight: 600 }}>{myNotes.length}</div>
            <div style={{ fontSize: 11, opacity: 0.9 }}>我的游记</div>
          </div>
          <div style={{ textAlign: "center", cursor: "pointer" }} onClick={() => setTab("activity")}>
            <div style={{ fontSize: 20, fontWeight: 600 }}>{activities.length}</div>
            <div style={{ fontSize: 11, opacity: 0.9 }}>收到互动</div>
          </div>
          <div style={{ textAlign: "center", cursor: "pointer" }} onClick={() => setTab("favorites")}>
            <div style={{ fontSize: 20, fontWeight: 600 }}>{noteFavorites.length}</div>
            <div style={{ fontSize: 11, opacity: 0.9 }}>游记收藏</div>
          </div>
        </div>
      </div>

      <div className="tabs">
        {[
          { k: "notes", n: "我的游记" },
          { k: "activity", n: "收到互动" },
          { k: "favorites", n: "游记收藏" },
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
        {tab === "notes" && (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 500 }}>共 {myNotes.length} 篇游记</span>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => navigate("/travel-note/publish")}
              >
                ✍️ 写游记
              </button>
            </div>

            {myNotes.length === 0 ? (
              <div className="empty">
                还没有发布过游记
                <div style={{ marginTop: 10 }}>
                  <button
                    className="btn btn-primary"
                    onClick={() => navigate("/travel-note/publish")}
                  >
                    去写第一篇
                  </button>
                </div>
              </div>
            ) : (
              <div className="card-list">
                {myNotes.map((n) => (
                  <div
                    key={n.id}
                    className="note-card"
                    style={{ cursor: "pointer" }}
                    onClick={() => navigate(`/travel-note/${n.id}`)}
                  >
                    {n.cover_image && (
                      <div className="note-cover">
                        <img src={n.cover_image} alt="" />
                      </div>
                    )}
                    <div className="note-body">
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                        <div className="note-title" style={{ fontSize: 14 }}>{n.title}</div>
                        <span
                          className={`tn-status-tag ${n.status}`}
                          style={{ flexShrink: 0 }}
                        >
                          {getStatusText(n.status)}
                        </span>
                      </div>
                      <div className="note-meta" style={{ marginTop: 6 }}>
                        <span>👁️ {n.view_count}</span>
                        <span>❤️ {n.like_count}</span>
                        <span>💬 {n.comment_count}</span>
                        {n.is_featured && (
                          <span className="tag orange" style={{ marginLeft: "auto" }}>✨ 精选</span>
                        )}
                      </div>
                      {n.featured_at && (
                        <div
                          style={{
                            fontSize: 11,
                            color: "#f59e0b",
                            marginTop: 4,
                          }}
                        >
                          🎉 于 {new Date(n.featured_at).toLocaleDateString("zh-CN")} 被设为精选
                        </div>
                      )}
                      {n.review_reason && (
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--danger)",
                            marginTop: 4,
                          }}
                        >
                          审核说明：{n.review_reason}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "activity" && (
          <div>
            {activities.length === 0 ? (
              <div className="empty">还没有互动记录</div>
            ) : (
              <div style={{ background: "var(--card)", borderRadius: 12 }}>
                {activities.map((a, i) => (
                  <div
                    key={i}
                    style={{
                      padding: "12px 16px",
                      borderBottom:
                        i < activities.length - 1 ? "1px solid var(--border)" : "none",
                      display: "flex",
                      gap: 10,
                      alignItems: "flex-start",
                      cursor: "pointer",
                    }}
                    onClick={() => a.travel_note_id && navigate(`/travel-note/${a.travel_note_id}`)}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: "50%",
                        background: "#f1f5f9",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 16,
                        flexShrink: 0,
                      }}
                    >
                      {a.type === "like" ? "❤️" : a.type === "comment" ? "💬" : a.type === "favorite" ? "⭐" : a.type === "featured" ? "✨" : "📌"}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, lineHeight: 1.5 }}>
                        <span style={{ fontWeight: 500 }}>{a.from_user_name}</span>
                        <span style={{ color: "var(--text-light)" }}>
                          {" "}
                          {a.type === "like" ? "赞了你的游记" : a.type === "comment" ? `评论了你的游记："${a.content}"` : a.type === "favorite" ? "收藏了你的游记" : a.type === "featured" ? "你的游记被设为精选" : "有新动态"}
                        </span>
                      </div>
                      {a.note_title && (
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-light)",
                            marginTop: 4,
                          }}
                        >
                          《{a.note_title}》
                        </div>
                      )}
                      <div
                        style={{
                          fontSize: 11,
                          color: "var(--text-light)",
                          marginTop: 4,
                        }}
                      >
                        {new Date(a.created_at).toLocaleString("zh-CN")}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "favorites" && (
          <div>
            {noteFavorites.length === 0 ? (
              <div className="empty">还没有收藏游记</div>
            ) : (
              <div className="card-list">
                {noteFavorites.map((n) => (
                  <div
                    key={n.id}
                    className="note-card"
                    style={{ cursor: "pointer" }}
                    onClick={() => navigate(`/travel-note/${n.id}`)}
                  >
                    {n.cover_image && (
                      <div className="note-cover">
                        <img src={n.cover_image} alt="" />
                      </div>
                    )}
                    <div className="note-body">
                      <div className="note-title" style={{ fontSize: 14 }}>{n.title}</div>
                      <div style={{ fontSize: 11, color: "var(--text-light)", marginTop: 4 }}>
                        by {n.user_name}
                      </div>
                      <div className="note-meta" style={{ marginTop: 6 }}>
                        <span>👁️ {n.view_count}</span>
                        <span>❤️ {n.like_count}</span>
                        <span>💬 {n.comment_count}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
