# Circuit Lab ESP32 compile server

Truck Lab sends your ESP32-C3 (truck) and ESP32-S3 (remote) sketches here. This server compiles them
with the **real** ESP32 Arduino core, version 3.x, the same one the Arduino IDE uses, and sends back
the exact errors and warnings. If a sketch compiles, Truck Lab runs it on the simulated boards.

It runs on **Google Cloud Run**, separate from the Uno compile server on Render, so nothing here can
slow down or break your students' Uno compiles.

You do this once. It takes about 30 minutes, most of it waiting. You only need a browser.

---

## Part 1. Make a Google Cloud project (10 minutes)

1. Go to **console.cloud.google.com** and sign in with your Google account.
2. If it asks, agree to the terms and pick **Philippines**.
3. At the top left, click the project list (it may say **Select a project**), then **New project**.
   Name it `circuit-lab`. Click **Create**, then make sure `circuit-lab` is selected at the top.
4. Cloud Run needs a billing account, even for the free tier. In the menu (☰), open **Billing**,
   then **Link a billing account** and follow the steps. Google asks for a card here.
   New accounts usually get free credits. This server stays inside the free monthly allowance
   for a class, apart from storing its 1 GB image, which costs a few cents a month at most.
5. Safety net: in **Billing**, open **Budgets & alerts**, click **Create budget**, and set the
   amount to **₱60**. Google then emails you if spending ever gets near it.

## Part 2. Start the server (20 minutes, mostly waiting)

1. At the top right of the console, click the **Activate Cloud Shell** button (a small `>_` icon).
   A terminal opens at the bottom of the page. Wait until it shows a line ending in `$`.
2. Copy this whole block, paste it into Cloud Shell, and press Enter:

   ```
   git clone -b esp32 https://github.com/RENO1224/circuit-lab-compiler
   cd circuit-lab-compiler/esp32
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
   gcloud artifacts repositories describe cloud-run-source-deploy --location asia-east1 >/dev/null 2>&1 || gcloud artifacts repositories create cloud-run-source-deploy --repository-format docker --location asia-east1
   gcloud builds submit --region asia-east1 --config cloudbuild.yaml .
   gcloud run deploy circuit-lab-esp32 --image asia-east1-docker.pkg.dev/$(gcloud config get-value project)/cloud-run-source-deploy/circuit-lab-esp32 --region asia-east1 --memory 2Gi --cpu 2 --cpu-boost --concurrency 4 --timeout 300 --min-instances 0 --max-instances 3 --allow-unauthenticated
   ```

   The build has up to 60 minutes (`cloudbuild.yaml`). A plain `gcloud run deploy --source .` gets
   only 10, which is not enough for the ESP32 core.
3. If it asks **Do you want to continue (Y/n)?** or to create an Artifact Registry repository, type `Y`
   and press Enter.
4. Wait. Building takes about 20 to 30 minutes, because it downloads and builds the ESP32 core. The build also compiles your truck and remote sketches as a test. If that test fails,
   the build stops and nothing goes live.
5. When it finishes it prints a line like
   `Service URL: https://circuit-lab-esp32-xxxxxxxx.asia-east1.run.app`. **Copy that address.**
6. Check it: open the address with `/health` on the end in a new tab. You should see
   `"ok":true` and `"ready":true`.
7. Send the address to me (Claude). I build it into Circuit Lab, so nobody has to type it.

---

## How it behaves

- **Sleeping:** when nobody has compiled for about 15 minutes, Cloud Run stops the server. The first
  compile after that takes about 20 to 40 seconds while it starts. After that, a compile takes a
  few seconds.
- **Up to three servers:** `--max-instances 3` lets Google start at most three copies when a whole
  section compiles at once (4 compiles each, so about 12 at the same time). It is a ceiling, so
  the cost can't run away. Extra compiles wait their turn and the lab retries by itself.
- **Limits:** each device can compile 12 times a minute.

## Updating it later

Open Cloud Shell and paste:

```
cd ~/circuit-lab-compiler && git pull && cd esp32
gcloud builds submit --region asia-east1 --config cloudbuild.yaml .
gcloud run deploy circuit-lab-esp32 --image asia-east1-docker.pkg.dev/$(gcloud config get-value project)/cloud-run-source-deploy/circuit-lab-esp32 --region asia-east1
```

## Testing without the real core

`npm test` runs the server against a small stand-in for arduino-cli (`test/mock-cli.js`), so the
request handling, error parsing and limits can be checked on any computer.
