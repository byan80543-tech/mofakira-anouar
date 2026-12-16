import { createHash } from "node:crypto";

const assets = [
  {
    id: "onnx-runtime-web-js-1.31.1",
    url: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.wasm.min.js"
  },
  {
    id: "onnx-runtime-web-wasm-1.31.1",
    url: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm"
  },
  {
    id: "ichkil-config-v0.3.0",
    url: "https://huggingface.co/ichkil/ichkil/resolve/v0.3.0/config.json"
  }
];

for (const asset of assets) {
  const response = await fetch(asset.url, {
    redirect: "follow",
    headers: { "User-Agent": "AnwarNotebook-AssetIntegrityAudit/1.0" },
    signal: AbortSignal.timeout(90_000)
  });
  if (!response.ok) {
    throw new Error(asset.id + " download failed with HTTP " + response.status);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  console.log(JSON.stringify({
    id: asset.id,
    url: asset.url,
    bytes: bytes.byteLength,
    sha256
  }));
}
