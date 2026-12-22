# Deployment with Docker

A GitHub Actions workflow builds the Docker image and pushes it to the GitHub Container registry (ghcr.io). The server then pulls the image. Building locally is only a fallback.

## Create Personal Access Tokens (PAT) on GitHub

- Settings ➔ Developer settings ➔ Personal access tokens ➔ Tokens (classic) ➔ Generate new token (classic)
  - PAT for dev: `push` with `write:packages` scope (only needed for local builds).
  - PAT for server: `pull` with `read:packages` scope.

## Build with GitHub Actions

One-time setup:

- Set the repository variable `NEXT_PUBLIC_SUPABASE_URL` (Settings ➔ Secrets and variables ➔ Actions ➔ Variables).
- If pushing the image fails with `403`: open the package settings ➔ Manage Actions access and give this repository the role `Write`.

For each build:

- Actions ➔ "Build and push Docker image" ➔ Run workflow ➔ branch `main`. The workflow only runs when started manually. Every run overwrites `latest`, even when started from another branch.
- The image is tagged with `latest` and the full commit SHA.

## Build and push image locally (fallback)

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

## Roll back

Images built by the workflow can be restored by their commit SHA. On the server:

- `docker pull ghcr.io/dhbwloerrach/campus-rallye-admin:<FULL_COMMIT_SHA>`
- `docker tag ghcr.io/dhbwloerrach/campus-rallye-admin:<FULL_COMMIT_SHA> ghcr.io/dhbwloerrach/campus-rallye-admin:latest`
- `cd /etc/docker-compose/campusrallye`
- `docker compose down && docker compose up -d`
