import User from "@/models/User";
import Rate from "@/models/Rate";
import mongoose from "mongoose";

const BULK_TEMPLATE_ENDPOINT = "https://hfconnect.in/api/v1/messages/bulk";
const MAX_BULK_RECIPIENTS = 1000;

const getTemplateMessageConfiguration = (templateIdEnv) => {
  const apiKey =
    process.env.HFCONNECT_API_KEY?.trim() ||
    process.env.HANSARIA_API_KEY?.trim();
  const templateId = process.env[templateIdEnv]?.trim();
  const adminId = process.env.HANSARIA_ADMIN_ID?.trim();
  const fromPhoneNumber = process.env.HANSARIA_FROM_PHONE_NUMBER?.trim();
  const missing = [
    !apiKey && "HFCONNECT_API_KEY or HANSARIA_API_KEY",
    !templateId && templateIdEnv,
    !adminId && "HANSARIA_ADMIN_ID",
    !fromPhoneNumber && "HANSARIA_FROM_PHONE_NUMBER",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(
      `Missing message API configuration: ${missing.join(", ")}`,
    );
  }

  if (!mongoose.isValidObjectId(adminId)) {
    throw new Error("HANSARIA_ADMIN_ID must be a valid sender user ID");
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
    templateId,
    adminId,
    fromPhoneNumber,
    endpoint: url.toString(),
  };
};

const loadNotificationRecipients = async () => {
  const users = await User.find({})
    .select("mobile language -_id")
    .lean();

  return users
    .map((user) => {
      const mobile = user.mobile != null ? String(user.mobile).trim() : "";
      return mobile
        ? { toUserId: mobile, language: user.language || "en" }
        : null;
    })
    .filter(Boolean);
};

const queueTemplateMessageBatch = async (config, recipients) => {
  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      adminId: config.adminId,
      fromPhoneNumber: config.fromPhoneNumber,
      templateId: config.templateId,
      recipients,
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
      result?.error ||
      `Bulk message request failed with HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After") || "1";
      error.message = `${message}; retry after ${retryAfter} seconds`;
    }
    throw error;
  }

  const jobs = [];
  if (Array.isArray(result?.jobs)) {
    for (const job of result.jobs) {
      if (job?.jobId) {
        jobs.push({ jobId: job.jobId, statusUrl: job.statusUrl });
      }
    }
  }
  if (jobs.length === 0 && result?.jobId) {
    jobs.push({ jobId: result.jobId, statusUrl: result.statusUrl });
  }

  const queuedRecipients = Number.isInteger(result?.queued)
    ? result.queued
    : jobs.length > 0
      ? recipients.length
      : 0;
  const skipped = Number.isInteger(result?.skipped) ? result.skipped : 0;

  return {
    queuedRecipients,
    skipped,
    failedRecipients: 0,
    jobs,
  };
};

// HFConnect rejects the whole batch when any single recipient is not a
// deliverable/registered number. When that happens, retry each recipient on
// its own so reachable numbers still receive the message and only the
// unreachable ones are reported as skipped.
const queueTemplateMessageBatchWithFallback = async (config, recipients) => {
  if (recipients.length <= 1) {
    return queueTemplateMessageBatch(config, recipients);
  }

  try {
    return await queueTemplateMessageBatch(config, recipients);
  } catch (error) {
    if (error.status === 429) throw error;
    console.warn(
      `Bulk message batch failed (${error.message}); retrying ${recipients.length} recipient(s) individually`,
    );
  }

  const jobs = [];
  let queuedRecipients = 0;
  let skipped = 0;

  for (const recipient of recipients) {
    try {
      const delivery = await queueTemplateMessageBatch(config, [recipient]);
      queuedRecipients += delivery.queuedRecipients;
      skipped += delivery.skipped;
      jobs.push(...delivery.jobs);
    } catch (error) {
      // This recipient is unreachable; count it as skipped and keep going.
      skipped += 1;
    }
  }

  return { queuedRecipients, skipped, failedRecipients: 0, jobs };
};

const queueTemplateToRecipients = async (templateIdEnv, variables) => {
  const config = getTemplateMessageConfiguration(templateIdEnv);
  const contacts = await loadNotificationRecipients();

  if (contacts.length === 0) {
    return {
      queuedRecipients: 0,
      skipped: 0,
      failedRecipients: 0,
      jobs: [],
      queued: false,
      status: "skipped",
      deliveryConfirmed: false,
    };
  }

  if (contacts.length > MAX_BULK_RECIPIENTS) {
    throw new Error(`Bulk sends allow up to ${MAX_BULK_RECIPIENTS} recipients`);
  }

  const recipients = contacts.map((contact) => ({
    toUserId: contact.toUserId,
    language: contact.language,
    variables,
  }));

  const delivery = await queueTemplateMessageBatchWithFallback(
    config,
    recipients,
  );
  return {
    ...delivery,
    queued: delivery.queuedRecipients > 0,
    status:
      delivery.queuedRecipients > 0
        ? delivery.skipped > 0
          ? "partially_queued"
          : "queued"
        : "skipped",
    deliveryConfirmed: false,
  };
};

export const sendTemplateToUser = async (user, templateIdEnv, variables) => {
  const mobile = user?.mobile != null ? String(user.mobile).trim() : "";

  if (!mobile) {
    return {
      queuedRecipients: 0,
      skipped: 0,
      failedRecipients: 0,
      jobs: [],
      queued: false,
      status: "skipped",
      deliveryConfirmed: false,
      skippedRecipient: true,
    };
  }

  const config = getTemplateMessageConfiguration(templateIdEnv);
  const delivery = await queueTemplateMessageBatch(config, [
    {
      toUserId: mobile,
      language: user.language || "en",
      variables,
    },
  ]);

  return {
    ...delivery,
    queued: delivery.queuedRecipients > 0,
    status: delivery.queuedRecipients > 0 ? "queued" : "skipped",
    deliveryConfirmed: false,
    skippedRecipient: false,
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

  const delivery = await queueTemplateToRecipients(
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

  const delivery = await queueTemplateToRecipients(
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

  return queueTemplateToRecipients(
    "HANSARIA_SAUDA_TEMPLATE_ID",
    variables,
  );
};
