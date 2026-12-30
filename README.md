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

Configure these server-side environment variables for Rate and Sauda messages.
`HFCONNECT_API_KEY` is preferred; existing deployments may use
`HANSARIA_API_KEY` as a compatibility fallback. If both are set,
`HFCONNECT_API_KEY` takes precedence. Keep API keys out of client-side code and
source control:

```env
HFCONNECT_API_KEY=
HANSARIA_ADMIN_ID=
HANSARIA_SENDER_USER_ID=
HANSARIA_TEMPLATE_ID=
HANSARIA_SAUDA_TEMPLATE_ID=
```

Rate, Sauda, and No Buying notifications send one template message per
registered user with a valid mobile number using
`POST https://hfconnect.in/api/v1/messages`. Each request includes `adminId`,
`templateId`, `language`, `toUserId`, and template `variables`. Ten-digit Indian
mobile numbers are prefixed with `91`; up to 10 requests are sent concurrently.
If the API key is not already bound to a sender, set `HANSARIA_SENDER_USER_ID`
to the sender's chat-account ID; it is sent as `fromUserId`. A phone number in
`HANSARIA_FROM_PHONE_NUMBER` is not a substitute for this ID.
Rate variables are `commodity`, `company`, `location`, `rate`, `quantity`, and
`updated`. Sauda variables are `company`, `date`, `time`, and `saudaDetails`.
No Buying uses the Rate template and sends `no buying` values with zero rate and
quantity. A successful HTTP response means the API accepted the request; it
does not confirm delivery to a recipient's device.

Optionally set `HFCONNECT_MESSAGES_ENDPOINT` to another HTTPS endpoint. Add the
values to the deployment's server environment or `.env.local`, then restart the
server.

Rate saves wait for each recipient request and return the
`notificationDelivery` status, recipient counts, and any partial-send error.
The latest Rate notification status, timestamp, and recipient counts are saved
on its Rate record and returned by `GET /api/rate`.

Forgot-password OTP notifications still use the legacy template-message API
with `HANSARIA_API_KEY` and
`HANSARIA_API_BASE_URL=https://hfconnect.in`,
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
