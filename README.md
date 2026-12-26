# Just Lillies

Use Node 22 or 24. Run npm ci, then npm run dev. For production run npm run build and npm start. Import the repository root as a Next.js project in Vercel. Share only the production URL. Anyone with access to the default deployment can view the solo portrait and phrases. The source, processed portrait and generic messages are public. Never commit private files or secrets.

Optional authentication requires PASSWORD_ENABLED=true, a four-digit SITE_PIN, a random SESSION_SECRET of at least 32 characters, and Upstash Redis REST URL and token in the hosting environment. Use .env.local in development. Never commit secrets. SITE_EXPIRES_AT optionally disables access after an ISO date.

Edit config/experience.ts for timing, flower positions and messages. Keep 200 distinct general phrases, eight original poetic lines and four literary excerpts in private/data. Literary files document translations. Replace private/media/portrait.webp with a transparent pixel portrait. For optional audio use your own shareable MP3 under 4 MB in private/media/song.mp3, enable audioEnabled and rebuild.

After playback tap Explore flowers, drag or pinch. Double tap a flower to focus or empty space to reset. Return or Escape brings back the portrait. Set showPhotoOnMobile to false to suppress it on phones.
