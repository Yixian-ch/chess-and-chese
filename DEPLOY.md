# Deploy Guide — chess-and-chese

A single container running **Next.js + Socket.io** on port `3000`.

No domain required: by default the app serves at `http://<your-server-ip>:3000`,
the browser auto-connects its socket to that same origin, and the server accepts
any origin. Add a domain later (step 5) only when you have one.

---

## 1. Prerequisites (on the cloud server)

- Docker Engine + Docker Compose v2 (`docker compose version` should work)
- This project copied to the server (e.g. `git clone` or `scp`)
- Port `3000` open in the server's firewall / security group

---

## 2. Build & run (detached)

```bash
docker compose up -d --build
```

That's it. The app is live at:

```
http://<your-server-ip>:3000
```

Open that from France and from China — no extra configuration needed.

---

## 3. Verify it's up

```bash
docker compose logs -f      # look for: > Ready on http://localhost:3000
docker compose ps           # STATUS should be "Up"
```

---

## 4. Day-to-day commands

```bash
docker compose logs -f          # tail logs
docker compose ps               # status
docker compose restart          # restart the app
docker compose down             # stop & remove the container
docker compose up -d --build    # redeploy after pulling new code
```

---

## 5. (Optional) Add a real domain later

When you have a domain pointed at the server (ideally behind an HTTPS reverse
proxy — Nginx / Caddy / Traefik — with **WebSocket upgrade enabled**), bind the
app to it by setting `NEXT_PUBLIC_API_URL` and **rebuilding**.

`NEXT_PUBLIC_API_URL` is compiled into the browser bundle, so a plain restart
won't pick it up — you must rebuild:

```bash
# Create a .env next to docker-compose.yml:
echo "NEXT_PUBLIC_API_URL=https://your-domain.com" > .env

# Rebuild + restart (bakes the domain into the client, locks CORS to it):
docker compose up -d --build
```

To go back to IP-based access, delete the `.env` (or unset the variable) and
rebuild again.
