import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";

export default function Bus() {
  const navigate = useNavigate();
  const [list, setList] = useState([]);

  useEffect(() => {
    api
      .get("/bus")
      .then((r) => setList(r.data))
      .catch(() => {});
  }, []);

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          ‹
        </button>
        <h1>环岛新能源客车</h1>
      </div>
      <div className="section" style={{ paddingTop: 16 }}>
        <div
          style={{
            background: "var(--card)",
            padding: 14,
            borderRadius: 12,
            marginBottom: 16,
            boxShadow: "var(--shadow)",
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>
            🚌 乘车须知
          </div>
          <div
            style={{
              fontSize: 12,
              color: "var(--text-light)",
              lineHeight: 1.7,
            }}
          >
            · 所有班次均为新能源纯电动客车，绿色环保
            <br />
            · 凭游览码免费乘坐，全程一票制
            <br />
            · 班次准点发车，请提前5分钟到站点候车
            <br />· 如遇恶劣天气可能调整班次，请留意通知
          </div>
        </div>
        {list.map((b) => (
          <div key={b.id} className="bus-row">
            <div className="bus-time">
              <div className="dep">{b.departure_time}</div>
              <div className="arr">→ {b.arrival_time}</div>
            </div>
            <div className="bus-info">
              <div className="route">{b.route_name}</div>
              <div className="stops">{b.stops}</div>
            </div>
            <div className="bus-type">{b.vehicle_type}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
