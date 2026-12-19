# Rollcall

A second-year attendance planner for MIT Bengaluru. The interface runs in the browser. Each section gets its own timetable and locally saved plan.

## Run locally

Unzip the project, open Terminal in its folder and run:

```sh
python3 tools/site.py
```

Open **http://localhost:8000**. Python 3 is the only requirement. Refresh after editing a timetable.

## Add a section

1. Copy `data/example.json` to `data/section-a.json`. The `_guide` at the top of the example explains each field. It can be removed from your copy.
2. Give the section a unique `id` such as `a-cs1` and a student-facing `label` such as `Section A / CS1`. Enter its actual courses and weekly classes, including room, start/end times and attendance units.
3. Upload the file to `data/`. Repeat for each section. The dropdown lists every valid section and hides the example as soon as any real timetable is available.

Use stable IDs for classes and sections so saved absences continue to match them. One section file represents one student's timetable. If parallel lab batches meet at different times, give each batch a separate selectable file. Each file's weekly slots must have unique IDs and non-overlapping times.

## Term dates

`config/term.json` sets the current semester, calendar bounds and default target. The example starts 4 January 2027. Its estimated final teaching date is 23 April 2027. May stays available for manually adding extra classes. Both end dates are inclusive.

Use `closures` for confirmed days without regular classes. Enter `start`, `end` and a `label` for each closure. A single-day closure has the same start and end. Use `overrides` to map a date to the weekday timetable it follows (e.g. a makeup Saturday following `"Mon"`). Closures take priority. Only classes explicitly added as extras run after the teaching period or during a closure. The supplied closure and override lists are empty.

### Add a new second-year semester

Edit the term ID, semester and dates in `config/term.json`. Back up the previous term's files and replace its section files with those for the new term. The distinct term ID keeps students' saved plans separate. These two commands create a section file and start a preview:

```sh
cp data/example.json data/section-a.json
python3 tools/site.py
```

Fill in the new section's ID, label and timetable in your editor, then refresh the page. Set `provisional` to `false` once the teaching dates are confirmed.

## What gets counted

- Each unmarked class counts as attended in the **semester projection**. It shows the result if the plan plays out, including future classes.
- `units` sets how many attendance entries a meeting contributes. The example uses one for each meeting. For a single indivisible lab with two SLCM entries, use two units. Use separate timed slots if hours can be missed independently.
- **Mark whole day missed** marks every active meeting on that date, including extras added later. Click a missed class to mark just that meeting present. Undoing a missed day clears all absences for that date. Cancelled meetings stay cancelled.
- **Quick entry** adds absences to the earliest matching dates and previews the dates first. Whole weekdays skip partially marked days. Subject entry counts meetings and applies each meeting's units. Both write to the same calendar.
- A cancellation excludes a meeting from the denominator. Restoring it resumes the date's default attendance. Extra classes can be added, cancelled or removed.
- For each subject, the remaining absence allowance in entries is `floor(total × (100 − target) / 100) − missed`. A negative result appears as **Over by**. The gauge is an aggregate across subjects. Check each subject's allowance independently.
- **Days left** starts at the selected date and checks the next occurrences of each weekday until missing another would exceed a subject's allowance. It skips classes already marked missed. Read each weekday as a separate scenario.
- Theme, target, absences, cancellations and extras are stored in the current browser. Reset clears only the selected term and section. Browser storage is local to the site address.

## GitHub Pages

Put the **contents** of the project folder at the root of the Pages publishing branch, with `index.html`, `section-index.json` and `_config.yml` together. Use **Settings → Pages → Deploy from a branch** and select that branch and its root. Use a clean publishing folder when replacing the old site so the old code and community pages are removed from the published files.

The branch build uses Jekyll to enumerate the JSON files in `data/`. Keep Jekyll enabled (remove a pre-existing `.nojekyll` marker from that publishing root). There is no hand-maintained section list, API key or backend. Assets and JSON use relative paths, including under the repository's Pages URL.

For any plain static host or a custom deployment workflow, export once after each data change:

```sh
python3 tools/site.py build --out _site
```

Publish the contents of that output directory. Choose a fresh or empty output directory for each export. The generated section index is plain JSON. Use the included local server for the **source** project.

## Source

| File | Purpose |
| --- | --- |
| `index.html`, `assets/site.css` | Layout, responsive styling and themes |
| `js/engine.js` | Calendar, validation and exact attendance calculations |
| `js/data.js` | Section loading and local persistence |
| `js/view.js`, `js/icons.js` | Calendar, schedule, projection and allowance displays |
| `js/app.js` | Input, dialogs and changes to the plan |
| `config/term.json`, `data/*.json` | Teaching calendar and section timetables |

Run the calculation tests with Node 22.7+:

```sh
node --test tests/attendance.test.mjs
```
