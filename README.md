# Scope Creep Guard

A practical side-project MVP to help freelancers and agencies prevent unprofitable projects by quantifying scope creep in real-time.

## Why this project
Common freelance pain point from web + Reddit discussions: change requests pile up, margins collapse, and nobody sees it early enough. This tool makes that visible with concrete metrics and a client-facing change order document.

## Features
- Project baseline setup (budget, rate, deadline, scoped tasks)
- Change request intake with urgency/status
- Risk dashboard (scope creep %, projected cost, margin delta, deadline pressure)
- Visual impact chart for baseline vs approved scope changes
- Auto-generated client change order preview + markdown export
- Local persistence (browser storage)

## Stack
- TypeScript
- Vite
- Chart.js
- CSS (custom)

## Local run
```bash
npm install
npm run dev
```

## Research Signals (web + Reddit)
- Freelancers repeatedly report margin collapse from untracked change requests in side-project and micro-SaaS discussions.
- Existing tools are usually heavyweight PM suites, leaving a gap for a focused “scope creep risk calculator.”

## Live URL
https://mibragimov.github.io/scope-creep-guard/
