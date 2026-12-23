# ALIFAH AI

A standalone Next.js app using a Supabase Edge Function to call Gemini. The Edge Function keeps `GEMINI_API_KEY` on Supabase; it must never be exposed in the browser or committed to GitHub.

## Run locally

From the repository root:

```bash
cp .env.example .env.local
npm install
npm run dev
```

Set these values in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`: the Project URL from Supabase > Project Settings > API.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the project's publishable key or legacy anon key. These are intended for client apps; never use the `service_role` key here.

## Deploy the Edge Function to Supabase

From the repository root:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_API_KEY
supabase functions deploy gemini-chat
```

`supabase/config.toml` sets `verify_jwt = false` because this app invokes the function without user authentication. Add authentication and rate limiting before making the endpoint broadly available; otherwise anyone who discovers it can consume your Gemini quota. Keep `GEMINI_API_KEY` only in Supabase Edge Function secrets.

The app invokes `https://<project-ref>.supabase.co/functions/v1/gemini-chat` using the project URL and publishable/anon key configured above.

## Deploy the web app to Vercel

Import this repository into Vercel with **Root Directory** set to `.` (the repository root). `vercel.json` selects the Next.js framework. In **Settings > Build and Deployment**, select **Next.js** as the Framework Preset and disable any **Output Directory** override; do not set it to `public`. Add the two frontend variables above to the Vercel project's **Production**, **Preview**, and **Development** environments, then redeploy. Node.js 20.9 or newer is required.

Do not add `.env.local` to Git. `.env.example` contains placeholders only.

## Features and limits

- Chat, image, and video generation use Gemini through the `gemini-chat` Edge Function.
- Video generation uses Veo and requires model access, regional availability, quota, and billing on the Google account.
- Chat history is stored in the user's browser. Generated video is returned as base64 and may be large; for production use, store it in Supabase Storage and return a signed URL.

## Smoke test

1. Open the deployed Vercel URL and send `Halo, siapa namamu?`.
2. If the request fails, check Vercel environment variables and Supabase > Edge Functions > `gemini-chat` > Logs.
