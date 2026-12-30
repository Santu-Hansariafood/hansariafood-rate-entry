import User from "@/models/User";
import Rate from "@/models/Rate";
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
    .select("mobile language -_id")
    .lean();

  const recipientByMobile = new Map();
  for (const user of users) {
    const toUserId = normalizeRecipientMobile(user.mobile);
    if (toUserId && !recipientByMobile.has(toUserId)) {
      recipientByMobile.set(toUserId, {
        toUserId,
        language: user.language || "en",
      });
    }
  }
  const recipients = [...recipientByMobile.values()];

  return { recipients, skipped: users.length - recipients.length };
};

const BULK_TEMPLATE_ENDPOINT = "https://hfconnect.in/api/v1/messages/bulk";
const BULK_RECIPIENT_LIMIT = 1000;

const getTemplateMessageConfiguration = (templateIdEnv) => {
  const apiKey =
    process.env.HFCONNECT_API_KEY?.trim() ||
    process.env.HANSARIA_API_KEY?.trim();
  const adminId = process.env.HANSARIA_ADMIN_ID?.trim();
  const senderPhoneNumber = process.env.HANSARIA_FROM_PHONE_NUMBER?.trim();
  const templateId = process.env[templateIdEnv]?.trim();
  const missing = [
    !apiKey && "HFCONNECT_API_KEY or HANSARIA_API_KEY",
    !adminId && "HANSARIA_ADMIN_ID",
    !templateId && templateIdEnv,
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(
      `Missing message API configuration: ${missing.join(", ")}`,
    );
  }

  const endpoint =
    process.env.HANSARIA_BULK_ENDPOINT?.trim() || BULK_TEMPLATE_ENDPOINT;
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error("HANSARIA_BULK_ENDPOINT must be a valid HTTPS URL");
  }
  if (url.protocol !== "https:") {
    throw new Error("HANSARIA_BULK_ENDPOINT must use HTTPS");
  }

  return {
    apiKey,
    adminId,
    senderPhoneNumber,
    templateId,
    endpoint: url.toString(),
  };
};

const queueBulkTemplateMessage = async (recipients, variables, config) => {
  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      adminId: config.adminId,
      templateId: config.templateId,
      ...(config.senderPhoneNumber
        ? { fromPhoneNumber: config.senderPhoneNumber }
        : {}),
      recipients: recipients.map((recipient) => ({
        toUserId: recipient.toUserId,
        language: recipient.language || "en",
        variables,
      })),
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

  if (!response.ok || result?.success === false) {
    const message =
      result?.error || `Bulk message request failed with HTTP ${response.status}`;
    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After") || "1";
      throw new Error(`${message}; retry after ${retryAfter} seconds`);
    }
    throw new Error(message);
  }

  const queuedRecipients = result?.queued;
  const skipped = result?.skipped ?? 0;
  if (
    !Number.isInteger(queuedRecipients) ||
    queuedRecipients < 0 ||
    !Number.isInteger(skipped) ||
    skipped < 0 ||
    queuedRecipients + skipped > recipients.length
  ) {
    throw new Error("Bulk message API returned invalid recipient counts");
  }

  return {
    queuedRecipients,
    skipped,
    failedRecipients: recipients.length - queuedRecipients - skipped,
    job:
      result.jobId || result.statusUrl
        ? {
            jobId: result.jobId,
            statusUrl: result.statusUrl,
            recipientCount: queuedRecipients,
          }
        : null,
  };
};

const queueTemplatesToRegisteredUsers = async (templateIdEnv, variables) => {
  const { recipients, skipped } = await getRegisteredMobileRecipients();
  if (recipients.length === 0) {
    return {
      queued: false,
      queuedRecipients: 0,
      failedRecipients: 0,
      skipped,
      jobs: [],
    };
  }

  const config = getTemplateMessageConfiguration(templateIdEnv);
  let queuedRecipients = 0;
  let failedRecipients = 0;
  let apiSkipped = 0;
  const failures = [];
  const jobs = [];

  for (
    let offset = 0;
    offset < recipients.length;
    offset += BULK_RECIPIENT_LIMIT
  ) {
    const batch = recipients.slice(offset, offset + BULK_RECIPIENT_LIMIT);
    try {
      const delivery = await queueBulkTemplateMessage(batch, variables, config);
      queuedRecipients += delivery.queuedRecipients;
      failedRecipients += delivery.failedRecipients;
      apiSkipped += delivery.skipped;
      if (delivery.job) jobs.push(delivery.job);
      if (delivery.failedRecipients > 0) {
        failures.push(
          `The API did not account for ${delivery.failedRecipients} recipient(s) in its response`,
        );
      }
    } catch (error) {
      failedRecipients += batch.length;
      failures.push(error.message || String(error));
      console.error("HansariaConnect bulk message batch failed:", {
        requested: batch.length,
        error: error.message,
      });
    }
  }

  const totalSkipped = skipped + apiSkipped;
  const partial = failedRecipients > 0 || totalSkipped > 0;
  const errorMessage =
    failedRecipients > 0
      ? `HansariaConnect failed to queue messages for ${failedRecipients} recipient(s); ${queuedRecipients} were queued. First error: ${failures[0]}`
      : totalSkipped > 0
        ? `HansariaConnect skipped ${totalSkipped} recipient(s).`
        : undefined;
  return {
    queued: queuedRecipients > 0,
    queuedRecipients,
    failedRecipients,
    skipped: totalSkipped,
    jobs,
    ...(partial
      ? {
          status:
            queuedRecipients > 0
              ? "partially_queued"
              : failedRecipients > 0
                ? "failed"
                : "skipped",
          error: errorMessage,
        }
      : { status: queuedRecipients > 0 ? "queued" : "skipped" }),
    deliveryConfirmed: false,
  };
};

const queueTemplateToRegisteredUsers = async (templateIdEnv, variables) => {
  const delivery = await queueTemplatesToRegisteredUsers(
    templateIdEnv,
    variables,
  );
  return {
    ...delivery,
    status: delivery.status || (delivery.queued ? "queued" : "skipped"),
  };
};

const formatSmsValue = (value) => String(value ?? "").trim();

const saveLatestRateNotificationJob = async (
  rate,
  delivery,
  status = "queued",
) => {
  if (!delivery.queuedRecipients) return false;

  try {
    const result = await Rate.updateOne(
      {
        company: rate.group,
        location: rate.origin,
        commodity: rate.commodity,
      },
      {
        $set: {
          latestNotificationJob: {
            status,
            queuedAt: new Date(),
            queuedRecipients: delivery.queuedRecipients || 0,
            failedRecipients: delivery.failedRecipients || 0,
            skipped: delivery.skipped || 0,
            jobs: delivery.jobs,
          },
        },
      },
    );

    if (result.matchedCount === 0) {
      console.error(
        "HansariaConnect job was queued, but no matching Rate record was found to save its tracking details.",
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error(
      "HansariaConnect job was queued, but saving its tracking details failed:",
      error,
    );
    return false;
  }
};

export const sendRateUpdateSms = async (rate) => {
  const variables = {
    commodity: formatSmsValue(rate.commodity),
    company: formatSmsValue(rate.group),
    location: formatSmsValue(rate.origin),
    rate: formatSmsValue(rate.rate),
    quantity: formatSmsValue(rate.quantity),
    updated: formatSmsValue(rate.endTime),
  };

  const delivery = await queueTemplateToRegisteredUsers(
    "HANSARIA_TEMPLATE_ID",
    variables,
  );
  delivery.trackingSaved = await saveLatestRateNotificationJob(
    rate,
    delivery,
    delivery.status === "partially_queued" ? "partially_queued" : "queued",
  );
  return delivery;
};

export const queueRateUpdateNotification = async (payload) => {
  try {
    const delivery = await sendRateUpdateSms(payload);
    return {
      ...delivery,
      status:
        delivery.status || (delivery.queued ? "queued" : "skipped"),
      deliveryConfirmed: false,
    };
  } catch (error) {
    console.error("Failed to queue Rate update in HansariaConnect:", error);
    const queuedRecipients = error.queuedRecipients || 0;
    return {
      queued: queuedRecipients > 0,
      status: queuedRecipients > 0 ? "partially_queued" : "failed",
      deliveryConfirmed: false,
      queuedRecipients,
      failedRecipients: error.failedRecipients || 0,
      skipped: error.skipped || 0,
      jobs: error.jobs || [],
      error: error.message || "Failed to queue Rate update in HansariaConnect",
    };
  }
};

export const queueNoBuyingNotification = async (company) => {
  const updated = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());
  const variables = {
    commodity: "no buying",
    company: formatSmsValue(company),
    location: "no buying",
    rate: "0",
    quantity: "0",
    updated,
  };

  const delivery = await queueTemplateToRegisteredUsers(
    "HANSARIA_TEMPLATE_ID",
    variables,
  );
  return {
    ...delivery,
    status: delivery.status || (delivery.queued ? "queued" : "skipped"),
    deliveryConfirmed: false,
  };
};

export const sendSaudaUpdateSms = ({
  company,
  date,
  time,
  saudaDetails,
}) => {
  const variables = {
    company: formatSmsValue(company),
    date: formatSmsValue(date),
    time: formatSmsValue(time),
    saudaDetails: formatSmsValue(saudaDetails),
  };

  return queueTemplateToRegisteredUsers(
    "HANSARIA_SAUDA_TEMPLATE_ID",
    variables,
  );
};
