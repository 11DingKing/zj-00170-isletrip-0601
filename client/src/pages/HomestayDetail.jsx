import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

export default function HomestayDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite, showToast } = useApp();
  const [data, setData] = useState(null);
  const [selRoom, setSelRoom] = useState(null);
  const [selDate, setSelDate] = useState("");
  const [qty, setQty] = useState(1);
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    api
      .get(`/homestays/${id}`)
      .then((r) => {
        setData(r.data);
        if (r.data.rooms.length) {
          setSelRoom(r.data.rooms[0]);
          if (r.data.rooms[0].inventories?.length) {
            setSelDate(r.data.rooms[0].inventories[0].date);
          }
        }
      })
      .catch(() => {});
  }, [id]);

  if (!data)
    return (
      <div className="pg">
        <div className="empty">加载中...</div>
      </div>
    );

  const { homestay, rooms, reviews } = data;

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

  const roomInv = selRoom?.inventories?.find((i) => i.date === selDate);
  const avail = roomInv ? roomInv.total_rooms - roomInv.booked_rooms : 0;
  const total = selRoom ? selRoom.price_per_night * qty : 0;

  const doOrder = async () => {
    if (!selRoom || !selDate) return showToast("请选择房型和日期");
    if (roomInv?.status === "full") return showToast("该日期房型已满");
    setOrdering(true);
    try {
      await api.post("/orders", {
        item_type: "homestay",
        item_id: selRoom.id,
        quantity: qty,
        date: selDate,
        time_slot: "入住",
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
        <h1>{homestay.name}</h1>
        <button
          style={{ fontSize: 22 }}
          onClick={() => toggleFavorite("homestay", homestay.id)}
        >
          {isFavorited("homestay", homestay.id) ? "❤️" : "🤍"}
        </button>
      </div>

      <img
        className="detail-cover"
        src={homestay.cover_image}
        alt=""
        style={{ marginTop: 49 }}
      />

      <div className="detail-body">
        <div className="detail-title">{homestay.name}</div>
        <div className="detail-rating">
          <span className="stars">
            {"★".repeat(Math.round(homestay.rating))}
          </span>
          <span style={{ fontSize: 14, fontWeight: 500 }}>
            {homestay.rating}
          </span>
          <span className="cnt">{homestay.review_count} 条评价</span>
        </div>

        <div className="detail-info-block">
          <h3>📍 基本信息</h3>
          <div className="row">
            <span className="label">地址</span>
            <span className="val">{homestay.address}</span>
          </div>
          <div className="row">
            <span className="label">联系电话</span>
            <span className="val">{homestay.contact_phone}</span>
          </div>
        </div>

        <div className="detail-info-block">
          <h3>📖 民宿介绍</h3>
          <p>{homestay.description}</p>
        </div>

        <div className="detail-info-block">
          <h3>🛏️ 选择房型</h3>
          {rooms.map((r) => (
            <div
              key={r.id}
              className="room-card"
              style={{
                border:
                  selRoom?.id === r.id
                    ? "2px solid var(--primary)"
                    : "2px solid transparent",
              }}
              onClick={() => {
                setSelRoom(r);
                setQty(1);
                if (r.inventories?.length) setSelDate(r.inventories[0].date);
              }}
            >
              <div className="head">
                <span className="rname">{r.room_type}</span>
                <span className="rprice">
                  ¥{r.price_per_night}
                  <span
                    style={{
                      fontSize: 11,
                      color: "var(--text-light)",
                      fontWeight: 400,
                    }}
                  >
                    /晚
                  </span>
                </span>
              </div>
              <div className="rmeta">
                {r.bed_count}床 · 可住{r.capacity}人 · 共{r.total_rooms}间
              </div>
            </div>
          ))}
        </div>

        {selRoom && (
          <div className="detail-info-block">
            <h3>📅 选择入住日期</h3>
            <div className="date-slot">
              {(selRoom.inventories || []).map((inv) => {
                const d = fmtDate(inv.date);
                return (
                  <button
                    key={inv.date}
                    className={`date-chip ${selDate === inv.date ? "active" : ""} ${inv.status === "full" ? "full" : ""}`}
                    onClick={() =>
                      inv.status !== "full" && setSelDate(inv.date)
                    }
                    disabled={inv.status === "full"}
                  >
                    <div className="d">{d.m}</div>
                    <div className="m">
                      周{d.d} ·{" "}
                      {inv.status === "full"
                        ? "满房"
                        : `剩${inv.total_rooms - inv.booked_rooms}间`}
                    </div>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                marginTop: 14,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ fontSize: 13 }}>间数</span>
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
          </div>
        )}

        {reviews.length > 0 && (
          <div className="detail-info-block">
            <h3>💬 住客评价</h3>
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
          <div style={{ fontSize: 11, color: "var(--text-light)" }}>
            合计（1晚）
          </div>
          <div className="price">¥{total}</div>
        </div>
        <button
          className="btn btn-primary"
          disabled={ordering || !selRoom || roomInv?.status === "full"}
          onClick={doOrder}
        >
          {ordering
            ? "提交中..."
            : roomInv?.status === "full"
              ? "已满房"
              : "立即预订"}
        </button>
      </div>
    </div>
  );
}
