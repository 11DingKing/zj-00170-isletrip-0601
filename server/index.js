const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const dbPath = path.join(__dirname, "data.db");
if (!fs.existsSync(dbPath)) {
  console.log("数据库不存在，正在初始化...");
  require("./init-db.js");
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const DEMO_USER_ID = "user_demo_001";

function expireReservedOrders() {
  const now = Date.now();
  const tx = db.transaction(() => {
    const expiredOrders = db
      .prepare(
        `
      SELECT o.id, o.item_type, o.item_id, o.quantity, o.date
      FROM orders o
      WHERE o.status = 'reserved' AND o.expired_at IS NOT NULL AND o.expired_at < ?
    `,
      )
      .all(now);

    for (const order of expiredOrders) {
      db.prepare("UPDATE orders SET status = 'expired' WHERE id = ?").run(
        order.id,
      );

      if (order.item_type === "spot") {
        db.prepare(
          `
          UPDATE spot_inventories
          SET booked_quota = MAX(0, booked_quota - ?),
              status = CASE WHEN booked_quota - ? < total_quota THEN 'available' ELSE status END
          WHERE spot_id = ? AND date = ?
        `,
        ).run(order.quantity, order.quantity, order.item_id, order.date);
      } else if (order.item_type === "homestay") {
        db.prepare(
          `
          UPDATE homestay_inventories
          SET booked_rooms = MAX(0, booked_rooms - ?),
              status = CASE WHEN booked_rooms - ? < total_rooms THEN 'available' ELSE status END
          WHERE room_id = ? AND date = ?
        `,
        ).run(order.quantity, order.quantity, order.item_id, order.date);
      } else if (order.item_type === "activity") {
        db.prepare(
          `
          UPDATE activity_sessions
          SET booked_quota = MAX(0, booked_quota - ?),
              status = CASE WHEN booked_quota - ? < total_quota THEN 'available' ELSE status END
          WHERE id = ?
        `,
        ).run(order.quantity, order.quantity, order.item_id);
      }
    }
    return expiredOrders.length;
  });
  const count = tx();
  if (count > 0) console.log(`[清理] 释放 ${count} 个超时未支付订单`);
}

setInterval(expireReservedOrders, 30000);

app.get("/api/health", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get("/api/user", (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(DEMO_USER_ID);
  const tourCode = db
    .prepare("SELECT * FROM tour_codes WHERE user_id = ?")
    .get(DEMO_USER_ID);
  res.json({ user, tourCode });
});

app.get("/api/spots", (req, res) => {
  const spots = db
    .prepare("SELECT * FROM spots WHERE status = ? ORDER BY rating DESC")
    .all("active");
  res.json(spots);
});

app.get("/api/spots/:id", (req, res) => {
  const spot = db
    .prepare("SELECT * FROM spots WHERE id = ?")
    .get(req.params.id);
  if (!spot) return res.status(404).json({ error: "not found" });
  const inventories = db
    .prepare(
      `
    SELECT date, total_quota, booked_quota, status
    FROM spot_inventories WHERE spot_id = ? ORDER BY date
  `,
    )
    .all(spot.id);
  const reviews = db
    .prepare(
      `
    SELECT r.*, u.name as user_name, u.avatar
    FROM reviews r LEFT JOIN users u ON r.user_id = u.id
    WHERE r.item_type = 'spot' AND r.item_id = ? ORDER BY r.created_at DESC LIMIT 20
  `,
    )
    .all(spot.id);
  res.json({ spot, inventories, reviews });
});

app.get("/api/homestays", (req, res) => {
  const homestays = db
    .prepare("SELECT * FROM homestays WHERE status = ? ORDER BY rating DESC")
    .all("active");
  for (const h of homestays) {
    h.rooms = db
      .prepare("SELECT * FROM homestay_rooms WHERE homestay_id = ?")
      .all(h.id);
    h.lowest_price = h.rooms.length
      ? Math.min(...h.rooms.map((r) => r.price_per_night))
      : 0;
  }
  res.json(homestays);
});

app.get("/api/homestays/:id", (req, res) => {
  const homestay = db
    .prepare("SELECT * FROM homestays WHERE id = ?")
    .get(req.params.id);
  if (!homestay) return res.status(404).json({ error: "not found" });
  const rooms = db
    .prepare("SELECT * FROM homestay_rooms WHERE homestay_id = ?")
    .all(homestay.id);
  for (const r of rooms) {
    r.inventories = db
      .prepare(
        `
      SELECT date, total_rooms, booked_rooms, status
      FROM homestay_inventories WHERE room_id = ? ORDER BY date
    `,
      )
      .all(r.id);
  }
  const reviews = db
    .prepare(
      `
    SELECT r.*, u.name as user_name, u.avatar
    FROM reviews r LEFT JOIN users u ON r.user_id = u.id
    WHERE r.item_type = 'homestay' AND r.item_id = ? ORDER BY r.created_at DESC LIMIT 20
  `,
    )
    .all(homestay.id);
  res.json({ homestay, rooms, reviews });
});

app.get("/api/activities", (req, res) => {
  const { type } = req.query;
  let sql = "SELECT * FROM activities WHERE status = ?";
  const params = ["active"];
  if (type) {
    sql += " AND type = ?";
    params.push(type);
  }
  sql += " ORDER BY rating DESC";
  const activities = db.prepare(sql).all(...params);
  res.json(activities);
});

app.get("/api/activities/:id", (req, res) => {
  const activity = db
    .prepare("SELECT * FROM activities WHERE id = ?")
    .get(req.params.id);
  if (!activity) return res.status(404).json({ error: "not found" });
  const sessions = db
    .prepare(
      `
    SELECT id, date, start_time, end_time, total_quota, booked_quota, status
    FROM activity_sessions WHERE activity_id = ? ORDER BY date, start_time
  `,
    )
    .all(activity.id);
  const reviews = db
    .prepare(
      `
    SELECT r.*, u.name as user_name, u.avatar
    FROM reviews r LEFT JOIN users u ON r.user_id = u.id
    WHERE r.item_type = 'activity' AND r.item_id = ? ORDER BY r.created_at DESC LIMIT 20
  `,
    )
    .all(activity.id);
  res.json({ activity, sessions, reviews });
});

app.get("/api/bus", (req, res) => {
  const schedules = db
    .prepare("SELECT * FROM bus_schedules ORDER BY departure_time")
    .all();
  res.json(schedules);
});

app.get("/api/orders", (req, res) => {
  try {
    expireReservedOrders();
    const rawOrders = db
      .prepare(
        `
      SELECT * FROM orders
      WHERE user_id = ?
      ORDER BY reserved_at DESC
    `,
      )
      .all(DEMO_USER_ID);
    const orders = rawOrders.map((o) => {
      const safeOrder = {
        id: o.id || "",
        user_id: o.user_id || "",
        item_type: o.item_type || "",
        item_id: o.item_id || "",
        item_name: o.item_name || "未命名项目",
        quantity: typeof o.quantity === "number" ? o.quantity : 1,
        unit_price: typeof o.unit_price === "number" ? o.unit_price : 0,
        total_price: typeof o.total_price === "number" ? o.total_price : 0,
        date: o.date || "",
        time_slot: o.time_slot || "",
        status: o.status || "",
        reserved_at:
          typeof o.reserved_at === "number" ? o.reserved_at : Date.now(),
        paid_at: typeof o.paid_at === "number" ? o.paid_at : null,
        expired_at: typeof o.expired_at === "number" ? o.expired_at : null,
      };
      if (safeOrder.status === "verified") {
        const v = db
          .prepare("SELECT * FROM verifications WHERE order_id = ?")
          .get(o.id);
        if (v) {
          safeOrder.verification = {
            id: v.id || "",
            verified_at:
              typeof v.verified_at === "number" ? v.verified_at : Date.now(),
            verifier: v.verifier || "工作人员",
          };
        }
      }
      return safeOrder;
    });
    res.json(orders);
  } catch (e) {
    console.error("[orders] 查询出错:", e);
    res.json([]);
  }
});

app.post("/api/orders", (req, res) => {
  const { item_type, item_id, quantity = 1, date, time_slot } = req.body;
  if (!item_type || !item_id) {
    return res.status(400).json({ error: "缺少参数" });
  }

  expireReservedOrders();

  const tx = db.transaction(() => {
    let itemName = "";
    let unitPrice = 0;

    if (item_type === "spot") {
      const spot = db
        .prepare("SELECT name, price FROM spots WHERE id = ?")
        .get(item_id);
      if (!spot) throw new Error("景点不存在");
      itemName = `${spot.name}（门票）`;
      unitPrice = spot.price;

      const inv = db
        .prepare(
          "SELECT * FROM spot_inventories WHERE spot_id = ? AND date = ?",
        )
        .get(item_id, date);
      if (!inv) throw new Error("该日期暂无库存");
      if (
        inv.status === "full" ||
        inv.booked_quota + quantity > inv.total_quota
      ) {
        throw new Error("该日期名额已满");
      }
      db.prepare(
        `
        UPDATE spot_inventories
        SET booked_quota = booked_quota + ?,
            status = CASE WHEN booked_quota + ? >= total_quota THEN 'full' ELSE 'available' END
        WHERE id = ?
      `,
      ).run(quantity, quantity, inv.id);
    } else if (item_type === "homestay") {
      const room = db
        .prepare(
          `
        SELECT r.*, h.name as h_name
        FROM homestay_rooms r LEFT JOIN homestays h ON r.homestay_id = h.id
        WHERE r.id = ?
      `,
        )
        .get(item_id);
      if (!room) throw new Error("房型不存在");
      itemName = `${room.h_name} - ${room.room_type}`;
      unitPrice = room.price_per_night;

      const inv = db
        .prepare(
          "SELECT * FROM homestay_inventories WHERE room_id = ? AND date = ?",
        )
        .get(item_id, date);
      if (!inv) throw new Error("该日期暂无房");
      if (
        inv.status === "full" ||
        inv.booked_rooms + quantity > inv.total_rooms
      ) {
        throw new Error("该日期房型已满");
      }
      db.prepare(
        `
        UPDATE homestay_inventories
        SET booked_rooms = booked_rooms + ?,
            status = CASE WHEN booked_rooms + ? >= total_rooms THEN 'full' ELSE 'available' END
        WHERE id = ?
      `,
      ).run(quantity, quantity, inv.id);
    } else if (item_type === "activity") {
      const session = db
        .prepare(
          `
        SELECT s.*, a.name as a_name, a.price
        FROM activity_sessions s LEFT JOIN activities a ON s.activity_id = a.id
        WHERE s.id = ?
      `,
        )
        .get(item_id);
      if (!session) throw new Error("场次不存在");
      itemName = session.a_name;
      unitPrice = session.price;

      if (
        session.status === "full" ||
        session.booked_quota + quantity > session.total_quota
      ) {
        throw new Error("该场次名额已满");
      }
      db.prepare(
        `
        UPDATE activity_sessions
        SET booked_quota = booked_quota + ?,
            status = CASE WHEN booked_quota + ? >= total_quota THEN 'full' ELSE 'available' END
        WHERE id = ?
      `,
      ).run(quantity, quantity, session.id);

      if (!date) date = session.date;
      if (!time_slot) time_slot = `${session.start_time}-${session.end_time}`;
    } else {
      throw new Error("未知的项目类型");
    }

    const tourCode = db
      .prepare("SELECT id FROM tour_codes WHERE user_id = ?")
      .get(DEMO_USER_ID);
    const now = Date.now();
    const orderId = uuidv4();
    const totalPrice = unitPrice * quantity;

    db.prepare(
      `
      INSERT INTO orders (id, user_id, tour_code_id, item_type, item_id, item_name, quantity, unit_price, total_price, date, time_slot, status, reserved_at, paid_at, expired_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reserved', ?, NULL, ?)
    `,
    ).run(
      orderId,
      DEMO_USER_ID,
      tourCode.id,
      item_type,
      item_id,
      itemName,
      quantity,
      unitPrice,
      totalPrice,
      date,
      time_slot,
      now,
      now + 1800000,
    );

    return { id: orderId, total_price: totalPrice, item_name: itemName };
  });

  try {
    const result = tx();
    res.json({ ok: true, order: result });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.post("/api/orders/:id/pay", (req, res) => {
  expireReservedOrders();
  const order = db
    .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
    .get(req.params.id, DEMO_USER_ID);
  if (!order) return res.status(404).json({ error: "订单不存在" });
  if (order.status !== "reserved")
    return res
      .status(400)
      .json({ error: `订单状态为${order.status}，无法支付` });
  if (order.expired_at && order.expired_at < Date.now()) {
    return res.status(400).json({ error: "订单已过期" });
  }

  db.prepare("UPDATE orders SET status = 'paid', paid_at = ? WHERE id = ?").run(
    Date.now(),
    order.id,
  );
  res.json({ ok: true });
});

app.post("/api/orders/:id/verify", (req, res) => {
  const { verifier = "点位工作人员" } = req.body;
  const order = db
    .prepare("SELECT * FROM orders WHERE id = ?")
    .get(req.params.id);
  if (!order) return res.status(404).json({ error: "订单不存在" });
  if (order.status !== "paid")
    return res
      .status(400)
      .json({ error: `订单状态为${order.status}，无法核销` });

  const tx = db.transaction(() => {
    db.prepare("UPDATE orders SET status = 'verified' WHERE id = ?").run(
      order.id,
    );
    db.prepare(
      `
      INSERT INTO verifications (id, order_id, spot_id, verified_at, verifier)
      VALUES (?, ?, ?, ?, ?)
    `,
    ).run(
      uuidv4(),
      order.id,
      order.item_type === "spot" ? order.item_id : null,
      Date.now(),
      verifier,
    );
  });
  tx();
  res.json({ ok: true });
});

app.post("/api/orders/:id/cancel", (req, res) => {
  expireReservedOrders();
  const order = db
    .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
    .get(req.params.id, DEMO_USER_ID);
  if (!order) return res.status(404).json({ error: "订单不存在" });
  if (!["reserved", "paid"].includes(order.status)) {
    return res.status(400).json({ error: "该状态无法取消" });
  }

  const tx = db.transaction(() => {
    db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(
      order.id,
    );

    if (order.item_type === "spot") {
      db.prepare(
        `
        UPDATE spot_inventories
        SET booked_quota = MAX(0, booked_quota - ?),
            status = CASE WHEN booked_quota - ? < total_quota THEN 'available' ELSE status END
        WHERE spot_id = ? AND date = ?
      `,
      ).run(order.quantity, order.quantity, order.item_id, order.date);
    } else if (order.item_type === "homestay") {
      db.prepare(
        `
        UPDATE homestay_inventories
        SET booked_rooms = MAX(0, booked_rooms - ?),
            status = CASE WHEN booked_rooms - ? < total_rooms THEN 'available' ELSE status END
        WHERE room_id = ? AND date = ?
      `,
      ).run(order.quantity, order.quantity, order.item_id, order.date);
    } else if (order.item_type === "activity") {
      db.prepare(
        `
        UPDATE activity_sessions
        SET booked_quota = MAX(0, booked_quota - ?),
            status = CASE WHEN booked_quota - ? < total_quota THEN 'available' ELSE status END
        WHERE id = ?
      `,
      ).run(order.quantity, order.quantity, order.item_id);
    }
  });
  tx();
  res.json({ ok: true });
});

app.get("/api/timeline", (req, res) => {
  try {
    expireReservedOrders();
    const orders = db
      .prepare(
        `
      SELECT * FROM orders
      WHERE user_id = ? AND status IN ('reserved', 'paid', 'verified')
      ORDER BY date, time_slot
    `,
      )
      .all(DEMO_USER_ID);

    const timeline = orders.map((o) => ({
      id: o.id || "",
      title: o.item_name || "未命名项目",
      date: o.date || "",
      time: o.time_slot || "",
      type: o.item_type || "",
      status: o.status || "",
      quantity: typeof o.quantity === "number" ? o.quantity : 1,
      total_price: typeof o.total_price === "number" ? o.total_price : 0,
    }));
    res.json(timeline);
  } catch (e) {
    console.error("[timeline] 查询出错:", e);
    res.json([]);
  }
});

app.get("/api/favorites", (req, res) => {
  try {
    const favs = db
      .prepare(
        "SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC",
      )
      .all(DEMO_USER_ID);
    const result = [];
    for (const f of favs) {
      if (!f.item_type || !f.item_id) continue;
      if (f.item_type === "spot") {
        const item = db
          .prepare(
            "SELECT id, name, type, cover_image, rating, status FROM spots WHERE id = ? AND status = ?",
          )
          .get(f.item_id, "active");
        if (item) {
          result.push({
            id: f.id,
            item_type: f.item_type,
            item_id: f.item_id,
            created_at: f.created_at,
            item: {
              id: item.id,
              name: item.name || "未知景点",
              type: item.type || "",
              cover_image: item.cover_image || "",
              rating: typeof item.rating === "number" ? item.rating : 0,
            },
          });
        }
      } else if (f.item_type === "homestay") {
        const item = db
          .prepare(
            "SELECT id, name, cover_image, rating, status FROM homestays WHERE id = ? AND status = ?",
          )
          .get(f.item_id, "active");
        if (item) {
          result.push({
            id: f.id,
            item_type: f.item_type,
            item_id: f.item_id,
            created_at: f.created_at,
            item: {
              id: item.id,
              name: item.name || "未知民宿",
              type: "民宿",
              cover_image: item.cover_image || "",
              rating: typeof item.rating === "number" ? item.rating : 0,
            },
          });
        }
      } else if (f.item_type === "activity") {
        const item = db
          .prepare(
            "SELECT id, name, type, cover_image, rating, status FROM activities WHERE id = ? AND status = ?",
          )
          .get(f.item_id, "active");
        if (item) {
          result.push({
            id: f.id,
            item_type: f.item_type,
            item_id: f.item_id,
            created_at: f.created_at,
            item: {
              id: item.id,
              name: item.name || "未知活动",
              type: item.type || "",
              cover_image: item.cover_image || "",
              rating: typeof item.rating === "number" ? item.rating : 0,
            },
          });
        }
      }
    }
    res.json(result);
  } catch (e) {
    console.error("[favorites] 查询出错:", e);
    res.json([]);
  }
});

app.post("/api/favorites/toggle", (req, res) => {
  try {
    const { item_type, item_id } = req.body || {};
    if (!item_type || !item_id) {
      return res.status(400).json({ error: "缺少参数" });
    }
    if (!["spot", "homestay", "activity"].includes(item_type)) {
      return res.status(400).json({ error: "无效的收藏类型" });
    }

    const existing = db
      .prepare(
        `
      SELECT id FROM favorites WHERE user_id = ? AND item_type = ? AND item_id = ?
    `,
      )
      .get(DEMO_USER_ID, item_type, item_id);

    if (existing) {
      db.prepare("DELETE FROM favorites WHERE id = ?").run(existing.id);
      return res.json({ ok: true, favorited: false });
    }

    let itemExists = false;
    if (item_type === "spot") {
      const r = db
        .prepare("SELECT id FROM spots WHERE id = ? AND status = ?")
        .get(item_id, "active");
      itemExists = !!r;
    } else if (item_type === "homestay") {
      const r = db
        .prepare("SELECT id FROM homestays WHERE id = ? AND status = ?")
        .get(item_id, "active");
      itemExists = !!r;
    } else if (item_type === "activity") {
      const r = db
        .prepare("SELECT id FROM activities WHERE id = ? AND status = ?")
        .get(item_id, "active");
      itemExists = !!r;
    }

    if (!itemExists) {
      return res.status(400).json({ error: "该项目不存在或已下架" });
    }

    db.prepare(
      `
      INSERT INTO favorites (id, user_id, item_type, item_id, created_at)
      VALUES (?, ?, ?, ?, ?)
    `,
    ).run(uuidv4(), DEMO_USER_ID, item_type, item_id, Date.now());
    res.json({ ok: true, favorited: true });
  } catch (e) {
    console.error("[favorites/toggle] 操作出错:", e);
    res.status(500).json({ error: "操作失败" });
  }
});

app.post("/api/reviews", (req, res) => {
  const { order_id, item_type, item_id, rating, content, travel_note } =
    req.body;
  if (!order_id || !rating) return res.status(400).json({ error: "缺少参数" });

  const order = db
    .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
    .get(order_id, DEMO_USER_ID);
  if (!order) return res.status(404).json({ error: "订单不存在" });
  if (order.status !== "verified")
    return res.status(400).json({ error: "需核销后才能评价" });

  const existing = db
    .prepare("SELECT id FROM reviews WHERE order_id = ?")
    .get(order_id);
  if (existing) return res.status(400).json({ error: "已评价过" });

  const tx = db.transaction(() => {
    db.prepare(
      `
      INSERT INTO reviews (id, user_id, order_id, item_type, item_id, rating, content, travel_note, images, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
    `,
    ).run(
      uuidv4(),
      DEMO_USER_ID,
      order_id,
      item_type || order.item_type,
      item_id || order.item_id,
      rating,
      content || "",
      travel_note || "",
      Date.now(),
    );

    const stats = db
      .prepare(
        `
      SELECT COUNT(*) as cnt, COALESCE(AVG(rating), 0) as avg_rating
      FROM reviews WHERE item_type = ? AND item_id = ?
    `,
      )
      .get(item_type || order.item_type, item_id || order.item_id);

    const tbl =
      (item_type || order.item_type) === "spot"
        ? "spots"
        : (item_type || order.item_type) === "homestay"
          ? "homestays"
          : "activities";
    db.prepare(
      `UPDATE ${tbl} SET rating = ?, review_count = ? WHERE id = ?`,
    ).run(
      Math.round(stats.avg_rating * 10) / 10,
      stats.cnt,
      item_id || order.item_id,
    );
  });

  try {
    tx();
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.get("/api/stats/overview", (req, res) => {
  expireReservedOrders();
  const activeCodes = db
    .prepare("SELECT COUNT(*) as c FROM tour_codes WHERE status = 'active'")
    .get().c;
  const totalOrders = db.prepare("SELECT COUNT(*) as c FROM orders").get().c;
  const paidOrders = db
    .prepare(
      "SELECT COUNT(*) as c FROM orders WHERE status IN ('paid', 'verified')",
    )
    .get().c;
  const verifiedOrders = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'verified'")
    .get().c;
  const totalRevenue = db
    .prepare(
      "SELECT COALESCE(SUM(total_price), 0) as s FROM orders WHERE status IN ('paid', 'verified')",
    )
    .get().s;

  const conversion =
    totalOrders > 0 ? Math.round((paidOrders / totalOrders) * 100) : 0;
  const verifyRate =
    paidOrders > 0 ? Math.round((verifiedOrders / paidOrders) * 100) : 0;

  res.json({
    active_codes: activeCodes,
    total_orders: totalOrders,
    paid_orders: paidOrders,
    verified_orders: verifiedOrders,
    conversion_rate: conversion,
    verify_rate: verifyRate,
    total_revenue: totalRevenue,
  });
});

app.get("/api/stats/heatmap", (req, res) => {
  const spotHeat = db
    .prepare(
      `
    SELECT s.id, s.name, s.capacity_per_day,
           COALESCE(SUM(si.booked_quota), 0) as total_booked,
           COUNT(DISTINCT si.date) as days
    FROM spots s LEFT JOIN spot_inventories si ON s.id = si.spot_id
    GROUP BY s.id ORDER BY total_booked DESC
  `,
    )
    .all();

  const actHeat = db
    .prepare(
      `
    SELECT a.id, a.name, a.type,
           COALESCE(SUM(se.booked_quota), 0) as total_booked,
           COUNT(DISTINCT se.id) as sessions
    FROM activities a LEFT JOIN activity_sessions se ON a.id = se.activity_id
    GROUP BY a.id ORDER BY total_booked DESC
  `,
    )
    .all();

  res.json({ spots: spotHeat, activities: actHeat });
});

app.get("/api/stats/reputation", (req, res) => {
  const spotRep = db
    .prepare(
      `
    SELECT id, name, type, rating, review_count
    FROM spots WHERE status = 'active' ORDER BY rating DESC, review_count DESC
  `,
    )
    .all();

  const homestayRep = db
    .prepare(
      `
    SELECT id, name, rating, review_count
    FROM homestays WHERE status = 'active' ORDER BY rating DESC, review_count DESC
  `,
    )
    .all();

  const actRep = db
    .prepare(
      `
    SELECT id, name, type, rating, review_count
    FROM activities WHERE status = 'active' ORDER BY rating DESC, review_count DESC
  `,
    )
    .all();

  res.json({ spots: spotRep, homestays: homestayRep, activities: actRep });
});

app.get("/api/admin/warnings", (req, res) => {
  const today = new Date().toISOString().split("T")[0];
  const spotWarn = db
    .prepare(
      `
    SELECT s.id, s.name, si.date, si.total_quota, si.booked_quota,
           ROUND(CAST(si.booked_quota AS REAL) / si.total_quota * 100) as usage_pct
    FROM spot_inventories si LEFT JOIN spots s ON si.spot_id = s.id
    WHERE si.date >= ? AND CAST(si.booked_quota AS REAL) / si.total_quota >= 0.8
    ORDER BY usage_pct DESC
  `,
    )
    .all(today);

  const actWarn = db
    .prepare(
      `
    SELECT a.id, a.name, se.date, se.start_time, se.total_quota, se.booked_quota,
           ROUND(CAST(se.booked_quota AS REAL) / se.total_quota * 100) as usage_pct
    FROM activity_sessions se LEFT JOIN activities a ON se.activity_id = a.id
    WHERE se.date >= ? AND CAST(se.booked_quota AS REAL) / se.total_quota >= 0.8
    ORDER BY usage_pct DESC
  `,
    )
    .all(today);

  res.json({ spots: spotWarn, activities: actWarn });
});

app.post("/api/admin/inventory/offline", (req, res) => {
  const { item_type, item_id, date } = req.body;
  if (item_type === "spot") {
    db.prepare(
      "UPDATE spot_inventories SET status = 'offline' WHERE spot_id = ? AND date = ?",
    ).run(item_id, date);
  } else if (item_type === "activity") {
    db.prepare(
      "UPDATE activity_sessions SET status = 'offline' WHERE id = ?",
    ).run(item_id);
  }
  res.json({ ok: true });
});

app.post("/api/admin/inventory/online", (req, res) => {
  const { item_type, item_id, date } = req.body;
  if (item_type === "spot") {
    db.prepare(
      `
      UPDATE spot_inventories
      SET status = CASE WHEN booked_quota >= total_quota THEN 'full' ELSE 'available' END
      WHERE spot_id = ? AND date = ?
    `,
    ).run(item_id, date);
  } else if (item_type === "activity") {
    db.prepare(
      `
      UPDATE activity_sessions
      SET status = CASE WHEN booked_quota >= total_quota THEN 'full' ELSE 'available' END
      WHERE id = ?
    `,
    ).run(item_id);
  }
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`🏝️  大陈岛一码通服务启动: http://localhost:${PORT}`);
});
