// controllers/exportController.js
const Transaction = require("../models/Transaction");
const Category = require("../models/Category");
const User = require("../models/User");
const { PDFDocument, StandardFonts } = require("pdf-lib");

exports.exportData = async (req, res) => {
  try {
    const userId = req.user.id;
    const format = req.query.format || "csv";
    const currency = req.query.currency || "NGN";

    // Get all transactions for the user
    const transactions = await Transaction.find({ userId })
      .populate("categoryId", "name")
      .sort({ date: -1 });

    // Format data for export
    const exportData = transactions.map((t) => ({
      Date: t.date.toISOString().split("T")[0],
      Category: t.categoryId.name,
      Type: t.type,
      Amount: `${currency} ${t.amount.toFixed(2)}`,
      Note: t.note || "",
      Created: t.createdAt.toISOString(),
    }));

    if (format === "csv") {
      // Simple CSV generator to avoid json2csv dependency
      const toCsv = (data) => {
        if (!data || data.length === 0) return "";
        const headers = Object.keys(data[0]);
        const escape = (value) => {
          if (value === null || value === undefined) return "";
          const s = String(value);
          return `"${s.replace(/"/g, '""')}"`;
        };
        const rows = data.map((row) =>
          headers.map((h) => escape(row[h])).join(","),
        );
        return headers.join(",") + "\n" + rows.join("\n");
      };

      const csv = toCsv(exportData);
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=spendwise_export_${Date.now()}.csv`,
      );
      return res.send(csv);
    } else if (format === "pdf") {
      // Use pdf-lib to generate a simple PDF without pdfkit/jpeg-exif
      const createPdf = async (rows) => {
        const pdfDoc = await PDFDocument.create();
        const pageSize = { width: 595.28, height: 841.89 }; // A4
        let page = pdfDoc.addPage([pageSize.width, pageSize.height]);
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontSizeTitle = 18;
        const fontSizeText = 11;
        const margin = 50;
        let y = pageSize.height - margin;

        page.drawText("SpendWise Export", {
          x: margin,
          y: y,
          size: fontSizeTitle,
          font,
        });
        y -= fontSizeTitle + 12;

        page.drawText(`Generated on: ${new Date().toLocaleDateString()}`, {
          x: margin,
          y,
          size: fontSizeText,
          font,
        });
        y -= fontSizeText + 6;

        page.drawText(`Currency: ${currency}`, {
          x: margin,
          y,
          size: fontSizeText,
          font,
        });
        y -= fontSizeText + 12;

        // Rows
        rows.forEach((row, index) => {
          const line = `${index + 1}. ${row.Date} - ${row.Category} - ${row.Type} - ${row.Amount}`;
          if (y < margin + fontSizeText) {
            page = pdfDoc.addPage([pageSize.width, pageSize.height]);
            y = pageSize.height - margin;
          }
          page.drawText(line, { x: margin, y, size: fontSizeText, font });
          y -= fontSizeText + 6;
        });

        const pdfBytes = await pdfDoc.save();
        return pdfBytes;
      };

      const pdfBytes = await createPdf(exportData);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=spendwise_export_${Date.now()}.pdf`,
      );
      return res.send(Buffer.from(pdfBytes));
    } else if (format === "excel") {
      // For Excel, you might want to use a library like exceljs
      // This is a simplified version returning JSON
      res.json({
        format: "excel",
        data: exportData,
        metadata: {
          generated: new Date(),
          currency: currency,
          count: exportData.length,
        },
      });
    } else {
      res.status(400).json({ message: "Unsupported export format" });
    }
  } catch (err) {
    console.error("Export error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
