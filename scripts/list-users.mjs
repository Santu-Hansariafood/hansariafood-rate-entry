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

const mongoose = (await import("mongoose")).default;
await mongoose.connect(env.MONGODB_URI);
const User = (await import("../src/models/User.js")).default;

const users = await User.find({}).select("name mobile email -_id").lean();
console.log(`Total users: ${users.length}\n`);

const rows = users
  .map((u) => ({ name: u.name || "(no name)", mobile: u.mobile != null ? String(u.mobile) : "", email: u.email || "" }))
  .sort((a, b) => a.mobile.localeCompare(b.mobile));

for (const r of rows) {
  console.log(`${r.mobile}\t${r.name}\t${r.email}`);
}

await mongoose.disconnect();
