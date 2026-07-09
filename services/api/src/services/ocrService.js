const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");
const XLSX = require("xlsx");

function parseMedicineRowsFromText(text) {
  const lines = String(text || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const rows = [];

  for (const line of lines) {
    const pipe = line.split("|").map((x) => x.trim());
    if (pipe.length >= 2) {
      rows.push({
        medicine_name: pipe[0],
        quantity: Number(pipe[1].replace(/[^0-9]/g, "")) || 0,
        rawLine: line
      });
      continue;
    }

    const match = line.match(/^([A-Za-z0-9 .+\-/()]+?)\s{2,}([0-9]{1,5})\b/);
    if (match) {
      rows.push({
        medicine_name: match[1].trim(),
        quantity: Number(match[2]),
        rawLine: line
      });
    }
  }

  return rows.filter((r) => r.medicine_name && r.quantity >= 0);
}

async function parseBillByFile(filePath, originalName, mimeType) {
  const lower = String(originalName || path.basename(filePath)).toLowerCase();

  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) {
    const buffer = fs.readFileSync(filePath);
    const parsed = await pdfParse(buffer);
    const rows = parseMedicineRowsFromText(parsed.text || "");
    return { rows, rawText: parsed.text || "" };
  }

  if (lower.endsWith(".csv") || mimeType.includes("csv") || lower.endsWith(".txt")) {
    const content = fs.readFileSync(filePath, "utf8");
    const rows = parseMedicineRowsFromText(content);
    return { rows, rawText: content };
  }

  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    const rows = jsonRows.map((r) => ({
      medicine_name: String(r.medicine_name || r.name || r.Medicine || "").trim(),
      quantity: Number(r.quantity || r.qty || r.Qty || 0)
    })).filter((r) => r.medicine_name);

    return { rows, rawText: JSON.stringify(jsonRows).slice(0, 1200) };
  }

  throw Object.assign(new Error("Unsupported bill file type"), { status: 400 });
}

module.exports = { parseBillByFile };
