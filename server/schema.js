const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dbPath = path.join(__dirname, "data.db");

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
}

const db = new Database(dbPath);

db.exec(`
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    id_card TEXT NOT NULL,
    phone TEXT,
    avatar TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE tour_codes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    code_no TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active',
    activated_at INTEGER NOT NULL,
    expires_at INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE spots (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    description TEXT,
    cover_image TEXT,
    capacity_per_day INTEGER NOT NULL DEFAULT 100,
    price REAL NOT NULL DEFAULT 0,
    address TEXT,
    open_time TEXT,
    tips TEXT,
    rating REAL DEFAULT 0,
    review_count INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active'
  );

  CREATE TABLE spot_inventories (
    id TEXT PRIMARY KEY,
    spot_id TEXT NOT NULL,
    date TEXT NOT NULL,
    total_quota INTEGER NOT NULL,
    booked_quota INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'available',
    FOREIGN KEY (spot_id) REFERENCES spots(id),
    UNIQUE(spot_id, date)
  );

  CREATE TABLE homestays (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    cover_image TEXT,
    address TEXT,
    contact_phone TEXT,
    rating REAL DEFAULT 0,
    review_count INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active'
  );

  CREATE TABLE homestay_rooms (
    id TEXT PRIMARY KEY,
    homestay_id TEXT NOT NULL,
    room_type TEXT NOT NULL,
    bed_count INTEGER NOT NULL DEFAULT 1,
    capacity INTEGER NOT NULL DEFAULT 2,
    price_per_night REAL NOT NULL,
    total_rooms INTEGER NOT NULL DEFAULT 5,
    FOREIGN KEY (homestay_id) REFERENCES homestays(id)
  );

  CREATE TABLE homestay_inventories (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL,
    date TEXT NOT NULL,
    total_rooms INTEGER NOT NULL,
    booked_rooms INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'available',
    FOREIGN KEY (room_id) REFERENCES homestay_rooms(id),
    UNIQUE(room_id, date)
  );

  CREATE TABLE activities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    description TEXT,
    cover_image TEXT,
    capacity_per_session INTEGER NOT NULL DEFAULT 30,
    price REAL NOT NULL DEFAULT 0,
    duration_minutes INTEGER DEFAULT 120,
    organizer TEXT,
    rating REAL DEFAULT 0,
    review_count INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active'
  );

  CREATE TABLE activity_sessions (
    id TEXT PRIMARY KEY,
    activity_id TEXT NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    total_quota INTEGER NOT NULL,
    booked_quota INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'available',
    FOREIGN KEY (activity_id) REFERENCES activities(id)
  );

  CREATE TABLE bus_schedules (
    id TEXT PRIMARY KEY,
    route_name TEXT NOT NULL,
    departure_time TEXT NOT NULL,
    arrival_time TEXT NOT NULL,
    stops TEXT,
    vehicle_type TEXT DEFAULT '新能源客车'
  );

  CREATE TABLE orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    tour_code_id TEXT NOT NULL,
    item_type TEXT NOT NULL,
    item_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL,
    total_price REAL NOT NULL,
    date TEXT,
    time_slot TEXT,
    status TEXT NOT NULL DEFAULT 'reserved',
    reserved_at INTEGER NOT NULL,
    paid_at INTEGER,
    expired_at INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (tour_code_id) REFERENCES tour_codes(id)
  );

  CREATE TABLE verifications (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    spot_id TEXT,
    verified_at INTEGER NOT NULL,
    verifier TEXT,
    FOREIGN KEY (order_id) REFERENCES orders(id)
  );

  CREATE TABLE favorites (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    item_type TEXT NOT NULL,
    item_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, item_type, item_id)
  );

  CREATE TABLE reviews (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    item_type TEXT NOT NULL,
    item_id TEXT NOT NULL,
    rating INTEGER NOT NULL,
    content TEXT,
    travel_note TEXT,
    images TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
  );

  CREATE TABLE travel_notes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    cover_image TEXT,
    rating REAL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    is_featured INTEGER NOT NULL DEFAULT 0,
    view_count INTEGER NOT NULL DEFAULT 0,
    like_count INTEGER NOT NULL DEFAULT 0,
    comment_count INTEGER NOT NULL DEFAULT 0,
    favorite_count INTEGER NOT NULL DEFAULT 0,
    submitted_at INTEGER NOT NULL,
    reviewed_at INTEGER,
    reviewed_by TEXT,
    review_reason TEXT,
    featured_at INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE travel_note_spots (
    id TEXT PRIMARY KEY,
    travel_note_id TEXT NOT NULL,
    spot_id TEXT NOT NULL,
    spot_rating INTEGER,
    spot_comment TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (travel_note_id) REFERENCES travel_notes(id) ON DELETE CASCADE,
    FOREIGN KEY (spot_id) REFERENCES spots(id),
    UNIQUE(travel_note_id, spot_id)
  );

  CREATE TABLE travel_note_images (
    id TEXT PRIMARY KEY,
    travel_note_id TEXT NOT NULL,
    image_url TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (travel_note_id) REFERENCES travel_notes(id) ON DELETE CASCADE
  );

  CREATE TABLE travel_note_likes (
    id TEXT PRIMARY KEY,
    travel_note_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (travel_note_id) REFERENCES travel_notes(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(travel_note_id, user_id)
  );

  CREATE TABLE travel_note_comments (
    id TEXT PRIMARY KEY,
    travel_note_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    parent_id TEXT,
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL,
    FOREIGN KEY (travel_note_id) REFERENCES travel_notes(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (parent_id) REFERENCES travel_note_comments(id) ON DELETE CASCADE
  );

  CREATE TABLE travel_note_favorites (
    id TEXT PRIMARY KEY,
    travel_note_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (travel_note_id) REFERENCES travel_notes(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(travel_note_id, user_id)
  );
`);

console.log("数据库表创建成功！");

module.exports = db;
