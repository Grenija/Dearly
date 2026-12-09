const PDFDocument = require('pdfkit');

const THEME_PALETTES = {
  'blush-editorial': {
    bg: '#FFF9F5',
    accent: '#C98FA5',
    soft: '#F6DCE5',
    text: '#68545A',
    muted: '#A99AA0',
  },
  'ivory-classic': {
    bg: '#FAF4ED',
    accent: '#B58478',
    soft: '#F2E5DA',
    text: '#5B494E',
    muted: '#9D8E92',
  },
  'lavender-dream': {
    bg: '#FBF9FF',
    accent: '#9A86C0',
    soft: '#E9E1F5',
    text: '#5E536B',
    muted: '#9D93A8',
  },
  'sage-botanical': {
    bg: '#FAFBF8',
    accent: '#7D9B78',
    soft: '#DDE8DA',
    text: '#4E5B50',
    muted: '#8D9A8E',
  },
};

function drawPageBackground(doc, palette) {
  doc.rect(0, 0, doc.page.width, doc.page.height).fill(palette.bg);
  doc
    .rect(24, 24, doc.page.width - 48, doc.page.height - 48)
    .lineWidth(1)
    .strokeColor(palette.soft)
    .stroke();
}

function generateYearbookPdf(yearbook, user) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 56, bottom: 56, left: 56, right: 56 },
      info: {
        Title: yearbook.title || `Dearly Yearbook ${yearbook.year}`,
        Author: user?.name || 'Dearly Sanctuary',
      },
    });

    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const palette = THEME_PALETTES[yearbook.theme] || THEME_PALETTES['blush-editorial'];

    // Cover page
    drawPageBackground(doc, palette);
    doc.moveDown(4);
    doc
      .font('Times-Italic')
      .fontSize(14)
      .fillColor(palette.accent)
      .text('DEARLY DIGITAL YEARBOOK', { align: 'center' });

    doc.moveDown(1);
    doc
      .font('Times-Bold')
      .fontSize(34)
      .fillColor(palette.text)
      .text(yearbook.title || `My ${yearbook.year} Yearbook`, { align: 'center' });

    doc.moveDown(0.5);
    doc
      .font('Times-Italic')
      .fontSize(14)
      .fillColor(palette.muted)
      .text(yearbook.subtitle || 'For the moments you never want to forget.', { align: 'center' });

    doc.moveDown(2);
    doc
      .rect(doc.page.width / 2 - 40, doc.y, 80, 2)
      .fillColor(palette.accent)
      .fill();

    doc.moveDown(2.5);
    if (user?.name) {
      doc
        .font('Helvetica')
        .fontSize(12)
        .fillColor(palette.text)
        .text(`Curated by ${user.name}`, { align: 'center' });
    }
    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor(palette.muted)
      .text(`Edition ${yearbook.year}`, { align: 'center' });

    if (yearbook.introduction) {
      doc.moveDown(3);
      doc
        .font('Times-Roman')
        .fontSize(13)
        .fillColor(palette.text)
        .text(yearbook.introduction, {
          align: 'center',
          width: doc.page.width - 140,
        });
    }

    // Content sections
    const enabledSections = (yearbook.sections || []).filter((s) => s.enabled !== false);
    for (const section of enabledSections) {
      doc.addPage();
      drawPageBackground(doc, palette);

      doc
        .font('Times-Bold')
        .fontSize(22)
        .fillColor(palette.accent)
        .text(section.title);

      doc.moveDown(0.3);
      doc.rect(56, doc.y, 100, 2).fillColor(palette.soft).fill();
      doc.moveDown(0.8);

      if (section.customNote) {
        doc
          .font('Times-Italic')
          .fontSize(12)
          .fillColor(palette.text)
          .text(section.customNote);
        doc.moveDown(0.8);
      }

      const items = Array.isArray(section.items) ? section.items : [];
      if (items.length === 0) {
        doc
          .font('Helvetica')
          .fontSize(11)
          .fillColor(palette.muted)
          .text('No items recorded in this chapter yet.');
      } else {
        for (const item of items.slice(0, 18)) {
          if (doc.y > doc.page.height - 100) {
            doc.addPage();
            drawPageBackground(doc, palette);
          }

          if (typeof item === 'string') {
            doc
              .font('Helvetica')
              .fontSize(11)
              .fillColor(palette.text)
              .text(`• ${item}`);
          } else if (item && typeof item === 'object') {
            const heading = item.title || item.label || item.monthName || 'Memory';
            const sub = item.subtitle || item.author || item.date || item.mood || '';
            const detail = item.summary || item.excerpt || item.quote || item.description || '';

            doc
              .font('Times-Bold')
              .fontSize(13)
              .fillColor(palette.text)
              .text(heading);

            if (sub) {
              doc
                .font('Helvetica')
                .fontSize(10)
                .fillColor(palette.accent)
                .text(String(sub));
            }
            if (detail) {
              doc
                .font('Helvetica')
                .fontSize(10.5)
                .fillColor(palette.text)
                .text(String(detail).slice(0, 320));
            }
          }
          doc.moveDown(0.6);
        }
      }
    }

    // Closing page
    if (yearbook.closingReflection) {
      doc.addPage();
      drawPageBackground(doc, palette);
      doc.moveDown(5);
      doc
        .font('Times-Bold')
        .fontSize(20)
        .fillColor(palette.accent)
        .text('Closing Reflection', { align: 'center' });
      doc.moveDown(1.5);
      doc
        .font('Times-Italic')
        .fontSize(13)
        .fillColor(palette.text)
        .text(yearbook.closingReflection, { align: 'center' });
    }

    doc.end();
  });
}

function generateRecapPdf({ title, subtitle, statsEntries = [], highlights = [], summary = '', user }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 56, bottom: 56, left: 56, right: 56 },
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const palette = THEME_PALETTES['blush-editorial'];
    drawPageBackground(doc, palette);

    doc
      .font('Times-Italic')
      .fontSize(12)
      .fillColor(palette.accent)
      .text('DEARLY MEMORY RECAP', { align: 'center' });
    doc.moveDown(0.4);
    doc
      .font('Times-Bold')
      .fontSize(28)
      .fillColor(palette.text)
      .text(title, { align: 'center' });
    if (subtitle) {
      doc
        .font('Times-Italic')
        .fontSize(13)
        .fillColor(palette.muted)
        .text(subtitle, { align: 'center' });
    }
    if (user?.name) {
      doc.moveDown(0.5);
      doc
        .font('Helvetica')
        .fontSize(11)
        .fillColor(palette.muted)
        .text(`Prepared for ${user.name}`, { align: 'center' });
    }

    doc.moveDown(2);
    doc
      .font('Times-Bold')
      .fontSize(16)
      .fillColor(palette.accent)
      .text('At a Glance');
    doc.moveDown(0.5);

    for (const [label, value] of statsEntries) {
      doc
        .font('Helvetica')
        .fontSize(11.5)
        .fillColor(palette.text)
        .text(`${label}: ${value}`);
      doc.moveDown(0.25);
    }

    if (summary) {
      doc.moveDown(1.2);
      doc
        .font('Times-Bold')
        .fontSize(16)
        .fillColor(palette.accent)
        .text('Personal Reflection');
      doc.moveDown(0.4);
      doc
        .font('Times-Roman')
        .fontSize(12)
        .fillColor(palette.text)
        .text(summary);
    }

    if (highlights.length > 0) {
      doc.moveDown(1.2);
      doc
        .font('Times-Bold')
        .fontSize(16)
        .fillColor(palette.accent)
        .text('Highlights & Achievements');
      doc.moveDown(0.4);
      for (const h of highlights) {
        doc
          .font('Helvetica')
          .fontSize(11.5)
          .fillColor(palette.text)
          .text(`♡ ${h}`);
        doc.moveDown(0.3);
      }
    }

    doc.end();
  });
}

module.exports = {
  generateYearbookPdf,
  generateRecapPdf,
};
