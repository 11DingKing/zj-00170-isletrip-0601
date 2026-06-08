import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";
import { useApp } from "../App.jsx";

export default function PublishTravelNote() {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [spots, setSpots] = useState([]);
  const [allSpots, setAllSpots] = useState([]);
  const [selectedSpotIds, setSelectedSpotIds] = useState([]);
  const [images, setImages] = useState([]);
  const [showSpotPicker, setShowSpotPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [spotRatings, setSpotRatings] = useState({});
  const [spotComments, setSpotComments] = useState({});

  useEffect(() => {
    api
      .get("/spots")
      .then((r) => setAllSpots(r.data))
      .catch(() => {});
  }, []);

  const toggleSpot = (spotId) => {
    if (selectedSpotIds.includes(spotId)) {
      setSelectedSpotIds(selectedSpotIds.filter((id) => id !== spotId));
      const newSpots = spots.filter((s) => s.spot_id !== spotId);
      setSpots(newSpots);
    } else {
      setSelectedSpotIds([...selectedSpotIds, spotId]);
      const spot = allSpots.find((s) => s.id === spotId);
      if (spot) {
        setSpots([
          ...spots,
          {
            spot_id: spot.id,
            spot_name: spot.name,
            spot_image: spot.cover_image,
          },
        ]);
      }
    }
  };

  const addImage = () => {
    if (images.length >= 9) {
      showToast("最多上传 9 张图片");
      return;
    }
    const demoImg = `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=island%20travel%20scenery%20ocean%20beach%20nature%20photography&image_size=square_hd&t=${Date.now()}${images.length}`;
    setImages([...images, demoImg]);
  };

  const removeImage = (idx) => {
    setImages(images.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!title.trim()) return showToast("请输入标题");
    if (!content.trim()) return showToast("请输入游记内容");

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        content: content.trim(),
        cover_image:
          coverImage ||
          images[0] ||
          (spots.length > 0
            ? allSpots.find((s) => s.id === spots[0].spot_id)?.cover_image
            : null) ||
          "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=island%20travel%20blog%20cover%20beautiful%20ocean%20scenery&image_size=square_hd",
        spots: spots.map((s) => ({
          spot_id: s.spot_id,
          spot_rating: spotRatings[s.spot_id] || null,
          spot_comment: spotComments[s.spot_id] || "",
        })),
        images,
      };
      await api.post("/travel-notes", payload);
      showToast("发布成功，等待审核");
      setTimeout(() => navigate("/community"), 800);
    } catch (e) {
      showToast(e.response?.data?.error || "发布失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pg" style={{ paddingBottom: 100 }}>
      <div className="back-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          ‹
        </button>
        <h1>发布游记</h1>
        <div style={{ width: 40 }} />
      </div>

      <div className="detail-body">
        <div className="form-group">
          <label>游记标题</label>
          <input
            placeholder="给你的游记起个吸引人的标题..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={50}
          />
          <div
            style={{
              fontSize: 11,
              color: "var(--text-lighter)",
              marginTop: 4,
              textAlign: "right",
            }}
          >
            {title.length}/50
          </div>
        </div>

        <div className="form-group">
          <label>封面图片（可选）</label>
          <input
            placeholder="输入图片URL，留空则自动选择"
            value={coverImage}
            onChange={(e) => setCoverImage(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label>游记内容</label>
          <textarea
            placeholder="分享你的大陈岛故事，包括游玩感受、实用Tips等..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            style={{ minHeight: 160 }}
            maxLength={2000}
          />
          <div
            style={{
              fontSize: 11,
              color: "var(--text-lighter)",
              marginTop: 4,
              textAlign: "right",
            }}
          >
            {content.length}/2000
          </div>
        </div>

        <div className="form-group">
          <label>配图（{images.length}/9）</label>
          <div className="image-upload-grid">
            {images.map((img, idx) => (
              <div key={idx} className="img-box">
                <img src={img} alt="" />
                <button className="remove" onClick={() => removeImage(idx)}>
                  ×
                </button>
              </div>
            ))}
            {images.length < 9 && (
              <div className="add-box" onClick={addImage}>
                <span style={{ fontSize: 24 }}>+</span>
                <span style={{ marginTop: 4 }}>添加图片</span>
              </div>
            )}
          </div>
        </div>

        <div className="form-group">
          <label>
            关联游玩点位（可选）
            <span
              style={{ color: "var(--primary)", fontSize: 12, marginLeft: 8 }}
            >
              {selectedSpotIds.length > 0
                ? `已选 ${selectedSpotIds.length} 个`
                : "点击选择"}
            </span>
          </label>
          <button
            className="btn btn-outline"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => setShowSpotPicker(true)}
          >
            📍 选择点位
          </button>

          {spots.length > 0 && (
            <div style={{ marginTop: 12 }}>
              {spots.map((s) => (
                <div
                  key={s.spot_id}
                  style={{
                    background: "var(--card)",
                    padding: 12,
                    borderRadius: 8,
                    marginBottom: 10,
                    border: "1px solid var(--border)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      marginBottom: 8,
                    }}
                  >
                    <img
                      src={s.spot_image}
                      alt=""
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 6,
                        objectFit: "cover",
                      }}
                    />
                    <span style={{ flex: 1, fontWeight: 500, fontSize: 13 }}>
                      {s.spot_name}
                    </span>
                    <button
                      style={{ color: "var(--danger)", fontSize: 12 }}
                      onClick={() => toggleSpot(s.spot_id)}
                    >
                      移除
                    </button>
                  </div>
                  <div style={{ marginBottom: 8 }}>
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--text-light)",
                        marginBottom: 4,
                      }}
                    >
                      为该点位评分（可选）
                    </div>
                    <div className="star-input" style={{ marginBottom: 0 }}>
                      {[1, 2, 3, 4, 5].map((r) => (
                        <button
                          key={r}
                          className={
                            (spotRatings[s.spot_id] || 0) >= r ? "on" : ""
                          }
                          onClick={() =>
                            setSpotRatings({
                              ...spotRatings,
                              [s.spot_id]:
                                (spotRatings[s.spot_id] || 0) === r ? 0 : r,
                            })
                          }
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    placeholder="对该点位的一句话评价（可选）"
                    value={spotComments[s.spot_id] || ""}
                    onChange={(e) =>
                      setSpotComments({
                        ...spotComments,
                        [s.spot_id]: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      border: "1px solid var(--border)",
                      borderRadius: 6,
                      fontSize: 12,
                      background: "var(--bg)",
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="fixed-bottom">
        <div style={{ fontSize: 11, color: "var(--text-light)" }}>
          发布后需审核
          <br />
          通过后将展示在社区
        </div>
        <button
          className="btn btn-primary"
          disabled={submitting}
          onClick={handleSubmit}
          style={{ padding: "12px 32px" }}
        >
          {submitting ? "提交中..." : "📝 发布游记"}
        </button>
      </div>

      {showSpotPicker && (
        <div className="modal-mask" onClick={() => setShowSpotPicker(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>选择关联点位</h3>
            <div style={{ maxHeight: "60vh", overflowY: "auto" }}>
              {allSpots.map((s) => (
                <div
                  key={s.id}
                  className={`spot-select-item ${selectedSpotIds.includes(s.id) ? "selected" : ""}`}
                  onClick={() => toggleSpot(s.id)}
                >
                  <img src={s.cover_image} alt="" />
                  <div className="sname">{s.name}</div>
                  <span style={{ fontSize: 11, color: "var(--text-light)" }}>
                    {s.type}
                  </span>
                  {selectedSpotIds.includes(s.id) && (
                    <span style={{ color: "var(--primary)" }}>✓</span>
                  )}
                </div>
              ))}
            </div>
            <button
              className="btn btn-primary"
              style={{ width: "100%", marginTop: 16, justifyContent: "center" }}
              onClick={() => setShowSpotPicker(false)}
            >
              确定
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
