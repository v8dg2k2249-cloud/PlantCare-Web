const $ = (id) => document.getElementById(id);
let db,
  plants = [],
  selected = null;
let revisionAtRead = 0;
const req = indexedDB.open("plantcare-web", 1);
req.onupgradeneeded = () => req.result.createObjectStore("data");
req.onsuccess = () => {
  db = req.result;
  const data = db.transaction("data").objectStore("data");
  const version = data.get("revision");
  version.onsuccess = () => (revisionAtRead = version.result || 0);
  let r = data.get("plants");
  r.onsuccess = () => {
    plants = r.result || [
      { id: crypto.randomUUID(), name: "童話樹", logs: [] },
      { id: crypto.randomUUID(), name: "石化檜", logs: [] },
    ];
    for (const p of plants) if (p.name === "石化檜（暫定）") p.name = "石化檜";
    if (r.result) render();
    else save();
    forecast();
  };
};
req.onerror = () => alert("無法開啟本機資料庫");
function save() {
  let t = db.transaction("data", "readwrite");
  const data = t.objectStore("data");
  const version = data.get("revision");
  version.onsuccess = () => {
    if ((version.result || 0) !== revisionAtRead) {
      t.abort();
      return;
    }
    data.put(plants, "plants");
    data.put(++revisionAtRead, "revision");
  };
  t.oncomplete = render;
  t.onabort = () => {
    alert("資料已由其他分頁更新或寫入失敗，將重新讀取上次成功儲存的資料");
    location.reload();
  };
}
function el(tag, txt, parent) {
  let n = document.createElement(tag);
  n.textContent = txt;
  parent.append(n);
  return n;
}
function btn(parent, txt, fn) {
  let b = el("button", txt, parent);
  b.onclick = fn;
  return b;
}
function advice(m) {
  return m === "乾燥"
    ? "確認根區乾燥且盆身變輕後，澆透並瀝乾。"
    : m === "未檢查"
      ? "先檢查根區介質濕度，再決定是否澆水。"
      : "今天先不澆水，持續觀察土壤內部濕度。";
}
const day = (d) =>
  new Date(d).toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
const today = () => day(new Date());
const sorted = (p) =>
  [...p.logs].sort((a, b) => new Date(b.date) - new Date(a.date));
const watered = (p) => sorted(p).filter((l) => l.action === "已澆水");
const check = (p) =>
  sorted(p).find(
    (l) =>
      day(l.date) === today() && ["濕潤", "微濕", "近乾", "乾燥"].includes(l.m),
  );
const days = (d) =>
  Math.max(
    0,
    Math.round((Date.parse(today()) - Date.parse(day(d))) / 86400000),
  );
function water(p) {
  if (!confirm("確認已實際澆水？")) return;
  p.logs.unshift({
    date: new Date().toISOString(),
    m: "未檢查",
    h: "未檢查",
    action: "已澆水",
    photo: null,
  });
  save();
}
function last(p, parent) {
  let w = watered(p)[0];
  el("small", w ? "上次確認澆水：" + day(w.date) : "尚無澆水紀錄", parent);
  el(
    "div",
    w ? "距今 " + days(w.date) + " 天" : "等待首次紀錄",
    parent,
  ).className = "days";
}
function followup(p) {
  let logs = sorted(p),
    health = logs.find((l) => ["改善", "持平", "惡化"].includes(l.h));
  let lastPhoto = logs.find((l) => l.photo);
  let tasks = [];
  if (health?.h === "惡化" && !check(p))
    tasks.push("健康惡化：今日再次檢查症狀範圍及排水");
  if (!lastPhoto || days(lastPhoto.date) >= (health?.h === "惡化" ? 2 : 7))
    tasks.push("拍攝健康追蹤照片");
  let recent = logs.filter((l) => l.action === "觀察").slice(0, 3);
  if (
    !check(p) &&
    recent.length === 3 &&
    recent.every((l) => l.m === "濕潤") &&
    days(recent[2].date) >= 2
  )
    tasks.push("多日濕潤：檢查排水及通風");
  const care = logs.find((l) =>
    /^已(換盆|施肥|修剪|處理病蟲害)$/.test(l.action),
  );
  if (care && days(care.date) > 0 && days(care.date) <= 3 && !check(p))
    tasks.push(care.action.slice(1) + "後追蹤葉況");
  return tasks;
}
function tip(p, m, h) {
  let t = watered(p).some((l) => day(l.date) === today())
    ? "今日已澆水，先觀察排水。"
    : advice(m);
  if (p.name.includes("石化檜")) t += " 留意褐化是否擴大，避免介質長期積水。";
  if (h === "惡化") t += " 健康惡化：檢查排水、光照及通風，暫勿施肥。";
  return t;
}

const guides = {
  澆水: "竹籤插入介質約3–5公分，搭配盆重判斷。濕潤或微濕不澆水；乾燥且盆輕時澆透瀝乾。",
  換盆: "根系大量盤繞、介質板結或排水異常才評估換盆。恢復期避免非必要換盆。",
  施肥: "健康穩定且有生長跡象才評估施肥，缺水或根系受損時暫停。",
  修剪: "先確認枝條是否枯死，石化檜避免剪入無葉老枝。",
  病蟲害: "檢查葉背與枝條，拍攝異常部位，必要時隔離。",
  環境: "維持通風及適當光照，避免突然曝曬、強風及長期淋雨。",
};
let page = "今日";
function navigate(v) {
  page = v;
  selected = null;
  render();
  scrollTo(0, 0);
}
function panel(root) {
  let a = el("article", "", root);
  if (page === "百科") {
    for (const [name, file, info] of [
      [
        "童話樹",
        "sophora.jpg",
        "Sophora prostrata · 細小葉片與曲折枝條，逐步增加日照，注意排水。",
      ],
      [
        "石化檜",
        "hinoki.jpg",
        "Chamaecyparis obtusa ‘Nana Gracilis’ · 扇狀枝葉，保持通風微潤，勿剪入無葉老枝。",
      ],
    ]) {
      const card = el("div", "", a);
      card.className = "planthead";
      el("img", "", card).src = file;
      el("p", name + "｜" + info, card);
    }
    el("small", "俗名僅供參考，照片作者與授權見設定。", a);

    el("h2", "養護百科", a);
    for (let [k, v] of Object.entries(guides)) {
      let d = el("details", "", a);
      el("summary", k, d);
      el("p", v, d);
    }
    return;
  }
  if (page === "設定") {
    el("h2", "提醒設定", a);
    el("p", "每日開啟網頁時更新待辦；尚無背景推播。", a);
    let t = el("input", "", a);
    t.type = "time";
    t.value = localStorage.getItem("careTime") || "08:00";
    t.onchange = () => localStorage.setItem("careTime", t.value);
    el(
      "p",
      "設定時間後，開啟 App 時會顯示尚未完成的任務提醒。下方可備份資料。",
      a,
    );
    reminder(a, t);
    el(
      "p",
      "植日 1.0.0 · Safari 分享 → 加入主畫面。照片與紀錄只存此瀏覽器，清除網站資料或切換裝置前請匯出。備份含私人照片，請妥善保管。",
      a,
    );
    el("a", "氣象來源 Open-Meteo", a).href = "https://open-meteo.com/";
    return;
  }
  el("h2", "互動健康診斷", a);
  let p = el("select", "", a);
  for (let x of plants) {
    let o = el("option", x.name, p);
    o.value = x.id;
  }
  let fields = [];
  for (let [label, opts] of [
    ["症狀", ["枝葉褐化", "葉片變黃", "萎凋", "掉葉", "發現蟲害"]],
    ["土壤內部濕度", ["尚未檢查", "長期潮濕", "微濕", "乾燥"]],
    ["症狀是否擴大", ["不確定", "是", "否"]],
  ]) {
    el("label", label, a);
    let q = el("select", "", a);
    for (let v of opts) el("option", v, q);
    fields.push(q);
  }
  let result = el("p", "請選擇症狀及環境狀況。", a);
  result.className = "advice";
  btn(a, "評估", () => {
    let [sym, m, t] = fields.map((x) => x.value);
    let x = plants.find((x) => x.id === p.value);
    result.textContent =
      (sym === "發現蟲害"
        ? "先辨識蟲體，必要時隔離。"
        : m === "長期潮濕"
          ? "暫停澆水，檢查排水與異味。"
          : m === "乾燥"
            ? "確認盆重及內部乾燥後補水。"
            : m === "尚未檢查"
              ? "先檢查土壤內部濕度。"
              : "檢查光照、通風及近期環境變化。") +
      (t === "是" ? " 症狀擴大，應加密觀察並尋求專業確認。" : " 持續追蹤。") +
      (x?.name === "石化檜" ? " 避免大幅修剪或施肥。" : "") +
      " 此為初步評估，非確診。";
  });
  el("h3", "照片觀察", a);
  let file = el("input", "", a);
  file.type = "file";
  file.accept = "image/*";
  let output = el("p", "請選擇主體置中的照片，僅在裝置內分析。", a);
  let preview = el("img", "", a);
  preview.hidden = true;
  let pending = null,
    analysis = "",
    revision = 0;
  el(
    "p",
    "選用 CLIP 本機 AI · 首次從 Hugging Face 與 jsDelivr 下載約 100 MB，建議使用 Wi-Fi。照片不會上傳。",
    a,
  );
  const report = el("p", "", a);
  report.className = "advice";
  const ai = btn(a, "AI 辨識品種與健康外觀", async () => {
    if (!pending) return;
    let id = revision;
    ai.disabled = true;
    report.textContent = "正在載入模型並比對照片…";
    try {
      const answer = await identify(preview);
      if (id === revision) report.textContent = analysis = answer;
    } catch (e) {
      console.error(e);
      if (id === revision)
        report.textContent =
          "模型無法啟動，請確認網路、儲存空間與記憶體。未產生 AI 結果。";
    } finally {
      ai.disabled = false;
    }
  });
  let store = btn(a, "儲存追蹤照片", () => {
    let x = plants.find((x) => x.id === p.value);
    if (!x || !pending) return;
    x.logs.unshift({
      date: new Date().toISOString(),
      action: "照片追蹤",
      note: analysis,
      photo: pending,
      m: "未檢查",
      h: "未檢查",
    });
    pending = null;
    save();
  });
  store.disabled = true;
  p.onchange = () => {
    revision++;
    analysis = report.textContent = "";
    pending = null;
    store.disabled = true;
    preview.hidden = true;
    file.value = "";
    output.textContent = "請選擇此植物的照片。";
  };
  file.onchange = async () => {
    let current = ++revision;
    analysis = report.textContent = "";
    pending = null;
    store.disabled = true;
    preview.hidden = true;
    try {
      let im = await createImageBitmap(file.files[0]);
      if (current !== revision) {
        im.close();
        return;
      }
      let full = document.createElement("canvas");
      let scale = Math.min(1, 1000 / Math.max(im.width, im.height));
      full.width = Math.max(1, Math.round(im.width * scale));
      full.height = Math.max(1, Math.round(im.height * scale));
      full.getContext("2d").drawImage(im, 0, 0, full.width, full.height);
      pending = full.toDataURL("image/jpeg", 0.85);
      preview.src = pending;
      preview.hidden = false;
      store.disabled = false;
      let c = document.createElement("canvas");
      c.width = 160;
      c.height = Math.max(1, Math.round((im.height * 160) / im.width));
      let ctx = c.getContext("2d");
      ctx.drawImage(im, 0, 0, c.width, c.height);
      im.close();
      let d = ctx.getImageData(0, 0, c.width, c.height).data,
        g = 0,
        b = 0;
      for (let i = 0; i < d.length; i += 4) {
        let [r, v, z] = [d[i], d[i + 1], d[i + 2]];
        if (v > r * 1.12 && v > z * 1.12) g++;
        if (r > v * 1.15 && v > z * 1.15) b++;
      }
      output.textContent =
        "整張照片綠色像素約 " +
        Math.round((g / (d.length / 4)) * 100) +
        "%，棕橙色約 " +
        Math.round((b / (d.length / 4)) * 100) +
        "%。背景、光線與盆器會影響結果，不能視為葉片健康比例或病害診斷。";
    } catch {
      output.textContent = "照片無法讀取。";
    }
  };
}

function render() {
  $("today").textContent = new Date().toLocaleDateString("zh-TW", {
    dateStyle: "full",
  });
  let root = $("main");
  root.replaceChildren();
  $("title").textContent = page === "今日" ? "今日的植物日常" : page;
  $("more").hidden = page !== "設定";
  $("weather").hidden = page !== "今日";
  let nav = el("nav", "", root);
  nav.className = "actions";
  for (let v of ["今日", "植物", "診斷", "百科", "設定"]) {
    let b = btn(nav, v, () => navigate(v));
    if (page === v) b.className = "primary";
  }
  if (!["今日", "植物"].includes(page)) {
    panel(root);
    return;
  }
  let p = plants.find((x) => x.id === selected);
  if (!p) {
    if (page === "今日") {
      let hero = el("article", "", root);
      hero.className = "hero";
      el("small", "今日養護重點", hero);
      let count = plants.filter(check).length;
      let now = new Date();
      let clock =
        String(now.getHours()).padStart(2, "0") +
        ":" +
        String(now.getMinutes()).padStart(2, "0");
      if (
        clock >= (localStorage.getItem("careTime") || "08:00") &&
        count < plants.length
      )
        el(
          "p",
          "養護提醒：還有 " + (plants.length - count) + " 盆尚未檢查。",
          hero,
        );
      el(
        "h2",
        count === plants.length ? "今日檢查已完成" : "先檢查根區，再決定澆水",
        hero,
      );
      el("p", count + "/" + plants.length + " 盆已檢查", hero);
      let progress = el("progress", "", hero);
      progress.max = plants.length;
      progress.value = count;
      let tasks = el("article", "", root);
      el("h3", "今日待辦", tasks);
      for (let x of plants) {
        let c = check(x);
        btn(tasks, (c ? "✓ " : "○ ") + x.name + "：檢查土壤及健康", () => {
          selected = x.id;
          render();
          scrollTo(0, 0);
        });
        for (let task of followup(x))
          btn(tasks, x.name + "：" + task, () => {
            selected = x.id;
            render();
            scrollTo(0, 0);
          });
        plan(tasks, x);
      }
      return;
    }
    el("h2", "我的植物", root);
    for (let x of plants) {
      let a = el("article", "", root),
        head = el("div", "", a);
      head.className = "planthead";
      let photo = x.cover || sorted(x).find((l) => l.photo)?.photo;
      let demo =
        x.name === "童話樹"
          ? "IMG_7197-Sophora_prostrata.JPG"
          : x.name === "石化檜"
            ? "Chamaecyparis_obtusa_Nana_Gracilis_10zz.jpg"
            : null;
      if (photo && /^data:image\//.test(photo)) {
        let im = el("img", "", head);
        im.src = photo;
      } else if (demo) {
        let im = el("img", "", head);
        im.src = x.name === "童話樹" ? "sophora.jpg" : "hinoki.jpg";
        im.alt = x.name + "示意照片";
        im.onerror = () => {
          im.replaceWith(
            Object.assign(document.createElement("div"), {
              className: "planticon",
              textContent: "🌿",
            }),
          );
        };
      } else el("div", "🌿", head).className = "planticon";
      let picker = el("input", "", head);
      picker.type = "file";
      picker.accept = "image/*";
      picker.hidden = true;
      picker.onchange = async () => {
        let f = picker.files[0];
        if (!f) return;
        try {
          let im = await createImageBitmap(f);
          let c = document.createElement("canvas");
          let scale = Math.min(1, 900 / Math.max(im.width, im.height));
          c.width = Math.round(im.width * scale);
          c.height = Math.round(im.height * scale);
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
          x.cover = c.toDataURL("image/jpeg", 0.85);
          im.close();
          save();
        } catch {
          alert("無法讀取照片，請試另一張");
        }
      };
      let cover = head.firstElementChild;
      cover.style.cursor = "pointer";
      cover.onclick = () => picker.click();
      cover.setAttribute("aria-label", "設定植物照片");
      let info = el("div", "", head);
      el("h3", x.name, info);
      last(x, info);
      if (!photo && demo) el("small", "品種示意照片", info);
      btn(info, photo ? "更換照片" : "加入植物照片", () =>
        picker.click(),
      ).style.cssText =
        "font-size:12px;padding:4px 8px;min-height:28px;margin:0";
      let c = check(x),
        w = watered(x)[0];
      el(
        "p",
        w &&
          day(w.date) === today() &&
          (!c || new Date(w.date) >= new Date(c.date))
          ? "今日已澆水，先觀察排水，不重複澆水。"
          : tip(x, c?.m || "未檢查", c?.h),
        a,
      ).className = "advice";
      let actions = el("div", "", a);
      actions.className = "actions";
      btn(actions, "養護檢查", () => {
        selected = x.id;
        render();
        scrollTo(0, 0);
      }).className = "primary";
      btn(actions, "紀錄澆水", () => water(x));
    }
    btn(root, "＋ 新增植物", () => {
      let name = prompt("植物名稱");
      if (name?.trim()) {
        plants.push({
          id: crypto.randomUUID(),
          name: name.trim(),
          logs: [],
          seeded: true,
        });
        save();
      }
    });
    return;
  }
  btn(root, "‹ " + page, () => navigate(page));
  el("h2", p.name, root);
  last(p, root);
  plan(root, p);
  const pref = el("details", "", root);
  el("summary", "調整養護策略", pref);
  const indoor = el("input", "", pref);
  indoor.type = "checkbox";
  indoor.checked = !!p.indoor;
  pref.append(" 室內（不套用戶外預報）");
  el("label", "個別養護備註", pref);
  const note = el("input", "", pref);
  note.value = p.plan || "";
  btn(pref, "儲存策略", () => {
    p.indoor = indoor.checked;
    p.plan = note.value.trim();
    save();
  });
  let a = el("article", "", root);
  el("h3", "今日養護", a);
  let m = "未檢查",
    h = "未檢查";
  let msg = el("p", tip(p, m, h), a);
  msg.className = "advice";
  function choices(title, values, cb) {
    el("label", title, a);
    let group = el("div", "", a);
    group.className = "choices";
    for (let v of values) {
      let b = btn(group, v, () => {
        for (let x of group.children) x.classList.remove("primary");
        b.classList.add("primary");
        cb(v);
        msg.textContent = tip(p, m, h);
        done.disabled = m === "未檢查" || h === "未檢查";
      });
    }
  }
  choices(
    "01 / 土壤內部濕度",
    ["濕潤", "微濕", "近乾", "乾燥"],
    (v) => (m = v),
  );
  choices("02 / 與上次相比", ["改善", "持平", "惡化"], (v) => (h = v));
  el("label", "03 / 照片（選填）", a);
  let file = el("input", "", a);
  file.type = "file";
  file.accept = "image/*";
  let done = btn(a, "完成今日檢查", async () => {
    done.disabled = true;
    try {
      let photo = null;
      if (file.files[0]) {
        if (file.files[0].size > 12000000) throw Error("照片過大");
        const im = await createImageBitmap(file.files[0]);
        const canvas = document.createElement("canvas"),
          scale = Math.min(1, 1280 / Math.max(im.width, im.height));
        canvas.width = Math.max(1, Math.round(im.width * scale));
        canvas.height = Math.max(1, Math.round(im.height * scale));
        canvas
          .getContext("2d")
          .drawImage(im, 0, 0, canvas.width, canvas.height);
        im.close();
        photo = canvas.toDataURL("image/jpeg", 0.86);
      }
      p.logs.unshift({
        date: new Date().toISOString(),
        m,
        h,
        action: "觀察",
        photo,
      });
      selected = null;
      save();
    } catch (e) {
      alert(e.message || "照片讀取失敗");
      done.disabled = false;
    }
  });
  done.className = "primary";
  done.disabled = true;
  btn(a, "紀錄澆水", () => water(p));
  let care = el("article", "", root);
  el("h3", "個別養護評估", care);
  for (let [kind, questions] of Object.entries({
    病蟲害: ["葉背有蟲體或細網", "有黏液或黑斑", "症狀持續擴大"],
    換盆: [
      "根系大量盤繞或頂起植株",
      "排水異常或介質板結",
      "根部異味或疑似腐爛",
    ],
    施肥: [
      "目前有新芽或穩定生長",
      "近期沒有萎凋或褐化擴大",
      "介質濕度及排水正常",
    ],
    修剪: ["有確認枯死的枝條", "有病蟲害受損部位", "只是希望調整造型"],
  })) {
    let d = el("details", "", care);
    el("summary", kind + "評估", d);
    let inputs = [];
    for (let q of questions) {
      let l = el("label", "", d);
      let i = el("input", "", l);
      i.type = "checkbox";
      l.append(document.createTextNode(" " + q));
      inputs.push(i);
    }
    let out = el("p", "勾選符合的實際狀況。", d);
    btn(d, "評估並紀錄", () => {
      let v = inputs.map((i) => i.checked);
      let advice =
        kind === "病蟲害"
          ? v.some(Boolean)
            ? "隔離觀察並拍攝葉背，確認病因後再處理。" +
              (v[2] ? "請尋求專業協助。" : "")
            : "持續巡查，避免預防性用藥。"
          : kind === "換盆"
            ? v[2]
              ? "疑似腐根，先確認根系及排水，必要時尋求專業處理。"
              : v[0] || v[1]
                ? "有換盆評估需求，先確認根系及介質，健康穩定時再安排。"
                : "目前沒有明確換盆指標。"
            : kind === "施肥"
              ? v.every(Boolean)
                ? "可依品種及季節評估低量施肥，非必須。"
                : "暫緩施肥。"
              : v[0] || v[1]
                ? "先確認受損部位，避免大幅修剪。"
                : "暫不需要修剪。";
      out.textContent = advice;
      p.logs.unshift({
        date: new Date().toISOString(),
        action: kind + "評估",
        note: questions.filter((_, i) => v[i]).join("、") + " " + advice,
        m: "未檢查",
        h: "未檢查",
      });
      save();
    });
    btn(d, "紀錄已完成" + kind, () => {
      if (confirm("確認已實際完成？")) {
        p.logs.unshift({
          date: new Date().toISOString(),
          action: "已" + (kind === "病蟲害" ? "處理" : "") + kind,
        });
        save();
      }
    });
  }
  let stats = el("article", "", root);
  el("h3", "養護趨勢", stats);
  let w = watered(p),
    recent = sorted(p).filter(
      (l) => Date.now() - new Date(l.date).getTime() < 7 * 86400000,
    );
  el(
    "p",
    "近七天澆水 " +
      recent.filter((l) => l.action === "已澆水").length +
      " 次 · 健康惡化 " +
      recent.filter((l) => l.h === "惡化").length +
      " 筆",
    stats,
  );
  let unique = [...new Set(w.map((l) => day(l.date)))];
  el(
    "p",
    unique.length > 1
      ? "平均澆水間隔 " +
          (
            (Date.parse(unique[0]) - Date.parse(unique.at(-1))) /
            86400000 /
            (unique.length - 1)
          ).toFixed(1) +
          " 天（僅供參考）"
      : "平均間隔：資料不足",
    stats,
  );
  let d = el("input", "", stats);
  d.type = "date";
  d.max = today();
  d.value = today();
  btn(stats, "補登澆水", () => {
    if (!d.value || d.value > today()) return;
    if (confirm("補登 " + d.value + " 澆水？")) {
      p.logs.push({
        date: d.value + "T12:00:00",
        dateOnly: true,
        m: "未檢查",
        h: "未檢查",
        action: "已澆水",
      });
      save();
    }
  });
  let gallery = el("article", "", root);
  el("h3", "照片健康追蹤", gallery);
  let photos = sorted(p).filter(
    (l) => l.photo && /^data:image\//.test(l.photo),
  );
  if (photos.length < 2)
    el("p", "至少需要兩張不同時間的追蹤照片才能比較。", gallery);
  else {
    let picks = el("div", "", gallery);
    picks.className = "choices";
    let views = [];
    for (let i = 0; i < 2; i++) {
      let col = el("div", "", picks);
      el("label", i === 0 ? "較早照片" : "近期照片", col);
      let sel = el("select", "", col);
      sel.style.maxWidth = "100%";
      photos.forEach((l, j) => {
        let o = el("option", new Date(l.date).toLocaleString("zh-TW"), sel);
        o.value = String(j);
      });
      sel.value = String(i === 0 ? photos.length - 1 : 0);
      let img = el("img", "", col);
      img.src = photos[Number(sel.value)].photo;
      sel.onchange = () => {
        img.src = photos[Number(sel.value)].photo;
      };
      views.push(sel);
    }
    el(
      "p",
      "建議以相同角度及光線拍攝。請觀察褐化範圍、新芽及掉葉變化；目前不會自動判定病害。",
      gallery,
    );
    for (let h of ["改善", "持平", "惡化"])
      btn(gallery, h, () => {
        if (
          views[0].value === views[1].value ||
          Number(views[0].value) < Number(views[1].value)
        ) {
          alert("請選擇較早及較新的不同照片");
          return;
        }
        p.logs.unshift({
          date: new Date().toISOString(),
          action: "照片比對",
          h,
          m: "未檢查",
          comparison: [
            photos[Number(views[0].value)].date,
            photos[Number(views[1].value)].date,
          ],
        });
        save();
      });
  }
  el("h3", "歷史紀錄", root);
  for (let l of sorted(p)) {
    let c = el("article", "", root);
    el(
      "small",
      l.dateOnly ? day(l.date) : new Date(l.date).toLocaleString("zh-TW"),
      c,
    );
    el(
      "p",
      [l.action, l.m, l.h].filter((v) => v && v !== "未檢查").join(" · "),
      c,
    );
    if (l.dateOnly && l.date === "2026-12-12T12:00:00+08:00")
      el("small", "舊版可能自動加入此筆，請核對。", c);
    if (l.note) el("p", l.note, c);
    if (l.photo && /^data:image\//.test(l.photo)) {
      let im = el("img", "", c);
      im.src = l.photo;
    }
    btn(c, "刪除錯誤紀錄", () => {
      if (confirm("確定刪除這筆紀錄？")) {
        p.logs = p.logs.filter((x) => x !== l);
        save();
      }
    });
  }
}
$("backup").onclick = () => {
  let u = URL.createObjectURL(
    new Blob([JSON.stringify(plants)], { type: "application/json" }),
  );
  let a = document.createElement("a");
  a.href = u;
  a.download = "plantcare-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
};
$("restore").onchange = async (e) => {
  try {
    let p = JSON.parse(await e.target.files[0].text());
    if (!valid(p)) throw Error();
    e.target.value = "";
    if (confirm("以備份取代目前資料？")) {
      plants = p;
      selected = null;
      save();
    }
  } catch {
    alert("備份格式不正確");
  }
};
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("sw.js").catch(() => {});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && db) {
    forecast();
    if (!selected && page === "今日") render();
  }
});
