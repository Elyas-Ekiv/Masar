# Masar

A study calendar. Tell Masar when you can study; it places work around deadlines, subject weights, and Outlook busy time, and keeps library resources on each topic.

## Local

```bash
cp .env.example .env
# paste ANTHROPIC_API_KEY
npm install
npm run dev
```

Open http://127.0.0.1:5173/

## Dokploy

1. Create an application from this GitHub repo.
2. Use **Docker Compose** (this repo has `docker-compose.yml`) or a **Dockerfile** build.
3. Point the domain at container port **3000**. Do not publish host `3000:3000` if that port is already used on the server.
4. Paste the environment block below into the service **Environment** tab, then redeploy.

Runtime env — no rebuild needed except the first deploy:

```
ANTHROPIC_API_KEY=sk-ant-your-key-here
ANTHROPIC_MODEL=claude-sonnet-5-5
MS_CLIENT_ID=
HOST=0.0.0.0
PORT=3000
```

- `ANTHROPIC_API_KEY` — required for Claude to set days and topics from chat.
- `ANTHROPIC_MODEL` — optional; defaults to `claude-sonnet-5-5`.
- `MS_CLIENT_ID` — optional Azure app ID for Outlook sign-in. Add the Dokploy URL (e.g. `https://masar.your-domain`) as a Single-page application redirect URI. Without it, students can still import an Outlook `.ics` file.
- `PORT` — keep `3000` unless you change the Dokploy port mapping.

Do not prefix these with `VITE_` in Dokploy. The container reads them at runtime.
