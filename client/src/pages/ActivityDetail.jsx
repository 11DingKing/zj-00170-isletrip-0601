import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

export default function ActivityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite, showToast } = useApp();
  const [data, setData] = useState(null);
  const [selSession, setSelSession] = useState(null);
  const [qty, setQty] = useState(2);
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    api
      .get(`/activities/${id}`)
      .then((r) => {
        setData(r.data);
        const avail = r.data.sessions.filter((s) => s.status !== "full");
        if (avail.length) setSelSession(avail[0]);
      })
      .catch(() => {});
  }, [id]);

  if (!data)
    return (
      <div className="pg">
        <div className="empty">加载中...</div>
      </div>
    );

  const { activity, sessions, reviews } = data;
  const avail = selSession
    ? selSession.total_quota - selSession.booked_quota
    : 0;
  const total = activity.price * qty;

  const fmtDate = (d) => {
    const dt = new Date(d);
    const today = new Date();
    const tomorrow = new Date(Date.now() + 86400000);
    const isSame = (a, b) => a.toDateString() === b.toDateString();
    if (isSame(dt, today)) return "今天";
    if (isSame(dt, tomorrow)) return "明天";
    return `${dt.getMonth() + 1}月${dt.getDate()}日`;
  };

  const dates = [...new Set(sessions.map((s) => s.date))];

  const doOrder = async () => {
    if (!selSession) return showToast("请选择场次");
    setOrdering(true);
    try {
      await api.post("/orders", {
        item_type: "activity",
        item_id: selSession.id,
        quantity: qty,
      });
      showToast("报名成功，30分钟内完成支付");
      setTimeout(() => navigate("/orders"), 600);
    } catch (e) {
      showToast(e.response?.data?.error || "报名失败");
    } finally {
      setOrdering(false);
    }
  };

  return (
    <div className="pg" style={{ paddingBottom: 80 }}>
      <div
        className="back-header"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          margin: "0 auto",
          maxWidth: 480,
          zIndex: 10,
          background: "rgba(255,255,255,0.95)",
        }}
      >
        <button className="back-btn" onClick={() => navigate(-1)}>
          ‹
        </button>
        <h1>{activity.name}</h1>
        <button
          style={{ fontSize: 22 }}
          onClick={() => toggleFavorite("activity", activity.id)}
        >
          {isFavorited("activity", activity.id) ? "❤️" : "🤍"}
        </button>
      </div>

      <img
        className="detail-cover"
        src={activity.cover_image}
        alt=""
        style={{ marginTop: 49 }}
      />

      <div className="detail-body">
        <div className="detail-title">{activity.name}</div>
        <div className="detail-rating">
          <span className="stars">
            {"★".repeat(Math.round(activity.rating))}
          </span>
          <span style={{ fontSize: 14, fontWeight: 500 }}>
            {activity.rating}
          </span>
          <span className="cnt">{activity.review_count} 条评价</span>
          <span className={`tag ${activity.type === "研学" ? "" : "green"}`}>
            {activity.type}
          </span>
        </div>

        <div className="detail-info-block">
          <h3>📋 基本信息</h3>
          <div className="row">
            <span className="label">主办方</span>
            <span className="val">{activity.organizer}</span>
          </div>
          <div className="row">
            <span className="label">时长</span>
            <span className="val">{activity.duration_minutes} 分钟</span>
          </div>
          <div className="row">
            <span className="label">每场人数</span>
            <span className="val">{activity.capacity_per_session} 人</span>
          </div>
          <div className="row">
            <span className="label">费用</span>
            <span
              className="val"
              style={{ color: "var(--danger)", fontWeight: 500 }}
            >
              ¥{activity.price}/人
            </span>
          </div>
        </div>

        <div className="detail-info-block">
          <h3>📖 项目介绍</h3>
          <p>{activity.description}</p>
        </div>

        <div className="detail-info-block">
          <h3>🕐 选择场次</h3>
          {dates.map((d) => (
            <div key={d} style={{ marginBottom: 14 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  marginBottom: 8,
                  color: "var(--primary)",
                }}
              >
                {fmtDate(d)}
              </div>
              <div className="time-slot">
                {sessions
                  .filter((s) => s.date === d)
                  .map((s) => {
                    const isSel = selSession?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        className={`time-chip ${isSel ? "active" : ""} ${s.status === "full" ? "full" : ""}`}
                        onClick={() => s.status !== "full" && setSelSession(s)}
                        disabled={s.status === "full"}
                      >
                        <div style={{ fontWeight: 500 }}>
                          {s.start_time} - {s.end_time}
                        </div>
                        <div style={{ fontSize: 10, marginTop: 2 }}>
                          {s.status === "full"
                            ? "已满"
                            : `剩${s.total_quota - s.booked_quota}位`}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}

          {selSession && (
            <div
              style={{
                marginTop: 14,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ fontSize: 13 }}>人数</span>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => setQty(Math.max(1, qty - 1))}
                >
                  -
                </button>
                <span
                  style={{ minWidth: 24, textAlign: "center", fontWeight: 500 }}
                >
                  {qty}
                </span>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => setQty(Math.min(avail, qty + 1))}
                >
                  +
                </button>
              </div>
            </div>
          )}
        </div>

        {reviews.length > 0 && (
          <div className="detail-info-block">
            <h3>💬 学员评价</h3>
            {reviews.slice(0, 3).map((r) => (
              <div
                key={r.id}
                style={{
                  padding: "10px 0",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <span>{r.user_name}</span>
                  <span style={{ color: "var(--accent)", marginLeft: "auto" }}>
                    {"★".repeat(r.rating)}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: "var(--text-light)" }}>
                  {r.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="fixed-bottom">
        <div>
          <div style={{ fontSize: 11, color: "var(--text-light)" }}>合计</div>
          <div className="price">¥{total}</div>
        </div>
        <button
          className="btn btn-primary"
          disabled={ordering || !selSession}
          onClick={doOrder}
        >
          {ordering ? "提交中..." : !selSession ? "请选场次" : "立即报名"}
        </button>
      </div>
    </div>
  );
}
