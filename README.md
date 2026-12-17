# Ghori

Ghori is a time tracker for logging work as you go. Track one task at a time, review how you spent your day, and keep upcoming reminders in view.

## Run locally

Open `index.html` in a browser. To use a local web server, run this command from the project root.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Visit [http://127.0.0.1:8000/](http://127.0.0.1:8000/).

## Build the Windows installer

With Node.js 24 LTS installed on a Windows x64 build machine, run these commands from the project root.

```powershell
Set-Location desktop
npm ci
npm run make
```

Run `desktop/out/make/squirrel.windows/x64/Ghori Setup.exe` to install Ghori. The installer includes the Electron runtime. Run `npm start` from `desktop` to open the app during development.

## Features

- **Today** lets you start, pause, resume, switch, and end tasks. Ghori logs each work interval separately, so pauses show up as gaps in the day timeline.
- **History** lists completed intervals and lets you add or edit the task, start time, and end time.
- **Statistics** shows total time, activity bars, a time-by-task chart, and a day timeline. Choose **Today**, **Last 7 days**, or **Last 30 days**.
- **Reminders** have an event name, date, and time, with optional notes, a linked task, and daily, weekly, or monthly repeats.

### Manage reminders

Enable **Show on Today** to display the next occurrence during the 48 hours before it is due.

- **Dismiss** hides the current occurrence from Today.
- **Cancel** stops future occurrences and leaves the reminder marked **Canceled**.
- **Delete** removes the reminder after confirmation.

## Storage

Ghori stores time entries, the active timer, and reminders on your device. The browser and desktop versions each have their own records. In the browser, reopen Ghori at the same address in the same browser profile to see previous days in **History**.

Time tracking and reminders use your device clock. A running timer counts the time while Ghori is closed. A paused timer stays paused when you reopen it.

To move records to the desktop app, use **History → Export data** in the browser version and **History → Import data** in the desktop app. Backups include completed time intervals and reminders. Import adds those records to your existing log and skips matching records.

## Project files

| File | Purpose |
| --- | --- |
| `index.html` | App views and forms |
| `styles.css` | Theme and responsive layout |
| `app.js` | Timer, history, statistics, and reminder logic |
| `desktop/` | Electron launcher and Windows installer configuration |
