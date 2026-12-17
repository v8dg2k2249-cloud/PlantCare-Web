// Fetch only public, immutable-by-digest assets. Never send an image.
async function asset(url, hash) {
  const cache = await caches.open("plantcare-clip-v1");
  let r = await cache.match(url);
  const cached = !!r;
  if (!r)
    r = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  if (!r.ok) throw Error("下載失敗");
  const bytes = await r.arrayBuffer();
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== hash) {
    await cache.delete(url);
    throw Error("檔案驗證失敗");
  }
  if (!cached) await cache.put(url, new Response(bytes)).catch(() => {});
  return new Uint8Array(bytes);
}
let engine;
async function loadModel() {
  const base = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
  const src = await asset(
    base + "ort.wasm.bundle.min.mjs",
    "e53392ea5f0e654acf1866c16564b340661ed5d238f692c3c2bd40b940f924a2",
  );
  const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
  const ort = await import(url);
  URL.revokeObjectURL(url);
  const glue = await asset(
    base + "ort-wasm-simd-threaded.mjs",
    "30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8",
  );
  ort.env.wasm.wasmPaths = {
    mjs: URL.createObjectURL(new Blob([glue], { type: "text/javascript" })),
  };
  ort.env.wasm.numThreads = 1;
  const binary = await asset(
    base + "ort-wasm-simd-threaded.wasm",
    "71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4",
  );
  ort.env.wasm.wasmPaths.wasm = URL.createObjectURL(
    new Blob([binary], { type: "application/wasm" }),
  );
  ort.env.wasm.initTimeout = 20000;
  const bytes = await asset(
    "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model_quantized.onnx",
    "583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299",
  );
  const model = await ort.InferenceSession.create(bytes, {
    executionProviders: ["wasm"],
  });
  return { ort, model, vectors: await (await fetch("./vectors.json")).json() };
}
async function identify(img) {
  engine ??= loadModel().catch((e) => {
    engine = null;
    throw e;
  });
  const { ort, model, vectors } = await engine;
  await img.decode();
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  canvas.width = canvas.height = 224;
  const w = img.naturalWidth,
    h = img.naturalHeight,
    s = Math.min(w, h);
  ctx.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 224, 224);
  const data = ctx.getImageData(0, 0, 224, 224).data,
    n = 224 * 224,
    pixels = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 3; j++)
      pixels[j * n + i] =
        (data[i * 4 + j] / 255 - [0.48145466, 0.4578275, 0.40821073][j]) /
        [0.26862954, 0.26130258, 0.27577711][j];
  const result = await model.run({
    pixel_values: new ort.Tensor("float32", pixels, [1, 3, 224, 224]),
  });
  const v = result.image_embeds.data;
  const labels = [
    "童話樹",
    "石化檜類",
    "龜背芋",
    "黃金葛",
    "虎尾蘭",
    "擬石蓮花屬",
    "綠葉外觀",
    "乾枯褐化",
    "黃葉",
    "蟲害跡象",
    "葉斑",
  ];
  const rank = (vectors) =>
    vectors.map((row, i) => ({
      name: labels[i],
      score:
        row.reduce((a, x, k) => a + x * v[k], 0) / 10000 / Math.hypot(...v),
    }));
  const scores = rank(vectors);
  const refs = rank(await (await fetch("./references.json")).json());
  function top(rows) {
    rows.sort((a, b) => b.score - a.score);
    if (rows[0].score - rows[1].score < 0.025) return "差距小，無法判定";

    return rows
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .map((x) => x.name + " " + x.score.toFixed(3))
      .join("、");
  }
  return (
    "與兩張參考照比對｜" +
    top(refs) +
    "\n品種候選｜" +
    top(scores.slice(0, 6)) +
    "\n外觀候選｜" +
    top(scores.slice(6)) +
    "\n數值為餘弦相似度，非機率。僅比較六類植物與五種外觀，範圍外也會列出結果。請搭配葉背與根區檢查，無法確診。"
  );
}
