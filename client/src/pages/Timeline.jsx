import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";

const statusText = {
  reserved: "待支付",
  paid: "已支付",
  verified: "已完成",
  expired: "已过期",
  cancelled: "已取消",
};

const typeIcon = {
  spot: "🏖️",
  homestay: "🏡",
  activity: "🎓",
};

export default function Timeline() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);

  useEffect(() => {
    api
      .get("/timeline")
      .then((r) => setItems(r.data))
      .catch(() => {});
  }, []);

  const grouped = {};
  items.forEach((i) => {
    if (!grouped[i.date]) grouped[i.date] = [];
    grouped[i.date].push(i);
  });

  const dates = Object.keys(grouped).sort();

  const fmtDate = (d) => {
    const dt = new Date(d);
    const today = new Date();
    const tomorrow = new Date(Date.now() + 86400000);
    const isSame = (a, b) => a.toDateString() === b.toDateString();
    if (isSame(dt, today)) return "今天";
    if (isSame(dt, tomorrow)) return "明天";
    return `${dt.getMonth() + 1}月${dt.getDate()}日`;
  };

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>我的行程</h1>
      </div>

      {dates.length === 0 ? (
        <div className="empty">
          <div style={{ fontSize: 40, marginBottom: 12 }}>📅</div>
          还没有行程安排
          <br />
          去首页看看景点和活动吧
        </div>
      ) : (
        dates.map((d) => (
          <div key={d} className="timeline">
            <div
              style={{
                fontWeight: 600,
                fontSize: 15,
                color: "var(--primary)",
                marginBottom: 12,
                paddingLeft: 34,
              }}
            >
              {fmtDate(d)}
            </div>
            {grouped[d].map((item, idx) => (
              <div key={item.id} className="timeline-item">
                <div className={`tl-dot ${item.status}`}>
                  {typeIcon[item.type] || "•"}
                </div>
                <div className="tl-content">
                  <div className="tl-date">
                    {item.time || "全天"} · {statusText[item.status]}
                  </div>
                  <div className="tl-title">{item.title}</div>
                  <div className="tl-meta">
                    <span>×{item.quantity} 人</span>
                    {item.total_price > 0 && <span>¥{item.total_price}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
