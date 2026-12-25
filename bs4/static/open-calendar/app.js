(function () {
  'use strict';

  const yearInput = document.getElementById('yearInput');
  const calendarForm = document.getElementById('calendarForm');
  const downloadBtn = document.getElementById('downloadBtn');
  const yearError = document.getElementById('yearError');
  const fileMeta = document.getElementById('fileMeta');
  const sizeMeta = document.getElementById('sizeMeta');
  const svgContainer = document.getElementById('svgContainer');
  const pdfFrame = document.getElementById('pdfFrame');
  const sheetPreviewPane = document.getElementById('sheetPreviewPane');
  const pdfPreviewPane = document.getElementById('pdfPreviewPane');
  const tabSheet = document.getElementById('tabSheet');
  const tabPdf = document.getElementById('tabPdf');

  let currentPdfBlob = null;
  let currentPdfUrl = null;
  let currentYear = null;

  function parseYear(rawValue) {
    const trimmed = String(rawValue || '').trim();
    if (!/^\d{1,4}$/.test(trimmed)) {
      return { valid: false, message: 'Please enter a valid whole year between 1 and 9999 (e.g., 2026).' };
    }
    const year = Number.parseInt(trimmed, 10);
    if (!Number.isInteger(year) || year < 1 || year > 9999) {
      return { valid: false, message: 'Year must be between 1 and 9999.' };
    }
    return { valid: true, year };
  }

  function showError(message) {
    yearError.textContent = message;
    yearError.hidden = false;
    yearInput.classList.add('is-invalid');
  }

  function clearError() {
    yearError.textContent = '';
    yearError.hidden = true;
    yearInput.classList.remove('is-invalid');
  }

  function formatBytes(bytes) {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function revokeCurrentUrl() {
    if (currentPdfUrl) {
      URL.revokeObjectURL(currentPdfUrl);
      currentPdfUrl = null;
    }
  }

  function generateForYear(year) {
    const model = window.OpenCalendar.buildCalendarModel(year);
    const svgMarkup = window.OpenCalendar.renderCalendarSvg(model);
    const pdfBlob = window.OpenCalendar.generateCalendarPdfBlob(model);

    revokeCurrentUrl();
    currentPdfBlob = pdfBlob;
    currentPdfUrl = URL.createObjectURL(pdfBlob);
    currentYear = year;

    svgContainer.innerHTML = svgMarkup;
    pdfFrame.src = currentPdfUrl;

    const filename = `OpenCalendar-${year}.pdf`;
    fileMeta.textContent = filename;
    sizeMeta.textContent = `PDF size: ${formatBytes(pdfBlob.size)}`;

    return { pdfBlob, pdfUrl: currentPdfUrl, filename };
  }

  function handlePreview() {
    const parsed = parseYear(yearInput.value);
    if (!parsed.valid) {
      showError(parsed.message);
      yearInput.focus();
      return null;
    }
    clearError();
    return generateForYear(parsed.year);
  }

  function handleDownload() {
    const result = handlePreview();
    if (!result) {
      return;
    }

    const link = document.createElement('a');
    link.href = result.pdfUrl;
    link.download = result.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function setActiveView(view) {
    const isSheet = view === 'sheet';
    sheetPreviewPane.hidden = !isSheet;
    pdfPreviewPane.hidden = isSheet;

    tabSheet.classList.toggle('is-active', isSheet);
    tabSheet.setAttribute('aria-selected', String(isSheet));

    tabPdf.classList.toggle('is-active', !isSheet);
    tabPdf.setAttribute('aria-selected', String(!isSheet));
  }

  calendarForm.addEventListener('submit', function (event) {
    event.preventDefault();
    handlePreview();
  });

  downloadBtn.addEventListener('click', function () {
    handleDownload();
  });

  yearInput.addEventListener('input', function () {
    if (!yearError.hidden) {
      const parsed = parseYear(yearInput.value);
      if (parsed.valid) {
        clearError();
      }
    }
  });

  tabSheet.addEventListener('click', function () {
    setActiveView('sheet');
  });

  tabPdf.addEventListener('click', function () {
    setActiveView('pdf');
  });

  window.addEventListener('beforeunload', revokeCurrentUrl);

  // Render initial preview for the default year on load.
  handlePreview();
}());
