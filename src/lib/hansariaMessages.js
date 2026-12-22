import User from "@/models/User";
import mongoose from "mongoose";

const MESSAGE_ENDPOINT = "/api/v1/messages/send";

const getConfiguration = (templateIdEnv) => {
  const names = [
    "HANSARIA_API_BASE_URL",
    "HANSARIA_API_KEY",
    "HANSARIA_ADMIN_ID",
    templateIdEnv,
  ];
  const config = Object.fromEntries(
    names.map((name) => [name, process.env[name]?.trim()])
  );
  const missing = names.filter((name) => !config[name]);

  if (missing.length > 0) {
    throw new Error(`Missing message API configuration: ${missing.join(", ")}`);
  }

  let baseUrl;
  try {
    baseUrl = new URL(config.HANSARIA_API_BASE_URL);
  } catch {
    throw new Error("HANSARIA_API_BASE_URL must be a valid HTTPS URL");
  }

  if (baseUrl.protocol !== "https:") {
    throw new Error("HANSARIA_API_BASE_URL must use HTTPS");
  }

  if (!mongoose.isValidObjectId(config.HANSARIA_ADMIN_ID)) {
    throw new Error("HANSARIA_ADMIN_ID must be a valid sender user ID");
  }

  return {
    baseUrl: baseUrl.toString().replace(/\/$/, ""),
    apiKey: config.HANSARIA_API_KEY,
    senderUserId: config.HANSARIA_ADMIN_ID,
    templateId: config[templateIdEnv],
  };
};

const sendTemplateMessages = async (
  recipients,
  templateIdEnv,
  variables,
  includeName = true
) => {
  if (recipients.length === 0) return { sent: 0 };

  const config = getConfiguration(templateIdEnv);
  let sent = 0;

  for (const recipient of recipients) {
    const response = await fetch(`${config.baseUrl}${MESSAGE_ENDPOINT}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        adminId: config.senderUserId,
        templateId: config.templateId,
        language: recipient.language || "en",
        toUserId: recipient.toUserId,
        variables: includeName
          ? { ...variables, name: recipient.name }
          : variables,
      }),
      signal: AbortSignal.timeout(15000),
    });

    let result;
    try {
      result = await response.json();
    } catch (error) {
      if (response.ok) {
        throw new Error("Message API returned an invalid JSON response", {
          cause: error,
        });
      }
    }

    if (!response.ok) {
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After") || "1";
        throw new Error(
          result?.error ||
            `Message API rate limit reached; retry after ${retryAfter} seconds`
        );
      }
      throw new Error(
        result?.error || `Message API request failed with HTTP ${response.status}`
      );
    }

    sent += 1;
  }

  return { sent };
};

export const sendTemplateToUser = async (user, templateIdEnv, variables) => {
  if (!user?.toUserId?.trim()) {
    return { sent: 0, skipped: 1 };
  }

  const result = await sendTemplateMessages(
    [
      {
        toUserId: user.toUserId.trim(),
        name: user.name || "",
        language: user.language || undefined,
      },
    ],
    templateIdEnv,
    variables
  );

  return { ...result, skipped: 0 };
};

export const sendTemplateToConfiguredUser = async (
  templateIdEnv,
  recipientIdEnv,
  variables
) => {
  const toUserId = process.env[recipientIdEnv]?.trim();
  if (!toUserId) {
    throw new Error(`Missing message API configuration: ${recipientIdEnv}`);
  }

  return sendTemplateMessages(
    [{ toUserId, name: "", language: "en" }],
    templateIdEnv,
    variables
  );
};

export const sendTemplateToRegisteredUsers = async (
  templateIdEnv,
  variables,
  { includeName = true } = {}
) => {
  const users = await User.find({})
    .select("name toUserId language -_id")
    .lean();
  const recipients = users
    .filter((user) => typeof user.toUserId === "string" && user.toUserId.trim())
    .map((user) => ({
      toUserId: user.toUserId.trim(),
      name: user.name || "",
      language: user.language || undefined,
    }));

  if (recipients.length === 0) {
    return { sent: 0, skipped: users.length };
  }

  const result = await sendTemplateMessages(
    recipients,
    templateIdEnv,
    variables,
    includeName
  );
  return { ...result, skipped: users.length - recipients.length };
};

const normalizeRecipientMobile = (value) => {
  const mobile = String(value ?? "").replace(/\D/g, "");
  if (/^91[6-9]\d{9}$/.test(mobile)) return mobile;
  if (/^[6-9]\d{9}$/.test(mobile)) return `91${mobile}`;
  return "";
};

const getRegisteredMobileRecipients = async () => {
  const users = await User.find({
    mobile: { $exists: true, $ne: null },
  })
    .select("mobile -_id")
    .lean();

  const recipients = [
    ...new Set(
      users
        .map((user) => normalizeRecipientMobile(user.mobile))
        .filter(Boolean),
    ),
  ];

  return { recipients, skipped: users.length - recipients.length };
};

const SMS_ENDPOINT = "https://hfconnect.in/api/v1/messages/send";
const CONNECTION_TEST_ENDPOINT =
  "https://hfconnect.in/api/v1/connection/test";
const SMS_BATCH_SIZE = 10;

const getSmsConfiguration = () => {
  const apiKey = process.env.HANSARIA_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing message API configuration: HANSARIA_API_KEY");
  }

  return {
    apiKey,
    senderUserId: process.env.HANSARIA_SENDER_USER_ID?.trim(),
  };
};

export const testHansariaConnection = async () => {
  const config = getSmsConfiguration();
  const response = await fetch(CONNECTION_TEST_ENDPOINT, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
    },
    signal: AbortSignal.timeout(15000),
  });

  let result;
  try {
    result = await response.json();
  } catch {
    if (response.ok) return;
  }

  if (!response.ok) {
    throw new Error(
      result?.error ||
        `HansariaConnect connection test failed with HTTP ${response.status}`,
    );
  }
};

export const sendHansariaMessage = async ({ recipientMobile, text }) => {
  const toUserId = normalizeRecipientMobile(recipientMobile);
  if (!toUserId) throw new Error("A valid registered mobile number is required");
  const message = String(text ?? "").trim();
  if (!message) throw new Error("Message text is required");
  const config = getSmsConfiguration();

  const response = await fetch(SMS_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      toUserId,
      text: message,
      ...(config.senderUserId ? { fromUserId: config.senderUserId } : {}),
    }),
    signal: AbortSignal.timeout(15000),
  });

  let result;
  try {
    result = await response.json();
  } catch (error) {
    if (response.ok) {
      throw new Error("Message API returned an invalid JSON response", {
        cause: error,
      });
    }
  }

  if (!response.ok) {
    throw new Error(
      result?.error || `Message API request failed with HTTP ${response.status}`,
    );
  }

  return result?.message;
};

const sendSmsToRecipients = async (recipients, text, skipped = 0) => {
  const message = String(text ?? "").trim();
  if (!message) throw new Error("Message text is required");
  if (recipients.length === 0) return { sent: 0, skipped };

  let sent = 0;
  const failures = [];

  for (let offset = 0; offset < recipients.length; offset += SMS_BATCH_SIZE) {
    const batch = recipients.slice(offset, offset + SMS_BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (recipientMobile) => {
        try {
          await sendHansariaMessage({ recipientMobile, text: message });
          return { error: null };
        } catch (error) {
          return { error };
        }
      }),
    );

    const batchFailures = results.filter((result) => result.error);
    const accepted = results.length - batchFailures.length;
    sent += accepted;
    failures.push(...batchFailures);
    console.info("Hansaria SMS API batch result:", {
      requested: batch.length,
      accepted,
      failed: batchFailures.length,
    });
  }

  if (failures.length > 0) {
    const firstError = failures[0].error;
    const wrappedError = new Error(
      `HansariaConnect delivery failed for ${failures.length} recipient(s); ${sent} message(s) were accepted. First error: ${firstError?.message || String(firstError)}`,
      { cause: firstError },
    );
    wrappedError.delivered = sent;
    wrappedError.failed = failures.length;
    wrappedError.skipped = skipped;
    throw wrappedError;
  }

  return { sent, skipped };
};

const sendSmsToRegisteredUsers = async (text) => {
  const { recipients, skipped } = await getRegisteredMobileRecipients();
  return sendSmsToRecipients(recipients, text, skipped);
};

const formatSmsValue = (value) => String(value ?? "").trim();

export const sendRateUpdateSms = (rate) => {
  const lines = [
    "Rate update",
    `Commodity: ${formatSmsValue(rate.commodity)}`,
    `Company: ${formatSmsValue(rate.group)}`,
    `Location: ${formatSmsValue(rate.origin)}`,
    `Rate: ${formatSmsValue(rate.rate)}`,
  ];
  if (formatSmsValue(rate.quantity)) {
    lines.push(`Quantity: ${formatSmsValue(rate.quantity)}`);
  }
  if (formatSmsValue(rate.endTime)) {
    lines.push(`Updated: ${formatSmsValue(rate.endTime)}`);
  }
  return sendSmsToRegisteredUsers(lines.join("\n"));
};

export const sendSaudaUpdateSms = ({
  company,
  date,
  time,
  saudaDetails,
}) =>
  sendSmsToRegisteredUsers(
    [
      `Sauda update: ${formatSmsValue(company)}`,
      `Date: ${formatSmsValue(date)}${time ? ` ${formatSmsValue(time)}` : ""}`,
      formatSmsValue(saudaDetails),
    ].join("\n"),
  );
