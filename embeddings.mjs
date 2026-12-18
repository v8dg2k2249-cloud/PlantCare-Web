import {
  AutoTokenizer,
  CLIPTextModelWithProjection,
} from "@huggingface/transformers";
let t = await AutoTokenizer.from_pretrained("/tmp/clip"),
  model = await CLIPTextModelWithProjection.from_pretrained("/tmp/clip", {
    dtype: "q8",
  });
let labels = [
  "Sophora prostrata little baby zigzag shrub with tiny leaves",
  "Chamaecyparis obtusa nana gracilis dwarf hinoki cypress conifer",
  "Monstera deliciosa",
  "golden pothos vine",
  "snake plant sansevieria",
  "succulent echeveria",
  "healthy green plant leaves",
  "plant with brown dried dead foliage",
  "plant with yellowing leaves",
  "plant leaves infested with insects",
  "plant with leaf spots",
];
let { text_embeds: e } = await model(
  t(
    labels.map((l) => "a photo of a " + l),
    { padding: true },
  ),
);
console.log(
  JSON.stringify(
    e
      .normalize(2, -1)
      .tolist()
      .map((row) => row.map((x) => Math.round(x * 10000))),
  ),
);
