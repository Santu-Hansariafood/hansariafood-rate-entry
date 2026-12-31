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

const jobIds = [
  "6b35f4e1393dd79c0f002d9a", // otp -> 7008148516
  "6b35f4de393dd79c0f002d96", // rate -> 7008148516
  "6b35f4a3393dd79c0f002d88", // otp -> 7029481930
];

const paths = [
  (id) => `/api/v1/messages/bulk/${id}`,
  (id) => `/api/v1/messages/${id}`,
  (id) => `/api/v1/jobs/${id}`,
];

for (const id of jobIds) {
  for (const p of paths) {
    const url = `https://hfconnect.in${p(id)}`;
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(12000),
      });
      const text = await res.text();
      const short = text.length > 300 ? text.slice(0, 300) + "..." : text;
      console.log(`GET ${p(id)} -> HTTP ${res.status} ${res.status === 404 ? "(not found)" : short}`);
      if (res.ok) break;
    } catch (e) {
      console.log(`GET ${p(id)} -> ERROR ${e.message}`);
    }
  }
  console.log("");
}

// Also try listing recent messages
for (const p of [
  "/api/v1/messages",
  "/api/v1/me",
  "/api/v1/status",
  "/api/v1/chat-accounts",
  "/api/v1/devices",
  "/api/v1/workspaces",
]) {
  try {
    const res = await fetch(`https://hfconnect.in${p}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(12000),
    });
    const text = await res.text();
    console.log(`GET ${p} -> HTTP ${res.status} ${res.status === 404 ? "(not found)" : text.slice(0, 200)}`);
  } catch (e) {
    console.log(`GET ${p} -> ERROR ${e.message}`);
  }
}
