const express = require('express');
const cors = require('cors');
const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ──────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Excel setup ────────────────────────────────────────
const EXCEL_PATH = path.join(__dirname, 'survey_responses.xlsx');

const COLUMNS = [
  { header: 'ID',            key: 'id',           width: 6  },
  { header: 'Full Name',     key: 'fullName',     width: 22 },
  { header: 'Email',         key: 'email',        width: 28 },
  { header: 'Department',    key: 'department',   width: 18 },
  { header: 'Job Title',     key: 'role',         width: 20 },
  { header: 'Satisfaction',  key: 'satisfaction',  width: 18 },
  { header: 'Rating (1-5)',  key: 'rating',       width: 12 },
  { header: 'Recommend (1-10)', key: 'recommend', width: 16 },
  { header: 'Improvements',  key: 'improvements', width: 36 },
  { header: 'Feedback',      key: 'feedback',     width: 44 },
  { header: 'Submitted At',  key: 'createdAt',    width: 22 },
];

// Header style
const HEADER_STYLE = {
  font: { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 },
  fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4A4A4A' } },
  alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
  border: {
    bottom: { style: 'thin', color: { argb: 'FF999999' } },
  },
};

/**
 * Load existing workbook or create a fresh one with headers.
 */
async function getWorkbook() {
  const workbook = new ExcelJS.Workbook();

  if (fs.existsSync(EXCEL_PATH)) {
    await workbook.xlsx.readFile(EXCEL_PATH);
  } else {
    const sheet = workbook.addWorksheet('Responses');
    sheet.columns = COLUMNS;

    // Style the header row
    const headerRow = sheet.getRow(1);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.font = HEADER_STYLE.font;
      cell.fill = HEADER_STYLE.fill;
      cell.alignment = HEADER_STYLE.alignment;
      cell.border = HEADER_STYLE.border;
    });

    await workbook.xlsx.writeFile(EXCEL_PATH);
  }

  return workbook;
}

/**
 * Get the "Responses" sheet from a workbook.
 */
function getSheet(workbook) {
  return workbook.getWorksheet('Responses');
}

// ── Routes ─────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Submit a survey response
app.post('/api/responses', async (req, res) => {
  try {
    const { fullName, email, department, role, satisfaction, rating, recommend, improvements, feedback } = req.body;

    // Basic validation
    if (!fullName || !email || !department || !satisfaction) {
      return res.status(400).json({
        error: 'Missing required fields: fullName, email, department, satisfaction',
      });
    }

    const workbook = await getWorkbook();
    const sheet = getSheet(workbook);

    // Next ID = current row count (row 1 is header)
    const nextId = sheet.rowCount; // rowCount includes header, so this gives us 1-based ID

    const rowData = {
      id: nextId,
      fullName: fullName.trim(),
      email: email.trim(),
      department,
      role: role ? role.trim() : '',
      satisfaction,
      rating: rating || 0,
      recommend: recommend || 5,
      improvements: Array.isArray(improvements) ? improvements.join(', ') : (improvements || ''),
      feedback: feedback ? feedback.trim() : '',
      createdAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    };

    const newRow = sheet.addRow(rowData);

    // Light styling for data rows
    newRow.eachCell((cell) => {
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = {
        bottom: { style: 'hair', color: { argb: 'FFDDDDDD' } },
      };
    });

    // Alternate row shading
    if (nextId % 2 === 0) {
      newRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F7F7' } };
      });
    }

    await workbook.xlsx.writeFile(EXCEL_PATH);

    console.log(`[+] Response #${nextId} saved from ${rowData.fullName}`);

    res.status(201).json({
      message: 'Response recorded successfully',
      response: rowData,
    });
  } catch (err) {
    console.error('Error saving response:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all responses
app.get('/api/responses', async (req, res) => {
  try {
    const workbook = await getWorkbook();
    const sheet = getSheet(workbook);
    const responses = [];

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // skip header
      responses.push({
        id: row.getCell('id').value,
        fullName: row.getCell('fullName').value,
        email: row.getCell('email').value,
        department: row.getCell('department').value,
        role: row.getCell('role').value,
        satisfaction: row.getCell('satisfaction').value,
        rating: row.getCell('rating').value,
        recommend: row.getCell('recommend').value,
        improvements: row.getCell('improvements').value,
        feedback: row.getCell('feedback').value,
        createdAt: row.getCell('createdAt').value,
      });
    });

    // Return newest first
    responses.reverse();

    res.json({ count: responses.length, responses });
  } catch (err) {
    console.error('Error fetching responses:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get aggregate stats
app.get('/api/stats', async (req, res) => {
  try {
    const workbook = await getWorkbook();
    const sheet = getSheet(workbook);

    let totalResponses = 0;
    let totalRating = 0;
    let totalRecommend = 0;
    const departments = new Set();

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      totalResponses++;
      totalRating += Number(row.getCell('rating').value) || 0;
      totalRecommend += Number(row.getCell('recommend').value) || 0;
      const dept = row.getCell('department').value;
      if (dept) departments.add(dept);
    });

    res.json({
      total_responses: totalResponses,
      avg_rating: totalResponses ? +(totalRating / totalResponses).toFixed(1) : 0,
      avg_recommend: totalResponses ? +(totalRecommend / totalResponses).toFixed(1) : 0,
      departments_represented: departments.size,
    });
  } catch (err) {
    console.error('Error fetching stats:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Download the Excel file directly
app.get('/api/download', (req, res) => {
  if (!fs.existsSync(EXCEL_PATH)) {
    return res.status(404).json({ error: 'No responses yet' });
  }
  res.download(EXCEL_PATH, 'survey_responses.xlsx');
});

// ── Start ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n  Survey API running → http://localhost:${PORT}`);
  console.log(`  Excel file        → ${EXCEL_PATH}\n`);
});
