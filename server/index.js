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

function releaseInventory(itemType, itemId, date, quantity) {
  if (itemType === "spot") {
    db.prepare(
      `
      UPDATE spot_inventories
      SET booked_quota = MAX(0, booked_quota - ?),
          status = CASE
            WHEN status = 'offline' THEN 'offline'
            WHEN MAX(0, booked_quota - ?) < total_quota THEN 'available'
            ELSE status
          END
      WHERE spot_id = ? AND date = ?
    `,
    ).run(quantity, quantity, itemId, date);
  } else if (itemType === "homestay") {
    db.prepare(
      `
      UPDATE homestay_inventories
      SET booked_rooms = MAX(0, booked_rooms - ?),
          status = CASE
            WHEN status = 'offline' THEN 'offline'
            WHEN MAX(0, booked_rooms - ?) < total_rooms THEN 'available'
            ELSE status
          END
      WHERE room_id = ? AND date = ?
    `,
    ).run(quantity, quantity, itemId, date);
  } else if (itemType === "activity") {
    db.prepare(
      `
      UPDATE activity_sessions
      SET booked_quota = MAX(0, booked_quota - ?),
          status = CASE
            WHEN status = 'offline' THEN 'offline'
            WHEN MAX(0, booked_quota - ?) < total_quota THEN 'available'
            ELSE status
          END
      WHERE id = ?
    `,
    ).run(quantity, quantity, itemId);
  }
}

function expireReservedOrders() {
  const now = Date.now();
  const todayStr = new Date().toISOString().split("T")[0];
  const tx = db.transaction(() => {
    const expiredReserved = db
      .prepare(
        `
      SELECT o.id, o.item_type, o.item_id, o.quantity, o.date
      FROM orders o
      WHERE o.status = 'reserved' AND o.expired_at IS NOT NULL AND o.expired_at < ?
    `,
      )
      .all(now);

    for (const order of expiredReserved) {
      db.prepare("UPDATE orders SET status = 'expired' WHERE id = ?").run(
        order.id,
      );
      releaseInventory(
        order.item_type,
        order.item_id,
        order.date,
        order.quantity,
      );
    }

    const expiredPaid = db
      .prepare(
        `
      SELECT o.id, o.item_type, o.item_id, o.quantity, o.date, o.time_slot
      FROM orders o
      WHERE o.status = 'paid' AND o.date IS NOT NULL AND o.date < ?
    `,
      )
      .all(todayStr);

    for (const order of expiredPaid) {
      db.prepare("UPDATE orders SET status = 'expired' WHERE id = ?").run(
        order.id,
      );
      releaseInventory(
        order.item_type,
        order.item_id,
        order.date,
        order.quantity,
      );
    }

    return expiredReserved.length + expiredPaid.length;
  });
  const count = tx();
  if (count > 0) console.log(`[清理] 释放 ${count} 个超时/过期订单名额`);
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
        .prepare("SELECT name, price, capacity_per_day FROM spots WHERE id = ?")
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

      const dailyStats = db
        .prepare(
          `
        SELECT COALESCE(SUM(quantity), 0) as used
        FROM orders
        WHERE item_type = 'spot' AND item_id = ? AND date = ?
          AND status IN ('reserved', 'paid', 'verified')
      `,
        )
        .get(item_id, date);
      const dailyUsed = dailyStats.used + quantity;
      if (dailyUsed > spot.capacity_per_day) {
        throw new Error(
          `该景点当日客流承载已达上限（${spot.capacity_per_day}人）`,
        );
      }

      if (
        inv.status === "full" ||
        inv.status === "offline" ||
        inv.booked_quota + quantity > inv.total_quota
      ) {
        throw new Error("该日期名额已满");
      }
      db.prepare(
        `
        UPDATE spot_inventories
        SET booked_quota = booked_quota + ?,
            status = CASE
              WHEN status = 'offline' THEN 'offline'
              WHEN booked_quota + ? >= total_quota THEN 'full'
              ELSE 'available'
            END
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

      const hsDailyStats = db
        .prepare(
          `
        SELECT COALESCE(SUM(o.quantity * r.capacity), 0) as used_capacity
        FROM orders o
        LEFT JOIN homestay_rooms r ON o.item_id = r.id
        WHERE o.item_type = 'homestay' AND r.homestay_id = ? AND o.date = ?
          AND o.status IN ('reserved', 'paid', 'verified')
      `,
        )
        .get(room.homestay_id, date);
      const newCapacityUsed =
        hsDailyStats.used_capacity + quantity * room.capacity;

      const hsTotalCapacity = db
        .prepare(
          `
        SELECT COALESCE(SUM(total_rooms * capacity), 0) as total
        FROM homestay_rooms WHERE homestay_id = ?
      `,
        )
        .get(room.homestay_id).total;
      if (newCapacityUsed > hsTotalCapacity) {
        throw new Error("该民宿当日客流承载已达上限");
      }

      if (
        inv.status === "full" ||
        inv.status === "offline" ||
        inv.booked_rooms + quantity > inv.total_rooms
      ) {
        throw new Error("该日期房型已满");
      }
      db.prepare(
        `
        UPDATE homestay_inventories
        SET booked_rooms = booked_rooms + ?,
            status = CASE
              WHEN status = 'offline' THEN 'offline'
              WHEN booked_rooms + ? >= total_rooms THEN 'full'
              ELSE 'available'
            END
        WHERE id = ?
      `,
      ).run(quantity, quantity, inv.id);
    } else if (item_type === "activity") {
      const session = db
        .prepare(
          `
        SELECT s.*, a.name as a_name, a.price, a.capacity_per_session
        FROM activity_sessions s LEFT JOIN activities a ON s.activity_id = a.id
        WHERE s.id = ?
      `,
        )
        .get(item_id);
      if (!session) throw new Error("场次不存在");
      itemName = session.a_name;
      unitPrice = session.price;

      const actDailyStats = db
        .prepare(
          `
        SELECT COALESCE(SUM(o.quantity), 0) as used
        FROM orders o
        LEFT JOIN activity_sessions s ON o.item_id = s.id
        WHERE o.item_type = 'activity' AND s.activity_id = ? AND s.date = ?
          AND o.status IN ('reserved', 'paid', 'verified')
      `,
        )
        .get(session.activity_id, session.date);
      const actDailyUsed = actDailyStats.used + quantity;
      const actDailyCapacity = session.capacity_per_session * 2;

      if (
        session.status === "full" ||
        session.status === "offline" ||
        session.booked_quota + quantity > session.total_quota
      ) {
        throw new Error("该场次名额已满");
      }
      if (actDailyUsed > actDailyCapacity) {
        throw new Error("该活动当日客流承载已达上限");
      }
      db.prepare(
        `
        UPDATE activity_sessions
        SET booked_quota = booked_quota + ?,
            status = CASE
              WHEN status = 'offline' THEN 'offline'
              WHEN booked_quota + ? >= total_quota THEN 'full'
              ELSE 'available'
            END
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
    releaseInventory(
      order.item_type,
      order.item_id,
      order.date,
      order.quantity,
    );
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
  const todayStr = new Date().toISOString().split("T")[0];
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
  const cancelledOrders = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'cancelled'")
    .get().c;
  const expiredOrders = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'expired'")
    .get().c;
  const reservedOrders = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'reserved'")
    .get().c;
  const totalRevenue = db
    .prepare(
      "SELECT COALESCE(SUM(total_price), 0) as s FROM orders WHERE status IN ('paid', 'verified')",
    )
    .get().s;

  const conversionBase = totalOrders - cancelledOrders;
  const conversion =
    conversionBase > 0 ? Math.round((paidOrders / conversionBase) * 100) : 0;

  const verifyBaseOrders = db
    .prepare(
      `
    SELECT COUNT(*) as c FROM orders
    WHERE (status = 'verified')
       OR (status = 'expired' AND paid_at IS NOT NULL)
       OR (status = 'paid' AND date IS NOT NULL AND date < ?)
  `,
    )
    .get(todayStr).c;
  const expiredPaid = db
    .prepare(
      `SELECT COUNT(*) as c FROM orders WHERE status = 'expired' AND paid_at IS NOT NULL`,
    )
    .get().c;
  const pastPaidUnverified = db
    .prepare(
      `SELECT COUNT(*) as c FROM orders WHERE status = 'paid' AND date IS NOT NULL AND date < ?`,
    )
    .get(todayStr).c;
  const verifyDenominator = verifiedOrders + expiredPaid + pastPaidUnverified;
  const verifyRate =
    verifyDenominator > 0
      ? Math.round((verifiedOrders / verifyDenominator) * 100)
      : 0;

  res.json({
    active_codes: activeCodes,
    total_orders: totalOrders,
    reserved_orders: reservedOrders,
    paid_orders: paidOrders,
    verified_orders: verifiedOrders,
    cancelled_orders: cancelledOrders,
    expired_orders: expiredOrders,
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

function recomputeSpotReputation(spotId) {
  const reviewStats = db
    .prepare(
      `SELECT COUNT(*) as cnt, COALESCE(AVG(rating), 0) as avg_rating
       FROM reviews WHERE item_type = 'spot' AND item_id = ?`,
    )
    .get(spotId);

  const noteStats = db
    .prepare(
      `SELECT COUNT(*) as cnt, COALESCE(AVG(tns.spot_rating), 0) as avg_rating
       FROM travel_note_spots tns
       JOIN travel_notes tn ON tn.id = tns.travel_note_id
       WHERE tns.spot_id = ? AND tn.status = 'approved' AND tns.spot_rating IS NOT NULL`,
    )
    .get(spotId);

  const totalCount = reviewStats.cnt + noteStats.cnt;
  let weightedRating = 0;
  if (totalCount > 0) {
    weightedRating =
      (reviewStats.cnt * reviewStats.avg_rating +
        noteStats.cnt * noteStats.avg_rating) /
      totalCount;
  }

  db.prepare("UPDATE spots SET rating = ?, review_count = ? WHERE id = ?").run(
    Math.round(weightedRating * 10) / 10,
    totalCount,
    spotId,
  );
}

app.get("/api/travel-notes", (req, res) => {
  try {
    const {
      status = "approved",
      featured,
      sort = "hot",
      spot_id,
      user_id,
      page = 1,
      page_size = 20,
    } = req.query;

    let sql = `
      SELECT tn.*, u.name as user_name, u.avatar as user_avatar
      FROM travel_notes tn
      LEFT JOIN users u ON tn.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== "all") {
      sql += " AND tn.status = ?";
      params.push(status);
    }
    if (featured === "1" || featured === "true") {
      sql += " AND tn.is_featured = 1";
    }
    if (spot_id) {
      sql +=
        " AND tn.id IN (SELECT travel_note_id FROM travel_note_spots WHERE spot_id = ?)";
      params.push(spot_id);
    }
    if (user_id) {
      sql += " AND tn.user_id = ?";
      params.push(user_id);
    }

    if (sort === "hot") {
      sql +=
        " ORDER BY (tn.like_count * 3 + tn.comment_count * 2 + tn.view_count + tn.favorite_count * 2) DESC, tn.submitted_at DESC";
    } else if (sort === "newest") {
      sql += " ORDER BY tn.submitted_at DESC";
    } else if (sort === "featured") {
      sql +=
        " ORDER BY tn.is_featured DESC, tn.featured_at DESC, tn.submitted_at DESC";
    } else {
      sql += " ORDER BY tn.submitted_at DESC";
    }

    const p = parseInt(page) || 1;
    const ps = parseInt(page_size) || 20;
    sql += " LIMIT ? OFFSET ?";
    params.push(ps, (p - 1) * ps);

    const notes = db.prepare(sql).all(...params);

    const enriched = notes.map((n) => ({
      id: n.id,
      user_id: n.user_id,
      user_name: n.user_name,
      user_avatar: n.user_avatar,
      title: n.title,
      content: n.content ? n.content.slice(0, 120) : "",
      cover_image: n.cover_image,
      rating: typeof n.rating === "number" ? n.rating : 0,
      status: n.status,
      is_featured: !!n.is_featured,
      view_count: n.view_count || 0,
      like_count: n.like_count || 0,
      comment_count: n.comment_count || 0,
      favorite_count: n.favorite_count || 0,
      submitted_at: n.submitted_at,
      featured_at: n.featured_at,
    }));

    res.json(enriched);
  } catch (e) {
    console.error("[travel-notes/list] error:", e);
    res.status(500).json({ error: "查询失败" });
  }
});

app.get("/api/travel-notes/featured", (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 6;
    const notes = db
      .prepare(
        `
      SELECT tn.*, u.name as user_name, u.avatar as user_avatar
      FROM travel_notes tn
      LEFT JOIN users u ON tn.user_id = u.id
      WHERE tn.status = 'approved' AND tn.is_featured = 1
      ORDER BY tn.featured_at DESC, tn.submitted_at DESC
      LIMIT ?
    `,
      )
      .all(limit);

    res.json(
      notes.map((n) => ({
        id: n.id,
        title: n.title,
        cover_image: n.cover_image,
        user_name: n.user_name,
        user_avatar: n.user_avatar,
        like_count: n.like_count || 0,
        view_count: n.view_count || 0,
      })),
    );
  } catch (e) {
    console.error("[travel-notes/featured] error:", e);
    res.json([]);
  }
});

app.get("/api/travel-notes/:id", (req, res) => {
  try {
    const note = db
      .prepare(
        `
      SELECT tn.*, u.name as user_name, u.avatar as user_avatar
      FROM travel_notes tn
      LEFT JOIN users u ON tn.user_id = u.id
      WHERE tn.id = ?
    `,
      )
      .get(req.params.id);

    if (!note) return res.status(404).json({ error: "游记不存在" });

    db.prepare(
      "UPDATE travel_notes SET view_count = view_count + 1 WHERE id = ?",
    ).run(note.id);

    const spots = db
      .prepare(
        `
      SELECT tns.*, s.name as spot_name, s.cover_image as spot_image, s.type as spot_type
      FROM travel_note_spots tns
      LEFT JOIN spots s ON tns.spot_id = s.id
      WHERE tns.travel_note_id = ?
      ORDER BY tns.sort_order ASC
    `,
      )
      .all(note.id);

    const images = db
      .prepare(
        "SELECT image_url, sort_order FROM travel_note_images WHERE travel_note_id = ? ORDER BY sort_order ASC",
      )
      .all(note.id);

    const liked = db
      .prepare(
        "SELECT id FROM travel_note_likes WHERE travel_note_id = ? AND user_id = ?",
      )
      .get(note.id, DEMO_USER_ID);

    const favorited = db
      .prepare(
        "SELECT id FROM travel_note_favorites WHERE travel_note_id = ? AND user_id = ?",
      )
      .get(note.id, DEMO_USER_ID);

    const rawComments = db
      .prepare(
        `
      SELECT c.*, u.name as user_name, u.avatar as user_avatar
      FROM travel_note_comments c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.travel_note_id = ? AND c.status = 'active'
      ORDER BY c.created_at ASC
    `,
      )
      .all(note.id);

    const commentMap = {};
    rawComments.forEach((c) => {
      commentMap[c.id] = {
        id: c.id,
        user_id: c.user_id,
        user_name: c.user_name,
        user_avatar: c.user_avatar,
        parent_id: c.parent_id,
        content: c.content,
        created_at: c.created_at,
        replies: [],
      };
    });

    const comments = [];
    Object.values(commentMap).forEach((c) => {
      if (c.parent_id && commentMap[c.parent_id]) {
        commentMap[c.parent_id].replies.push(c);
      } else {
        comments.push(c);
      }
    });
    comments.sort((a, b) => b.created_at - a.created_at);

    res.json({
      id: note.id,
      user_id: note.user_id,
      user_name: note.user_name,
      user_avatar: note.user_avatar,
      title: note.title,
      content: note.content,
      cover_image: note.cover_image,
      rating: typeof note.rating === "number" ? note.rating : 0,
      status: note.status,
      is_featured: !!note.is_featured,
      view_count: (note.view_count || 0) + 1,
      like_count: note.like_count || 0,
      comment_count: note.comment_count || 0,
      favorite_count: note.favorite_count || 0,
      submitted_at: note.submitted_at,
      reviewed_at: note.reviewed_at,
      reviewed_by: note.reviewed_by,
      review_reason: note.review_reason,
      featured_at: note.featured_at,
      spots,
      images: images.map((i) => i.image_url),
      liked: !!liked,
      favorited: !!favorited,
      comments,
    });
  } catch (e) {
    console.error("[travel-notes/detail] error:", e);
    res.status(500).json({ error: "查询失败" });
  }
});

app.post("/api/travel-notes", (req, res) => {
  try {
    const {
      title,
      content,
      cover_image,
      spots = [],
      images = [],
      rating,
    } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: "标题和内容不能为空" });
    }

    const spotIds = spots.map((s) => s.spot_id).filter(Boolean);
    if (spotIds.length > 0) {
      const validSpots = db
        .prepare(
          `SELECT id FROM spots WHERE id IN (${spotIds.map(() => "?").join(",")}) AND status = 'active'`,
        )
        .all(...spotIds);
      if (validSpots.length !== new Set(spotIds).size) {
        return res.status(400).json({ error: "包含无效的点位" });
      }
    }

    const avgSpotRating =
      spots.filter((s) => s.spot_rating).length > 0
        ? spots
            .filter((s) => s.spot_rating)
            .reduce((a, b) => a + (b.spot_rating || 0), 0) /
          spots.filter((s) => s.spot_rating).length
        : rating || 0;

    const noteId = uuidv4();
    const now = Date.now();

    const tx = db.transaction(() => {
      db.prepare(
        `
        INSERT INTO travel_notes (id, user_id, title, content, cover_image, rating, status, is_featured, view_count, like_count, comment_count, favorite_count, submitted_at, reviewed_at, reviewed_by, review_reason, featured_at)
        VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, 0, 0, 0, 0, ?, NULL, NULL, NULL, NULL)
      `,
      ).run(
        noteId,
        DEMO_USER_ID,
        title,
        content,
        cover_image || null,
        Math.round(avgSpotRating * 10) / 10,
        now,
      );

      const insertSpot = db.prepare(
        "INSERT INTO travel_note_spots (id, travel_note_id, spot_id, spot_rating, spot_comment, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
      );
      spots.forEach((s, idx) => {
        if (s.spot_id) {
          insertSpot.run(
            uuidv4(),
            noteId,
            s.spot_id,
            s.spot_rating || null,
            s.spot_comment || "",
            idx,
          );
        }
      });

      const insertImg = db.prepare(
        "INSERT INTO travel_note_images (id, travel_note_id, image_url, sort_order) VALUES (?, ?, ?, ?)",
      );
      (images || []).forEach((img, idx) => {
        if (img) insertImg.run(uuidv4(), noteId, img, idx);
      });
    });

    tx();
    res.json({ ok: true, id: noteId });
  } catch (e) {
    console.error("[travel-notes/create] error:", e);
    res.status(500).json({ error: "发布失败" });
  }
});

app.delete("/api/travel-notes/:id", (req, res) => {
  try {
    const note = db
      .prepare("SELECT * FROM travel_notes WHERE id = ?")
      .get(req.params.id);
    if (!note) return res.status(404).json({ error: "游记不存在" });
    if (note.user_id !== DEMO_USER_ID) {
      return res.status(403).json({ error: "无权限删除" });
    }

    const affectedSpots = db
      .prepare(
        "SELECT DISTINCT spot_id FROM travel_note_spots WHERE travel_note_id = ?",
      )
      .all(note.id);

    db.prepare("DELETE FROM travel_notes WHERE id = ?").run(note.id);

    affectedSpots.forEach((s) => recomputeSpotReputation(s.spot_id));

    res.json({ ok: true });
  } catch (e) {
    console.error("[travel-notes/delete] error:", e);
    res.status(500).json({ error: "删除失败" });
  }
});

app.post("/api/travel-notes/:id/like", (req, res) => {
  try {
    const noteId = req.params.id;
    const note = db
      .prepare(
        "SELECT id FROM travel_notes WHERE id = ? AND status = 'approved'",
      )
      .get(noteId);
    if (!note) return res.status(404).json({ error: "游记不存在" });

    const existing = db
      .prepare(
        "SELECT id FROM travel_note_likes WHERE travel_note_id = ? AND user_id = ?",
      )
      .get(noteId, DEMO_USER_ID);

    if (existing) {
      db.prepare("DELETE FROM travel_note_likes WHERE id = ?").run(existing.id);
      db.prepare(
        "UPDATE travel_notes SET like_count = MAX(0, like_count - 1) WHERE id = ?",
      ).run(noteId);
      return res.json({ ok: true, liked: false });
    }

    db.prepare(
      "INSERT INTO travel_note_likes (id, travel_note_id, user_id, created_at) VALUES (?, ?, ?, ?)",
    ).run(uuidv4(), noteId, DEMO_USER_ID, Date.now());
    db.prepare(
      "UPDATE travel_notes SET like_count = like_count + 1 WHERE id = ?",
    ).run(noteId);
    res.json({ ok: true, liked: true });
  } catch (e) {
    console.error("[travel-notes/like] error:", e);
    res.status(500).json({ error: "操作失败" });
  }
});

app.post("/api/travel-notes/:id/favorite", (req, res) => {
  try {
    const noteId = req.params.id;
    const note = db
      .prepare(
        "SELECT id FROM travel_notes WHERE id = ? AND status = 'approved'",
      )
      .get(noteId);
    if (!note) return res.status(404).json({ error: "游记不存在" });

    const existing = db
      .prepare(
        "SELECT id FROM travel_note_favorites WHERE travel_note_id = ? AND user_id = ?",
      )
      .get(noteId, DEMO_USER_ID);

    if (existing) {
      db.prepare("DELETE FROM travel_note_favorites WHERE id = ?").run(
        existing.id,
      );
      db.prepare(
        "UPDATE travel_notes SET favorite_count = MAX(0, favorite_count - 1) WHERE id = ?",
      ).run(noteId);
      return res.json({ ok: true, favorited: false });
    }

    db.prepare(
      "INSERT INTO travel_note_favorites (id, travel_note_id, user_id, created_at) VALUES (?, ?, ?, ?)",
    ).run(uuidv4(), noteId, DEMO_USER_ID, Date.now());
    db.prepare(
      "UPDATE travel_notes SET favorite_count = favorite_count + 1 WHERE id = ?",
    ).run(noteId);
    res.json({ ok: true, favorited: true });
  } catch (e) {
    console.error("[travel-notes/favorite] error:", e);
    res.status(500).json({ error: "操作失败" });
  }
});

app.post("/api/travel-notes/:id/comments", (req, res) => {
  try {
    const noteId = req.params.id;
    const { content, parent_id } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: "评论内容不能为空" });
    }

    const note = db
      .prepare(
        "SELECT id FROM travel_notes WHERE id = ? AND status = 'approved'",
      )
      .get(noteId);
    if (!note) return res.status(404).json({ error: "游记不存在" });

    if (parent_id) {
      const parent = db
        .prepare(
          "SELECT id FROM travel_note_comments WHERE id = ? AND travel_note_id = ?",
        )
        .get(parent_id, noteId);
      if (!parent) return res.status(400).json({ error: "回复的评论不存在" });
    }

    const commentId = uuidv4();
    const now = Date.now();

    db.prepare(
      "INSERT INTO travel_note_comments (id, travel_note_id, user_id, parent_id, content, status, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?)",
    ).run(
      commentId,
      noteId,
      DEMO_USER_ID,
      parent_id || null,
      content.trim(),
      now,
    );
    db.prepare(
      "UPDATE travel_notes SET comment_count = comment_count + 1 WHERE id = ?",
    ).run(noteId);

    const comment = db
      .prepare(
        `
      SELECT c.*, u.name as user_name, u.avatar as user_avatar
      FROM travel_note_comments c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.id = ?
    `,
      )
      .get(commentId);

    res.json({
      ok: true,
      comment: {
        id: comment.id,
        user_id: comment.user_id,
        user_name: comment.user_name,
        user_avatar: comment.user_avatar,
        parent_id: comment.parent_id,
        content: comment.content,
        created_at: comment.created_at,
        replies: [],
      },
    });
  } catch (e) {
    console.error("[travel-notes/comments] error:", e);
    res.status(500).json({ error: "评论失败" });
  }
});

app.get("/api/spots/:id/travel-notes", (req, res) => {
  try {
    const spotId = req.params.id;
    const notes = db
      .prepare(
        `
      SELECT tn.*, u.name as user_name, u.avatar as user_avatar,
             tns.spot_rating, tns.spot_comment
      FROM travel_note_spots tns
      JOIN travel_notes tn ON tn.id = tns.travel_note_id
      LEFT JOIN users u ON tn.user_id = u.id
      WHERE tns.spot_id = ? AND tn.status = 'approved'
      ORDER BY tn.submitted_at DESC
      LIMIT 20
    `,
      )
      .all(spotId);

    res.json(
      notes.map((n) => ({
        id: n.id,
        user_name: n.user_name,
        user_avatar: n.user_avatar,
        title: n.title,
        content: n.content ? n.content.slice(0, 80) : "",
        cover_image: n.cover_image,
        spot_rating: n.spot_rating,
        spot_comment: n.spot_comment,
        like_count: n.like_count || 0,
        view_count: n.view_count || 0,
        submitted_at: n.submitted_at,
      })),
    );
  } catch (e) {
    console.error("[spots/travel-notes] error:", e);
    res.json([]);
  }
});

app.get("/api/user/travel-notes", (req, res) => {
  try {
    const notes = db
      .prepare(
        `
      SELECT tn.*, u.name as user_name
      FROM travel_notes tn
      LEFT JOIN users u ON tn.user_id = u.id
      WHERE tn.user_id = ?
      ORDER BY tn.submitted_at DESC
    `,
      )
      .all(DEMO_USER_ID);

    res.json(
      notes.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        cover_image: n.cover_image,
        status: n.status,
        is_featured: !!n.is_featured,
        featured_at: n.featured_at,
        view_count: n.view_count || 0,
        like_count: n.like_count || 0,
        comment_count: n.comment_count || 0,
        favorite_count: n.favorite_count || 0,
        submitted_at: n.submitted_at,
        review_reason: n.review_reason,
        user_name: n.user_name,
      })),
    );
  } catch (e) {
    console.error("[user/travel-notes] error:", e);
    res.json([]);
  }
});

app.get("/api/user/travel-note-favorites", (req, res) => {
  try {
    const favs = db
      .prepare(
        `
      SELECT tf.id, tf.travel_note_id, tf.created_at,
             tn.title, tn.content, tn.cover_image, tn.user_id,
             tn.like_count, tn.view_count, tn.comment_count, tn.status,
             u.name as user_name, u.avatar as user_avatar
      FROM travel_note_favorites tf
      LEFT JOIN travel_notes tn ON tf.travel_note_id = tn.id
      LEFT JOIN users u ON tn.user_id = u.id
      WHERE tf.user_id = ? AND tn.status = 'approved'
      ORDER BY tf.created_at DESC
    `,
      )
      .all(DEMO_USER_ID);

    res.json(
      favs.map((f) => ({
        id: f.travel_note_id,
        title: f.title,
        content: f.content,
        cover_image: f.cover_image,
        user_name: f.user_name,
        user_avatar: f.user_avatar,
        like_count: f.like_count || 0,
        view_count: f.view_count || 0,
        comment_count: f.comment_count || 0,
        created_at: f.created_at,
      })),
    );
  } catch (e) {
    console.error("[user/travel-note-favorites] error:", e);
    res.json([]);
  }
});

app.get("/api/user/travel-note-activity", (req, res) => {
  try {
    const myNoteIds = db
      .prepare("SELECT id, title FROM travel_notes WHERE user_id = ?")
      .all(DEMO_USER_ID);

    const activities = [];

    myNoteIds.forEach((note) => {
      const likes = db
        .prepare(
          `
        SELECT l.*, u.name as user_name
        FROM travel_note_likes l
        LEFT JOIN users u ON l.user_id = u.id
        WHERE l.travel_note_id = ?
        ORDER BY l.created_at DESC
      `,
        )
        .all(note.id);
      likes.forEach((l) =>
        activities.push({
          type: "like",
          from_user_id: l.user_id,
          from_user_name: l.user_name || "游客",
          travel_note_id: note.id,
          note_title: note.title,
          created_at: l.created_at,
        }),
      );

      const comments = db
        .prepare(
          `
        SELECT c.*, u.name as user_name
        FROM travel_note_comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.travel_note_id = ?
        ORDER BY c.created_at DESC
      `,
        )
        .all(note.id);
      comments.forEach((c) =>
        activities.push({
          type: "comment",
          from_user_id: c.user_id,
          from_user_name: c.user_name || "游客",
          travel_note_id: note.id,
          note_title: note.title,
          content: c.content,
          created_at: c.created_at,
        }),
      );

      const favs = db
        .prepare(
          `
        SELECT f.*, u.name as user_name
        FROM travel_note_favorites f
        LEFT JOIN users u ON f.user_id = u.id
        WHERE f.travel_note_id = ?
        ORDER BY f.created_at DESC
      `,
        )
        .all(note.id);
      favs.forEach((f) =>
        activities.push({
          type: "favorite",
          from_user_id: f.user_id,
          from_user_name: f.user_name || "游客",
          travel_note_id: note.id,
          note_title: note.title,
          created_at: f.created_at,
        }),
      );

      if (note.is_featured && note.featured_at) {
        activities.push({
          type: "featured",
          from_user_id: "system",
          from_user_name: "运营团队",
          travel_note_id: note.id,
          note_title: note.title,
          created_at: note.featured_at,
        });
      }
    });

    activities.sort((a, b) => b.created_at - a.created_at);
    res.json(activities.slice(0, 50));
  } catch (e) {
    console.error("[user/travel-note-activity] error:", e);
    res.json([]);
  }
});

app.post("/api/admin/travel-notes/:id/review", (req, res) => {
  try {
    const { action, reason = "" } = req.body;
    const note = db
      .prepare("SELECT * FROM travel_notes WHERE id = ?")
      .get(req.params.id);
    if (!note) return res.status(404).json({ error: "游记不存在" });

    const now = Date.now();
    let newStatus = note.status;

    if (action === "approve") {
      newStatus = "approved";
    } else if (action === "reject") {
      newStatus = "rejected";
    } else if (action === "offline") {
      newStatus = "offline";
    } else {
      return res.status(400).json({ error: "无效操作" });
    }

    const affectedSpots = db
      .prepare(
        "SELECT DISTINCT spot_id FROM travel_note_spots WHERE travel_note_id = ?",
      )
      .all(note.id);

    db.prepare(
      "UPDATE travel_notes SET status = ?, reviewed_at = ?, reviewed_by = ?, review_reason = ? WHERE id = ?",
    ).run(newStatus, now, "运营管理员", reason, note.id);

    affectedSpots.forEach((s) => recomputeSpotReputation(s.spot_id));

    res.json({ ok: true, status: newStatus });
  } catch (e) {
    console.error("[admin/travel-notes/review] error:", e);
    res.status(500).json({ error: "操作失败" });
  }
});

app.post("/api/admin/travel-notes/:id/feature", (req, res) => {
  try {
    const { featured = true } = req.body;
    const note = db
      .prepare("SELECT * FROM travel_notes WHERE id = ?")
      .get(req.params.id);
    if (!note) return res.status(404).json({ error: "游记不存在" });

    db.prepare(
      "UPDATE travel_notes SET is_featured = ?, featured_at = ? WHERE id = ?",
    ).run(featured ? 1 : 0, featured ? Date.now() : null, note.id);

    res.json({ ok: true, featured: !!featured });
  } catch (e) {
    console.error("[admin/travel-notes/feature] error:", e);
    res.status(500).json({ error: "操作失败" });
  }
});

app.get("/api/stats/travel-notes", (req, res) => {
  try {
    const totalNotes = db
      .prepare("SELECT COUNT(*) as c FROM travel_notes")
      .get().c;
    const approvedNotes = db
      .prepare(
        "SELECT COUNT(*) as c FROM travel_notes WHERE status = 'approved'",
      )
      .get().c;
    const pendingNotes = db
      .prepare(
        "SELECT COUNT(*) as c FROM travel_notes WHERE status = 'pending'",
      )
      .get().c;
    const featuredNotes = db
      .prepare("SELECT COUNT(*) as c FROM travel_notes WHERE is_featured = 1")
      .get().c;
    const totalLikes = db
      .prepare("SELECT COUNT(*) as c FROM travel_note_likes")
      .get().c;
    const totalComments = db
      .prepare("SELECT COUNT(*) as c FROM travel_note_comments")
      .get().c;
    const totalFavorites = db
      .prepare("SELECT COUNT(*) as c FROM travel_note_favorites")
      .get().c;
    const totalViews = db
      .prepare("SELECT COALESCE(SUM(view_count), 0) as s FROM travel_notes")
      .get().s;

    const approvalRate =
      totalNotes > 0 ? Math.round((approvedNotes / totalNotes) * 100) : 0;
    const featureRate =
      approvedNotes > 0 ? Math.round((featuredNotes / approvedNotes) * 100) : 0;
    const heatScore =
      totalLikes * 3 + totalComments * 2 + totalFavorites * 2 + totalViews;

    const spotImpact = db
      .prepare(
        `
      SELECT s.id, s.name, s.rating, s.review_count,
        COUNT(DISTINCT tns.travel_note_id) as note_count,
        COALESCE(AVG(tns.spot_rating), 0) as avg_note_rating,
        (s.rating * s.review_count -
          (SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE item_type = 'spot' AND item_id = s.id) *
          (SELECT COUNT(*) FROM reviews WHERE item_type = 'spot' AND item_id = s.id)
        ) as rating_lift
      FROM spots s
      LEFT JOIN travel_note_spots tns ON tns.spot_id = s.id
      LEFT JOIN travel_notes tn ON tn.id = tns.travel_note_id AND tn.status = 'approved'
      WHERE s.status = 'active'
      GROUP BY s.id
      HAVING note_count > 0
      ORDER BY (rating_lift / s.review_count) DESC, note_count DESC
      LIMIT 10
    `,
      )
      .all();

    const hotNotes = db
      .prepare(
        `
      SELECT tn.id, tn.title, tn.like_count, tn.comment_count, tn.view_count, tn.favorite_count,
             u.name as user_name,
             (tn.like_count * 3 + tn.comment_count * 2 + tn.view_count + tn.favorite_count * 2) as heat
      FROM travel_notes tn
      LEFT JOIN users u ON tn.user_id = u.id
      WHERE tn.status = 'approved'
      ORDER BY heat DESC
      LIMIT 10
    `,
      )
      .all();

    res.json({
      overview: {
        total_notes: totalNotes,
        approved_notes: approvedNotes,
        pending_notes: pendingNotes,
        featured_notes: featuredNotes,
        total_likes: totalLikes,
        total_comments: totalComments,
        total_favorites: totalFavorites,
        total_views: totalViews,
        approval_rate: approvalRate,
        feature_rate: featureRate,
        heat_score: heatScore,
      },
      spot_impact: spotImpact.map((s) => ({
        id: s.id,
        name: s.name,
        rating: s.rating,
        review_count: s.review_count,
        note_count: s.note_count,
        avg_note_rating: Math.round(s.avg_note_rating * 10) / 10,
        rating_lift: Math.round((s.rating_lift || 0) * 10) / 10,
      })),
      hot_notes: hotNotes,
    });
  } catch (e) {
    console.error("[stats/travel-notes] error:", e);
    res.status(500).json({ error: "统计失败" });
  }
});

app.listen(PORT, () => {
  console.log(`🏝️  大陈岛一码通服务启动: http://localhost:${PORT}`);
});
