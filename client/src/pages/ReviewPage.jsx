import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

export default function ReviewPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [travelNote, setTravelNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!rating) return showToast("请选择评分");
    setSubmitting(true);
    try {
      await api.post("/reviews", {
        order_id: orderId,
        rating,
        content,
        travel_note: travelNote,
      });
      showToast("评价提交成功");
      setTimeout(() => navigate(-1), 600);
    } catch (e) {
      showToast(e.response?.data?.error || "提交失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pg">
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          ‹
        </button>
        <h1>发表评价</h1>
      </div>

      <div className="review-form">
        <div className="form-group">
          <label>评分</label>
          <div className="star-input">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={n <= rating ? "on" : ""}
                onClick={() => setRating(n)}
              >
                ★
              </button>
            ))}
            <span
              style={{
                alignSelf: "center",
                fontSize: 13,
                color: "var(--text-light)",
                marginLeft: 8,
              }}
            >
              {["很差", "一般", "还行", "推荐", "超赞"][rating - 1]}
            </span>
          </div>
        </div>
        <div className="form-group">
          <label>评价内容</label>
          <textarea
            placeholder="说说您的体验感受吧..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>游记笔记（可选）</label>
          <textarea
            placeholder="分享一下您的行程小贴士、拍照攻略、游玩感受..."
            value={travelNote}
            onChange={(e) => setTravelNote(e.target.value)}
          />
        </div>
        <button
          className="btn btn-primary"
          style={{ width: "100%", padding: "12px", fontSize: 15 }}
          disabled={submitting}
          onClick={submit}
        >
          {submitting ? "提交中..." : "提交评价"}
        </button>
      </div>
    </div>
  );
}
