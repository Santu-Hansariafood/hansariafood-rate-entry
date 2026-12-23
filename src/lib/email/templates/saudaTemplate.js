import {
  getGroupNamesByCompanyNames,
  normalizeGroupCompanyName,
} from "../../companyGroupNotifications.js";

// Keeps company, group, and location details while flattening report records.
export const buildSaudaEntryGroups = async (records = []) => {
  const groups = {};
  const groupNamesByCompany = await getGroupNamesByCompanyNames(
    records.map((record) => record.company),
  );

  records.forEach((record) => {
    const locationEntries =
      record.saudaEntries instanceof Map
        ? [...record.saudaEntries.entries()]
        : Object.entries(record.saudaEntries || {});
    const groupNames =
      groupNamesByCompany.get(
        normalizeGroupCompanyName(record.company),
      ) || [];

    const items = locationEntries.flatMap(([location, list]) =>
      (Array.isArray(list) ? list : [])
        .filter(Boolean)
        .map((item) => {
          const entry =
            typeof item.toObject === "function" ? item.toObject() : item;

          return {
            ...entry,
            company: record.company || "",
            groupNames,
            location: entry.location || location,
          };
        }),
    );

    if (!items.length) return;

    const key = `${record.company || "Unknown"} - ${record.date || ""}`;
    groups[key] = [...(groups[key] || []), ...items];
  });

  return groups;
};

export const generateSaudaEmailTemplate = ({
  company,
  date,
  time,
  saudaEntries,
  userEmail,
  userName,
  showCompany = false,
  infoText,
}) => {
  let tableRows = "";
  let slNo = 1;
  let totalTons = 0;
  let totalValue = 0;

  const htmlEntities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => htmlEntities[character]);
  const entriesList = [];
  const formatSaudaNo = (value) =>
    escapeHtml(value ? value.toString().split("-").pop() : "-");

  if (saudaEntries instanceof Map) {
    for (const [key, list] of saudaEntries.entries()) {
      if (Array.isArray(list)) {
        entriesList.push(
          ...list.map((entry) => ({
            ...entry,
            location: entry.location || key,
          })),
        );
      }
    }
  } else if (typeof saudaEntries === "object") {
    for (const [key, list] of Object.entries(saudaEntries)) {
      if (Array.isArray(list)) {
        entriesList.push(
          ...list.map((entry) => ({
            ...entry,
            location: entry.location || key,
          })),
        );
      }
    }
  }

  entriesList.forEach((entry) => {
    const tons = Number(entry.tons) || 0;
    const rate = Number(entry.finalRate) || 0;

    if (tons <= 0 && rate <= 0) return;

    totalTons += tons;
    const itemValue = tons * rate;
    totalValue += itemValue;

    tableRows += `
      <tr>
        <td style="padding: 8px 7px; text-align: center; border-bottom: 1px solid #e5e7eb;">${slNo++}</td>
        ${showCompany ? `<td style="padding: 8px 7px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(entry.company || "-")}</td>` : ""}
        <td style="padding: 8px 7px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(entry.groupNames?.join(", ") || "Ungrouped Companies")}</td>
        <td style="padding: 8px 7px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(entry.location || "-")}</td>
        <td style="padding: 8px 7px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(entry.unit || "-")}</td>
        <td style="padding: 8px 7px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(entry.commodity || "-")}</td>
        <td style="padding: 8px 7px; text-align: right; border-bottom: 1px solid #e5e7eb;">₹${rate.toFixed(2)}</td>
        <td style="padding: 8px 7px; text-align: right; border-bottom: 1px solid #e5e7eb;">${tons.toFixed(3)}</td>
        <td style="padding: 8px 7px; text-align: right; border-bottom: 1px solid #e5e7eb;">${itemValue.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</td>
        <td style="padding: 8px 7px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(entry.sellerCompany || "-")}</td>
        <td style="padding: 8px 7px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(entry.deliveryDate || "-")}</td>
        <td style="padding: 8px 7px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(entry.others || "-")}</td>
        <td style="padding: 8px 7px; text-align: center; font-weight: 600; border-bottom: 1px solid #e5e7eb;">${formatSaudaNo(entry.saudaNo)}</td>
      </tr>
    `;
  });

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Daily Sauda Report - ${escapeHtml(date)}</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        body {
          font-family: Arial, Helvetica, sans-serif;
          color: #1f2937;
          background: #f3f4f6;
          line-height: 1.5;
          min-height: 100vh;
          padding: 24px 12px;
        }
        .container {
          width: 100%;
          max-width: 1200px;
          margin: 0 auto;
        }
        .email-wrapper {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
          overflow: hidden;
        }
        .header {
          background: #0f766e;
          color: white;
          padding: 28px 24px;
          text-align: center;
        }
        .header-content {
          position: relative;
        }
        .header h1 {
          font-size: 24px;
          font-weight: 700;
          margin-bottom: 4px;
        }
        .header p {
          font-size: 14px;
          opacity: 0.95;
          font-weight: 400;
        }
        .content {
          padding: 24px;
        }
        .status-badge {
          display: inline-block;
          align-items: center;
          gap: 8px;
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          color: #047857;
          padding: 6px 12px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
          margin-bottom: 16px;
        }
        .status-badge svg {
          width: 14px;
          height: 14px;
          margin-right: 4px;
          vertical-align: middle;
        }
        .info-bar {
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          border-left: 3px solid #0f766e;
          padding: 12px 16px;
          border-radius: 4px;
          margin-bottom: 16px;
        }
        .info-bar p {
          font-size: 13px;
          color: #334155;
          margin: 0;
        }
        .info-bar strong {
          color: #334155;
          font-weight: 700;
        }
        .meta-section {
          display: block;
          margin-bottom: 16px;
          padding: 12px 16px;
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          border-radius: 4px;
        }
        .meta-item {
          display: inline-block;
          width: 48%;
          font-size: 13px;
          color: #475569;
        }
        .meta-item strong {
          color: #111827;
          font-weight: 700;
          font-size: 13px;
        }
        .table-container {
          background: white;
          border: 1px solid #d1d5db;
          border-radius: 4px;
          overflow: hidden;
          box-shadow: none;
          margin-bottom: 20px;
        }
        .table-wrapper {
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        table {
          width: 100%;
          min-width: 1100px;
          border-collapse: collapse;
          font-size: 11px;
        }
        th {
          background: #f1f5f9;
          color: #1f2937;
          padding: 9px 7px;
          border-bottom: 2px solid #cbd5e1;
          text-align: left;
          font-weight: 700;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.3px;
          white-space: nowrap;
        }
        td {
          color: #374151;
          font-size: 11px;
          white-space: nowrap;
        }
        tbody tr:nth-child(even) {
          background-color: #f9fafb;
        }
        tbody tr:hover {
          background: #f1f5f9;
        }
        .total-row {
          background: #ecfdf5 !important;
        }
        .total-row td {
          padding: 12px 8px;
          font-size: 13px;
          color: #065f46;
          font-weight: 700;
          border-top: 2px solid #10b981;
        }
        .footer {
          margin-top: 24px;
          padding-top: 16px;
          border-top: 1px solid #e5e7eb;
          text-align: left;
        }
        .footer p {
          font-size: 12px;
          color: #6b7280;
          line-height: 1.6;
        }
        .company-signature {
          margin-top: 8px;
          font-size: 14px;
          color: #1f2937;
          font-weight: 700;
        }
        .company-name {
          margin-top: 2px;
          font-size: 12px;
          color: #4b5563;
          font-weight: 600;
        }
        .scroll-hint {
          display: none;
          text-align: center;
          padding: 12px;
          font-size: 12px;
          color: #6b7280;
          background: #f3f4f6;
          border-radius: 0 0 16px 16px;
        }
        @media (max-width: 1000px) {
          .scroll-hint {
            display: block;
          }
        }
        @media (max-width: 640px) {
          .content {
            padding: 16px 12px;
          }
          .meta-item {
            display: block;
            width: 100%;
            margin: 3px 0;
          }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="email-wrapper">
          <div class="header">
            <div class="header-content">
              <h1>${escapeHtml(company)}</h1>
              <p>Daily Sauda Report</p>
            </div>
          </div>
          
          <div class="content">
            <div class="status-badge">
              <svg viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
              </svg>
              Sauda Confirmed
            </div>
            
            <div class="info-bar">
              ${infoText
                ? `<p>${escapeHtml(infoText)}</p>`
                : `<p><strong>Confirmed by:</strong> ${escapeHtml(userName || userEmail || "Unknown")}</p>`}
            </div>

            <div class="meta-section">
              <div class="meta-item">
                <strong>Date:</strong> ${escapeHtml(date)}
              </div>
              <div class="meta-item">
                <strong>Time:</strong> ${escapeHtml(time || new Date().toLocaleTimeString())}
              </div>
            </div>

            <div class="table-container">
              <div class="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th style="text-align: center;">Sl No</th>
                      ${showCompany ? "<th>Company</th>" : ""}
                      <th>Group</th>
                      <th>Location</th>
                      <th>Unit</th>
                      <th>Commodity</th>
                      <th style="text-align: right;">Rate</th>
                      <th style="text-align: right;">Tons</th>
                      <th style="text-align: right;">Total Value</th>
                      <th>Seller Company</th>
                      <th>Delivery</th>
                      <th>Remarks</th>
                      <th style="text-align: center;">Sauda No</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${tableRows || `<tr><td colspan="${showCompany ? 13 : 12}" style="text-align:center; padding: 60px 20px; color: #6b7280; font-size: 16px; font-weight: 500;">No entries found</td></tr>`}
                  </tbody>
                  <tfoot>
                    <tr class="total-row">
                      <td colspan="${showCompany ? 7 : 6}" style="text-align: right;">Total:</td>
                      <td style="text-align: right;">${totalTons.toFixed(3)} Tons</td>
                      <td style="text-align: right;">${totalValue.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</td>
                      <td colspan="4"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div class="scroll-hint">← Scroll horizontally to view all columns →</div>
            </div>

            <div class="footer">
              <p>Thanks and Regards,</p>
              <p class="company-signature">Purchase Team</p>
              <p class="company-name">Hansaria Food Private Limited</p>
            </div>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
};
