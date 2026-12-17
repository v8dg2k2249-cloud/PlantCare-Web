let climate = null;
function forecast() {
  fetch(
    "https://api.open-meteo.com/v1/forecast?latitude=25.17&longitude=121.44&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=precipitation_probability_max&timezone=Asia%2FTaipei&forecast_days=1",
    { signal: AbortSignal.timeout(12000) },
  )
    .then((r) => r.json())
    .then((w) => {
      let {
          temperature_2m: t,
          relative_humidity_2m: h,
          wind_speed_10m: v,
        } = w.current,
        r = w.daily.precipitation_probability_max[0];
      if (![t, h, v, r].every(Number.isFinite) || w.daily.time[0] !== today())
        throw Error();
      climate = { t, h, v, r, date: today() };
      $("weather").textContent =
        "淡水　" +
        t +
        "°C · 濕度 " +
        h +
        "% · 風速 " +
        v +
        " km/h · 降雨 " +
        r +
        "%　Open-Meteo";
    })
    .catch(() => {
      climate = null;
      $("weather").textContent = "淡水預報暫無法取得，請依現場狀況判斷。";
    })
    .finally(() =>
      document.querySelectorAll("[data-plan]").forEach((n) => {
        const p = plants.find((x) => x.id === n.dataset.plan);
        if (p) n.textContent = strategy(p);
      }),
    );
}
function strategy(p) {
  const logs = sorted(p),
    w = watered(p)[0],
    health = logs.filter((l) => ["改善", "持平", "惡化"].includes(l.h));
  const text = [
    p.name.includes("石化檜")
      ? "保持微潤通風，避免全乾或積水。"
      : p.name.includes("童話樹")
        ? "明亮通風，避免盆底積水，逐步適應日照。"
        : "依品種需求確認光照與根區濕度。",
  ];
  if (p.plan) text.push(p.plan);
  if (climate?.date === today() && !p.indoor) {
    const { t, h, v, r } = climate;
    if (t >= 30 || v >= 25 || h < 55)
      text.push("炎熱、乾燥或風大，傍晚再查盆重並避強風。");
    if (r >= 60 || h >= 85) text.push("雨濕風險高，露天盆栽先避雨、清空底盤。");
    if (t < 12) text.push("低溫，避寒風並暫緩施肥。");
  }
  if (w) {
    const after = logs.filter(
      (l) => new Date(l.date) > new Date(w.date) && l.action === "觀察",
    );
    if (after[0]?.m === "濕潤" && days(w.date) >= 3)
      text.push("澆後三天以上仍濕，延後補水並檢查排水。");
    if (after[0]?.m === "乾燥" && days(w.date) <= 1)
      text.push("澆後很快轉乾，檢查是否有水沿盆壁流失。");
  }
  const action = logs.find((l) =>
    /^已(施肥|修剪|換盆|處理病蟲害|澆水)$/.test(l.action),
  );
  if (
    action &&
    health[0] &&
    Date.parse(health[0].date) > Date.parse(action.date)
  )
    text.push(
      action.action.slice(1) +
        "後最近回報" +
        health[0].h +
        "，時間先後無法證明因果。",
    );
  if (health[0]?.h === "惡化") text.push("暫停施肥與整形，明日複查。");
  if (health.length)
    text.push(
      "近期回報（舊至新） " +
        health
          .slice(0, 5)
          .reverse()
          .map((l) => l.h)
          .join(" → "),
    );
  return text.join("\n");
}
function plan(parent, p) {
  const n = el("p", strategy(p), parent);
  n.className = "advice";
  n.dataset.plan = p.id;
}
function reminder(a, t) {
  el(
    "p",
    "下載後匯入 iPhone 行事曆，確認每日重複、事件提示與行事曆通知權限。修改時間請先移除舊事件。這是固定提醒，無背景推播。",
    a,
  );
  btn(a, "下載每日行事曆提醒", () => {
    if (!t.value) return;
    const date = today().replaceAll("-", "");
    const stamp =
      new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//PlantCare//TW//ZH",
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@plantcare",
      "DTSTAMP:" + stamp,
      "DTSTART:" + date + "T" + t.value.replace(":", "") + "00",
      "DURATION:PT10M",
      "RRULE:FREQ=DAILY",
      "SUMMARY:植日 · 檢查盆土與葉況",
      "URL:https://v8dg2k2249-cloud.github.io/PlantCare-Web/",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:植日養護提醒",
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ];
    const link = document.createElement("a");
    link.download = "PlantCare.ics";
    link.href = URL.createObjectURL(
      new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  });
}
function valid(p) {
  const image = (x) =>
    !x ||
    (typeof x === "string" &&
      /^data:image\/(jpeg|png|webp|gif|heic|heif|jpg|avif);base64,/i.test(x));
  return (
    Array.isArray(p) &&
    p.length > 0 &&
    new Set(p.map((x) => x.id)).size === p.length &&
    p.every(
      (x) =>
        typeof x.name === "string" &&
        x.name.trim() &&
        typeof x.id === "string" &&
        x.id &&
        image(x.cover) &&
        Array.isArray(x.logs) &&
        x.logs.every(
          (l) =>
            typeof l.date === "string" &&
            Number.isFinite(Date.parse(l.date)) &&
            typeof l.action === "string" &&
            image(l.photo),
        ),
    )
  );
}
