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

const BULK_MESSAGE_ENDPOINT = "https://hfconnect.in/api/v1/messages/bulk";
const BULK_RECIPIENT_LIMIT = 1000;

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

const getBulkMessageEndpoint = () => {
  const endpoint =
    process.env.HANSARIA_BULK_ENDPOINT?.trim() || BULK_MESSAGE_ENDPOINT;
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error("HANSARIA_BULK_ENDPOINT must be a valid HTTPS URL");
  }
  if (url.protocol !== "https:") {
    throw new Error("HANSARIA_BULK_ENDPOINT must use HTTPS");
  }
  return url.toString();
};

const queueHansariaBulkMessage = async (recipients, text) => {
  const config = getSmsConfiguration();

  const response = await fetch(getBulkMessageEndpoint(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      recipients: recipients.map(({ toUserId }) => ({
        toUserId,
        variables: {},
      })),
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
      result?.error ||
        `Bulk message request failed with HTTP ${response.status}`,
    );
  }

  if (result?.queued !== true) {
    throw new Error(
      result?.error || "HansariaConnect did not confirm the bulk message job",
    );
  }

  return {
    jobId: result.jobId,
    statusUrl: result.statusUrl,
  };
};

const queueHansariaBulkTemplateMessage = async (recipients, variables) => {
  const config = getSmsConfiguration();
  const adminId = process.env.HANSARIA_ADMIN_ID?.trim();
  const templateId = process.env.HANSARIA_TEMPLATE_ID?.trim();
  if (!adminId || !templateId) {
    throw new Error(
      "Missing message API configuration: HANSARIA_ADMIN_ID and HANSARIA_TEMPLATE_ID",
    );
  }

  const response = await fetch(getBulkMessageEndpoint(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      adminId,
      ...(config.senderUserId ? { fromUserId: config.senderUserId } : {}),
      templateId,
      recipients: recipients.map(({ toUserId, language }) => ({
        toUserId,
        language: language || "en",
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

  if (!response.ok) {
    throw new Error(
      result?.error ||
        `Bulk template request failed with HTTP ${response.status}`,
    );
  }

  if (result?.queued !== true) {
    throw new Error(
      result?.error ||
        "HansariaConnect did not confirm the bulk template job",
    );
  }

  return {
    jobId: result.jobId,
    statusUrl: result.statusUrl,
  };
};

const queueBulkRequestsToRecipients = async (
  recipients,
  queueBatch,
  skipped = 0,
) => {
  if (recipients.length === 0) {
    return { queued: false, queuedRecipients: 0, skipped, jobs: [] };
  }

  let queuedRecipients = 0;
  const jobs = [];
  const failures = [];

  for (
    let offset = 0;
    offset < recipients.length;
    offset += BULK_RECIPIENT_LIMIT
  ) {
    const batch = recipients.slice(offset, offset + BULK_RECIPIENT_LIMIT);
    try {
      const job = await queueBatch(batch);
      jobs.push({ ...job, recipientCount: batch.length });
      queuedRecipients += batch.length;
      console.info("HansariaConnect bulk message job queued:", {
        requested: batch.length,
        jobId: job.jobId,
      });
    } catch (error) {
      failures.push({ count: batch.length, error });
      console.error("HansariaConnect bulk message batch failed:", {
        requested: batch.length,
        error: error.message,
      });
    }
  }

  if (failures.length > 0) {
    const failedRecipients = failures.reduce(
      (total, failure) => total + failure.count,
      0,
    );
    const firstError = failures[0].error;
    const wrappedError = new Error(
      `HansariaConnect failed to queue messages for ${failedRecipients} recipient(s); ${queuedRecipients} were queued. First error: ${firstError?.message || String(firstError)}`,
      { cause: firstError },
    );
    wrappedError.queuedRecipients = queuedRecipients;
    wrappedError.failedRecipients = failedRecipients;
    wrappedError.skipped = skipped;
    wrappedError.jobs = jobs;
    throw wrappedError;
  }

  return {
    queued: jobs.length > 0,
    queuedRecipients,
    skipped,
    jobs,
  };
};

const queueBulkMessagesToRecipients = async (recipients, text, skipped = 0) => {
  const message = String(text ?? "").trim();
  if (!message) throw new Error("Message text is required");
  return queueBulkRequestsToRecipients(
    recipients,
    (batch) => queueHansariaBulkMessage(batch, message),
    skipped,
  );
};

const queueBulkMessagesToRegisteredUsers = async (text) => {
  const { recipients, skipped } = await getRegisteredMobileRecipients();
  return queueBulkMessagesToRecipients(recipients, text, skipped);
};

const queueBulkTemplatesToRegisteredUsers = async (variables) => {
  const { recipients, skipped } = await getRegisteredMobileRecipients();
  return queueBulkRequestsToRecipients(
    recipients,
    (batch) => queueHansariaBulkTemplateMessage(batch, variables),
    skipped,
  );
};

const formatSmsValue = (value) => String(value ?? "").trim();

const saveLatestRateNotificationJob = async (
  rate,
  delivery,
  status = "queued",
) => {
  if (!delivery.jobs?.length) return false;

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

  let delivery;
  try {
    delivery = await queueBulkTemplatesToRegisteredUsers(variables);
  } catch (error) {
    if (error.jobs?.length) {
      error.trackingSaved = await saveLatestRateNotificationJob(
        rate,
        {
          ...error,
          failedRecipients: error.failedRecipients,
        },
        "partially_queued",
      );
    }
    throw error;
  }

  delivery.trackingSaved = await saveLatestRateNotificationJob(rate, delivery);
  return delivery;
};

export const queueRateUpdateNotification = async (payload) => {
  try {
    const delivery = await sendRateUpdateSms(payload);
    return {
      ...delivery,
      status: delivery.queued ? "queued" : "skipped",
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

export const sendSaudaUpdateSms = ({
  company,
  date,
  time,
  saudaDetails,
}) =>
  queueBulkMessagesToRegisteredUsers(
    [
      `Sauda update: ${formatSmsValue(company)}`,
      `Date: ${formatSmsValue(date)}${time ? ` ${formatSmsValue(time)}` : ""}`,
      formatSmsValue(saudaDetails),
    ].join("\n"),
  );
