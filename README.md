# Ghori

Ghori is a browser-based time tracker for logging work as you go. Track one task at a time, review how you spent your day, and keep upcoming reminders in view.

## Run locally

Open `index.html` in a browser. To use a local web server, run this command from the project root.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Visit [http://127.0.0.1:8000/](http://127.0.0.1:8000/).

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

Ghori saves time entries, the active timer, and reminders in browser local storage when available. Reopen Ghori at the same address in the same browser profile to see previous days in **History**.

Time tracking and reminders use your device clock. A running timer counts the time while Ghori is closed. A paused timer stays paused when you reopen it.

## Project files

| File | Purpose |
| --- | --- |
| `index.html` | App views and forms |
| `styles.css` | Theme and responsive layout |
| `app.js` | Timer, history, statistics, and reminder logic |
