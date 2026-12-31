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
const fromPhoneNumber = env.HANSARIA_FROM_PHONE_NUMBER;
const endpoint =
  env.HANSARIA_BULK_ENDPOINT || "https://hfconnect.in/api/v1/messages/bulk";

const mode = process.argv[2] || "otp";
const recipient = process.argv[3] || "7029481930";

const otp = String(Math.floor(100000 + Math.random() * 900000));

const presets = {
  otp: {
    templateId: env.HANSARIA_OTP_TEMPLATE_ID,
    variables: { otp },
  },
  rate: {
    templateId: env.HANSARIA_TEMPLATE_ID,
    variables: {
      commodity: "Chana",
      company: "Hansaria Food",
      location: "Indore",
      rate: "5200",
      quantity: "100",
      updated: "31/12/2026",
    },
  },
  sauda: {
    templateId: env.HANSARIA_SAUDA_TEMPLATE_ID,
    variables: {
      company: "Hansaria Food",
      date: "31/12/2026",
      time: "12:00",
      saudaDetails: "Test sauda - Chana 100 tons @ 5200",
    },
  },
};

const preset = presets[mode];
if (!preset) {
  console.error(`Unknown mode "${mode}". Use otp | rate | sauda.`);
  process.exit(1);
}

const { templateId, variables } = preset;

if (!apiKey || !adminId || !fromPhoneNumber || !templateId) {
  console.error("Missing config", {
    apiKey: !!apiKey,
    adminId,
    fromPhoneNumber,
    templateId,
  });
  process.exit(1);
}

const body = {
  adminId,
  fromPhoneNumber,
  templateId,
  recipients: [{ toUserId: recipient, language: "en", variables }],
};

console.log("POST", endpoint);
console.log("mode:", mode, "templateId:", templateId, "to:", recipient);
console.log("variables:", JSON.stringify(variables));

const res = await fetch(endpoint, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(15000),
});

const text = await res.text();
console.log("HTTP", res.status);
console.log(text);
