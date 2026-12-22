# Deployment with Docker

This involves building the docker image locally, pushing it to GitHub Container registry (ghcr.io) and pulling the image in the server.

## Create Personal Access Tokens (PAT) on GitHub

- Settings ➔ Developer settings ➔ Personal access tokens ➔ Tokens (classic) ➔ Generate new token (classic)
  - PAT for dev: `push` with `write:packages` scope.
  - PAT for server: `pull` with `read:packages` scope.

## Build and push image

- `docker build --build-arg NEXT_PUBLIC_SUPABASE_URL=<SUPABASE_PROD_URL> --build-arg NEXT_PUBLIC_COMMIT_SHA=$(git rev-parse HEAD) --build-arg NEXT_PUBLIC_BUILD_DATE=$(TZ=Europe/Berlin date +%F) . --platform linux/amd64 -t ghcr.io/dhbwloerrach/campus-rallye-admin:latest`
  - Build from a clean, pushed commit: the footer shows this commit and links to it on GitHub. Without the build args it shows `Version dev`.
- `docker login ghcr.io` with PAT `push` as password
- `docker push ghcr.io/dhbwloerrach/campus-rallye-admin:latest`
- Verify that the new package landed in https://github.com/orgs/DHBWLoerrach/packages/container/package/campus-rallye-admin
- (Occasionally remove obsolete versions.)

## Deploy on server

- `docker login ghcr.io` with PAT `pull` as password
- `docker pull ghcr.io/dhbwloerrach/campus-rallye-admin:latest`
- `cd /etc/docker-compose/campusrallye`
- `docker compose down && docker compose up -d`
- Check the version in the app's footer: it must match the commit you built.
