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
server/     Bun API: auth, content, progress, media
db/         SQLite schema
tools/db/   Importers that build the database from the course files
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

## License

The code in this project is licensed under the [MIT License](LICENSE).
