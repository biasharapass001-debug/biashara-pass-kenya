# Biashara Pass Kenya

Mobile-first, location-based multi-vendor marketplace for Kenya. The product follows the approved Master Prompt v2: agent-verified physical businesses, KES pricing, vendor flat-fee subscriptions, zero commission on sales, customer discovery, chat, agent and admin portals.

## Stack
- Next.js App Router, React, TypeScript, Tailwind CSS
- Neon PostgreSQL with PostGIS
- Vercel hosting

## Local development
1. Install Node.js 20.9+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and fill values.
4. Run `npm run dev`.

## Product build order
1. Authentication and role-based access (customer, vendor, agent, super admin).
2. Business registration and agent verification with consented location capture.
3. Product/service listings and image processing.
4. PostGIS nearby search.
5. Vendor subscriptions and Safaricom Daraja sandbox.
6. Buyer/seller chat and notifications.
7. Agent portal, admin dashboard, contracts and commission management.
8. Ask Nearby Shops, mini-sites, QR posters, accessibility and security hardening.

Never commit secrets. Daraja keys, database URLs, SMS and storage credentials belong in environment variables. Never charge commission on product sales. Subscription price and limits must be admin-configurable; initial suggested Business Pass price is KES 2,000/month.
