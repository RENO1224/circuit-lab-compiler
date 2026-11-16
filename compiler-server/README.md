# Circuit Lab compile server

This small server turns a student's Arduino sketch into the same machine code a real Arduino Uno runs.
Circuit Lab's **Real Arduino mode** (Workbench and Robotics Club only) sends the sketch here, gets the
machine code back, and runs it on a simulated Uno chip in the browser.

It is free to host on Render. You do this once. It takes about 20 minutes, most of it waiting.

---

## Part 1. Put the files on GitHub (5 minutes)

1. Go to **github.com** and sign in (or click **Sign up** and make a free account).
2. Click the **+** at the top right, then **New repository**.
3. Repository name: `circuit-lab-compiler`. Choose **Public** or **Private** (either works).
   Leave everything else as it is. Click **Create repository**.
4. On the next page, click the link **uploading an existing file**.
5. Open the `circuit-lab-compiler` folder on your computer. Select **everything inside it**
   (the files and the `libraries` folder) and drag it all onto the GitHub page.
6. Wait until every file shows in the list, then click **Commit changes**.
7. Check: the repository page should now show `Dockerfile`, `render.yaml`, `server.js`,
   `builder.js` and a `libraries` folder. If `libraries` is missing, drag that folder in again.

## Part 2. Start the server on Render (15 minutes, mostly waiting)

1. Go to **render.com** and click **Get Started**. Choose **GitHub** to sign up, and allow Render
   to see your `circuit-lab-compiler` repository when it asks.
2. In the Render dashboard, click **New +**, then **Blueprint**.
3. Pick the `circuit-lab-compiler` repository. Render reads the `render.yaml` file and shows one
   service called **circuit-lab-compiler** on the **Free** plan.
4. Click **Apply** (or **Deploy Blueprint**).
5. Wait. The first build takes about 5 to 10 minutes. When it finishes, the service says **Live**.
6. At the top of the service page there is a web address like
   `https://circuit-lab-compiler.onrender.com` (yours may have extra letters). **Copy it.**
7. Check it works: open that address with `/health` on the end, for example
   `https://circuit-lab-compiler.onrender.com/health`.
   You should see a line that starts with `{"ok":true` and has `"ready":true` in it.

The free plan should not need a credit card. If Render insists on one, stop and tell me before you enter it.

## Part 3. Connect Circuit Lab (1 minute)

1. Open Circuit Lab and go to **Teacher**, then **Settings**.
2. Find **Real Arduino compile server** and paste the address you copied (without `/health`).
3. Click **Test**. It should say **Compiler is ready**.
4. Send the address to me (Claude) as well, and I will build it into the app so students never
   have to type it.

---

## Before each class: wake it up

On the free plan, the server **falls asleep after 15 minutes with no use**. Waking takes about
**1 minute**. Circuit Lab handles this by itself (it shows "Waking the compiler..." and keeps
trying), but it is nicer for students if it is already awake.

**About 2 minutes before class**, do one of these:

- In Circuit Lab: **Teacher > Settings > Wake the compiler**, or
- Open your server address with `/health` on the end in any browser tab.

Once it is awake it stays awake as long as students keep compiling.

## Good to know

- **Free hours:** Render gives 750 free hours each month. A sleeping server uses none.
  One server that is awake all day, every day, uses about 744 hours, so you will not run out.
- **Speed:** a sketch compiles in under a second once the server is awake. A sketch that was
  compiled before comes back instantly, because the server remembers it.
- **A whole class at once:** the server takes turns, two sketches at a time. 30 students pressing
  Compile together all get an answer within a few seconds.
- **Too many presses:** one device can compile 20 times a minute. That is plenty for a student.
- **Libraries students can use:** Servo, LiquidCrystal, LiquidCrystal_I2C, Wire, SPI, EEPROM,
  SoftwareSerial, DHT (DHT11 and DHT22), IRremote, Adafruit_NeoPixel, LedControl (MAX7219 8x8
  matrix), Keypad, Stepper, Adafruit_GFX and Adafruit_SSD1306 (the 0.96" OLED). A sketch that asks for any other library gets a clear message saying it is not
  available.
- **Privacy:** sketches are not saved to disk. The server keeps the last few hundred results in
  memory only, and forgets them when it sleeps. No names or logins are sent.
- **Updating:** if I send you a new version, upload the changed files to the same GitHub
  repository (Part 1, steps 4 to 6). Render rebuilds by itself.

## If something goes wrong

| What you see | What to do |
|---|---|
| Render build says **Failed** | Click **Logs**, copy the last 20 lines, and send them to me. |
| `/health` page spins for a minute | It is waking up. Wait, then refresh. |
| `/health` shows `"ready":false` | It is still getting ready. Refresh after 30 seconds. |
| Circuit Lab says **Can't reach the compiler** | Check the address in Teacher > Settings has no spaces and starts with `https://`. |

## For anyone technical

- `GET /health` returns `{ok, ready, queue, busy, up}`.
- `POST /compile` with JSON `{code, device}` returns `{ok:true, hex, flash, ram}` or
  `{ok:false, errors:[{line, col, msg}]}`.
- The sketch is turned into C++ the way the Arduino IDE does it (adds `#include <Arduino.h>` and
  function prototypes, keeps line numbers with `#line`), then compiled with avr-gcc 7.3 for an
  ATmega328P at 16 MHz, the same compiler version the Arduino IDE uses.
- Settings (Render > Environment): `ALLOW_ORIGINS` (default `*`), `MAX_JOBS` (default 2),
  `PER_DEVICE` (default 20 a minute), `PER_SCHOOL` (default 400 a minute).
- See NOTICES.md for licenses.
