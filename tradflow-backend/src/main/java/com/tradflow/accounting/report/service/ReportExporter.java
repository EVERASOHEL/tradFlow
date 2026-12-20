package com.tradflow.accounting.report.service;

import tools.jackson.databind.ObjectMapper;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfPageEventHelper;
import com.lowagie.text.pdf.PdfWriter;
import com.lowagie.text.pdf.ColumnText;
import com.tradflow.accounting.report.dto.ReportDtos.*;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.DataFormat;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class ReportExporter {

    private final ObjectMapper objectMapper;

    public byte[] export(ReportPreviewResponse report, ExportFormat format) {
        return switch (format) {
            case PDF -> exportPdf(report);
            case XLSX -> exportExcel(report);
            case CSV -> exportCsv(report);
            case JSON -> exportJson(report);
        };
    }

    public byte[] exportPdf(ReportPreviewResponse report) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4.rotate(), 24f, 24f, 24f, 30f);
            PdfWriter writer = PdfWriter.getInstance(doc, out);
            writer.setPageEvent(new FooterPageNumberEvent(report.getCompanyName()));
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14f, Color.WHITE);
            Font subFont = FontFactory.getFont(FontFactory.HELVETICA, 9f, new Color(219, 234, 254));
            Font filterFont = FontFactory.getFont(FontFactory.HELVETICA, 8.5f, new Color(51, 65, 85));
            Font kpiLblFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 7.5f, new Color(100, 116, 139));
            Font kpiValFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10f, new Color(15, 23, 42));
            Font thFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8f, Color.WHITE);
            Font tdFont = FontFactory.getFont(FontFactory.HELVETICA, 7.8f, new Color(15, 23, 42));
            Font totalFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8f, new Color(15, 23, 42));

            // Header Banner
            PdfPTable banner = new PdfPTable(1);
            banner.setWidthPercentage(100f);
            PdfPCell bannerCell = new PdfPCell();
            bannerCell.setBackgroundColor(new Color(15, 39, 92));
            bannerCell.setPadding(10f);
            bannerCell.setBorder(Rectangle.NO_BORDER);
            Paragraph pTitle = new Paragraph(report.getReportTitle(), titleFont);
            String meta = (report.getCompanyName() != null ? report.getCompanyName() : "TradeFlow ERP")
                    + (report.getGstin() != null && !report.getGstin().isBlank() ? "  |  GSTIN: " + report.getGstin() : "")
                    + "  |  Generated: " + report.getGeneratedAt()
                    + "  |  Records: " + report.getTotalRecords();
            Paragraph pSub = new Paragraph(meta, subFont);
            pSub.setSpacingBefore(3f);
            bannerCell.addElement(pTitle);
            bannerCell.addElement(pSub);
            banner.addCell(bannerCell);
            doc.add(banner);

            Paragraph pFilter = new Paragraph(report.getFilterSummary(), filterFont);
            pFilter.setSpacingBefore(5f);
            pFilter.setSpacingAfter(6f);
            doc.add(pFilter);

            // KPI Summary Strip
            if (report.getKpis() != null && !report.getKpis().isEmpty()) {
                PdfPTable kpiTable = new PdfPTable(report.getKpis().size());
                kpiTable.setWidthPercentage(100f);
                kpiTable.setSpacingAfter(8f);
                for (ReportKpi k : report.getKpis()) {
                    PdfPCell c = new PdfPCell();
                    c.setBackgroundColor(new Color(248, 250, 252));
                    c.setBorderColor(new Color(203, 213, 225));
                    c.setPadding(6f);
                    Paragraph kl = new Paragraph(k.getLabel().toUpperCase(Locale.ENGLISH), kpiLblFont);
                    Paragraph kv = new Paragraph(sanitizePdfCurrency(k.getValue()), kpiValFont);
                    kv.setSpacingBefore(2f);
                    c.addElement(kl);
                    c.addElement(kv);
                    kpiTable.addCell(c);
                }
                doc.add(kpiTable);
            }

            // Data Table
            List<ReportColumn> cols = report.getColumns();
            PdfPTable table = new PdfPTable(cols.size());
            table.setWidthPercentage(100f);
            table.setHeaderRows(1);

            for (ReportColumn col : cols) {
                PdfPCell th = new PdfPCell(new Phrase(sanitizePdfCurrency(col.getLabel()), thFont));
                th.setBackgroundColor(new Color(30, 58, 138));
                th.setBorderColor(new Color(148, 163, 184));
                th.setPadding(5f);
                th.setHorizontalAlignment(toPdfAlign(col.getAlign()));
                th.setVerticalAlignment(Element.ALIGN_MIDDLE);
                table.addCell(th);
            }

            int idx = 0;
            for (Map<String, Object> row : report.getRows()) {
                Color bg = (idx % 2 == 1) ? new Color(248, 250, 252) : Color.WHITE;
                for (ReportColumn col : cols) {
                    String txt = sanitizePdfCurrency(formatCellText(row.get(col.getKey()), col));
                    PdfPCell td = new PdfPCell(new Phrase(txt, tdFont));
                    td.setBackgroundColor(bg);
                    td.setBorderColor(new Color(226, 232, 240));
                    td.setPadding(4.5f);
                    td.setHorizontalAlignment(toPdfAlign(col.getAlign()));
                    td.setVerticalAlignment(Element.ALIGN_MIDDLE);
                    table.addCell(td);
                }
                idx++;
            }

            if (report.getTotalsRow() != null && !report.getTotalsRow().isEmpty()) {
                for (ReportColumn col : cols) {
                    Object val = report.getTotalsRow().get(col.getKey());
                    String txt = val == null ? "" : sanitizePdfCurrency(formatCellText(val, col));
                    PdfPCell td = new PdfPCell(new Phrase(txt, totalFont));
                    td.setBackgroundColor(new Color(241, 245, 249));
                    td.setBorderColor(new Color(148, 163, 184));
                    td.setPadding(5.5f);
                    td.setHorizontalAlignment(toPdfAlign(col.getAlign()));
                    table.addCell(td);
                }
            }

            doc.add(table);
            doc.close();
            return out.toByteArray();
        } catch (DocumentException e) {
            throw new IllegalStateException("Failed to generate report PDF: " + e.getMessage(), e);
        } catch (Exception e) {
            throw new IllegalStateException("Unexpected error exporting report PDF", e);
        }
    }

    public byte[] exportExcel(ReportPreviewResponse report) {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet(safeSheetName(report.getReportTitle()));
            List<ReportColumn> cols = report.getColumns();
            int lastCol = Math.max(0, cols.size() - 1);

            CellStyle titleStyle = wb.createCellStyle();
            org.apache.poi.ss.usermodel.Font titleFont = wb.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 13);
            titleFont.setColor(IndexedColors.WHITE.getIndex());
            titleStyle.setFont(titleFont);
            titleStyle.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
            titleStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            titleStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            CellStyle metaStyle = wb.createCellStyle();
            org.apache.poi.ss.usermodel.Font metaFont = wb.createFont();
            metaFont.setItalic(true);
            metaFont.setFontHeightInPoints((short) 9);
            metaStyle.setFont(metaFont);

            CellStyle headerStyle = wb.createCellStyle();
            org.apache.poi.ss.usermodel.Font headerFont = wb.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.ROYAL_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setBorderBottom(BorderStyle.THIN);
            headerStyle.setBorderTop(BorderStyle.THIN);
            headerStyle.setBorderLeft(BorderStyle.THIN);
            headerStyle.setBorderRight(BorderStyle.THIN);

            DataFormat fmt = wb.createDataFormat();

            CellStyle textCellStyle = createBorderStyle(wb);
            CellStyle numCellStyle = createBorderStyle(wb);
            numCellStyle.setAlignment(HorizontalAlignment.RIGHT);
            numCellStyle.setDataFormat(fmt.getFormat("#,##0.00"));

            CellStyle totalTextStyle = createBorderStyle(wb);
            org.apache.poi.ss.usermodel.Font boldFont = wb.createFont();
            boldFont.setBold(true);
            totalTextStyle.setFont(boldFont);
            totalTextStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            totalTextStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            CellStyle totalNumStyle = wb.createCellStyle();
            totalNumStyle.cloneStyleFrom(totalTextStyle);
            totalNumStyle.setAlignment(HorizontalAlignment.RIGHT);
            totalNumStyle.setDataFormat(fmt.getFormat("#,##0.00"));

            int rowIdx = 0;

            Row rTitle = sheet.createRow(rowIdx++);
            rTitle.setHeightInPoints(24);
            Cell cTitle = rTitle.createCell(0);
            cTitle.setCellValue(report.getReportTitle() + " — " + report.getCompanyName());
            cTitle.setCellStyle(titleStyle);
            if (lastCol > 0) {
                sheet.addMergedRegion(new CellRangeAddress(0, 0, 0, lastCol));
            }

            Row rMeta = sheet.createRow(rowIdx++);
            Cell cMeta = rMeta.createCell(0);
            cMeta.setCellValue(report.getFilterSummary() + "  |  Generated: " + report.getGeneratedAt());
            cMeta.setCellStyle(metaStyle);
            if (lastCol > 0) {
                sheet.addMergedRegion(new CellRangeAddress(1, 1, 0, lastCol));
            }

            rowIdx++; // spacer

            int headerRowIdx = rowIdx;
            Row rHead = sheet.createRow(rowIdx++);
            rHead.setHeightInPoints(20);
            for (int c = 0; c < cols.size(); c++) {
                Cell cell = rHead.createCell(c);
                cell.setCellValue(cols.get(c).getLabel());
                cell.setCellStyle(headerStyle);
            }

            for (Map<String, Object> dataRow : report.getRows()) {
                Row r = sheet.createRow(rowIdx++);
                for (int c = 0; c < cols.size(); c++) {
                    ReportColumn col = cols.get(c);
                    Object raw = dataRow.get(col.getKey());
                    Cell cell = r.createCell(c);
                    writeExcelCell(cell, raw, col, textCellStyle, numCellStyle);
                }
            }

            if (report.getTotalsRow() != null && !report.getTotalsRow().isEmpty()) {
                Row rTot = sheet.createRow(rowIdx);
                for (int c = 0; c < cols.size(); c++) {
                    ReportColumn col = cols.get(c);
                    Object raw = report.getTotalsRow().get(col.getKey());
                    Cell cell = rTot.createCell(c);
                    writeExcelCell(cell, raw == null ? "" : raw, col, totalTextStyle, totalNumStyle);
                }
            }

            sheet.createFreezePane(0, headerRowIdx + 1);
            for (int c = 0; c < cols.size(); c++) {
                sheet.autoSizeColumn(c);
                int width = sheet.getColumnWidth(c);
                sheet.setColumnWidth(c, Math.min(Math.max(width + 512, 3200), 12000));
            }

            wb.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate Excel workbook: " + e.getMessage(), e);
        }
    }

    public byte[] exportCsv(ReportPreviewResponse report) {
        StringBuilder sb = new StringBuilder();
        // UTF-8 BOM so Microsoft Excel detects UTF-8 and ₹ currency properly
        sb.append('\uFEFF');

        List<ReportColumn> cols = report.getColumns();
        for (int i = 0; i < cols.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(csvEscape(cols.get(i).getLabel()));
        }
        sb.append("\r\n");

        for (Map<String, Object> row : report.getRows()) {
            for (int i = 0; i < cols.size(); i++) {
                if (i > 0) sb.append(',');
                sb.append(csvEscape(formatCellText(row.get(cols.get(i).getKey()), cols.get(i))));
            }
            sb.append("\r\n");
        }

        if (report.getTotalsRow() != null && !report.getTotalsRow().isEmpty()) {
            for (int i = 0; i < cols.size(); i++) {
                if (i > 0) sb.append(',');
                Object val = report.getTotalsRow().get(cols.get(i).getKey());
                sb.append(csvEscape(val == null ? "" : formatCellText(val, cols.get(i))));
            }
            sb.append("\r\n");
        }

        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public byte[] exportJson(ReportPreviewResponse report) {
        try {
            return objectMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(report);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize JSON report: " + e.getMessage(), e);
        }
    }

    private void writeExcelCell(Cell cell, Object raw, ReportColumn col, CellStyle textStyle, CellStyle numStyle) {
        if (raw instanceof BigDecimal bd && ("currency".equals(col.getType()) || "number".equals(col.getType()))) {
            cell.setCellValue(bd.doubleValue());
            cell.setCellStyle(numStyle);
        } else if (raw instanceof Number num && ("currency".equals(col.getType()) || "number".equals(col.getType()))) {
            cell.setCellValue(num.doubleValue());
            cell.setCellStyle(numStyle);
        } else {
            cell.setCellValue(raw == null ? "" : raw.toString());
            cell.setCellStyle(textStyle);
        }
    }

    private static CellStyle createBorderStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        s.setBorderBottom(BorderStyle.THIN);
        s.setBorderTop(BorderStyle.THIN);
        s.setBorderLeft(BorderStyle.THIN);
        s.setBorderRight(BorderStyle.THIN);
        s.setBottomBorderColor(IndexedColors.GREY_25_PERCENT.getIndex());
        s.setTopBorderColor(IndexedColors.GREY_25_PERCENT.getIndex());
        s.setLeftBorderColor(IndexedColors.GREY_25_PERCENT.getIndex());
        s.setRightBorderColor(IndexedColors.GREY_25_PERCENT.getIndex());
        return s;
    }

    private static String formatCellText(Object raw, ReportColumn col) {
        if (raw == null) return "";
        if (raw instanceof BigDecimal bd) {
            return bd.toPlainString();
        }
        return raw.toString();
    }

    private static String sanitizePdfCurrency(String text) {
        if (text == null) return "";
        // Helvetica Type1 standard font in OpenPDF doesn't include U+20B9 ₹; render as Rs. cleanly
        return text.replace("₹", "Rs.");
    }

    private static int toPdfAlign(String align) {
        if ("right".equalsIgnoreCase(align)) return Element.ALIGN_RIGHT;
        if ("center".equalsIgnoreCase(align)) return Element.ALIGN_CENTER;
        return Element.ALIGN_LEFT;
    }

    private static String csvEscape(String value) {
        if (value == null) return "";
        String escaped = value.replace("\"", "\"\"");
        return "\"" + escaped + "\"";
    }

    private static String safeSheetName(String title) {
        if (title == null || title.isBlank()) return "Report";
        String clean = title.replaceAll("[\\\\/?*\\[\\]:]", " ").trim();
        return clean.length() > 31 ? clean.substring(0, 31) : clean;
    }

    private static class FooterPageNumberEvent extends PdfPageEventHelper {
        private final String companyName;
        private final Font footerFont = FontFactory.getFont(FontFactory.HELVETICA, 7.5f, new Color(100, 116, 139));

        FooterPageNumberEvent(String companyName) {
            this.companyName = companyName != null ? companyName : "TradeFlow ERP";
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            ColumnText.showTextAligned(
                    writer.getDirectContent(),
                    Element.ALIGN_LEFT,
                    new Phrase(companyName + " — TradeFlow ERP Reports Center", footerFont),
                    document.left(),
                    document.bottom() - 14,
                    0
            );
            ColumnText.showTextAligned(
                    writer.getDirectContent(),
                    Element.ALIGN_RIGHT,
                    new Phrase("Page " + writer.getPageNumber(), footerFont),
                    document.right(),
                    document.bottom() - 14,
                    0
            );
        }
    }
}
