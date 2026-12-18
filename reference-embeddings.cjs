const ort = require("onnxruntime-node"),
  fs = require("fs"),
  sharp = require("sharp");
(async () => {
  const session = await ort.InferenceSession.create(
    "/tmp/clip/onnx/vision_model_quantized.onnx",
  );
  let rows = [];
  for (const file of ["sophora.jpg", "hinoki.jpg"]) {
    const data = await sharp(file)
      .resize(224, 224)
      .ensureAlpha()
      .raw()
      .toBuffer();
    const n = 224 * 224,
      pixels = new Float32Array(n * 3);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 3; j++)
        pixels[j * n + i] =
          (data[i * 4 + j] / 255 - [0.48145466, 0.4578275, 0.40821073][j]) /
          [0.26862954, 0.26130258, 0.27577711][j];
    const result = await session.run({
      pixel_values: new ort.Tensor("float32", pixels, [1, 3, 224, 224]),
    });
    const v = Array.from(result.image_embeds.data),
      norm = Math.hypot(...v);
    rows.push(v.map((x) => Math.round((x * 10000) / norm)));
  }
  fs.writeFileSync("references.json", JSON.stringify(rows));
})();
