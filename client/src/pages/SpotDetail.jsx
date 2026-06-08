import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

export default function SpotDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite, showToast } = useApp();
  const [data, setData] = useState(null);
  const [selDate, setSelDate] = useState("");
  const [qty, setQty] = useState(2);
  const [ordering, setOrdering] = useState(false);
  const [travelNotes, setTravelNotes] = useState([]);

  useEffect(() => {
    api
      .get(`/spots/${id}`)
      .then((r) => {
        setData(r.data);
        if (r.data.inventories.length) setSelDate(r.data.inventories[0].date);
      })
      .catch(() => {});
    api
      .get(`/spots/${id}/travel-notes`)
      .then((r) => setTravelNotes(r.data))
      .catch(() => setTravelNotes([]));
  }, [id]);

  if (!data)
    return (
      <div className="pg">
        <div className="empty">加载中...</div>
      </div>
    );

  const { spot, inventories, reviews } = data;
  const inv = inventories.find((i) => i.date === selDate);
  const avail = inv ? inv.total_quota - inv.booked_quota : 0;
  const total = spot.price * qty;

  const fmtDate = (d) => {
    const dt = new Date(d);
    const today = new Date();
    const tomorrow = new Date(Date.now() + 86400000);
    const isSame = (a, b) => a.toDateString() === b.toDateString();
    let label = isSame(dt, today)
      ? "今天"
      : isSame(dt, tomorrow)
        ? "明天"
        : `${dt.getMonth() + 1}月${dt.getDate()}日`;
    return {
      m: label,
      d: ["日", "一", "二", "三", "四", "五", "六"][dt.getDay()],
    };
  };

  const doOrder = async () => {
    if (!inv) return showToast("请选择日期");
    if (inv.status === "full") return showToast("该日期已满");
    setOrdering(true);
    try {
      const r = await api.post("/orders", {
        item_type: "spot",
        item_id: spot.id,
        quantity: qty,
        date: selDate,
        time_slot: spot.type === "红色文化" ? "14:00-16:00" : "全天",
      });
      showToast("预约成功，30分钟内完成支付");
      setTimeout(() => navigate("/orders"), 600);
    } catch (e) {
      showToast(e.response?.data?.error || "预约失败");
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
        <h1>{spot.name}</h1>
        <button
          style={{ fontSize: 22 }}
          onClick={() => toggleFavorite("spot", spot.id)}
        >
          {isFavorited("spot", spot.id) ? "❤️" : "🤍"}
        </button>
      </div>

      <img
        className="detail-cover"
        src={spot.cover_image}
        alt=""
        style={{ marginTop: 49 }}
      />

      <div className="detail-body">
        <div className="detail-title">{spot.name}</div>
        <div className="detail-rating">
          <span className="stars">
            {"★".repeat(Math.round(spot.rating))}
            {"☆".repeat(5 - Math.round(spot.rating))}
          </span>
          <span style={{ fontSize: 14, fontWeight: 500 }}>{spot.rating}</span>
          <span className="cnt">{spot.review_count} 条评价</span>
          <span className="tag">{spot.type}</span>
        </div>

        <div className="detail-info-block">
          <h3>📍 基本信息</h3>
          <div className="row">
            <span className="label">地址</span>
            <span className="val">{spot.address}</span>
          </div>
          <div className="row">
            <span className="label">开放时间</span>
            <span className="val">{spot.open_time}</span>
          </div>
          <div className="row">
            <span className="label">日承载量</span>
            <span className="val">{spot.capacity_per_day} 人/天</span>
          </div>
          <div className="row">
            <span className="label">门票</span>
            <span
              className="val"
              style={{ color: "var(--danger)", fontWeight: 500 }}
            >
              {spot.price > 0 ? `¥${spot.price}/人` : "免费"}
            </span>
          </div>
        </div>

        <div className="detail-info-block">
          <h3>📖 景点介绍</h3>
          <p>{spot.description}</p>
        </div>

        <div className="detail-info-block">
          <h3>💡 温馨提示</h3>
          <p>{spot.tips}</p>
        </div>

        <div className="detail-info-block">
          <h3>📅 选择日期</h3>
          <div className="date-slot">
            {inventories.map((inv) => {
              const d = fmtDate(inv.date);
              return (
                <button
                  key={inv.date}
                  className={`date-chip ${selDate === inv.date ? "active" : ""} ${inv.status === "full" ? "full" : ""}`}
                  onClick={() => inv.status !== "full" && setSelDate(inv.date)}
                  disabled={inv.status === "full"}
                >
                  <div className="d">{d.m}</div>
                  <div className="m">
                    周{d.d} ·{" "}
                    {inv.status === "full"
                      ? "已满"
                      : `剩${inv.total_quota - inv.booked_quota}`}
                  </div>
                </button>
              );
            })}
          </div>

          {inv && (
            <div style={{ marginTop: 14 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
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
                    style={{
                      minWidth: 24,
                      textAlign: "center",
                      fontWeight: 500,
                    }}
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
            </div>
          )}
        </div>

        {reviews.length > 0 && (
          <div className="detail-info-block">
            <h3>💬 游客评价 ({reviews.length})</h3>
            {reviews.slice(0, 3).map((r) => (
              <div
                key={r.id}
                className="review-card"
                style={{
                  boxShadow: "none",
                  padding: "10px 0",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <div className="head">
                  <div
                    className="avatar"
                    style={{ width: 32, height: 32, fontSize: 14 }}
                  >
                    {r.avatar ? <img src={r.avatar} alt="" /> : "👤"}
                  </div>
                  <span className="ru-name">{r.user_name}</span>
                  <span className="stars">{"★".repeat(r.rating)}</span>
                </div>
                <div className="content">{r.content}</div>
                {r.travel_note && (
                  <div className="note">📝 {r.travel_note}</div>
                )}
                <div className="date">
                  {new Date(r.created_at).toLocaleDateString("zh-CN")}
                </div>
              </div>
            ))}
          </div>
        )}

        {travelNotes.length > 0 && (
          <div className="detail-info-block">
            <h3>📝 游记提及 ({travelNotes.length})</h3>
            <p
              style={{
                fontSize: 12,
                color: "var(--text-light)",
                marginBottom: 10,
              }}
            >
              以下游记的评分已计入该点位口碑
            </p>
            {travelNotes.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: "10px 0",
                  borderBottom: "1px solid var(--border)",
                  cursor: "pointer",
                }}
                onClick={() => navigate(`/travel-note/${n.id}`)}
              >
                <div style={{ display: "flex", gap: 10 }}>
                  <img
                    src={n.cover_image}
                    alt=""
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 6,
                      objectFit: "cover",
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 500,
                        fontSize: 13,
                        marginBottom: 4,
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {n.title}
                      </span>
                    </div>
                    {n.spot_rating && (
                      <div
                        style={{
                          fontSize: 11,
                          color: "var(--accent)",
                          marginBottom: 4,
                        }}
                      >
                        ★ {n.spot_rating} · "{n.spot_comment || "游客推荐"}"
                      </div>
                    )}
                    <div style={{ fontSize: 11, color: "var(--text-light)" }}>
                      by {n.user_name} · 👁️ {n.view_count} · ❤️ {n.like_count}
                    </div>
                  </div>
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
          disabled={ordering || !inv || inv.status === "full"}
          onClick={doOrder}
        >
          {ordering
            ? "提交中..."
            : inv?.status === "full"
              ? "今日已满"
              : "立即预约"}
        </button>
      </div>
    </div>
  );
}
