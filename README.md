# FairPlay Roleplay

## Render environment variables
Set these in Render > fairplay-site > Environment:
- `SUPABASE_URL`: Supabase project URL
- `SUPABASE_ANON_KEY`: Supabase publishable key (or legacy anon public key)

`server.js` exposes only these public client values through `/config.js`.
Never put the Supabase `service_role` key, database password, Discord client secret, or bot token in browser code.

## Supabase SQL
Run `supabase/setup.sql` once in Supabase SQL Editor. It adds the INSERT policy required for each authenticated user to save their own row in `profiles`. Keep RLS enabled.

## Discord OAuth
The Discord provider must be enabled in Supabase with the Discord OAuth Client ID and Client Secret.
In Supabase Authentication > URL Configuration, allow the exact Render site URL and `https://YOUR-RENDER-DOMAIN/**`.
The Discord Developer Portal OAuth2 redirect must remain the Supabase callback URL:
`https://YOUR-PROJECT.supabase.co/auth/v1/callback`

## Deploy
Commit the updated files to the connected GitHub branch. Render should redeploy automatically.
