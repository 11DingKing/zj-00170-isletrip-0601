const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");

const dbPath = path.join(__dirname, "data.db");

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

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
    expires_at INTEGER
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

console.log("✅ 数据库表创建成功");

const now = Date.now();
const today = new Date().toISOString().split("T")[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
const dayAfter = new Date(Date.now() + 2 * 86400000)
  .toISOString()
  .split("T")[0];

const userId = "user_demo_001";
const tourCodeId = "tc_demo_001";

const insertUser = db.prepare(`
  INSERT INTO users (id, name, id_card, phone, avatar, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);
insertUser.run(
  userId,
  "张明远",
  "331002199005151234",
  "13800138000",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=isletrip",
  now,
);
console.log("✅ 示例用户创建");

const insertTourCode = db.prepare(`
  INSERT INTO tour_codes (id, user_id, code_no, status, activated_at, expires_at)
  VALUES (?, ?, ?, 'active', ?, ?)
`);
insertTourCode.run(
  tourCodeId,
  userId,
  "DCL202606070001",
  now,
  now + 365 * 86400000,
);
console.log("✅ 游览码创建");

const spots = [
  {
    id: "spot_sandbeach",
    name: "大陈岛沙滩",
    type: "自然景观",
    description:
      "大陈岛最具人气的天然海滨浴场，沙质细腻柔软，海水清澈见底。适合游泳、沙滩排球、观日落等活动，是夏日休闲度假的绝佳去处。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=beautiful%20tropical%20beach%20with%20golden%20sand%20and%20turquoise%20sea%20water%20island%20scenery&image_size=square_hd",
    capacity_per_day: 500,
    price: 0,
    address: "浙江省台州市椒江区大陈岛",
    open_time: "06:00 - 20:00",
    tips: "建议携带防晒用品、泳衣；注意潮汐时间，请勿在非游泳区下水。",
    rating: 4.7,
    review_count: 328,
  },
  {
    id: "spot_cliff",
    name: "悬崖栈道",
    type: "自然景观",
    description:
      "蜿蜒于海边悬崖之上的观景栈道，全长约3公里，沿途可俯瞰壮阔海景，感受惊涛拍岸的震撼，是摄影爱好者的天堂。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=cliffside%20hiking%20boardwalk%20along%20ocean%20with%20dramatic%20waves%20and%20rocky%20coastline%20scenic%20view&image_size=square_hd",
    capacity_per_day: 200,
    price: 30,
    address: "浙江省台州市椒江区大陈岛帽羽沙",
    open_time: "08:00 - 18:00",
    tips: "栈道部分路段较陡，请注意安全；建议穿防滑运动鞋；大风天气可能临时关闭。",
    rating: 4.8,
    review_count: 256,
  },
  {
    id: "spot_memorial",
    name: "垦荒纪念馆",
    type: "红色文化",
    description:
      "记录大陈岛垦荒历史的专题纪念馆，展示了上世纪50年代青年志愿垦荒队建设海岛的感人事迹，是爱国主义教育基地。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=modern%20Chinese%20memorial%20museum%20building%20with%20red%20theme%20exhibition%20hall%20respectful%20atmosphere&image_size=square_hd",
    capacity_per_day: 300,
    price: 0,
    address: "浙江省台州市椒江区大陈岛",
    open_time: "09:00 - 17:00（周一闭馆）",
    tips: "免费参观，需实名预约；馆内禁止大声喧哗、触摸展品。",
    rating: 4.6,
    review_count: 189,
  },
  {
    id: "spot_lighthouse",
    name: "大陈岛灯塔",
    type: "历史遗迹",
    description:
      "建于清末的百年老灯塔，至今仍在为过往船只指引航向，是大陈岛的标志性建筑，登顶可360度俯瞰全岛风光。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=historic%20white%20lighthouse%20on%20rocky%20cliff%20overlooking%20blue%20ocean%20sunset%20scenic%20island%20landmark&image_size=square_hd",
    capacity_per_day: 100,
    price: 20,
    address: "浙江省台州市椒江区大陈岛凤尾山",
    open_time: "08:00 - 17:30",
    tips: "登塔楼梯较窄，老人儿童需陪同；灯塔开放受天气影响。",
    rating: 4.5,
    review_count: 142,
  },
  {
    id: "spot_fishing",
    name: "渔家乐体验",
    type: "民俗体验",
    description:
      "跟随当地渔民出海捕鱼，体验渔家生活，品尝自己亲手捕获的海鲜，是感受海岛风情最直接的方式。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=traditional%20Chinese%20fishing%20boats%20in%20harbor%20sunrise%20fishermen%20island%20life%20cultural%20experience&image_size=square_hd",
    capacity_per_day: 60,
    price: 180,
    address: "浙江省台州市椒江区大陈岛渔港",
    open_time: "每日多班次，需提前预约",
    tips: "出海需穿救生衣；晕船者请提前准备药物；收获的海鲜可在码头餐厅加工。",
    rating: 4.9,
    review_count: 96,
  },
];

const insertSpot = db.prepare(`
  INSERT INTO spots (id, name, type, description, cover_image, capacity_per_day, price, address, open_time, tips, rating, review_count, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
`);
const insertSpotInv = db.prepare(`
  INSERT INTO spot_inventories (id, spot_id, date, total_quota, booked_quota, status)
  VALUES (?, ?, ?, ?, ?, ?)
`);

spots.forEach((spot) => {
  insertSpot.run(
    spot.id,
    spot.name,
    spot.type,
    spot.description,
    spot.cover_image,
    spot.capacity_per_day,
    spot.price,
    spot.address,
    spot.open_time,
    spot.tips,
    spot.rating,
    spot.review_count,
  );
  [today, tomorrow, dayAfter].forEach((date, idx) => {
    const booked = Math.floor(spot.capacity_per_day * (0.3 + idx * 0.15));
    const status = booked >= spot.capacity_per_day ? "full" : "available";
    insertSpotInv.run(
      uuidv4(),
      spot.id,
      date,
      spot.capacity_per_day,
      booked,
      status,
    );
  });
});
console.log("✅ 5个景点数据创建");

const homestays = [
  {
    id: "hs_oceanview",
    name: "望海轩民宿",
    description:
      "坐落于半山腰的精品海景民宿，每间房都有独立阳台，躺在床上即可欣赏日出海景。店主是当地渔民后代，做得一手地道渔家菜。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=cozy%20Chinese%20seaside%20bed%20and%20breakfast%20with%20ocean%20view%20balcony%20traditional%20island%20style&image_size=square_hd",
    address: "大陈岛凤尾村12号",
    contact_phone: "0576-88881001",
    rating: 4.8,
    review_count: 156,
  },
  {
    id: "hs_fisherman",
    name: "渔人家民宿",
    description:
      "典型的海岛石屋民宿，保留了原始建筑风貌，院内有观景露台，主人热情好客，可提供出海捕鱼和渔家餐饮体验。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=traditional%20Chinese%20stone%20house%20homestay%20on%20island%20with%20courtyard%20garden%20rustic%20charm&image_size=square_hd",
    address: "大陈岛南岙村8号",
    contact_phone: "0576-88881002",
    rating: 4.6,
    review_count: 98,
  },
  {
    id: "hs_starlight",
    name: "星空帐篷营地",
    description:
      "位于山顶的轻奢露营基地，配备全景透明星空帐篷，夜晚可仰望满天繁星，清晨迎接第一缕阳光。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=luxury%20glamping%20transparent%20dome%20tent%20on%20hilltop%20with%20ocean%20view%20starry%20night%20sky&image_size=square_hd",
    address: "大陈岛老虎坑观景台旁",
    contact_phone: "0576-88881003",
    rating: 4.7,
    review_count: 72,
  },
];

const insertHomestay = db.prepare(`
  INSERT INTO homestays (id, name, description, cover_image, address, contact_phone, rating, review_count, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
`);
const insertRoom = db.prepare(`
  INSERT INTO homestay_rooms (id, homestay_id, room_type, bed_count, capacity, price_per_night, total_rooms)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const insertRoomInv = db.prepare(`
  INSERT INTO homestay_inventories (id, room_id, date, total_rooms, booked_rooms, status)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const roomData = [
  {
    hs: "hs_oceanview",
    rooms: [
      { type: "海景大床房", beds: 1, cap: 2, price: 580, total: 6 },
      { type: "海景双床房", beds: 2, cap: 2, price: 520, total: 4 },
      { type: "豪华海景套房", beds: 1, cap: 4, price: 1280, total: 2 },
    ],
  },
  {
    hs: "hs_fisherman",
    rooms: [
      { type: "石屋标准间", beds: 2, cap: 2, price: 320, total: 5 },
      { type: "石屋家庭房", beds: 2, cap: 4, price: 480, total: 3 },
    ],
  },
  {
    hs: "hs_starlight",
    rooms: [
      { type: "星空帐篷", beds: 1, cap: 2, price: 880, total: 8 },
      { type: "豪华星空帐篷", beds: 1, cap: 4, price: 1580, total: 3 },
    ],
  },
];

const allRoomIds = {};

homestays.forEach((hs) => {
  insertHomestay.run(
    hs.id,
    hs.name,
    hs.description,
    hs.cover_image,
    hs.address,
    hs.contact_phone,
    hs.rating,
    hs.review_count,
  );
});

roomData.forEach(({ hs, rooms }) => {
  allRoomIds[hs] = [];
  rooms.forEach((r) => {
    const rid = uuidv4();
    allRoomIds[hs].push(rid);
    insertRoom.run(rid, hs, r.type, r.beds, r.cap, r.price, r.total);
    [today, tomorrow, dayAfter].forEach((date, idx) => {
      const booked = Math.min(
        r.total - 1,
        Math.floor(r.total * (0.2 + idx * 0.3)),
      );
      insertRoomInv.run(
        uuidv4(),
        rid,
        date,
        r.total,
        booked,
        booked >= r.total ? "full" : "available",
      );
    });
  });
});
console.log("✅ 3家民宿及房型数据创建");

const activities = [
  {
    id: "act_kenhuang",
    name: "垦荒精神研学营",
    type: "研学",
    description:
      "参观垦荒纪念馆、听老垦荒队员讲故事、重走垦荒路、体验海岛农事劳动，培养爱国主义情怀和艰苦奋斗精神。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Chinese%20students%20red%20education%20study%20tour%20group%20learning%20history%20museum%20patriotic%20education&image_size=square_hd",
    capacity_per_session: 40,
    price: 120,
    duration_minutes: 240,
    organizer: "大陈岛研学基地",
    rating: 4.8,
    review_count: 67,
  },
  {
    id: "act_seafood",
    name: "渔家美食课堂",
    type: "研学",
    description:
      "跟当地渔家阿婆学习海鲜挑选、处理和烹饪技巧，亲手制作三道渔家特色菜，课后可品尝自己的劳动成果。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Chinese%20seafood%20cooking%20class%20traditional%20kitchen%20fresh%20fish%20shrimp%20cultural%20experience%20hands%20on&image_size=square_hd",
    capacity_per_session: 20,
    price: 168,
    duration_minutes: 180,
    organizer: "大陈岛渔嫂合作社",
    rating: 4.9,
    review_count: 43,
  },
  {
    id: "act_yang",
    name: "海岛森林康养",
    type: "康养",
    description:
      "在海岛黑松林深处进行森林浴、呼吸操、太极导引等康养活动，专业导师带领，放松身心，调节亚健康状态。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=forest%20wellness%20retreat%20meditation%20tai%20chi%20pine%20forest%20island%20nature%20healing%20peaceful&image_size=square_hd",
    capacity_per_session: 15,
    price: 298,
    duration_minutes: 180,
    organizer: "大陈岛康养中心",
    rating: 4.7,
    review_count: 28,
  },
  {
    id: "act_diving",
    name: "近海浮潜体验",
    type: "康养",
    description:
      "在专业教练带领下，探索大陈岛清澈海域的水下世界，观赏珊瑚礁和热带鱼，适合初学者的安全体验项目。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=snorkeling%20underwater%20colorful%20coral%20reef%20tropical%20fish%20clear%20blue%20ocean%20island%20diving%20experience&image_size=square_hd",
    capacity_per_session: 12,
    price: 380,
    duration_minutes: 150,
    organizer: "大陈岛潜水俱乐部",
    rating: 4.8,
    review_count: 51,
  },
];

const insertActivity = db.prepare(`
  INSERT INTO activities (id, name, type, description, cover_image, capacity_per_session, price, duration_minutes, organizer, rating, review_count, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
`);
const insertSession = db.prepare(`
  INSERT INTO activity_sessions (id, activity_id, date, start_time, end_time, total_quota, booked_quota, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const allSessionIds = {};

activities.forEach((act) => {
  insertActivity.run(
    act.id,
    act.name,
    act.type,
    act.description,
    act.cover_image,
    act.capacity_per_session,
    act.price,
    act.duration_minutes,
    act.organizer,
    act.rating,
    act.review_count,
  );
  allSessionIds[act.id] = [];
  const timeSlots =
    act.id === "act_diving" || act.id === "act_yang"
      ? [
          ["09:00", "11:30"],
          ["14:00", "16:30"],
        ]
      : [
          ["09:00", "12:00"],
          ["14:00", "17:00"],
        ];
  [today, tomorrow, dayAfter].forEach((date, didx) => {
    timeSlots.forEach(([st, et], sidx) => {
      const sid = uuidv4();
      allSessionIds[act.id].push(sid);
      const booked = Math.floor(
        act.capacity_per_session * (0.2 + didx * 0.2 + sidx * 0.1),
      );
      insertSession.run(
        sid,
        act.id,
        date,
        st,
        et,
        act.capacity_per_session,
        booked,
        booked >= act.capacity_per_session ? "full" : "available",
      );
    });
  });
});
console.log("✅ 4个研学/康养活动数据创建");

const busSchedules = [
  {
    route: "环岛东线（码头-沙滩-垦荒纪念馆）",
    dept: "08:00",
    arr: "09:30",
    stops: "客运码头→凤尾村→沙滩→垦荒纪念馆→帽羽沙",
  },
  {
    route: "环岛东线（码头-沙滩-垦荒纪念馆）",
    dept: "10:00",
    arr: "11:30",
    stops: "客运码头→凤尾村→沙滩→垦荒纪念馆→帽羽沙",
  },
  {
    route: "环岛东线（码头-沙滩-垦荒纪念馆）",
    dept: "13:00",
    arr: "14:30",
    stops: "客运码头→凤尾村→沙滩→垦荒纪念馆→帽羽沙",
  },
  {
    route: "环岛东线（码头-沙滩-垦荒纪念馆）",
    dept: "15:00",
    arr: "16:30",
    stops: "客运码头→凤尾村→沙滩→垦荒纪念馆→帽羽沙",
  },
  {
    route: "环岛西线（码头-灯塔-悬崖栈道）",
    dept: "08:30",
    arr: "10:00",
    stops: "客运码头→南岙村→灯塔→悬崖栈道→老虎坑",
  },
  {
    route: "环岛西线（码头-灯塔-悬崖栈道）",
    dept: "10:30",
    arr: "12:00",
    stops: "客运码头→南岙村→灯塔→悬崖栈道→老虎坑",
  },
  {
    route: "环岛西线（码头-灯塔-悬崖栈道）",
    dept: "14:00",
    arr: "15:30",
    stops: "客运码头→南岙村→灯塔→悬崖栈道→老虎坑",
  },
  {
    route: "环岛西线（码头-灯塔-悬崖栈道）",
    dept: "16:00",
    arr: "17:30",
    stops: "客运码头→南岙村→灯塔→悬崖栈道→老虎坑",
  },
];

const insertBus = db.prepare(`
  INSERT INTO bus_schedules (id, route_name, departure_time, arrival_time, stops, vehicle_type)
  VALUES (?, ?, ?, ?, ?, '新能源客车')
`);

busSchedules.forEach((b) => {
  insertBus.run(uuidv4(), b.route, b.dept, b.arr, b.stops);
});
console.log("✅ 环岛客车班次数据创建");

const orders = [
  {
    id: "order_001",
    item_type: "spot",
    item_id: "spot_cliff",
    item_name: "悬崖栈道（门票）",
    qty: 2,
    price: 30,
    total: 60,
    date: today,
    time_slot: "10:00-12:00",
    status: "verified",
    reservedAgo: 3 * 86400000,
    paidAgo: 3 * 86400000 + 600000,
    verifiedAgo: 8 * 3600000,
  },
  {
    id: "order_002",
    item_type: "spot",
    item_id: "spot_sandbeach",
    item_name: "大陈岛沙滩",
    qty: 2,
    price: 0,
    total: 0,
    date: today,
    time_slot: "全天",
    status: "paid",
    reservedAgo: 2 * 86400000,
    paidAgo: 2 * 86400000 + 300000,
    verifiedAgo: null,
  },
  {
    id: "order_003",
    item_type: "homestay",
    item_id: allRoomIds["hs_oceanview"][0],
    item_name: "望海轩民宿 - 海景大床房",
    qty: 1,
    price: 580,
    total: 580,
    date: today,
    time_slot: "入住",
    status: "paid",
    reservedAgo: 5 * 86400000,
    paidAgo: 5 * 86400000 + 1800000,
    verifiedAgo: null,
  },
  {
    id: "order_004",
    item_type: "activity",
    item_id: allSessionIds["act_kenhuang"]
      ? allSessionIds["act_kenhuang"][0]
      : (() => {
          const s = db
            .prepare(
              "SELECT id FROM activity_sessions WHERE activity_id = ? LIMIT 1",
            )
            .get("act_kenhuang");
          return s ? s.id : null;
        })(),
    item_name: "垦荒精神研学营",
    qty: 2,
    price: 120,
    total: 240,
    date: tomorrow,
    time_slot: "09:00-12:00",
    status: "paid",
    reservedAgo: 1 * 86400000,
    paidAgo: 1 * 86400000 + 900000,
    verifiedAgo: null,
  },
  {
    id: "order_005",
    item_type: "spot",
    item_id: "spot_memorial",
    item_name: "垦荒纪念馆",
    qty: 2,
    price: 0,
    total: 0,
    date: tomorrow,
    time_slot: "14:00-16:00",
    status: "reserved",
    reservedAgo: 3600000,
    paidAgo: null,
    verifiedAgo: null,
  },
  {
    id: "order_006",
    item_type: "activity",
    item_id: (() => {
      const s = db
        .prepare(
          "SELECT id FROM activity_sessions WHERE activity_id = ? AND date = ? LIMIT 1",
        )
        .get("act_seafood", tomorrow);
      return s ? s.id : null;
    })(),
    item_name: "渔家美食课堂",
    qty: 2,
    price: 168,
    total: 336,
    date: tomorrow,
    time_slot: "14:00-17:00",
    status: "reserved",
    reservedAgo: 1800000,
    paidAgo: null,
    verifiedAgo: null,
  },
];

const insertOrder = db.prepare(`
  INSERT INTO orders (id, user_id, tour_code_id, item_type, item_id, item_name, quantity, unit_price, total_price, date, time_slot, status, reserved_at, paid_at, expired_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertVerif = db.prepare(`
  INSERT INTO verifications (id, order_id, spot_id, verified_at, verifier)
  VALUES (?, ?, ?, ?, ?)
`);

orders.forEach((o) => {
  const reservedAt = now - o.reservedAgo;
  const paidAt = o.paidAgo ? now - o.paidAgo : null;
  const expiredAt = o.status === "reserved" ? reservedAt + 1800000 : null;
  insertOrder.run(
    o.id,
    userId,
    tourCodeId,
    o.item_type,
    o.item_id,
    o.item_name,
    o.qty,
    o.price,
    o.total,
    o.date,
    o.time_slot,
    o.status,
    reservedAt,
    paidAt,
    expiredAt,
  );
  if (o.status === "verified" && o.verifiedAgo) {
    insertVerif.run(
      uuidv4(),
      o.id,
      o.item_type === "spot" ? o.item_id : null,
      now - o.verifiedAgo,
      "点位工作人员",
    );
  }
});
console.log("✅ 示例订单数据创建");

const favorites = [
  { type: "spot", id: "spot_lighthouse" },
  { type: "spot", id: "spot_fishing" },
  { type: "homestay", id: "hs_starlight" },
  { type: "activity", id: "act_yang" },
];

const insertFav = db.prepare(`
  INSERT INTO favorites (id, user_id, item_type, item_id, created_at)
  VALUES (?, ?, ?, ?, ?)
`);
favorites.forEach((f, i) => {
  insertFav.run(uuidv4(), userId, f.type, f.id, now - (4 - i) * 86400000);
});
console.log("✅ 示例收藏数据创建");

const reviews = [
  {
    spot_id: "spot_cliff",
    order_id: "order_001",
    rating: 5,
    content:
      "悬崖栈道太震撼了！沿着海边走，一路都是美景，海浪拍打着礁石，非常壮观。",
    travel_note:
      "建议上午去，阳光不晒，拍照也好看。穿舒适的鞋子，有些地方还是比较陡的。",
  },
];

const insertReview = db.prepare(`
  INSERT INTO reviews (id, user_id, order_id, item_type, item_id, rating, content, travel_note, images, created_at)
  VALUES (?, ?, ?, 'spot', ?, ?, ?, ?, NULL, ?)
`);
reviews.forEach((r) => {
  insertReview.run(
    uuidv4(),
    userId,
    r.order_id,
    r.spot_id,
    r.rating,
    r.content,
    r.travel_note,
    now - 2 * 3600000,
  );
});
console.log("✅ 示例游记/评分数据创建");

const sampleUsers = [
  {
    id: "user_sample_002",
    name: "李小渔",
    id_card: "331002199508123456",
    phone: "13900139000",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=xiaoyu",
  },
  {
    id: "user_sample_003",
    name: "王海峰",
    id_card: "331002198803217890",
    phone: "13700137000",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=haifeng",
  },
  {
    id: "user_sample_004",
    name: "陈雨桐",
    id_card: "331002199811056789",
    phone: "13600136000",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=yutong",
  },
];
sampleUsers.forEach((u) => {
  db.prepare(
    "INSERT INTO users (id, name, id_card, phone, avatar, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(u.id, u.name, u.id_card, u.phone, u.avatar, now - 30 * 86400000);
});
console.log("✅ 示例社区用户创建");

const insertTravelNote = db.prepare(`
  INSERT INTO travel_notes (id, user_id, title, content, cover_image, rating, status, is_featured, view_count, like_count, comment_count, favorite_count, submitted_at, reviewed_at, reviewed_by, review_reason, featured_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertTNoteSpot = db.prepare(`
  INSERT INTO travel_note_spots (id, travel_note_id, spot_id, spot_rating, spot_comment, sort_order)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const insertTNoteImage = db.prepare(`
  INSERT INTO travel_note_images (id, travel_note_id, image_url, sort_order)
  VALUES (?, ?, ?, ?)
`);
const insertTNoteLike = db.prepare(`
  INSERT INTO travel_note_likes (id, travel_note_id, user_id, created_at)
  VALUES (?, ?, ?, ?)
`);
const insertTNoteComment = db.prepare(`
  INSERT INTO travel_note_comments (id, travel_note_id, user_id, parent_id, content, status, created_at)
  VALUES (?, ?, ?, ?, ?, 'active', ?)
`);
const insertTNoteFav = db.prepare(`
  INSERT INTO travel_note_favorites (id, travel_note_id, user_id, created_at)
  VALUES (?, ?, ?, ?)
`);

const sampleNotes = [
  {
    id: "tn_featured_001",
    user_id: "user_sample_002",
    title: "大陈岛三日深度游｜逐浪、追光、遇见垦荒精神",
    content:
      "端午小长假终于圆了大陈岛的梦！三天两夜的行程满满当当却又恰到好处。第一天登岛后直奔沙滩，金色的沙滩配上湛蓝的海水，日落时分简直美得不像话。第二天走了悬崖栈道，惊险刺激又风光无限，站在观景台上吹着海风，所有烦恼都烟消云散。最让我感动的是垦荒纪念馆，听着老垦荒队员的故事，深深被那一代人的精神打动。强烈推荐大家来大陈岛看看，这是一个既有美景又有故事的地方。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=panoramic%20view%20of%20Dachen%20island%20sunset%20beach%20golden%20sand%20turquoise%20ocean%20beautiful%20scenery&image_size=square_hd",
    rating: 4.8,
    status: "approved",
    is_featured: 1,
    view_count: 1286,
    like_count: 128,
    comment_count: 32,
    favorite_count: 56,
    submittedAgo: 5 * 86400000,
    reviewedAgo: 4.5 * 86400000,
    featuredAgo: 4 * 86400000,
    spots: [
      {
        id: "spot_sandbeach",
        rating: 5,
        comment: "沙质细腻，海水清澈，日落绝美！",
        order: 0,
      },
      {
        id: "spot_cliff",
        rating: 5,
        comment: "栈道险峻但景色一流，值得挑战。",
        order: 1,
      },
      {
        id: "spot_memorial",
        rating: 5,
        comment: "感人至深，非常有教育意义。",
        order: 2,
      },
    ],
    images: [
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Dachen%20island%20cliffside%20boardwalk%20ocean%20view%20scenic%20hiking%20trail&image_size=square_hd",
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Chinese%20red%20culture%20memorial%20museum%20exhibition%20hall%20patriotic%20education&image_size=square_hd",
    ],
  },
  {
    id: "tn_featured_002",
    user_id: "user_sample_003",
    title: "灯塔下的浪漫｜和大陈岛的一场温柔邂逅",
    content:
      "作为一个摄影爱好者，大陈岛灯塔是我此行最期待的地方。百年历史的白色灯塔矗立在悬崖之上，与碧海蓝天相映成画。我们下午四点多到达，等了将近两小时终于拍到了灯塔日落，那一刻的光影美得让人窒息。岛上的望海轩民宿也非常赞，躺在床上就能看日出。下次还要再来！",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=historic%20white%20lighthouse%20on%20rocky%20cliff%20sunset%20dramatic%20sky%20ocean%20waves%20island&image_size=square_hd",
    rating: 4.7,
    status: "approved",
    is_featured: 1,
    view_count: 892,
    like_count: 96,
    comment_count: 24,
    favorite_count: 43,
    submittedAgo: 8 * 86400000,
    reviewedAgo: 7.5 * 86400000,
    featuredAgo: 7 * 86400000,
    spots: [
      {
        id: "spot_lighthouse",
        rating: 5,
        comment: "摄影爱好者必打卡，日落时分最美。",
        order: 0,
      },
    ],
    images: [
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=seaside%20homestay%20balcony%20ocean%20view%20sunrise%20peaceful%20island%20morning&image_size=square_hd",
    ],
  },
  {
    id: "tn_approved_001",
    user_id: "user_sample_004",
    title: "当一天渔民｜渔家乐体验超好玩！",
    content:
      "跟着当地渔民阿伯出海捕鱼，第一次体验拖网捕鱼，看着渔网里活蹦乱跳的鱼虾，那种成就感无法用语言形容！中午把收获的海鲜拿到码头餐厅加工，新鲜到飞起。阿伯人特别好，还给我们讲了好多岛上的故事。大陈岛真是一个来了就不想走的地方！",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=traditional%20Chinese%20fishing%20boat%20at%20sea%20fishermen%20pulling%20net%20fresh%20seafood%20catch&image_size=square_hd",
    rating: 4.9,
    status: "approved",
    is_featured: 0,
    view_count: 456,
    like_count: 52,
    comment_count: 12,
    favorite_count: 21,
    submittedAgo: 3 * 86400000,
    reviewedAgo: 2.8 * 86400000,
    featuredAgo: null,
    spots: [
      {
        id: "spot_fishing",
        rating: 5,
        comment: "超棒的体验，海鲜新鲜又好吃！",
        order: 0,
      },
    ],
    images: [],
  },
  {
    id: "tn_pending_001",
    user_id: "user_sample_002",
    title: "海岛森林康养初体验",
    content:
      "周末和家人一起来大陈岛体验森林康养，黑松林里空气特别好，导师带领做的呼吸操和太极很放松。",
    cover_image:
      "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=pine%20forest%20wellness%20retreat%20peaceful%20meditation%20nature%20healing%20island&image_size=square_hd",
    rating: 4.5,
    status: "pending",
    is_featured: 0,
    view_count: 0,
    like_count: 0,
    comment_count: 0,
    favorite_count: 0,
    submittedAgo: 1 * 3600000,
    reviewedAgo: null,
    featuredAgo: null,
    spots: [],
    images: [],
  },
];

sampleNotes.forEach((n) => {
  insertTravelNote.run(
    n.id,
    n.user_id,
    n.title,
    n.content,
    n.cover_image,
    n.rating,
    n.status,
    n.is_featured,
    n.view_count,
    n.like_count,
    n.comment_count,
    n.favorite_count,
    now - n.submittedAgo,
    n.reviewedAgo ? now - n.reviewedAgo : null,
    n.reviewedAgo ? "运营管理员" : null,
    n.reviewedAgo ? "内容优质，通过审核" : null,
    n.featuredAgo ? now - n.featuredAgo : null,
  );
  n.spots.forEach((s) => {
    insertTNoteSpot.run(uuidv4(), n.id, s.id, s.rating, s.comment, s.order);
  });
  n.images.forEach((img, idx) => {
    insertTNoteImage.run(uuidv4(), n.id, img, idx);
  });
});

const likeRelations = [
  {
    note: "tn_featured_001",
    users: ["user_sample_003", "user_sample_004", userId],
  },
  { note: "tn_featured_002", users: ["user_sample_002", "user_sample_004"] },
  { note: "tn_approved_001", users: ["user_sample_003"] },
];
likeRelations.forEach(({ note, users }) => {
  users.forEach((uid, idx) => {
    insertTNoteLike.run(uuidv4(), note, uid, now - (idx + 1) * 3600000);
  });
});

const commentList = [
  {
    note: "tn_featured_001",
    user: "user_sample_003",
    content: "写得太好了！看完更想去大陈岛了，请问三天两夜大概花费多少呀？",
    timeAgo: 3 * 86400000,
  },
  {
    note: "tn_featured_001",
    user: "user_sample_004",
    content: "悬崖栈道真的超美！我上次去也拍了好多照片~",
    timeAgo: 2.5 * 86400000,
  },
  {
    note: "tn_featured_001",
    user: userId,
    content: "感谢分享！请问垦荒纪念馆需要提前预约吗？",
    timeAgo: 1 * 86400000,
  },
  {
    note: "tn_featured_002",
    user: "user_sample_002",
    content: "灯塔日落那张照片太绝了！请问用的什么相机呀？",
    timeAgo: 6 * 86400000,
  },
];
commentList.forEach((c) => {
  insertTNoteComment.run(
    uuidv4(),
    c.note,
    c.user,
    null,
    c.content,
    now - c.timeAgo,
  );
});

const favRelations = [
  { note: "tn_featured_001", users: [userId, "user_sample_004"] },
  { note: "tn_featured_002", users: ["user_sample_002"] },
];
favRelations.forEach(({ note, users }) => {
  users.forEach((uid, idx) => {
    insertTNoteFav.run(uuidv4(), note, uid, now - (idx + 2) * 3600000);
  });
});

console.log("✅ 示例游记社区数据创建");

db.close();
console.log("\n🎉 数据库初始化完成！所有示例数据已植入。");
