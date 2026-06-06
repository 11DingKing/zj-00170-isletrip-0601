import React from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../App.jsx";

export default function Home() {
  const navigate = useNavigate();
  const { user, tourCode } = useApp();

  const quickActions = [
    { icon: "🏖️", label: "景点", path: "/spots" },
    { icon: "🏡", label: "民宿", path: "/homestays" },
    { icon: "🎓", label: "研学", path: "/activities", type: "研学" },
    { icon: "🧘", label: "康养", path: "/activities", type: "康养" },
    { icon: "🚌", label: "环岛车", path: "/bus" },
    { icon: "⭐", label: "我的收藏", path: "/favorites" },
    { icon: "📝", label: "游记评分", path: "/orders" },
    { icon: "🖥️", label: "运营后台", path: "/admin" },
  ];

  return (
    <div>
      <div className="header">
        <h1>🏝️ 大陈岛一码通</h1>
        <div className="sub">海岛文旅服务 · 一码畅游全岛</div>
      </div>

      {user && (
        <div className="user-bar" onClick={() => navigate("/code")}>
          <div className="avatar">
            {user.avatar ? <img src={user.avatar} alt="" /> : "👤"}
          </div>
          <div className="user-info">
            <div className="name">{user.name}</div>
            <div className="code">游览码 {tourCode?.code_no || "---"}</div>
          </div>
          <span style={{ color: "var(--text-light)" }}>查看码 ›</span>
        </div>
      )}

      <div className="quick-grid">
        {quickActions.map((a, i) => (
          <button
            key={i}
            className="quick-btn"
            onClick={() => {
              if (a.type) {
                navigate(`${a.path}?type=${a.type}`);
              } else {
                navigate(a.path);
              }
            }}
          >
            <span className="icon">{a.icon}</span>
            <span className="label">{a.label}</span>
          </button>
        ))}
      </div>

      <div className="section">
        <div className="section-title">
          <h2>📍 热门景点</h2>
          <span className="more" onClick={() => navigate("/spots")}>
            全部 ›
          </span>
        </div>
        <SpotListPreview />
      </div>

      <div className="section">
        <div className="section-title">
          <h2>🏡 精选民宿</h2>
          <span className="more" onClick={() => navigate("/homestays")}>
            全部 ›
          </span>
        </div>
        <HomestayListPreview />
      </div>

      <div className="section">
        <div className="section-title">
          <h2>🎓 精选研学康养</h2>
          <span className="more" onClick={() => navigate("/activities")}>
            全部 ›
          </span>
        </div>
        <ActivityListPreview />
      </div>
    </div>
  );
}

function SpotListPreview() {
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite } = useApp();
  const [spots, setSpots] = React.useState([]);

  React.useEffect(() => {
    fetch("/api/spots")
      .then((r) => r.json())
      .then((d) => setSpots(d.slice(0, 3)))
      .catch(() => {});
  }, []);

  return (
    <div className="card-list">
      {spots.map((s) => (
        <div
          key={s.id}
          className="item-card"
          onClick={() => navigate(`/spot/${s.id}`)}
        >
          <div className="cover">
            <img src={s.cover_image} alt="" />
          </div>
          <div className="info">
            <div>
              <div className="title-row">
                <div className="title">{s.name}</div>
                <button
                  className={`fav ${isFavorited("spot", s.id) ? "active" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite("spot", s.id);
                  }}
                >
                  {isFavorited("spot", s.id) ? "❤️" : "🤍"}
                </button>
              </div>
              <span className="tag">{s.type}</span>
            </div>
            <div className="meta">
              <span className="rating">
                ⭐ {s.rating} ({s.review_count})
              </span>
              <span className="price">
                {s.price > 0 ? `¥${s.price}` : "免费"}
                <span className="small">/人</span>
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function HomestayListPreview() {
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite } = useApp();
  const [list, setList] = React.useState([]);

  React.useEffect(() => {
    fetch("/api/homestays")
      .then((r) => r.json())
      .then((d) => setList(d.slice(0, 2)))
      .catch(() => {});
  }, []);

  return (
    <div className="card-list">
      {list.map((h) => (
        <div
          key={h.id}
          className="item-card"
          onClick={() => navigate(`/homestay/${h.id}`)}
        >
          <div className="cover">
            <img src={h.cover_image} alt="" />
          </div>
          <div className="info">
            <div>
              <div className="title-row">
                <div className="title">{h.name}</div>
                <button
                  className={`fav ${isFavorited("homestay", h.id) ? "active" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite("homestay", h.id);
                  }}
                >
                  {isFavorited("homestay", h.id) ? "❤️" : "🤍"}
                </button>
              </div>
            </div>
            <div className="meta">
              <span className="rating">
                ⭐ {h.rating} ({h.review_count})
              </span>
              <span className="price">
                ¥{h.lowest_price}
                <span className="small">/晚起</span>
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ActivityListPreview() {
  const navigate = useNavigate();
  const { isFavorited, toggleFavorite } = useApp();
  const [list, setList] = React.useState([]);

  React.useEffect(() => {
    fetch("/api/activities")
      .then((r) => r.json())
      .then((d) => setList(d.slice(0, 2)))
      .catch(() => {});
  }, []);

  return (
    <div className="card-list">
      {list.map((a) => (
        <div
          key={a.id}
          className="item-card"
          onClick={() => navigate(`/activity/${a.id}`)}
        >
          <div className="cover">
            <img src={a.cover_image} alt="" />
          </div>
          <div className="info">
            <div>
              <div className="title-row">
                <div className="title">{a.name}</div>
                <button
                  className={`fav ${isFavorited("activity", a.id) ? "active" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite("activity", a.id);
                  }}
                >
                  {isFavorited("activity", a.id) ? "❤️" : "🤍"}
                </button>
              </div>
              <span className="tag">{a.type}</span>
            </div>
            <div className="meta">
              <span className="rating">
                ⭐ {a.rating} ({a.review_count})
              </span>
              <span className="price">
                ¥{a.price}
                <span className="small">/人</span>
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
