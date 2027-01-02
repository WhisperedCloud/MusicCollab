# CollabMusic

An online community and studio for musicians. A musician with an unfinished song finds the person it is missing, and they record, edit and mix it together in the browser.

The goal, the features and the plan are in [PROJECT.md](PROJECT.md). The site plan, copy and design system are in [docs/site-plan.md](docs/site-plan.md).

## The three parts

| Part | Folder | What it does | Default address |
| --- | --- | --- | --- |
| Site | `/` | Next.js. The public pages, the community and the studio. | http://localhost:3000 |
| App server | `server/` | Express, Prisma and Socket.io. Accounts, songs, tracks, chat, live changes, uploaded audio. | http://localhost:4000 |
| Audio clean-up | `ai-service/` | FastAPI, NumPy and the Demucs model. Noise reduction, hum removal, vocal removal, and speed and pitch changes. | http://localhost:8000 |

## Run it on your computer

```bash
# 1. The database (Postgres) must be running, and server/.env must exist (see server/.env.example)
cd server && npm install && npx prisma db push && npx ts-node index.ts

# 2. The audio clean-up service
cd ai-service && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/uvicorn main:app --port 8000

# 3. The site
npm install && npm run dev
```

## Put it online

Nothing in the code is tied to one computer. Each part reads its addresses from the environment.

1. **App server:** set `DATABASE_URL`, `JWT_SECRET`, `PORT`, `ALLOWED_ORIGINS` (the site's address) and `TRUST_PROXY=1`. See `server/.env.example`.
2. **Audio clean-up:** set `PORT` and `ALLOWED_ORIGINS`. See `ai-service/.env.example`.
3. **Site:** set `NEXT_PUBLIC_SERVER_URL` and `NEXT_PUBLIC_AUDIO_URL` to the public addresses of the two services, then build. See `.env.example`.

Three things to know before a public launch:

- **Uploaded audio is stored on the app server's own disk** (`uploads/`). The host must keep that folder between restarts, or the audio must move to file storage.
- **The site and both services must be served over HTTPS.** Browsers only allow microphone recording on secure pages.
- **Vocal removal needs a real server.** The Demucs model takes about 450 MB of disk with its libraries and about half the length of a recording to run on a recent laptop processor. It downloads its 80 MB of weights the first time it is used.
- **The audio clean-up service has no login.** Anyone who knows its address can send it audio. Keep it behind the app server or add a check before a public launch.

## Demo accounts

For checking the product by hand on your own computer.

1. With the server running: `node scripts/demo-accounts.mjs`. It makes three musicians (Asha, Bharat, Dev) with a song in progress, a post, a request waiting, a published song with credits, a message and a comment. Running it again changes nothing.
2. Put `NEXT_PUBLIC_DEMO=1` in `.env.local` and build again. The sign-in page then lists the three accounts with a button for each.

Password for all three: `demo-song-1`. Do not run the script or set the flag on a live site.

## Password reset and email

"Forgot your password?" on the sign-in page sends a link that works once, for one hour. Setting a new password signs out every device.

Email needs an SMTP server. Set `SMTP_URL`, `MAIL_FROM` and `APP_URL` in `server/.env` (see `server/.env.example`). With no `SMTP_URL`, nothing is sent: the message, with its link, is printed in the server log. That is enough on your own computer and not on a live site.

## Public song pages

Every published song has a page at `/songs/<id>` that opens without an account: the player, the credits and the description. It shows names and roles only. Unfinished songs stay private to their members.
