title: OpenCalendar: From Python Inkscape Plugin to JavaScript Web App
slug: opencalendar-js-web-app
date: 2026-12-25 10:10
modified: 2026-12-25 10:10
tags: javascript, python, ai
note: Converting OpenCalendar Inkscape Python plugin to JS web app
related_posts: python-calendar-app, js-timer-app
no: 97

Several years ago, I wrote a [Python Inkscape extension]({filename}/posts/python-calendar-app.md)
(`create_calendar.py`) to generate a full-size 36" x 24" one-page yearly calendar. It worked well,
but it required installing Inkscape and running the Python plugin locally before exporting the drawing
to PDF.

To make it usable anywhere in a browser, I used AI to convert the Python drawing code into a
client-side JavaScript web app. Rather than pulling in heavy external dependencies, the conversion
split the work into a few focused modules:

- **`calendar.js`**: Ports the 4x3 monthly layout, Sunday-first week grids, line stroke width
  (`0.75 pt`), and millimeter/inch coordinates from `create_calendar.py` to produce both an SVG
  sheet preview and PDF drawing commands.
- **`pdf-writer.js`**: A lightweight, self-contained PDF 1.4 writer (`PdfDocument`) that outputs a
  2592 x 1728 pt (36" x 24") vector PDF directly in the browser using standard `Helvetica` font
  metrics.
- **UI (`app.js`, HTML, and CSS)**: Adds a year input (`1`–`9999`), **Preview** tabs (SVG Sheet
  Preview and inline PDF Viewer), and a **Download PDF** button (`OpenCalendar-<year>.pdf`).

You can try the app directly on this site on the [OpenCalendar Web App](/pages/open-calendar.html)
page, and view both the original Python plugin and the JavaScript source code on GitHub at
[https://github.com/georgexyz19/OpenCalendar](https://github.com/georgexyz19/OpenCalendar).
