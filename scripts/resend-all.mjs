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
const adminId = env.HANSARIA_ADMIN_ID;
const phone = env.HANSARIA_FROM_PHONE_NUMBER;
const templateId = env.HANSARIA_TEMPLATE_ID;

const BASE = "https://hfconnect.in/api/v1/messages/bulk";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1) Have the previously stuck jobs started dispatching?
const oldJobs = ["6b35ff7f393dd79c0f003050", "6b35ffa4393dd79c0f003070"];
console.log("=== Previously stuck jobs ===");
for (const id of oldJobs) {
  const res = await fetch(`${BASE}/${id}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(12000),
  });
  console.log(`${id} -> ${await res.text()}`);
}

// 2) Load users
const mongoose = (await import("mongoose")).default;
await mongoose.connect(env.MONGODB_URI);
const User = (await import("../src/models/User.js")).default;
const users = await User.find({}).select("name mobile -_id").lean();
await mongoose.disconnect();

users.sort((a, b) => String(a.mobile).localeCompare(String(b.mobile)));
console.log(`\n=== Resending to ${users.length} users ===\n`);

const results = [];
for (const u of users) {
  const mobile = String(u.mobile).trim();
  try {
    const res = await fetch(BASE, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        adminId,
        fromPhoneNumber: phone,
        templateId,
        recipients: [
          {
            toUserId: mobile,
            language: "en",
            variables: {
              commodity: "TEST",
              company: "TEST",
              location: "TEST",
              rate: "1",
              quantity: "1",
              updated: new Date().toISOString(),
            },
          },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    let jobId = null;
    try {
      const j = JSON.parse(text);
      jobId = j.jobId || j.jobs?.[0]?.jobId || null;
    } catch {}
    results.push({ name: u.name, mobile, status: res.status, jobId, error: res.ok ? "" : text.slice(0, 140) });
  } catch (e) {
    results.push({ name: u.name, mobile, status: "ERR", jobId: null, error: e.message });
  }
  await sleep(400);
}

// 3) Poll job statuses briefly
await sleep(10000);
console.log("=== Job status after 10s ===");
for (const r of results) {
  if (r.jobId) {
    try {
      const s = await fetch(`${BASE}/${r.jobId}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(12000),
      });
      const st = await s.text();
      const status = (st.match(/"status":"([^"]+)"/g) || []).join(" ");
      const sent = (st.match(/"sent":(\d+)/) || [])[1];
      console.log(`${r.mobile}\t${r.name}\tHTTP ${r.status}\tjob ${r.jobId}\t${status}\tsent=${sent}`);
    } catch (e) {
      console.log(`${r.mobile}\t${r.name}\tstatus ERROR ${e.message}`);
    }
    await sleep(300);
  } else {
    console.log(`${r.mobile}\t${r.name}\tHTTP ${r.status}\t-> ${r.error}`);
  }
}
