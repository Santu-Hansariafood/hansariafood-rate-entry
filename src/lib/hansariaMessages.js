import User from "@/models/User";
import mongoose from "mongoose";

const MESSAGE_ENDPOINT = "/api/v1/messages/send";
const BULK_MESSAGE_ENDPOINT = "/api/v1/messages/bulk";
const MAX_BULK_RECIPIENTS = 1000;

const sendBulkTemplateMessages = async (
  endpoint,
  apiKey,
  templateName,
  recipients,
) => {
  let sent = 0;
  const jobs = [];

  for (
    let offset = 0;
    offset < recipients.length;
    offset += MAX_BULK_RECIPIENTS
  ) {
    const batch = recipients.slice(offset, offset + MAX_BULK_RECIPIENTS);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ templateName, recipients: batch }),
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
            `Message API request failed with HTTP ${response.status}`,
        );
      }

      const job = {
        jobId: result?.jobId,
        statusUrl: result?.statusUrl,
        recipients: batch.length,
      };
      jobs.push(job);
      sent += batch.length;
    } catch (error) {
      const delivered = sent;
      const wrappedError = new Error(
        delivered
          ? `Bulk message batch failed after ${delivered} recipients: ${error.message}`
          : error.message,
        { cause: error },
      );
      wrappedError.delivered = delivered;
      throw wrappedError;
    }
  }

  return {
    sent,
    jobs,
    ...(jobs.length === 1
      ? { jobId: jobs[0].jobId, statusUrl: jobs[0].statusUrl }
      : {}),
  };
};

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

const getBulkConfiguration = () => {
  const names = ["HANSARIA_API_BASE_URL", "HANSARIA_API_KEY"];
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

  return {
    baseUrl: baseUrl.toString().replace(/\/$/, ""),
    apiKey: config.HANSARIA_API_KEY,
  };
};

const getTemplateMessageConfiguration = () => {
  const names = ["HANSARIA_API_URL", "HANSARIA_API_KEY"];
  const config = Object.fromEntries(
    names.map((name) => [name, process.env[name]?.trim()])
  );
  const missing = names.filter((name) => !config[name]);

  if (missing.length > 0) {
    throw new Error(`Missing message API configuration: ${missing.join(", ")}`);
  }

  let endpoint;
  try {
    endpoint = new URL(config.HANSARIA_API_URL);
  } catch {
    throw new Error("HANSARIA_API_URL must be a valid HTTPS URL");
  }

  if (endpoint.protocol !== "https:") {
    throw new Error("HANSARIA_API_URL must use HTTPS");
  }

  const sendPath = endpoint.pathname.replace(/\/+$/, "");
  if (!sendPath.endsWith("/messages/send")) {
    throw new Error("HANSARIA_API_URL must end with /messages/send");
  }

  endpoint.pathname = sendPath.replace(/\/messages\/send$/, "/messages/bulk");
  endpoint.search = "";
  endpoint.hash = "";

  return { endpoint: endpoint.toString(), apiKey: config.HANSARIA_API_KEY };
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

const sendTemplateMessagesToEmployeeMobiles = async (
  entries,
  templateName,
  getVariables
) => {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) return { sent: 0 };

  const recipients = await getRegisteredMobileRecipients();
  if (recipients.length === 0) {
    throw new Error("No registered recipients with valid mobile numbers found");
  }

  const config = getTemplateMessageConfiguration();
  const jobs = [];
  let sent = 0;

  for (const entry of list) {
    const variables = getVariables(entry);
    for (
      let offset = 0;
      offset < recipients.length;
      offset += MAX_BULK_RECIPIENTS
    ) {
      const batch = recipients
        .slice(offset, offset + MAX_BULK_RECIPIENTS)
        .map((toUserId) => ({
          toUserId,
          language: "en",
          variables,
        }));
      let result;
      try {
        result = await sendBulkTemplateMessages(
          config.endpoint,
          config.apiKey,
          templateName,
          batch,
        );
      } catch (error) {
        console.error("Failed to queue bulk SMS for registered users:", {
          templateName,
          recipients: batch.length,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }

      console.info("Bulk SMS queued for registered users:", {
        templateName,
        recipients: result.sent,
        jobs: result.jobs.length,
        jobIds: result.jobs.map((job) => job.jobId).filter(Boolean),
      });
      sent += result.sent;
      jobs.push(...result.jobs);
    }
  }

  return {
    sent,
    jobs,
    ...(jobs.length === 1
      ? { jobId: jobs[0].jobId, statusUrl: jobs[0].statusUrl }
      : {}),
  };
};

export const sendTemplateToRegisteredEmployeeMobiles = (
  variables,
  templateName =
    process.env.HANSARIA_TEMPLATE_NAME ||
    process.env.HANSARIA_SAUDA_BID_TEMPLATE ||
    "hansaria_new_bid"
) =>
  sendTemplateMessagesToEmployeeMobiles(
    [variables],
    templateName,
    (entry) => entry
  );

const sendSaudaBulkTemplate = async (entries, templateName, getVariables) => {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) return { sent: 0 };

  const recipients = await getRegisteredMobileRecipients();
  if (recipients.length === 0) return { sent: 0 };

  const config = getBulkConfiguration();
  let sent = 0;
  const errors = [];
  const jobs = [];

  for (const entry of list) {
    const variables = getVariables(entry);

    try {
      for (
        let offset = 0;
        offset < recipients.length;
        offset += MAX_BULK_RECIPIENTS
      ) {
        const batch = recipients
          .slice(offset, offset + MAX_BULK_RECIPIENTS)
          .map((toUserId) => ({
            toUserId,
            language: "en",
            variables,
          }));
        const result = await sendBulkTemplateMessages(
          `${config.baseUrl}${BULK_MESSAGE_ENDPOINT}`,
          config.apiKey,
          templateName,
          batch,
        );
        sent += result.sent;
        jobs.push(...result.jobs);
      }
    } catch (error) {
      sent += error.delivered || 0;
      errors.push(error.message);
    }
  }

  return errors.length > 0
    ? { sent, jobs, error: errors.join("; ") }
    : { sent, jobs };
};

export const sendSaudaBidTemplate = (
  company,
  entries,
  templateName =
    process.env.HANSARIA_TEMPLATE_NAME ||
    process.env.HANSARIA_SAUDA_BID_TEMPLATE ||
    "hansaria_new_bid"
) =>
  sendTemplateMessagesToEmployeeMobiles(entries, templateName, (entry) => ({
    commodity: entry.commodity || "",
    group: company || "",
    consignee: entry.sellerName || "",
    origin: entry.unit || "",
    quantity: String(entry.tons ?? ""),
    rate: String(entry.finalRate ?? ""),
    endTime: entry.deliveryDate || "",
  }));

export const sendSaudaBidAcceptedTemplate = (
  company,
  entries,
  sellerMobile,
  templateName =
    process.env.HANSARIA_SAUDA_BID_ACCEPTED_TEMPLATE ||
    "hansaria_bid_accepted"
) =>
  sendSaudaBulkTemplate(entries, templateName, (entry) => ({
    commodity: entry.commodity || "",
    group: company || "",
    origin: entry.unit || "",
    consignee: entry.sellerName || "",
    quantity: String(entry.tons ?? ""),
    rate: String(entry.finalRate ?? ""),
    sellerMobile: String(sellerMobile || ""),
    notes: entry.others || "",
  }));
