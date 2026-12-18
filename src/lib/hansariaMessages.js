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

const getRegisteredMobileRecipients = async () => {
  const users = await User.find({
    mobile: { $exists: true, $ne: null },
  })
    .select("mobile -_id")
    .lean();

  return [
    ...new Set(
      users
        .map((user) => String(user.mobile ?? "").replace(/\D/g, ""))
        .map((mobile) => {
          if (/^91[6-9]\d{9}$/.test(mobile)) return mobile;
          if (/^[6-9]\d{9}$/.test(mobile)) return `91${mobile}`;
          return "";
        })
        .filter(Boolean)
    ),
  ];
};

const SMS_ENDPOINT = "https://hfconnect.in/api/v1/messages/send";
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

const sendSmsToRecipients = async (recipients, text) => {
  const message = String(text || "").trim();
  if (!message) throw new Error("SMS text is required");
  if (recipients.length === 0) return { sent: 0 };

  const config = getSmsConfiguration();
  let sent = 0;

  for (let offset = 0; offset < recipients.length; offset += SMS_BATCH_SIZE) {
    const batch = recipients.slice(offset, offset + SMS_BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (toUserId) => {
        try {
          const response = await fetch(SMS_ENDPOINT, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${config.apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              toUserId,
              text: message,
              ...(config.senderUserId
                ? { fromUserId: config.senderUserId }
                : {}),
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
              result?.error ||
                `SMS request failed with HTTP ${response.status}`,
            );
          }

          return { error: null };
        } catch (error) {
          return { error };
        }
      }),
    );

    const failures = results.filter((result) => result.error);
    const accepted = results.length - failures.length;
    sent += accepted;
    console.info("Hansaria SMS API batch result:", {
      requested: batch.length,
      accepted,
      failed: failures.length,
    });

    if (failures.length > 0) {
      const firstError = failures[0].error;
      const wrappedError = new Error(
        `Bulk SMS batch failed after ${sent} recipients; ${failures.length} in the current batch failed: ${firstError.message}`,
        { cause: firstError },
      );
      wrappedError.delivered = sent;
      throw wrappedError;
    }
  }

  return { sent };
};

const sendSmsToRegisteredEmployees = async (text) => {
  const recipients = await getRegisteredMobileRecipients();
  return sendSmsToRecipients(recipients, text);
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
  return sendSmsToRegisteredEmployees(lines.join("\n"));
};

export const sendSaudaUpdateSms = ({
  company,
  date,
  time,
  saudaDetails,
}) =>
  sendSmsToRegisteredEmployees(
    [
      `Sauda update: ${formatSmsValue(company)}`,
      `Date: ${formatSmsValue(date)}${time ? ` ${formatSmsValue(time)}` : ""}`,
      formatSmsValue(saudaDetails),
    ].join("\n"),
  );

const sendSaudaEntrySms = async (
  company,
  entries,
  { accepted = false, sellerMobile = "" } = {},
) => {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) return { sent: 0 };

  const recipients = await getRegisteredMobileRecipients();
  if (recipients.length === 0) return { sent: 0 };

  let sent = 0;
  for (const entry of list) {
    const lines = [
      accepted ? "Sauda bid accepted" : "New Sauda bid",
      `Company: ${formatSmsValue(company)}`,
      `Commodity: ${formatSmsValue(entry.commodity)}`,
      `Location: ${formatSmsValue(entry.unit)}`,
      `Quantity: ${formatSmsValue(entry.tons)}`,
      `Rate: ${formatSmsValue(entry.finalRate)}`,
      `Seller: ${formatSmsValue(entry.sellerCompany || entry.sellerName)}`,
      `Delivery: ${formatSmsValue(entry.deliveryDate)}`,
    ];
    if (accepted && sellerMobile) {
      lines.push(`Seller mobile: ${formatSmsValue(sellerMobile)}`);
    }
    if (accepted && entry.others) {
      lines.push(`Notes: ${formatSmsValue(entry.others)}`);
    }

    try {
      const result = await sendSmsToRecipients(recipients, lines.join("\n"));
      sent += result.sent;
    } catch (error) {
      error.delivered = (error.delivered || 0) + sent;
      throw error;
    }
  }

  return { sent };
};

export const sendSaudaBidSms = (company, entries) =>
  sendSaudaEntrySms(company, entries);

export const sendSaudaBidAcceptedSms = (company, entries, sellerMobile) =>
  sendSaudaEntrySms(company, entries, { accepted: true, sellerMobile });
