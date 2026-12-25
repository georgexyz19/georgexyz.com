(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PdfWriter = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Standard Adobe Helvetica AFM character widths (1/1000 em) for printable ASCII.
  const HELVETICA_WIDTHS = {
    32: 278, 33: 278, 34: 355, 35: 556, 36: 556, 37: 889, 38: 667, 39: 191,
    40: 333, 41: 333, 42: 389, 43: 584, 44: 278, 45: 333, 46: 278, 47: 278,
    48: 556, 49: 556, 50: 556, 51: 556, 52: 556, 53: 556, 54: 556, 55: 556,
    56: 556, 57: 556, 58: 278, 59: 278, 60: 584, 61: 584, 62: 584, 63: 556,
    64: 1015, 65: 667, 66: 667, 67: 722, 68: 722, 69: 667, 70: 611, 71: 778,
    72: 722, 73: 278, 74: 500, 75: 667, 76: 556, 77: 833, 78: 722, 79: 778,
    80: 667, 81: 778, 82: 722, 83: 667, 84: 611, 85: 722, 86: 667, 87: 944,
    88: 667, 89: 667, 90: 611, 91: 278, 92: 278, 93: 278, 94: 469, 95: 556,
    96: 333, 97: 556, 98: 556, 99: 500, 100: 556, 101: 556, 102: 278, 103: 556,
    104: 556, 105: 222, 106: 222, 107: 500, 108: 222, 109: 833, 110: 556, 111: 556,
    112: 556, 113: 556, 114: 333, 115: 500, 116: 278, 117: 556, 118: 500, 119: 722,
    120: 500, 121: 500, 122: 500, 123: 334, 124: 260, 125: 334, 126: 584
  };

  function formatNumber(n) {
    return Number(n.toFixed(4)).toString();
  }

  function escapePdfString(str) {
    return String(str)
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function measureHelveticaWidthPt(text, fontSizePt) {
    let units = 0;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      units += HELVETICA_WIDTHS[code] || 556;
    }
    return (units / 1000) * fontSizePt;
  }

  /**
   * Minimal single-page PDF 1.4 writer using standard Helvetica font.
   * Coordinates are in PDF points (origin at bottom-left, y increasing upward).
   */
  class PdfDocument {
    constructor(widthPt, heightPt) {
      this.widthPt = widthPt;
      this.heightPt = heightPt;
      this.commands = [];
    }

    setStrokeColor(r, g, b) {
      this.commands.push(`${formatNumber(r)} ${formatNumber(g)} ${formatNumber(b)} RG`);
    }

    setFillColor(r, g, b) {
      this.commands.push(`${formatNumber(r)} ${formatNumber(g)} ${formatNumber(b)} rg`);
    }

    setLineWidth(widthPt) {
      this.commands.push(`${formatNumber(widthPt)} w`);
    }

    drawLine(x1Pt, y1Pt, x2Pt, y2Pt) {
      this.commands.push(
        `${formatNumber(x1Pt)} ${formatNumber(y1Pt)} m ${formatNumber(x2Pt)} ${formatNumber(y2Pt)} l S`
      );
    }

    drawText(text, xPt, yPt, fontSizePt, options) {
      const align = (options && options.align) || 'left';
      let drawX = xPt;
      if (align === 'center') {
        drawX -= measureHelveticaWidthPt(text, fontSizePt) / 2;
      } else if (align === 'right') {
        drawX -= measureHelveticaWidthPt(text, fontSizePt);
      }
      this.commands.push(
        `BT /F1 ${formatNumber(fontSizePt)} Tf ${formatNumber(drawX)} ${formatNumber(yPt)} Td (${escapePdfString(text)}) Tj ET`
      );
    }

    toUint8Array() {
      const encoder = new TextEncoder();
      const contentStream = this.commands.join('\n') + '\n';
      const contentLength = encoder.encode(contentStream).length;
      const objects = [
        '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
        '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
        `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${formatNumber(this.widthPt)} ${formatNumber(this.heightPt)}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
        '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
        `5 0 obj\n<< /Length ${contentLength} >>\nstream\n${contentStream}endstream\nendobj\n`
      ];

      const chunks = [];
      let byteOffset = 0;

      const pushText = (str) => {
        const bytes = encoder.encode(str);
        chunks.push(bytes);
        byteOffset += bytes.length;
      };

      pushText('%PDF-1.4\n');

      const offsets = [0];
      for (const obj of objects) {
        offsets.push(byteOffset);
        pushText(obj);
      }

      const xrefOffset = byteOffset;
      pushText(`xref\n0 ${objects.length + 1}\n`);
      pushText('0000000000 65535 f \n');
      for (let i = 1; i <= objects.length; i++) {
        const off = String(offsets[i]).padStart(10, '0');
        pushText(`${off} 00000 n \n`);
      }

      pushText(
        `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
      );

      const output = new Uint8Array(byteOffset);
      let pos = 0;
      for (const chunk of chunks) {
        output.set(chunk, pos);
        pos += chunk.length;
      }
      return output;
    }

    toBlob() {
      return new Blob([this.toUint8Array()], { type: 'application/pdf' });
    }
  }

  return {
    PdfDocument,
    measureHelveticaWidthPt
  };
}));
