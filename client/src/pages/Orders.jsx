import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

const statusText = {
  reserved: "待支付",
  paid: "待核销",
  verified: "已完成",
  expired: "已过期",
  cancelled: "已取消",
};

export default function Orders() {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [tab, setTab] = useState("all");
  const [orders, setOrders] = useState([]);
  const [payOrder, setPayOrder] = useState(null);

  useEffect(() => {
    load();
  }, []);

  const load = () => {
    api
      .get("/orders")
      .then((r) => {
        const data = Array.isArray(r.data) ? r.data : [];
        setOrders(data.filter((o) => o && o.id));
      })
      .catch(() => setOrders([]));
  };

  const filtered =
    tab === "all" ? orders : orders.filter((o) => o.status === tab);

  const doPay = async () => {
    if (!payOrder) return;
    try {
      await api.post(`/orders/${payOrder.id}/pay`);
      showToast("支付成功");
      setPayOrder(null);
      load();
    } catch (e) {
      showToast(e.response?.data?.error || "支付失败");
    }
  };

  const doCancel = async (id) => {
    if (!confirm("确定要取消该订单吗？")) return;
    try {
      await api.post(`/orders/${id}/cancel`);
      showToast("已取消");
      load();
    } catch (e) {
      showToast(e.response?.data?.error || "取消失败");
    }
  };

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>我的订单</h1>
      </div>

      <div className="tabs">
        {[
          { k: "all", n: "全部" },
          { k: "reserved", n: "待支付" },
          { k: "paid", n: "待核销" },
          { k: "verified", n: "已完成" },
          { k: "expired", n: "已过期" },
          { k: "cancelled", n: "已取消" },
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
        {filtered.length === 0 ? (
          <div className="empty">暂无订单</div>
        ) : (
          <div className="card-list">
            {filtered.map((o) => {
              const qty = typeof o.quantity === "number" ? o.quantity : 1;
              const price =
                typeof o.total_price === "number" ? o.total_price : 0;
              let reserveTimeStr = "";
              if (o.reserved_at) {
                const d = new Date(o.reserved_at);
                if (!isNaN(d.getTime())) {
                  reserveTimeStr = d.toLocaleString("zh-CN", {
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
                      {statusText[o.status] || o.status || "未知"}
                    </span>
                  </div>
                  <div className="meta-row">
                    📅 {o.date || "--"} {o.time_slot && `· ${o.time_slot}`}
                  </div>
                  <div className="meta-row">
                    👥 {qty} 人 · 下单时间 {reserveTimeStr || "--"}
                  </div>
                  <div className="foot">
                    <div className="total">
                      <span className="sm">合计 </span>¥{price}
                    </div>
                    <div className="btn-row">
                      {o.status === "reserved" && (
                        <>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => doCancel(o.id)}
                          >
                            取消
                          </button>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => setPayOrder(o)}
                          >
                            去支付
                          </button>
                        </>
                      )}
                      {o.status === "verified" && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => navigate(`/review/${o.id}`)}
                        >
                          写评价
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {payOrder && (
        <div className="modal-mask center" onClick={() => setPayOrder(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>确认支付</h3>
            <div className="pay-row">
              <span>订单项目</span>
              <span>{payOrder.item_name}</span>
            </div>
            <div className="pay-row">
              <span>日期场次</span>
              <span>
                {payOrder.date} {payOrder.time_slot || ""}
              </span>
            </div>
            <div className="pay-row">
              <span>数量</span>
              <span>× {payOrder.quantity}</span>
            </div>
            <div className="pay-row total">
              <span>应付金额</span>
              <span className="val">¥ {payOrder.total_price}</span>
            </div>
            <div
              className="btn-row"
              style={{ marginTop: 20, justifyContent: "center" }}
            >
              <button
                className="btn btn-outline"
                onClick={() => setPayOrder(null)}
              >
                取消
              </button>
              <button className="btn btn-primary" onClick={doPay}>
                确认支付
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
