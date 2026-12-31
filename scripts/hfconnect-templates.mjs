import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../.env.local");

const env = {};
fs.readFileSync(envPath, "utf8")
  .split("\n")
  .forEach((line) => {
    const idx = line.indexOf("=");
    if (idx > 0) env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  });

const apiKey = env.HFCONNECT_API_KEY || env.HANSARIA_API_KEY;
const base =
  (env.HANSARIA_BULK_ENDPOINT || "https://hfconnect.in/api/v1/messages/bulk")
    .replace(/\/messages\/bulk.*$/, "");

const res = await fetch(`${base}/templates`, {
  headers: { Authorization: `Bearer ${apiKey}` },
  signal: AbortSignal.timeout(15000),
});

const text = await res.text();
console.log("HTTP", res.status);
try {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data.templates || data.data || [];
  for (const t of list) {
    console.log(JSON.stringify(t));
  }
  if (list.length === 0) console.log(text);
} catch {
  console.log(text);
}
