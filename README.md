# BizWapp Frontend

Next.js frontend for the BizWapp WhatsApp Business platform.

## Package Manager

This repository is standardized on **npm** (`package-lock.json` is the single source of truth; `pnpm-lock.yaml` is not used).

- **Node.js**: `>= 22.0.0`
- **npm**: `>= 10.0.0`

## Local Development

```bash
npm ci
npm run dev
```

## Verification Checks

Run the full quality and build suite before pushing:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## CI & Vercel Deployment

- **GitHub Actions** ([ci.yml](.github/workflows/ci.yml)): runs `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` on `main`.
- **Vercel** ([vercel.json](vercel.json)): configured with `installCommand: "npm ci"` and `buildCommand: "npm run build"`. Ensure Vercel Project Settings do not override Install/Build commands with `pnpm`.
