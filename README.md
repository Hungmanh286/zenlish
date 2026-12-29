# Zenlish — TOEIC Master

[![CI](https://github.com/Hungmanh286/zenlish/actions/workflows/ci.yml/badge.svg)](https://github.com/Hungmanh286/zenlish/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)

A TOEIC study app that follows the *Submarine* curriculum: theory, Part 1–7 practice with explanations, vocabulary review and progress tracking.

## Features

- **Lessons:** theory, slides and practice sets for Listening and Reading
- **Practice:** Parts 1–7, scored by the server, with explanations and video solutions shown after submission
- **Vocabulary:** flashcards scheduled with the Leitner system
- **Progress:** best score per set and a suggested next step
- **Accounts:** login required; accounts are created by an admin

## Tech stack

React · TypeScript · Vite · Tailwind CSS · Bun · SQLite · Python (data importers)

## Project structure

```
src/        Frontend
server/     Bun API: auth, content, progress, media, admin
db/         SQLite schema
tools/db/   Importers that build the database from the course files
docker/     Nginx config for the Docker setup
docs/       Progress notes and decision records (Vietnamese)
```

## Course content is not included

The course materials are copyrighted, so this repository contains code only. The importers expect the original files in `data-src/`, along with a few local data files listed in `.gitignore`. Without them the app has no lessons to show.

## Run locally

```bash
bun install
python3 tools/db/build.py                       # build db/zenlish.db from local course files
bun run user:create -- <username> "<Full name>" # prints a password once
bun run server                                  # API on http://127.0.0.1:3001
bun run dev                                     # app on http://localhost:3000
```

Type-check with `bun run lint`; build with `bun run build`.

## Run with Docker

Images contain code only. `db/`, `data-src/` and `data-build/` must exist next to `docker-compose.yml`; they are mounted at run time. Build the database on the host first (see above).

```bash
docker compose up -d --build     # http://localhost:8090
docker compose logs -f api       # server log
docker compose down              # stop; data stays in db/

# Create an account, or reset a password
docker compose exec api bun server/scripts/create-user.ts <username> "<Full name>"
docker compose exec api bun server/scripts/create-user.ts <username> --reset

# Back up the database while running (do not just copy the .db file: recent writes live in .db-wal)
docker compose exec api bun -e "new (require('bun:sqlite').Database)('db/zenlish.db').exec(\"VACUUM INTO 'db/backup-$(date +%F).db'\")"
```

Requires Docker Engine 25 or newer. Stop the server before rebuilding course data, so the two never write to the database at the same time:

```bash
docker compose stop api && python3 tools/db/build.py && docker compose start api
```

Optional settings in `.env`: `WEB_PORT` (default 8090), `WEB_BIND` (default `127.0.0.1`; use `0.0.0.0` to allow other machines), `APP_USER` (default `1000:1000`; owner of `db/`).

There is no HTTPS yet. Put a TLS proxy in front before exposing the app to the internet.

## Raw document intake

Admin API for storing source material (pasted text, PDF, PNG, JPEG, WebP, up to 10 MB) ahead of a future AI extraction step. Set `ADMIN_TOKEN` in `.env` to enable it. Identical content is stored once.

```bash
# Replace :3001 with :8090 when running with Docker
curl -H "X-Admin-Token: $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"text":"...","label":"Practice test 3"}' http://localhost:3001/api/admin/raw-documents/text
curl -H "X-Admin-Token: $ADMIN_TOKEN" -H "Content-Type: application/pdf" \
  --data-binary @test.pdf "http://localhost:3001/api/admin/raw-documents/file?filename=test.pdf"
curl -H "X-Admin-Token: $ADMIN_TOKEN" "http://localhost:3001/api/admin/raw-documents?status=new"
```

After updating an existing install, run `python3 tools/db/build.py` once to add the new table.

## License

The code in this project is licensed under the [MIT License](LICENSE).
