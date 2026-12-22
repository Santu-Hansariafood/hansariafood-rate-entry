This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## WebSockets Integration

This project now uses Socket.io for real-time notifications.
The server runs on the same port as the Next.js application using a custom `server.mjs`.

To start the project with WebSocket support:

```bash
npm run dev
```

For production (on Windows):

```bash
npm run build
npm start
```

## HansariaConnect notifications

Configure these server-side environment variables for Rate and Sauda SMS.
Keep the API key out of client-side code and source control:

```env
HANSARIA_API_KEY=
HANSARIA_SENDER_USER_ID=
```

Rate and Sauda notifications send plain-text HansariaConnect messages to
registered users with valid mobile numbers using
`POST https://hfconnect.in/api/v1/messages/bulk`. This is an in-app message,
not carrier SMS. Each request includes `toUserId`, `text`, and, when configured,
`fromUserId`. Ten-digit Indian mobile numbers are prefixed with `91`; recipients
are sent in batches of up to 1,000 unique mobile numbers. A successful response
means HansariaConnect queued a job, not that every recipient's device received
the message. Rate messages include the commodity, company, location, rate,
quantity, and update time. Sauda changes send one summary message per
registered recipient.
`HANSARIA_SENDER_USER_ID` is optional if the API key already determines the
sender. Add the values to the deployment's server environment or `.env.local`,
then restart the server.

Use **Test HansariaConnect** in the Rate window to check whether the configured
API key is accepted by HansariaConnect. This connection check does not confirm
that a message was delivered to any particular recipient. Rate saves return
`notificationDelivery.status: "queued"` while the bulk job is submitted in the
background; inspect server logs for job IDs or submission failures.
The latest Rate notification job is also saved on its Rate record. `GET /api/rate`
returns its queued status, timestamp, recipient counts, and job IDs; status URLs
remain server-side.

Forgot-password OTP notifications still use the template-message API. They
also require `HANSARIA_API_BASE_URL=https://hfconnect.in`,
`HANSARIA_ADMIN_ID`, and `HANSARIA_OTP_TEMPLATE_ID`.

The admin dashboard's Rate Taken tracker uses `GET /api/rate-taken?date=YYYY-MM-DD`
to load marked buyer companies and `POST /api/rate-taken` with `{ date,
companyId, taken }` to update one. The database stores only the current day's
tracker; when the India date changes, the API clears the saved company list
before returning the new day's status.

## Parquet exports

Interactive report and data downloads offer Apache Parquet alongside the
existing Excel and PDF options. Parquet exports preserve tabular values and
include location-level rate, Sauda, freight, landing-cost, and analytics data.
Excel upload templates and scheduled email attachments remain in their current
formats.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# hansariafood-rate-entry
