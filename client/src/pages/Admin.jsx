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
  const [tnStats, setTnStats] = useState(null);
  const [tnReviews, setTnReviews] = useState([]);
  const [tnFilter, setTnFilter] = useState("pending");

  useEffect(() => {
    load();
  }, [tab, tnFilter]);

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
    if (tab === "community" || tab === "tn-review") {
      api
        .get("/stats/travel-notes")
        .then((r) => setTnStats(r.data))
        .catch(() => {});
    }
    if (tab === "tn-review") {
      api
        .get("/travel-notes", { params: { status: tnFilter, page_size: 50 } })
        .then((r) => setTnReviews(r.data))
        .catch(() => setTnReviews([]));
    }
  };

  const reviewNote = async (id, action, reason = "") => {
    try {
      await api.post(`/admin/travel-notes/${id}/review`, { action, reason });
      showToast("操作成功");
      load();
    } catch (e) {
      showToast("操作失败");
    }
  };

  const toggleFeatured = async (id, featured) => {
    try {
      await api.post(`/admin/travel-notes/${id}/feature`, { featured });
      showToast(featured ? "已设为精选" : "已取消精选");
      load();
    } catch (e) {
      showToast("操作失败");
    }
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
          <li
            className={tab === "community" ? "active" : ""}
            onClick={() => setTab("community")}
          >
            📝 社区数据
          </li>
          <li
            className={tab === "tn-review" ? "active" : ""}
            onClick={() => setTab("tn-review")}
          >
            ✅ 游记审核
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

        {tab === "community" && tnStats && (
          <div>
            <h2>📝 社区数据统计</h2>
            <div className="stat-grid">
              <div className="stat-card">
                <div className="label">游记发布总数</div>
                <div className="value">{tnStats.overview.total_notes}</div>
                <div className="sub">含所有审核状态</div>
              </div>
              <div className="stat-card">
                <div className="label">已发布游记</div>
                <div className="value" style={{ color: "var(--success)" }}>
                  {tnStats.overview.approved_notes}
                </div>
                <div className="sub">
                  审核通过率 {tnStats.overview.approval_rate}%
                </div>
              </div>
              <div className="stat-card">
                <div className="label">待审核游记</div>
                <div className="value" style={{ color: "var(--warning)" }}>
                  {tnStats.overview.pending_notes}
                </div>
                <div className="sub">请及时处理</div>
              </div>
              <div className="stat-card">
                <div className="label">精选游记</div>
                <div className="value" style={{ color: "var(--accent)" }}>
                  {tnStats.overview.featured_notes}
                </div>
                <div className="sub">
                  精选转化率 {tnStats.overview.feature_rate}%
                </div>
              </div>
              <div className="stat-card">
                <div className="label">总互动数</div>
                <div className="value" style={{ color: "var(--primary)" }}>
                  {tnStats.overview.total_likes +
                    tnStats.overview.total_comments +
                    tnStats.overview.total_favorites}
                </div>
                <div className="sub">赞+评+藏</div>
              </div>
              <div className="stat-card">
                <div className="label">总点赞</div>
                <div className="value">{tnStats.overview.total_likes}</div>
                <div className="sub">❤️</div>
              </div>
              <div className="stat-card">
                <div className="label">总评论</div>
                <div className="value">{tnStats.overview.total_comments}</div>
                <div className="sub">💬</div>
              </div>
              <div className="stat-card">
                <div className="label">总浏览</div>
                <div className="value">{tnStats.overview.total_views}</div>
                <div className="sub">
                  👁️ 热度值 {tnStats.overview.heat_score}
                </div>
              </div>
            </div>

            {tnStats.hot_notes && tnStats.hot_notes.length > 0 && (
              <div style={{ marginBottom: 28 }}>
                <h3 style={{ marginBottom: 12 }}>🔥 热门游记 TOP10</h3>
                <div className="admin-table">
                  <table>
                    <thead>
                      <tr>
                        <th>排名</th>
                        <th>游记标题</th>
                        <th>作者</th>
                        <th>浏览</th>
                        <th>点赞</th>
                        <th>评论</th>
                        <th>收藏</th>
                        <th>热度</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tnStats.hot_notes.map((n, i) => (
                        <tr key={n.id}>
                          <td>
                            <span
                              className={`rank-no ${i < 3 ? `top${i + 1}` : ""}`}
                              style={{ display: "inline-flex" }}
                            >
                              {i + 1}
                            </span>
                          </td>
                          <td style={{ fontWeight: 500, maxWidth: 260 }}>
                            {n.title}
                          </td>
                          <td>{n.user_name}</td>
                          <td>{n.view_count}</td>
                          <td>{n.like_count}</td>
                          <td>{n.comment_count}</td>
                          <td>{n.favorite_count}</td>
                          <td>
                            <span
                              style={{
                                color: "var(--danger)",
                                fontWeight: 600,
                              }}
                            >
                              {n.heat}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tnStats.spot_impact && tnStats.spot_impact.length > 0 && (
              <div>
                <h3 style={{ marginBottom: 12 }}>📈 游记带动口碑提升点位</h3>
                <div className="admin-table">
                  <table>
                    <thead>
                      <tr>
                        <th>点位名称</th>
                        <th>综合评分</th>
                        <th>总评价数</th>
                        <th>关联游记数</th>
                        <th>游记均分</th>
                        <th>口碑提升</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tnStats.spot_impact.map((s) => (
                        <tr key={s.id}>
                          <td style={{ fontWeight: 500 }}>{s.name}</td>
                          <td>★ {s.rating}</td>
                          <td>{s.review_count} 条</td>
                          <td>{s.note_count} 篇</td>
                          <td>★ {s.avg_note_rating}</td>
                          <td>
                            <span
                              style={{
                                color:
                                  s.rating_lift > 0
                                    ? "var(--success)"
                                    : "var(--text-light)",
                              }}
                            >
                              {s.rating_lift > 0 ? "+" : ""}
                              {s.rating_lift}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "tn-review" && (
          <div>
            <h2>✅ 游记审核管理</h2>

            <div className="chip-row" style={{ marginBottom: 16 }}>
              <div
                className={`chip ${tnFilter === "pending" ? "active" : ""}`}
                onClick={() => setTnFilter("pending")}
              >
                ⏳ 待审核
              </div>
              <div
                className={`chip ${tnFilter === "approved" ? "active" : ""}`}
                onClick={() => setTnFilter("approved")}
              >
                ✅ 已通过
              </div>
              <div
                className={`chip ${tnFilter === "rejected" ? "active" : ""}`}
                onClick={() => setTnFilter("rejected")}
              >
                ❌ 已拒绝
              </div>
              <div
                className={`chip ${tnFilter === "offline" ? "active" : ""}`}
                onClick={() => setTnFilter("offline")}
              >
                ⬇️ 已下架
              </div>
              <div
                className={`chip ${tnFilter === "all" ? "active" : ""}`}
                onClick={() => setTnFilter("all")}
              >
                📋 全部
              </div>
            </div>

            {tnReviews.length === 0 ? (
              <div className="empty">暂无数据</div>
            ) : (
              <div className="admin-table">
                <table>
                  <thead>
                    <tr>
                      <th>游记</th>
                      <th>作者</th>
                      <th>状态</th>
                      <th>互动</th>
                      <th>提交时间</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tnReviews.map((n) => (
                      <tr key={n.id}>
                        <td style={{ maxWidth: 280 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            {n.cover_image && (
                              <img
                                src={n.cover_image}
                                alt=""
                                style={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 6,
                                  objectFit: "cover",
                                }}
                              />
                            )}
                            <div>
                              <div style={{ fontWeight: 500, fontSize: 13 }}>
                                {n.title}
                              </div>
                              <div
                                style={{
                                  fontSize: 11,
                                  color: "var(--text-light)",
                                }}
                              >
                                {n.content.slice(0, 40)}...
                              </div>
                              {n.is_featured && (
                                <span
                                  className="tag orange"
                                  style={{ marginTop: 4 }}
                                >
                                  ✨ 精选
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>{n.user_name}</td>
                        <td>
                          <span className={`tn-status-tag ${n.status}`}>
                            {n.status === "pending"
                              ? "待审核"
                              : n.status === "approved"
                                ? "已通过"
                                : n.status === "rejected"
                                  ? "已拒绝"
                                  : "已下架"}
                          </span>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          👁️ {n.view_count} · ❤️ {n.like_count} · 💬{" "}
                          {n.comment_count}
                        </td>
                        <td
                          style={{ fontSize: 12, color: "var(--text-light)" }}
                        >
                          {new Date(n.submitted_at).toLocaleString("zh-CN")}
                        </td>
                        <td>
                          <div className="btn-row">
                            {n.status === "pending" && (
                              <>
                                <button
                                  className="btn btn-primary btn-sm"
                                  onClick={() => reviewNote(n.id, "approve")}
                                >
                                  通过
                                </button>
                                <button
                                  className="btn btn-danger btn-sm"
                                  onClick={() => reviewNote(n.id, "reject")}
                                >
                                  拒绝
                                </button>
                              </>
                            )}
                            {n.status === "approved" && (
                              <>
                                <button
                                  className="btn btn-outline btn-sm"
                                  onClick={() => reviewNote(n.id, "offline")}
                                >
                                  下架
                                </button>
                                {n.is_featured ? (
                                  <button
                                    className="btn btn-outline btn-sm"
                                    onClick={() => toggleFeatured(n.id, false)}
                                  >
                                    取消精选
                                  </button>
                                ) : (
                                  <button
                                    className="btn btn-sm"
                                    style={{
                                      background:
                                        "linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)",
                                      color: "white",
                                    }}
                                    onClick={() => toggleFeatured(n.id, true)}
                                  >
                                    设为精选
                                  </button>
                                )}
                              </>
                            )}
                            {(n.status === "rejected" ||
                              n.status === "offline") && (
                              <button
                                className="btn btn-primary btn-sm"
                                onClick={() => reviewNote(n.id, "approve")}
                              >
                                恢复
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
