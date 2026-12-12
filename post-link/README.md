# Post Link — local MVP
An isolated prototype alongside Postiz; upstream application is unchanged. AGPL-3.0; retain upstream notices. No Postiz cloud credentials or social developer apps are bundled.

## Run
Node.js 22 or newer. From this folder run `npm test`, then `npm start`. Open http://127.0.0.1:8787. No installation dependencies. Demo mode uses six simulated channels; it never publishes. Drafts stay in browser local storage; job records live in .data/jobs.json.

## Live scheduling
Create a regular Buffer account, connect channels there, and generate a personal API key as organization owner. Copy .env.example to .env locally and set BUFFER_API_KEY. Restart. Confirm the selected channels and schedule in the app. Buffer, not this server, executes the future publishing. The provider ID means accepted for scheduling, not published. Check actual delivery and cancel/edit in Buffer. The free plan has channel and queue limits; no guarantee of unlimited or commercial use. For Instagram and YouTube, upload media to Buffer and supply the existing asset ID; this prototype does not implement media upload. YouTube default category is People & Blogs, and you must select audience. Supported content varies by channel. Instagram personal accounts may need notifications and are not supported in this automatic-only MVP.

## Reliability and security
Localhost only, server-side API key, no public hosting, single process, serialized scheduling, persisted request IDs, ambiguous failures marked unknown (inspect Buffer before any resubmission). No automatic retry of uncertain mutations. This is not multi-tenant or production-ready. Do not expose publicly or commit .env or .data. Live API verification, provider status synchronization, cancellation/editing, upload UI, multi-user auth/storage, OAuth and commercial licensing review are required before production deployment.

## Official API docs
- https://developers.buffer.com/guides/getting-started.html
- https://developers.buffer.com/guides/posts-and-scheduling.html
- https://developers.buffer.com/guides/hosting-media.html
