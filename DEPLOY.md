# Deploy Guide — chess-and-chese

A single container running **Next.js + Socket.io** on port `3000`, served at
**https://ruichi.online**.

---

## 1. Prerequisites (on the cloud server)

- Docker Engine + Docker Compose v2 (`docker compose version` should work)
- This project copied to the server (e.g. `git clone` or `scp`)
- A reverse proxy (Nginx / Caddy / Traefik) terminating TLS for
  `ruichi.online` and forwarding to `127.0.0.1:3000`, **with WebSocket upgrade
  enabled** (Socket.io needs it).

---

## 2. Set your production URL

`NEXT_PUBLIC_API_URL` must be `https://ruichi.online`. It's already the default
baked into `Dockerfile` + `docker-compose.yml`, so you can skip this step.

To override without editing files, create a `.env` next to `docker-compose.yml`:

```bash
echo "NEXT_PUBLIC_API_URL=https://ruichi.online" > .env
```

> ⚠️ This value is needed at **build time** (it's compiled into the browser
> bundle) *and* run time (Socket.io CORS). `docker compose` below passes it to
> both automatically.

---

## 3. Build & run (detached)

```bash
# Build the image and start it in the background:
docker compose up -d --build
```

That's it. The app is live on `http://127.0.0.1:3000` → proxy it to
`https://ruichi.online`.

---

## 4. Day-to-day commands

```bash
docker compose logs -f          # tail logs (look for "> Ready on http://localhost:3000")
docker compose ps               # status
docker compose restart          # restart the app
docker compose down             # stop & remove the container
docker compose up -d --build    # redeploy after pulling new code
```

---

## 5. Changing the domain later

If you move off `ruichi.online`, set the new value and **rebuild** (a plain
restart won't re-bake the browser bundle):

```bash
echo "NEXT_PUBLIC_API_URL=https://new-domain.com" > .env
docker compose up -d --build
```
