(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./pdf-writer.js'));
  } else {
    root.OpenCalendar = factory(root.PdfWriter);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (PdfWriter) {
  'use strict';

  const PAGE_W_IN = 36;
  const PAGE_H_IN = 24;
  const MM_PER_INCH = 25.4;
  const PT_PER_INCH = 72;
  const PT_PER_MM = PT_PER_INCH / MM_PER_INCH;

  // In Inkscape 0.92+, 1px = 25.4 / 96 mm = 0.75 pt.
  const STROKE_WIDTH_MM = MM_PER_INCH / 96;

  const MONTH_NAMES = [
    '',
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December'
  ];

  const WEEKDAY_ABBRS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  }

  function getDaysInMonth(year, month) {
    const daysByMonth = [
      0,
      31,
      isLeapYear(year) ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31
    ];
    return daysByMonth[month];
  }

  /**
   * Mirrors Python's calendar.Calendar(6).monthdayscalendar(year, month),
   * returning a matrix of weeks starting on Sunday (0 = empty cell).
   */
  function getMonthMatrix(year, month) {
    // Sakamoto's algorithm for proleptic Gregorian calendar (0 = Sun .. 6 = Sat).
    const offsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
    const adjYear = month < 3 ? year - 1 : year;
    const firstWeekday = (
      adjYear +
      Math.floor(adjYear / 4) -
      Math.floor(adjYear / 100) +
      Math.floor(adjYear / 400) +
      offsets[month - 1] +
      1
    ) % 7;

    const totalDays = getDaysInMonth(year, month);

    const weeks = [];
    let currentWeek = new Array(7).fill(0);
    let col = firstWeekday;

    for (let day = 1; day <= totalDays; day++) {
      currentWeek[col] = day;
      col += 1;
      if (col === 7) {
        weeks.push(currentWeek);
        currentWeek = new Array(7).fill(0);
        col = 0;
      }
    }

    if (col > 0) {
      weeks.push(currentWeek);
    }

    return weeks;
  }

  /**
   * Builds all line and text primitives in millimeter coordinates matching create_calendar.py.
   */
  function buildCalendarModel(year) {
    const lines = [];
    const texts = [];

    const cellWidthIn = 9;
    const cellHeightIn = 8;

    for (let month = 1; month <= 12; month++) {
      const colIdx = (month - 1) % 4;
      const rowIdx = Math.floor((month - 1) / 4);
      const cellX = colIdx * cellWidthIn;
      const cellY = rowIdx * cellHeightIn;

      drawMonth(year, month, cellWidthIn, cellHeightIn, cellX, cellY, lines, texts);
    }

    return {
      year,
      page: {
        widthIn: PAGE_W_IN,
        heightIn: PAGE_H_IN,
        widthMm: PAGE_W_IN * MM_PER_INCH,
        heightMm: PAGE_H_IN * MM_PER_INCH,
        widthPt: PAGE_W_IN * PT_PER_INCH,
        heightPt: PAGE_H_IN * PT_PER_INCH
      },
      lines,
      texts
    };
  }

  function drawMonth(year, month, cellWidthIn, cellHeightIn, cellXIn, cellYIn, lines, texts) {
    const widthIn = cellWidthIn - 0.4;
    const heightIn = cellHeightIn - 0.4;
    const xIn = cellXIn + 0.2;
    const yIn = cellYIn + 0.2;

    // Month header ("January 2026")
    const xMonthMm = (xIn + widthIn / 2) * MM_PER_INCH;
    const yMonthMm = yIn * MM_PER_INCH + 9.15 + 7;
    texts.push({
      xMm: xMonthMm,
      yMm: yMonthMm,
      fontSizeMm: 12.69,
      anchor: 'middle',
      text: `${MONTH_NAMES[month]} ${year}`,
      role: 'month'
    });

    // Weekday headers ("Sun" .. "Sat")
    const colWidthIn = widthIn / 7.0;
    const yDayOfWeekMm = (yIn + 1.35) * MM_PER_INCH;
    for (let i = 0; i < 7; i++) {
      const xDayOfWeekMm = (xIn + colWidthIn / 2 + i * colWidthIn) * MM_PER_INCH;
      texts.push({
        xMm: xDayOfWeekMm,
        yMm: yDayOfWeekMm,
        fontSizeMm: 8.46,
        anchor: 'middle',
        text: WEEKDAY_ABBRS[i],
        role: 'weekday'
      });
    }

    // Calendar grid & day numbers
    const calMatrix = getMonthMatrix(year, month);
    const numCol = 7;
    const numRow = calMatrix.length;
    const gridXIn = xIn;
    const gridYIn = yIn + 1.5;
    const gridWIn = widthIn;
    const gridHIn = heightIn - 1.5;

    drawGrid(gridWIn, gridHIn, numCol, numRow, gridXIn, gridYIn, lines);

    for (let row = 0; row < numRow; row++) {
      for (let col = 0; col < numCol; col++) {
        const dayNum = calMatrix[row][col];
        if (dayNum !== 0) {
          drawDayText(gridWIn, gridHIn, numCol, numRow, gridXIn, gridYIn, String(dayNum), col, row, texts);
        }
      }
    }
  }

  function drawGrid(widthIn, heightIn, numCol, numRow, xIn, yIn, lines) {
    for (let i = 0; i <= numCol; i++) {
      const xMm = (xIn + (widthIn / numCol) * i) * MM_PER_INCH;
      const y1Mm = yIn * MM_PER_INCH;
      const y2Mm = (yIn + heightIn) * MM_PER_INCH;
      lines.push({
        x1Mm: xMm,
        y1Mm,
        x2Mm: xMm,
        y2Mm,
        stroke: '#000000',
        strokeWidthMm: STROKE_WIDTH_MM
      });
    }

    for (let i = 0; i <= numRow; i++) {
      const x1Mm = xIn * MM_PER_INCH;
      const x2Mm = (xIn + widthIn) * MM_PER_INCH;
      const yMm = (yIn + (heightIn / numRow) * i) * MM_PER_INCH;
      lines.push({
        x1Mm,
        y1Mm: yMm,
        x2Mm,
        y2Mm: yMm,
        stroke: '#000000',
        strokeWidthMm: STROKE_WIDTH_MM
      });
    }
  }

  function drawDayText(widthIn, heightIn, numCol, numRow, xIn, yIn, label, col, row, texts) {
    const xLocIn = xIn + (widthIn / numCol) * col;
    const yLocIn = yIn + (heightIn / numRow) * row;

    const xLocMm = xLocIn * MM_PER_INCH + 2;
    const yLocMm = yLocIn * MM_PER_INCH + 6.097 + 2;

    texts.push({
      xMm: xLocMm,
      yMm: yLocMm,
      fontSizeMm: 6.34,
      anchor: 'start',
      text: label,
      role: 'day'
    });
  }

  /**
   * Renders the calendar model to an SVG string matching the Inkscape layout.
   */
  function renderCalendarSvg(model) {
    const { page, lines, texts } = model;
    const lineEls = lines.map((line) => (
      `<line x1="${line.x1Mm.toFixed(4)}" y1="${line.y1Mm.toFixed(4)}" ` +
      `x2="${line.x2Mm.toFixed(4)}" y2="${line.y2Mm.toFixed(4)}" ` +
      `stroke="${line.stroke}" stroke-width="${line.strokeWidthMm.toFixed(4)}" />`
    )).join('');

    const textEls = texts.map((item) => (
      `<text x="${item.xMm.toFixed(4)}" y="${item.yMm.toFixed(4)}" ` +
      `font-family="Roboto, Helvetica, Arial, sans-serif" ` +
      `font-size="${item.fontSizeMm.toFixed(4)}" ` +
      `text-anchor="${item.anchor}" fill="#000000">${escapeXml(item.text)}</text>`
    )).join('');

    return (
      `<svg xmlns="http://www.w3.org/2000/svg" ` +
      `viewBox="0 0 ${page.widthMm} ${page.heightMm}" ` +
      `width="100%" height="100%" role="img" aria-label="Yearly calendar for ${model.year}">` +
      `<rect x="0" y="0" width="${page.widthMm}" height="${page.heightMm}" fill="#ffffff" />` +
      `<g id="bk_layer">${lineEls}</g>` +
      `<g id="text_layer">${textEls}</g>` +
      `</svg>`
    );
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Generates a 36" x 24" vector PDF Blob for the given calendar model.
   */
  function generateCalendarPdfBlob(model) {
    if (!PdfWriter || !PdfWriter.PdfDocument) {
      throw new Error('PdfWriter is not loaded.');
    }

    const { page, lines, texts } = model;
    const doc = new PdfWriter.PdfDocument(page.widthPt, page.heightPt);

    doc.setStrokeColor(0, 0, 0);
    doc.setFillColor(0, 0, 0);
    doc.setLineWidth(STROKE_WIDTH_MM * PT_PER_MM);

    for (const line of lines) {
      const x1Pt = line.x1Mm * PT_PER_MM;
      const y1Pt = page.heightPt - line.y1Mm * PT_PER_MM;
      const x2Pt = line.x2Mm * PT_PER_MM;
      const y2Pt = page.heightPt - line.y2Mm * PT_PER_MM;
      doc.drawLine(x1Pt, y1Pt, x2Pt, y2Pt);
    }

    for (const item of texts) {
      const xPt = item.xMm * PT_PER_MM;
      const yPt = page.heightPt - item.yMm * PT_PER_MM;
      const fontSizePt = item.fontSizeMm * PT_PER_MM;
      const align = item.anchor === 'middle' ? 'center' : 'left';
      doc.drawText(item.text, xPt, yPt, fontSizePt, { align });
    }

    return doc.toBlob();
  }

  return {
    PAGE_W_IN,
    PAGE_H_IN,
    MM_PER_INCH,
    PT_PER_INCH,
    MONTH_NAMES,
    WEEKDAY_ABBRS,
    getMonthMatrix,
    buildCalendarModel,
    renderCalendarSvg,
    generateCalendarPdfBlob
  };
}));
