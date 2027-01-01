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

// Usage: node scripts/check-job-status.mjs [jobId ...]
const jobIds = process.argv.slice(2);

if (jobIds.length === 0) {
  console.log("Usage: node scripts/check-job-status.mjs <jobId> [jobId ...]");
  process.exit(0);
}

for (const id of jobIds) {
  try {
    const res = await fetch(`https://hfconnect.in/api/v1/messages/bulk/${id}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(12000),
    });
    const text = await res.text();
    console.log(`${id} -> HTTP ${res.status} ${text}`);
  } catch (e) {
    console.log(`${id} -> ERROR ${e.message}`);
  }
}
