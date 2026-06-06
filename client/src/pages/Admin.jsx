import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

export default function Admin() {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [tab, setTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [heatmap, setHeatmap] = useState(null);
  const [reputation, setReputation] = useState(null);
  const [warnings, setWarnings] = useState(null);

  useEffect(() => {
    load();
  }, [tab]);

  const load = () => {
    api
      .get("/stats/overview")
      .then((r) => setOverview(r.data))
      .catch(() => {});
    api
      .get("/stats/heatmap")
      .then((r) => setHeatmap(r.data))
      .catch(() => {});
    api
      .get("/stats/reputation")
      .then((r) => setReputation(r.data))
      .catch(() => {});
    api
      .get("/admin/warnings")
      .then((r) => setWarnings(r.data))
      .catch(() => {});
  };

  const offline = async (type, id, date) => {
    try {
      await api.post("/admin/inventory/offline", {
        item_type: type,
        item_id: id,
        date,
      });
      showToast("已下架该时段名额");
      load();
    } catch (e) {
      showToast("操作失败");
    }
  };

  const online = async (type, id, date) => {
    try {
      await api.post("/admin/inventory/online", {
        item_type: type,
        item_id: id,
        date,
      });
      showToast("已上架该时段名额");
      load();
    } catch (e) {
      showToast("操作失败");
    }
  };

  const barClass = (p) => (p >= 95 ? "danger" : p >= 80 ? "warn" : "");

  return (
    <div className="admin-layout">
      <div className="admin-sidebar">
        <h1>🏝️ 大陈岛运营后台</h1>
        <ul>
          <li
            className={tab === "overview" ? "active" : ""}
            onClick={() => setTab("overview")}
          >
            📊 数据概览
          </li>
          <li
            className={tab === "heatmap" ? "active" : ""}
            onClick={() => setTab("heatmap")}
          >
            🔥 预约热度
          </li>
          <li
            className={tab === "warning" ? "active" : ""}
            onClick={() => setTab("warning")}
          >
            ⚠️ 客流预警
          </li>
          <li
            className={tab === "reputation" ? "active" : ""}
            onClick={() => setTab("reputation")}
          >
            🏆 口碑排行
          </li>
        </ul>
        <div
          style={{ padding: 20, marginTop: 20, borderTop: "1px solid #334155" }}
        >
          <button
            className="btn btn-outline btn-sm"
            style={{ color: "#94a3b8", width: "100%" }}
            onClick={() => navigate("/")}
          >
            ← 返回游客端
          </button>
        </div>
      </div>

      <div className="admin-main">
        {tab === "overview" && overview && (
          <div>
            <h2>📊 运营数据概览</h2>
            <div className="stat-grid">
              <div className="stat-card">
                <div className="label">游览码激活数</div>
                <div className="value">{overview.active_codes}</div>
                <div className="sub">累计激活用户</div>
              </div>
              <div className="stat-card">
                <div className="label">总订单数</div>
                <div className="value">{overview.total_orders}</div>
                <div className="sub">含所有状态</div>
              </div>
              <div className="stat-card">
                <div className="label">已支付订单</div>
                <div className="value" style={{ color: "var(--success)" }}>
                  {overview.paid_orders}
                </div>
                <div className="sub">含已核销</div>
              </div>
              <div className="stat-card">
                <div className="label">已核销订单</div>
                <div className="value" style={{ color: "var(--primary)" }}>
                  {overview.verified_orders}
                </div>
                <div className="sub">实际到场</div>
              </div>
              <div className="stat-card">
                <div className="label">预约转化率</div>
                <div className="value" style={{ color: "var(--accent)" }}>
                  {overview.conversion_rate}%
                </div>
                <div className="sub">支付订单 / 总订单</div>
              </div>
              <div className="stat-card">
                <div className="label">核销率</div>
                <div className="value" style={{ color: "var(--warning)" }}>
                  {overview.verify_rate}%
                </div>
                <div className="sub">核销订单 / 支付订单</div>
              </div>
              <div className="stat-card">
                <div className="label">总营收</div>
                <div className="value" style={{ color: "var(--danger)" }}>
                  ¥{overview.total_revenue}
                </div>
                <div className="sub">已支付金额</div>
              </div>
            </div>
          </div>
        )}

        {tab === "heatmap" && heatmap && (
          <div>
            <h2>🔥 预约热度排行</h2>
            <div style={{ marginBottom: 28 }}>
              <h3 style={{ marginBottom: 12 }}>景点热度</h3>
              <div className="admin-table">
                <table>
                  <thead>
                    <tr>
                      <th>景点名称</th>
                      <th>日承载量</th>
                      <th>累计预订</th>
                      <th>热度</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {heatmap.spots.map((s, i) => (
                      <tr key={s.id}>
                        <td style={{ fontWeight: 500 }}>
                          <span style={{ display: "inline-block", width: 20 }}>
                            {i + 1}.
                          </span>
                          {s.name}
                        </td>
                        <td>{s.capacity_per_day * (s.days || 1)} 人</td>
                        <td>{s.total_booked} 人</td>
                        <td style={{ width: 180 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <div className="progress">
                              <div
                                className={`bar ${barClass((s.total_booked / (s.capacity_per_day * (s.days || 1))) * 100)}`}
                                style={{
                                  width: `${Math.min(100, (s.total_booked / (s.capacity_per_day * (s.days || 1))) * 100)}%`,
                                }}
                              />
                            </div>
                            <span style={{ fontSize: 12 }}>
                              {Math.round(
                                (s.total_booked /
                                  (s.capacity_per_day * (s.days || 1))) *
                                  100,
                              )}
                              %
                            </span>
                          </div>
                        </td>
                        <td>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() =>
                              offline(
                                "spot",
                                s.id,
                                new Date().toISOString().split("T")[0],
                              )
                            }
                          >
                            下架今日
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 style={{ marginBottom: 12 }}>研学/康养热度</h3>
              <div className="admin-table">
                <table>
                  <thead>
                    <tr>
                      <th>项目名称</th>
                      <th>类型</th>
                      <th>累计预订</th>
                      <th>场次</th>
                      <th>热度</th>
                    </tr>
                  </thead>
                  <tbody>
                    {heatmap.activities.map((a, i) => (
                      <tr key={a.id}>
                        <td style={{ fontWeight: 500 }}>
                          <span style={{ display: "inline-block", width: 20 }}>
                            {i + 1}.
                          </span>
                          {a.name}
                        </td>
                        <td>
                          <span
                            className={`tag ${a.type === "研学" ? "" : "green"}`}
                          >
                            {a.type}
                          </span>
                        </td>
                        <td>{a.total_booked} 人</td>
                        <td>{a.sessions} 场</td>
                        <td>
                          {a.total_booked > 50
                            ? "🔥 火爆"
                            : a.total_booked > 20
                              ? "👍 热门"
                              : "😊 正常"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "warning" && warnings && (
          <div>
            <h2>⚠️ 客流预警</h2>
            <p style={{ color: "var(--text-light)", marginBottom: 16 }}>
              以下点位/场次预订率已达 80% 以上，建议及时调整运营策略
            </p>

            <div style={{ marginBottom: 28 }}>
              <h3 style={{ marginBottom: 12 }}>景点预警</h3>
              {warnings.spots.length === 0 ? (
                <div className="empty" style={{ padding: 40 }}>
                  暂无预警
                </div>
              ) : (
                warnings.spots.map((w) => (
                  <div key={w.id + w.date} className="warn-card">
                    <div>
                      <div className="wname">🏖️ {w.name}</div>
                      <div className="wmeta">
                        📅 {w.date} · 已预订 {w.booked_quota}/{w.total_quota} 人
                        · 占用率 {w.usage_pct}%
                      </div>
                    </div>
                    <div className="btn-row">
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => offline("spot", w.id, w.date)}
                      >
                        手动下架
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div>
              <h3 style={{ marginBottom: 12 }}>研学/康养预警</h3>
              {warnings.activities.length === 0 ? (
                <div className="empty" style={{ padding: 40 }}>
                  暂无预警
                </div>
              ) : (
                warnings.activities.map((w) => (
                  <div key={w.id} className="warn-card">
                    <div>
                      <div className="wname">🎓 {w.name}</div>
                      <div className="wmeta">
                        📅 {w.date} {w.start_time} · 已预订 {w.booked_quota}/
                        {w.total_quota} 人 · 占用率 {w.usage_pct}%
                      </div>
                    </div>
                    <div className="btn-row">
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => offline("activity", w.id)}
                      >
                        手动下架
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "reputation" && reputation && (
          <div>
            <h2>🏆 口碑排行</h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                gap: 24,
              }}
            >
              <div className="admin-table">
                <div
                  style={{
                    padding: "14px 16px",
                    background: "#f8fafc",
                    borderBottom: "1px solid var(--border)",
                    fontWeight: 600,
                  }}
                >
                  🏖️ 景点口碑榜
                </div>
                <div style={{ padding: "4px 16px" }}>
                  {reputation.spots.map((s, i) => (
                    <div key={s.id} className="rank-row">
                      <div className={`rank-no ${i < 3 ? `top${i + 1}` : ""}`}>
                        {i + 1}
                      </div>
                      <div className="rank-name">
                        <div style={{ fontWeight: 500 }}>{s.name}</div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-light)",
                            marginTop: 2,
                          }}
                        >
                          {s.type}
                        </div>
                      </div>
                      <div className="rank-rating">
                        <div>★ {s.rating}</div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-light)",
                            textAlign: "right",
                          }}
                        >
                          {s.review_count} 评
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="admin-table">
                <div
                  style={{
                    padding: "14px 16px",
                    background: "#f8fafc",
                    borderBottom: "1px solid var(--border)",
                    fontWeight: 600,
                  }}
                >
                  🏡 民宿口碑榜
                </div>
                <div style={{ padding: "4px 16px" }}>
                  {reputation.homestays.map((h, i) => (
                    <div key={h.id} className="rank-row">
                      <div className={`rank-no ${i < 3 ? `top${i + 1}` : ""}`}>
                        {i + 1}
                      </div>
                      <div className="rank-name">
                        <div style={{ fontWeight: 500 }}>{h.name}</div>
                      </div>
                      <div className="rank-rating">
                        <div>★ {h.rating}</div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-light)",
                            textAlign: "right",
                          }}
                        >
                          {h.review_count} 评
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="admin-table">
                <div
                  style={{
                    padding: "14px 16px",
                    background: "#f8fafc",
                    borderBottom: "1px solid var(--border)",
                    fontWeight: 600,
                  }}
                >
                  🎓 研学/康养口碑榜
                </div>
                <div style={{ padding: "4px 16px" }}>
                  {reputation.activities.map((a, i) => (
                    <div key={a.id} className="rank-row">
                      <div className={`rank-no ${i < 3 ? `top${i + 1}` : ""}`}>
                        {i + 1}
                      </div>
                      <div className="rank-name">
                        <div style={{ fontWeight: 500 }}>{a.name}</div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-light)",
                            marginTop: 2,
                          }}
                        >
                          {a.type}
                        </div>
                      </div>
                      <div className="rank-rating">
                        <div>★ {a.rating}</div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-light)",
                            textAlign: "right",
                          }}
                        >
                          {a.review_count} 评
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
