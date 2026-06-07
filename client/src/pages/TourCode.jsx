import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

export default function TourCode() {
  const navigate = useNavigate();
  const { user, tourCode, showToast } = useApp();
  const [orders, setOrders] = useState([]);

  const loadOrders = () => {
    api
      .get("/orders")
      .then((r) => {
        const data = Array.isArray(r.data) ? r.data : [];
        const filtered = data.filter(
          (o) => o && ["paid", "verified"].includes(o.status),
        );
        setOrders(filtered);
      })
      .catch(() => setOrders([]));
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const doVerify = async (orderId) => {
    try {
      await api.post(`/orders/${orderId}/verify`);
      showToast("核销成功");
      loadOrders();
    } catch (e) {
      showToast(e.response?.data?.error || "核销失败");
    }
  };

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>我的游览码</h1>
      </div>

      <div className="tour-code-card">
        <div className="header-row">
          <div className="logo">🏝️ 大陈岛文旅一码通</div>
          <div className="status">● 已激活</div>
        </div>
        <div className="qr-box">
          <div className="qr-placeholder"></div>
        </div>
        <div className="code-no">
          {user?.name} · {tourCode?.code_no}
        </div>
      </div>

      <div className="section">
        <div className="section-title">
          <h2>📋 待核销项目</h2>
        </div>
        {orders.length === 0 ? (
          <div className="empty">暂无已支付订单</div>
        ) : (
          <div className="card-list">
            {orders.map((o) => {
              const qty = typeof o.quantity === "number" ? o.quantity : 1;
              const price =
                typeof o.total_price === "number" ? o.total_price : 0;
              let verifyTimeStr = "";
              if (o.verification?.verified_at) {
                const ts = o.verification.verified_at;
                const d = new Date(ts);
                if (!isNaN(d.getTime())) {
                  verifyTimeStr = d.toLocaleString("zh-CN", {
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                }
              }
              return (
                <div key={o.id} className="order-card">
                  <div className="head">
                    <div className="name">{o.item_name || "未命名项目"}</div>
                    <span className={`status ${o.status || ""}`}>
                      {o.status === "paid"
                        ? "待核销"
                        : o.status === "verified"
                          ? "已核销"
                          : "未知"}
                    </span>
                  </div>
                  <div className="meta-row">
                    📅 {o.date || "--"} {o.time_slot && `· ${o.time_slot}`}
                  </div>
                  <div className="meta-row">👥 × {qty} 人</div>
                  <div className="foot">
                    <div className="total">¥{price}</div>
                    {o.status === "paid" && (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => doVerify(o.id)}
                      >
                        模拟核销
                      </button>
                    )}
                    {o.status === "verified" && (
                      <span style={{ fontSize: 12, color: "var(--success)" }}>
                        ✓ {verifyTimeStr ? `${verifyTimeStr} ` : ""}已核销
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
