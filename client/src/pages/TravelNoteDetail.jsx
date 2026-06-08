import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

function fmtTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

export default function TravelNoteDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [note, setNote] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [showCommentInput, setShowCommentInput] = useState(false);
  const commentRef = useRef(null);

  const load = async () => {
    try {
      const r = await api.get(`/travel-notes/${id}`);
      setNote(r.data);
    } catch (e) {
      showToast(e.response?.data?.error || "加载失败");
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleLike = async () => {
    if (!note) return;
    try {
      const r = await api.post(`/travel-notes/${id}/like`);
      setNote({
        ...note,
        liked: r.data.liked,
        like_count: r.data.liked
          ? note.like_count + 1
          : Math.max(0, note.like_count - 1),
      });
      showToast(r.data.liked ? "已点赞" : "已取消点赞");
    } catch (e) {
      showToast("操作失败");
    }
  };

  const handleFavorite = async () => {
    if (!note) return;
    try {
      const r = await api.post(`/travel-notes/${id}/favorite`);
      setNote({
        ...note,
        favorited: r.data.favorited,
        favorite_count: r.data.favorited
          ? note.favorite_count + 1
          : Math.max(0, note.favorite_count - 1),
      });
      showToast(r.data.favorited ? "已收藏" : "已取消收藏");
    } catch (e) {
      showToast("操作失败");
    }
  };

  const submitComment = async () => {
    if (!commentText.trim()) {
      showToast("请输入评论内容");
      return;
    }
    try {
      const r = await api.post(`/travel-notes/${id}/comments`, {
        content: commentText.trim(),
      });
      setNote({
        ...note,
        comment_count: note.comment_count + 1,
        comments: [r.data.comment, ...note.comments],
      });
      setCommentText("");
      setShowCommentInput(false);
      showToast("评论成功");
    } catch (e) {
      showToast(e.response?.data?.error || "评论失败");
    }
  };

  if (!note) {
    return (
      <div className="pg">
        <div className="empty">加载中...</div>
      </div>
    );
  }

  return (
    <div className="pg" style={{ paddingBottom: 60 }}>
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
        <h1>游记详情</h1>
        <button
          style={{ fontSize: 18 }}
          onClick={handleFavorite}
          className={note.favorited ? "active" : ""}
        >
          {note.favorited ? "⭐" : "☆"}
        </button>
      </div>

      <div style={{ marginTop: 49 }}>
        <img
          className="detail-cover"
          src={note.cover_image}
          alt=""
          style={{ height: 220 }}
        />
      </div>

      <div className="detail-body">
        {note.is_featured && (
          <div
            style={{
              display: "inline-block",
              padding: "4px 12px",
              background: "linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)",
              color: "white",
              borderRadius: 12,
              fontSize: 12,
              fontWeight: 500,
              marginBottom: 12,
            }}
          >
            ✨ 运营精选
          </div>
        )}

        <div className="detail-title" style={{ fontSize: 18 }}>
          {note.title}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 16,
          }}
        >
          <div
            className="avatar"
            style={{ width: 36, height: 36, fontSize: 16 }}
          >
            {note.user_avatar ? <img src={note.user_avatar} alt="" /> : "👤"}
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>
              {note.user_name}
            </div>
            <div style={{ fontSize: 11, color: "var(--text-light)" }}>
              {fmtTime(note.submitted_at)} · 👁️ {note.view_count}
            </div>
          </div>
        </div>

        {note.rating > 0 && (
          <div style={{ marginBottom: 12 }}>
            <span style={{ color: "var(--accent)", fontSize: 14 }}>
              {"★".repeat(Math.round(note.rating))}
              {"☆".repeat(5 - Math.round(note.rating))}
            </span>
            <span style={{ marginLeft: 6, fontSize: 13, fontWeight: 500 }}>
              {note.rating}
            </span>
          </div>
        )}

        <div className="detail-content">{note.content}</div>

        {note.images && note.images.length > 0 && (
          <div className="detail-images">
            {note.images.map((img, idx) => (
              <img key={idx} src={img} alt="" />
            ))}
          </div>
        )}

        {note.spots && note.spots.length > 0 && (
          <div className="detail-info-block">
            <h3>📍 游记关联点位</h3>
            {note.spots.map((s) => (
              <div
                key={s.id}
                className="spot-link-card"
                onClick={() => navigate(`/spot/${s.spot_id}`)}
              >
                <img src={s.spot_image} alt="" />
                <div className="info">
                  <div className="sname">{s.spot_name}</div>
                  {s.spot_rating && (
                    <div className="srating">
                      ★ {s.spot_rating} · {s.spot_type}
                    </div>
                  )}
                  {s.spot_comment && (
                    <div className="scomment">"{s.spot_comment}"</div>
                  )}
                </div>
                <span style={{ color: "var(--text-light)", fontSize: 12 }}>
                  ›
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="detail-info-block">
          <h3>💬 评论 ({note.comments.length})</h3>
          {note.comments.length === 0 ? (
            <div
              style={{
                padding: "20px 0",
                textAlign: "center",
                color: "var(--text-lighter)",
                fontSize: 13,
              }}
            >
              暂无评论，快来抢沙发~
            </div>
          ) : (
            note.comments.map((c) => (
              <div key={c.id} className="comment-card">
                <div className="chead">
                  <div className="avatar">
                    {c.user_avatar ? <img src={c.user_avatar} alt="" /> : "👤"}
                  </div>
                  <span className="cname">{c.user_name}</span>
                  <span className="ctime">{fmtTime(c.created_at)}</span>
                </div>
                <div className="ccontent">{c.content}</div>
                {c.replies && c.replies.length > 0 && (
                  <div className="replies">
                    {c.replies.map((r) => (
                      <div key={r.id} className="reply-item">
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            marginBottom: 4,
                          }}
                        >
                          <span style={{ fontSize: 12, fontWeight: 500 }}>
                            {r.user_name}
                          </span>
                          <span
                            style={{
                              fontSize: 10,
                              color: "var(--text-lighter)",
                            }}
                          >
                            {fmtTime(r.created_at)}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, lineHeight: 1.6 }}>
                          {r.content}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="interaction-bar">
        <button
          className={`btn-like ${note.liked ? "active" : ""}`}
          onClick={handleLike}
        >
          <span>{note.liked ? "❤️" : "🤍"}</span>
          <span>{note.like_count}</span>
        </button>
        <button
          className={`btn-fav ${note.favorited ? "active" : ""}`}
          onClick={handleFavorite}
        >
          <span>{note.favorited ? "⭐" : "☆"}</span>
          <span>{note.favorite_count}</span>
        </button>
        {showCommentInput ? (
          <div style={{ flex: 1, display: "flex", gap: 8 }}>
            <input
              ref={commentRef}
              style={{
                flex: 1,
                padding: "8px 14px",
                borderRadius: 20,
                border: "1px solid var(--border)",
                fontSize: 13,
              }}
              placeholder="说点什么..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              autoFocus
            />
            <button className="btn btn-primary btn-sm" onClick={submitComment}>
              发送
            </button>
          </div>
        ) : (
          <div
            className="comment-input"
            onClick={() => setShowCommentInput(true)}
          >
            说点什么...
          </div>
        )}
      </div>
    </div>
  );
}
