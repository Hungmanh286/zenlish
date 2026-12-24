# Zenlish — TOEIC Master

[![CI](https://github.com/Hungmanh286/zenlish/actions/workflows/ci.yml/badge.svg)](https://github.com/Hungmanh286/zenlish/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)

An interactive TOEIC study app that follows the *Submarine* curriculum: grammar theory, Part 5–6–7 practice, flashcards, full mock tests, and daily study reminders.

## Features

- **Theory:** structured lessons for each grammar topic in the course
- **Practice:** TOEIC Reading Part 5 (incomplete sentences), Part 6 (text completion) and Part 7 (reading comprehension) with explanations
- **Flashcards** for vocabulary review
- **Mock tests** with scoring
- **Motivation:** study streak, commitment pledge, daily reminder, and confetti on completion

## Tech stack

React · TypeScript · Vite · Tailwind CSS · Motion (Framer Motion) · Lucide icons · canvas-confetti

## Project structure

```
src/
  components/   TheoryView, PracticeView, FlashcardsView, MockTestView, Sidebar, modals…
  data/         toeicCourseData.ts (course content), overviewData.ts
  types.ts      Shared types
```

## Run locally

```bash
bun install        # or: npm install
bun run dev        # http://localhost:3000
```

Type-check with `bun run lint`; build with `bun run build`.

## License

This project is licensed under the [MIT License](LICENSE).
