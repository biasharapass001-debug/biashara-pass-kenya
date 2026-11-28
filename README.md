# Biashara Pass Kenya

A mobile-first, location-based multi-vendor marketplace for Kenya. Local and walk-in first; agent-verified shops; flat monthly vendor fee and zero sales commission.

## Product rules
- Customers browse free and contact shops directly.
- Business Pass starts at KES 2,000 per 30 days (Admin-configurable); vendors keep 100% of sales.
- Agent verification is a trust signal for physical businesses.
- English/Kiswahili, KES, responsive/PWA-oriented interface.
- Customer-to-vendor messaging is in-app. External SMS and M-Pesa Daraja are intentionally deferred.

## Stack
- Next.js 15, React 19, Tailwind CSS
- PostgreSQL 18 + PostGIS (Neon)
- Node.js route handlers; PostGIS-backed marketplace search
- Vercel deployment

## Local development
1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to your Neon development branch connection string.
4. Run `npm run dev`.
5. Check `/api/health` and `/api/marketplace`.

Never commit real credentials. Use the development database branch for schema work and seed data. Do not run migrations against production until reviewed and explicitly approved.

## Current implementation status
The public marketplace shell and role workspaces are in progress. The marketplace search API reads active products and businesses from PostgreSQL and supports category, county, town, verified-only and optional PostGIS radius filters.

The current homepage includes preview/demo data for discovery, chat, vendor, agent and admin screens. Those preview interactions are not yet backed by authenticated user sessions or persisted records. Authentication, secure chat delivery, image storage, contract PDF/e-signatures, moderation workflows, and live payment integrations remain to be completed and tested before accepting real users or payments.

## Deferred integrations
- Safaricom Daraja (STK Push/C2B/B2C): later phase.
- External SMS/WhatsApp alerts: later phase; not required for in-app chat.
- Production email delivery and media storage: configure before launch.

## Security and launch checklist
- Implement and verify phone-based login, password reset, secure sessions, RBAC and admin 2FA.
- Add server-side authorization to every private API and chat conversation.
- Add rate limits, upload validation, CSRF protections, audit events and abuse reporting.
- Publish privacy/terms and implement location consent and data deletion under Kenya's Data Protection Act, 2019.
- Configure backups, error monitoring, custom domain, production SMTP and object storage.
- Test with agent/vendor/customer accounts before onboarding businesses.
