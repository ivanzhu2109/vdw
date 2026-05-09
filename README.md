# VoiceForge Developer Workbench

Offline-first dashboard for voice assistant project setup, simulation, and analytics.

## Run locally

```bash
npm install
npm run build
npm start
```

The service listens on port `3000`.

## Test

```bash
npm test
```

## Docker

```bash
docker build -t voiceforge-workbench -f Dockerfile .
docker run --rm -p 3000:3000 voiceforge-workbench
```
