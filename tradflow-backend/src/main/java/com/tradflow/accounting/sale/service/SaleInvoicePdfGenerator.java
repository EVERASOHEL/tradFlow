package com.tradflow.accounting.sale.service;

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
import com.lowagie.text.pdf.PdfWriter;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.product.entity.Product;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.sale.entity.Sale;
import com.tradflow.accounting.sale.entity.SaleItem;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Component
public class SaleInvoicePdfGenerator {

    private static final int ITEMS_PER_PAGE = 15;

    private static final Map<Long, String> STATE_NAMES = Map.ofEntries(
            Map.entry(1L, "Jammu and Kashmir"), Map.entry(2L, "Himachal Pradesh"),
            Map.entry(3L, "Punjab"), Map.entry(4L, "Chandigarh"),
            Map.entry(5L, "Uttarakhand"), Map.entry(6L, "Haryana"),
            Map.entry(7L, "Delhi"), Map.entry(8L, "Rajasthan"),
            Map.entry(9L, "Uttar Pradesh"), Map.entry(10L, "Bihar"),
            Map.entry(11L, "Sikkim"), Map.entry(12L, "Arunachal Pradesh"),
            Map.entry(13L, "Nagaland"), Map.entry(14L, "Manipur"),
            Map.entry(15L, "Mizoram"), Map.entry(16L, "Tripura"),
            Map.entry(17L, "Meghalaya"), Map.entry(18L, "Assam"),
            Map.entry(19L, "West Bengal"), Map.entry(20L, "Jharkhand"),
            Map.entry(21L, "Odisha"), Map.entry(22L, "Chhattisgarh"),
            Map.entry(23L, "Madhya Pradesh"), Map.entry(24L, "Gujarat"),
            Map.entry(26L, "Dadra and Nagar Haveli and Daman and Diu"),
            Map.entry(27L, "Maharashtra"), Map.entry(29L, "Karnataka"),
            Map.entry(30L, "Goa"), Map.entry(31L, "Lakshadweep"),
            Map.entry(32L, "Kerala"), Map.entry(33L, "Tamil Nadu"),
            Map.entry(34L, "Puducherry"), Map.entry(35L, "Andaman and Nicobar Islands"),
            Map.entry(36L, "Telangana"), Map.entry(37L, "Andhra Pradesh"),
            Map.entry(38L, "Ladakh"), Map.entry(97L, "Other Territory")
    );

    private static final String[] ONES = {
            "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
            "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"
    };

    private static final String[] TENS = {
            "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
    };

    public byte[] generate(Sale sale) {
        java.util.Map<Integer, Float> measuredRemaining = new java.util.HashMap<>();
        generateInternal(sale, java.util.Collections.emptyMap(), measuredRemaining);

        java.util.Map<Integer, Float> gapAdditions = new java.util.HashMap<>();
        for (java.util.Map.Entry<Integer, Float> entry : measuredRemaining.entrySet()) {
            // Leave a tiny 4pt safety buffer above bottom margin so tables never spill to a blank next page
            float extra = entry.getValue() - 4f;
            if (extra > 2f) {
                gapAdditions.put(entry.getKey(), extra);
            }
        }
        return generateInternal(sale, gapAdditions, null);
    }

    private byte[] generateInternal(
            Sale sale,
            java.util.Map<Integer, Float> gapAdditions,
            java.util.Map<Integer, Float> measuredRemaining) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 24f, 24f, 20f, 20f);
            PdfWriter writer = PdfWriter.getInstance(doc, out);
            final int[] activeLogicalIdx = {-1};
            final int[] activeStartPdfPage = {-1};
            if (measuredRemaining != null) {
                writer.setPageEvent(new com.lowagie.text.pdf.PdfPageEventHelper() {
                    @Override
                    public void onEndPage(PdfWriter w, Document d) {
                        int idx = activeLogicalIdx[0];
                        if (idx >= 0 && w.getCurrentPageNumber() == activeStartPdfPage[0]) {
                            float remaining = w.getVerticalPosition(false) - d.bottomMargin();
                            measuredRemaining.putIfAbsent(idx, Math.max(0f, remaining));
                        }
                    }
                });
            }
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.TIMES_BOLD, 13f);
            Font copyFont = FontFactory.getFont(FontFactory.TIMES_ROMAN, 9.5f);
            Font boldFont = FontFactory.getFont(FontFactory.TIMES_BOLD, 9f);
            Font normalFont = FontFactory.getFont(FontFactory.TIMES_ROMAN, 9f);
            Font smallBoldFont = FontFactory.getFont(FontFactory.TIMES_BOLD, 8.5f);
            Font smallFont = FontFactory.getFont(FontFactory.TIMES_ROMAN, 8.5f);

            Company company = sale.getCompany();
            Party customer = sale.getCustomer();
            List<SaleItem> items = sale.getItems() != null ? sale.getItems() : List.of();
            boolean isGst = "GST".equalsIgnoreCase(sale.getTransactionType());

            Long sellerStateId = resolveStateCode(company.getStateId(), company.getGstin());
            Long buyerStateId = customer != null ? resolveStateCode(customer.getStateId(), customer.getGstin()) : null;
            boolean isInterstate = isGst && (sellerStateId != null && buyerStateId != null
                    ? !sellerStateId.equals(buyerStateId)
                    : bd(sale.getIgstAmount()).compareTo(BigDecimal.ZERO) > 0);

            String docTitle = Boolean.TRUE.equals(sale.getIsTemporary())
                    ? "PROFORMA INVOICE"
                    : isGst ? "TAX INVOICE" : "BILL OF SUPPLY";

            // Calculate totals & grouped HSN summary
            BigDecimal totalQty = BigDecimal.ZERO;
            Map<String, HsnGroup> hsnMap = new LinkedHashMap<>();

            for (SaleItem item : items) {
                totalQty = totalQty.add(bd(item.getQuantity()));
                Product p = item.getProduct();
                String hsn = p != null && p.getHsnCode() != null && !p.getHsnCode().isBlank()
                        ? p.getHsnCode().trim() : "—";
                BigDecimal taxable = bd(item.getTaxableAmount());
                BigDecimal rate = isGst ? bd(item.getTaxRate()) : BigDecimal.ZERO;
                BigDecimal savedTax = bd(item.getIgstAmount()).add(bd(item.getCgstAmount())).add(bd(item.getSgstAmount()));
                BigDecimal lineTax = isGst
                        ? (savedTax.compareTo(BigDecimal.ZERO) > 0
                            ? savedTax
                            : taxable.multiply(rate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP))
                        : BigDecimal.ZERO;

                BigDecimal itemIgst = isGst && isInterstate ? lineTax : BigDecimal.ZERO;
                BigDecimal itemCgst = isGst && !isInterstate ? lineTax.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                BigDecimal itemSgst = isGst && !isInterstate ? lineTax.subtract(itemCgst) : BigDecimal.ZERO;

                HsnGroup grp = hsnMap.computeIfAbsent(hsn, k -> new HsnGroup(k));
                grp.taxable = grp.taxable.add(taxable);
                grp.cgst = grp.cgst.add(itemCgst);
                grp.sgst = grp.sgst.add(itemSgst);
                grp.igst = grp.igst.add(itemIgst);
                grp.totalTax = grp.totalTax.add(isInterstate ? itemIgst : itemCgst.add(itemSgst));
                grp.rates.add(rate);
            }

            BigDecimal hsnTotalTaxable = BigDecimal.ZERO;
            BigDecimal hsnTotalCgst = BigDecimal.ZERO;
            BigDecimal hsnTotalSgst = BigDecimal.ZERO;
            BigDecimal hsnTotalIgst = BigDecimal.ZERO;
            BigDecimal hsnTotalTax = BigDecimal.ZERO;
            for (HsnGroup g : hsnMap.values()) {
                hsnTotalTaxable = hsnTotalTaxable.add(g.taxable);
                hsnTotalCgst = hsnTotalCgst.add(g.cgst);
                hsnTotalSgst = hsnTotalSgst.add(g.sgst);
                hsnTotalIgst = hsnTotalIgst.add(g.igst);
                hsnTotalTax = hsnTotalTax.add(g.totalTax);
            }

            BigDecimal savedTaxSum = bd(sale.getCgstAmount()).add(bd(sale.getSgstAmount())).add(bd(sale.getIgstAmount()));
            BigDecimal displayCgst = isGst && !isInterstate
                    ? (bd(sale.getCgstAmount()).compareTo(BigDecimal.ZERO) > 0 ? bd(sale.getCgstAmount()) : savedTaxSum.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP))
                    : BigDecimal.ZERO;
            BigDecimal displaySgst = isGst && !isInterstate
                    ? (bd(sale.getSgstAmount()).compareTo(BigDecimal.ZERO) > 0 ? bd(sale.getSgstAmount()) : savedTaxSum.subtract(displayCgst))
                    : BigDecimal.ZERO;
            BigDecimal displayIgst = isGst && isInterstate
                    ? (bd(sale.getIgstAmount()).compareTo(BigDecimal.ZERO) > 0 ? bd(sale.getIgstAmount()) : savedTaxSum)
                    : BigDecimal.ZERO;
            BigDecimal totalTaxAmount = isGst ? (isInterstate ? displayIgst : displayCgst.add(displaySgst)) : BigDecimal.ZERO;

            BigDecimal savedRoundOff = bd(sale.getRoundOff());
            BigDecimal savedGrandTotal = bd(sale.getGrandTotal());
            BigDecimal preRound = savedGrandTotal.subtract(savedRoundOff).setScale(2, RoundingMode.HALF_UP);
            BigDecimal roundedTarget = preRound.setScale(0, RoundingMode.HALF_UP).setScale(2, RoundingMode.UNNECESSARY);
            BigDecimal displayRoundOff = (savedRoundOff.compareTo(BigDecimal.ZERO) != 0
                    && savedGrandTotal.stripTrailingZeros().scale() <= 0)
                    ? savedRoundOff
                    : roundedTarget.subtract(preRound).setScale(2, RoundingMode.HALF_UP);
            BigDecimal displayGrandTotal = preRound.add(displayRoundOff).setScale(2, RoundingMode.HALF_UP);

            int totalPages = Math.max(1, (int) Math.ceil((double) items.size() / ITEMS_PER_PAGE));

            for (int pageIdx = 0; pageIdx < totalPages; pageIdx++) {
                if (pageIdx > 0) doc.newPage();

                int startIdx = pageIdx * ITEMS_PER_PAGE;
                int endIdx = Math.min(items.size(), startIdx + ITEMS_PER_PAGE);
                List<SaleItem> pageItems = items.subList(startIdx, endIdx);
                boolean isLastPage = (pageIdx == totalPages - 1);

                // Top Title Row
                PdfPTable topBar = new PdfPTable(3);
                topBar.setWidthPercentage(100);
                topBar.setWidths(new float[]{25f, 50f, 25f});
                topBar.addCell(noBorderCell(new Phrase("", copyFont), Element.ALIGN_LEFT));
                topBar.addCell(noBorderCell(new Phrase(docTitle, titleFont), Element.ALIGN_CENTER));
                topBar.addCell(noBorderCell(new Phrase("Original Copy", copyFont), Element.ALIGN_RIGHT));
                topBar.setSpacingAfter(3f);
                doc.add(topBar);

                // Header Split Box (Seller+Buyer | Meta Grid)
                PdfPTable headerSplit = new PdfPTable(2);
                headerSplit.setWidthPercentage(100);
                headerSplit.setWidths(new float[]{50f, 50f});

                // Left Column: Nested Seller + Buyer
                PdfPTable leftNested = new PdfPTable(1);
                leftNested.setWidthPercentage(100);
                PdfPCell sellerCell = buildSellerCell(company, sellerStateId, boldFont, smallBoldFont);
                sellerCell.setBorder(Rectangle.BOTTOM);
                sellerCell.setBorderWidth(0.75f);
                leftNested.addCell(sellerCell);

                PdfPCell buyerCell = buildBuyerCell(customer, buyerStateId, sellerStateId, boldFont, normalFont, smallBoldFont);
                buyerCell.setBorder(Rectangle.NO_BORDER);
                leftNested.addCell(buyerCell);

                PdfPCell leftWrapper = new PdfPCell(leftNested);
                leftWrapper.setPadding(0);
                leftWrapper.setBorder(Rectangle.BOX);
                leftWrapper.setBorderWidth(0.75f);
                headerSplit.addCell(leftWrapper);

                // Right Column: Meta Grid
                PdfPTable metaTable = buildMetaTable(sale, customer, pageIdx, totalPages, normalFont, smallBoldFont);
                PdfPCell rightWrapper = new PdfPCell(metaTable);
                rightWrapper.setPadding(0);
                rightWrapper.setBorder(Rectangle.TOP | Rectangle.RIGHT | Rectangle.BOTTOM);
                rightWrapper.setBorderWidth(0.75f);
                headerSplit.addCell(rightWrapper);

                doc.add(headerSplit);

                // 7-Column Items Table
                PdfPTable itemsTable = new PdfPTable(7);
                itemsTable.setWidthPercentage(100);
                itemsTable.setWidths(new float[]{4f, 46f, 12f, 10f, 10f, 6f, 12f});

                String[] headers = {"S.\nNo", "Description of\nGoods", "HSN/SAC", "Quantity", "Rate", "Per", "Amount"};
                for (int i = 0; i < headers.length; i++) {
                    PdfPCell th = new PdfPCell(new Phrase(headers[i], normalFont));
                    th.setHorizontalAlignment(Element.ALIGN_CENTER);
                    th.setVerticalAlignment(Element.ALIGN_MIDDLE);
                    th.setPadding(3f);
                    th.setBorder(i == 0 ? Rectangle.LEFT | Rectangle.RIGHT | Rectangle.BOTTOM : Rectangle.RIGHT | Rectangle.BOTTOM);
                    th.setBorderWidth(0.75f);
                    itemsTable.addCell(th);
                }

                BigDecimal pageQty = BigDecimal.ZERO;
                BigDecimal pageTaxable = BigDecimal.ZERO;

                for (int i = 0; i < pageItems.size(); i++) {
                    SaleItem item = pageItems.get(i);
                    Product p = item.getProduct();
                    BigDecimal qty = bd(item.getQuantity());
                    BigDecimal taxable = bd(item.getTaxableAmount());
                    pageQty = pageQty.add(qty);
                    pageTaxable = pageTaxable.add(taxable);

                    String unit = p != null && p.getUnit() != null && p.getUnit().getShortCode() != null
                            ? p.getUnit().getShortCode() : "PCS";

                    addItemRow(itemsTable,
                            String.valueOf(startIdx + i + 1),
                            p != null && p.getProductName() != null ? p.getProductName() : "Product Item",
                            p != null && p.getHsnCode() != null ? p.getHsnCode() : "—",
                            fmtNum(qty),
                            fmtNum(bd(item.getUnitPrice())),
                            unit,
                            fmtNum(taxable),
                            normalFont, boldFont);
                }

                activeLogicalIdx[0] = pageIdx;
                activeStartPdfPage[0] = writer.getCurrentPageNumber();
                float stretchGap = gapAdditions != null ? gapAdditions.getOrDefault(pageIdx, 0f) : 0f;

                if (isLastPage) {
                    // Gap row above tax lines
                    addGapRow(itemsTable, 14f);

                    if (isGst && !isInterstate) {
                        addTaxRow(itemsTable, "CGST", fmtNum(displayCgst), boldFont);
                        addTaxRow(itemsTable, "SGST", fmtNum(displaySgst), boldFont);
                    } else if (isGst) {
                        addTaxRow(itemsTable, "Integrated Tax", fmtNum(displayIgst), boldFont);
                    }
                    if (bd(sale.getOtherCharges()).compareTo(BigDecimal.ZERO) != 0) {
                        addTaxRow(itemsTable, "OTHER CHARGES", fmtNum(bd(sale.getOtherCharges())), boldFont);
                    }
                    addTaxRow(itemsTable, "ROUND OFF", fmtNum(displayRoundOff), boldFont);

                    // Stretch spacer so bordered columns fill the full A4 printable height
                    addGapRow(itemsTable, 12f + stretchGap);

                    addTotalRow(itemsTable, "Total", fmtNum(totalQty), fmtNum(displayGrandTotal), boldFont);
                } else {
                    addGapRow(itemsTable, 12f + stretchGap);
                    addTotalRow(itemsTable, "Continued on Page " + (pageIdx + 2), fmtNum(pageQty), fmtNum(pageTaxable), boldFont);
                }

                doc.add(itemsTable);

                if (isLastPage) {
                    // Amount Chargeable (in word)
                    PdfPTable wordsBox = new PdfPTable(1);
                    wordsBox.setWidthPercentage(100);
                    Paragraph wp = new Paragraph();
                    wp.add(new Phrase("Amount Chargeable (in word)\n", normalFont));
                    wp.add(new Phrase(amountToInrWords(displayGrandTotal), boldFont));
                    PdfPCell wc = new PdfPCell(wp);
                    wc.setPadding(4f);
                    wc.setBorder(isGst
                            ? (Rectangle.LEFT | Rectangle.RIGHT)
                            : (Rectangle.LEFT | Rectangle.RIGHT | Rectangle.BOTTOM));
                    wc.setBorderWidth(0.75f);
                    wordsBox.addCell(wc);
                    doc.add(wordsBox);

                    // HSN Summary & Tax Words only apply to GST Tax Invoices
                    if (isGst) {
                        doc.add(buildHsnTable(hsnMap, isInterstate, hsnTotalTaxable, hsnTotalCgst, hsnTotalSgst, hsnTotalIgst, hsnTotalTax, smallFont, smallBoldFont));
                    }

                    // Footer: Tax Words (GST only) + Bank + PAN/Decl + Signatory
                    PdfPTable footerOuter = new PdfPTable(1);
                    footerOuter.setWidthPercentage(100);

                    if (isGst) {
                        Paragraph taxWp = new Paragraph();
                        taxWp.add(new Phrase("Tax Amount (in word) ", normalFont));
                        taxWp.add(new Phrase(amountToInrWords(totalTaxAmount), boldFont));
                        PdfPCell twCell = new PdfPCell(taxWp);
                        twCell.setPadding(4f);
                        twCell.setBorder(Rectangle.LEFT | Rectangle.RIGHT);
                        twCell.setBorderWidth(0.75f);
                        footerOuter.addCell(twCell);
                    }

                    // Bank details row right-aligned
                    PdfPTable bankSplit = new PdfPTable(2);
                    bankSplit.setWidthPercentage(100);
                    bankSplit.setWidths(new float[]{50f, 50f});
                    PdfPCell emptyLeft = new PdfPCell(new Phrase("", normalFont));
                    emptyLeft.setBorder(Rectangle.LEFT);
                    emptyLeft.setBorderWidth(0.75f);
                    bankSplit.addCell(emptyLeft);

                    String branchIfsc = joinNonBlank(" & ", upper(company.getCity()), nonBlank(company.getIfscCode()));
                    Paragraph bankPara = new Paragraph();
                    bankPara.add(new Phrase("Company Bank Details\n", smallFont));
                    bankPara.add(new Phrase("Bank Name : " + dashIfBlank(company.getBankName()) + "\n", smallBoldFont));
                    bankPara.add(new Phrase("A/C No : " + dashIfBlank(company.getAccountNumber()) + "\n", smallBoldFont));
                    bankPara.add(new Phrase("Branch & IFC Code : " + (branchIfsc.isBlank() ? "—" : branchIfsc), smallBoldFont));
                    PdfPCell bankCell = new PdfPCell(bankPara);
                    bankCell.setPadding(4f);
                    bankCell.setBorder(Rectangle.RIGHT);
                    bankCell.setBorderWidth(0.75f);
                    bankSplit.addCell(bankCell);
                    PdfPCell bankWrap = new PdfPCell(bankSplit);
                    bankWrap.setPadding(0);
                    bankWrap.setBorder(Rectangle.NO_BORDER);
                    footerOuter.addCell(bankWrap);

                    // Bottom PAN / Declaration | Authorised Signatory
                    PdfPTable signSplit = new PdfPTable(2);
                    signSplit.setWidthPercentage(100);
                    signSplit.setWidths(new float[]{55f, 45f});

                    Paragraph declP = new Paragraph();
                    declP.add(new Phrase("Company's PAN : " + nonBlank(company.getPan()) + "\n", smallBoldFont));
                    declP.add(new Phrase("Declaration\n", smallFont));
                    declP.add(new Phrase("We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct", smallFont));
                    PdfPCell declCell = new PdfPCell(declP);
                    declCell.setPadding(4f);
                    declCell.setBorder(Rectangle.LEFT | Rectangle.BOTTOM);
                    declCell.setBorderWidth(0.75f);
                    signSplit.addCell(declCell);

                    Paragraph signP = new Paragraph();
                    signP.setAlignment(Element.ALIGN_RIGHT);
                    signP.add(new Phrase("for " + upper(company.getCompanyName()) + "\n\n\n", smallBoldFont));
                    signP.add(new Phrase("Authorised Signatory", smallFont));
                    PdfPCell signCell = new PdfPCell(signP);
                    signCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
                    signCell.setPadding(4f);
                    signCell.setBorder(Rectangle.BOX);
                    signCell.setBorderWidth(0.75f);
                    signSplit.addCell(signCell);

                    PdfPCell signWrap = new PdfPCell(signSplit);
                    signWrap.setPadding(0);
                    signWrap.setBorder(Rectangle.NO_BORDER);
                    footerOuter.addCell(signWrap);

                    doc.add(footerOuter);
                }
            }

            doc.close();
            return out.toByteArray();
        } catch (DocumentException ex) {
            throw new IllegalStateException("Failed to generate Tax Invoice PDF: " + ex.getMessage(), ex);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate Tax Invoice PDF: " + ex.getMessage(), ex);
        }
    }

    private PdfPCell buildSellerCell(Company company, Long sellerStateId, Font boldFont, Font smallBoldFont) {
        String stateName = sellerStateId != null ? STATE_NAMES.getOrDefault(sellerStateId, "") : "";
        String line1 = joinNonBlank(", ", company.getAddressLine1(), company.getAddressLine2());
        String line2 = joinNonBlank(", ",
                containsIgnoreCase(line1, company.getCity()) ? "" : nonBlank(company.getCity()),
                containsIgnoreCase(line1, stateName) ? "" : stateName,
                containsIgnoreCase(line1, company.getPincode()) ? "" : nonBlank(company.getPincode()));
        String fullAddr = joinNonBlank("\n", line1, line2);

        Paragraph p = new Paragraph();
        p.add(new Phrase(upper(company.getCompanyName()) + "\n", boldFont));
        if (!fullAddr.isBlank()) {
            p.add(new Phrase(fullAddr + "\n", smallBoldFont));
        }
        p.add(new Phrase("M : " + dashIfBlank(company.getPhone()) + "\n", smallBoldFont));
        p.add(new Phrase("URN NO : \n", smallBoldFont));
        p.add(new Phrase("GSTIN/UIN : " + dashIfBlank(company.getGstin()) + "\n", smallBoldFont));
        p.add(new Phrase("State Name : " + (stateName.isBlank() ? "—" : stateName.toUpperCase()) + "\n", smallBoldFont));
        p.add(new Phrase("Email : " + nonBlank(company.getEmail()), smallBoldFont));

        PdfPCell cell = new PdfPCell(p);
        cell.setPadding(4f);
        return cell;
    }

    private PdfPCell buildBuyerCell(Party c, Long buyerStateId, Long sellerStateId, Font boldFont, Font normalFont, Font smallBoldFont) {
        String buyerState = buyerStateId != null ? STATE_NAMES.getOrDefault(buyerStateId, "") : "";
        String placeOfSupply = !buyerState.isBlank()
                ? buyerState
                : (sellerStateId != null ? STATE_NAMES.getOrDefault(sellerStateId, "—") : "—");

        String baseAddr = "";
        if (c != null) {
            baseAddr = joinNonBlank(", ", c.getAddressLine1(), c.getAddressLine2());
            if (baseAddr.isBlank()) {
                baseAddr = nonBlank(c.getAddress());
            }
            String cityPart = (c.getCity() != null && !containsIgnoreCase(baseAddr, c.getCity())) ? c.getCity().trim() : "";
            String statePart = (!buyerState.isBlank() && !containsIgnoreCase(baseAddr, buyerState)) ? buyerState : "";
            String pinPart = (c.getPincode() != null && !baseAddr.contains(c.getPincode().trim())) ? c.getPincode().trim() : "";
            String statePin = joinNonBlank("-", statePart, pinPart);
            baseAddr = joinNonBlank(", ", baseAddr, cityPart, statePin);
        }

        Paragraph p = new Paragraph();
        p.add(new Phrase("Buyer's\n", normalFont));
        p.add(new Phrase((c != null ? upper(c.getPartyName()) : "CUSTOMER") + "\n", boldFont));
        p.add(new Phrase((baseAddr.isBlank() ? "—" : baseAddr) + "\n", smallBoldFont));
        p.add(new Phrase("GSTIN/UIN : " + (c != null && !nonBlank(c.getGstin()).isBlank() ? c.getGstin() : "Unregistered") + "\n", smallBoldFont));
        p.add(new Phrase("State Name : " + (buyerState.isBlank() ? "—" : buyerState) + "\n", smallBoldFont));
        p.add(new Phrase("Place of Supply : " + placeOfSupply + "\n", smallBoldFont));
        p.add(new Phrase("Contact Person : " + (c != null ? nonBlank(c.getContactPerson()) : "") + "\n", smallBoldFont));
        p.add(new Phrase("Contact : " + (c != null ? nonBlank(c.getPhone()) : ""), smallBoldFont));

        PdfPCell cell = new PdfPCell(p);
        cell.setPadding(4f);
        return cell;
    }

    private PdfPTable buildMetaTable(Sale sale, Party customer, int pageIdx, int totalPages, Font normalFont, Font boldFont) throws DocumentException {
        PdfPTable table = new PdfPTable(2);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{50f, 50f});

        String dateStr = sale.getInvoiceDate() != null
                ? sale.getInvoiceDate().format(DateTimeFormatter.ofPattern("dd-MM-yyyy")) : "";

        addMetaCell(table, "Invoice No.", nonBlank(sale.getInvoiceNumber()), normalFont, boldFont, true, 26f);
        addMetaCell(table, "Dated", dateStr, normalFont, boldFont, false, 26f);
        addMetaCell(table, "Delivery Note", "", normalFont, boldFont, true, 24f);
        addMetaCell(table, "Mode/Term Of Payment", "", normalFont, boldFont, false, 24f);
        addMetaCell(table, "Supplier-Ref", "", normalFont, boldFont, true, 24f);
        addMetaCell(table, "Other Reference(s)", totalPages > 1 ? ("Page " + (pageIdx + 1) + " of " + totalPages) : "", normalFont, boldFont, false, 24f);
        addMetaCell(table, "Buyer's Order No.", "", normalFont, boldFont, true, 16f);
        addMetaCell(table, "Dated", "", normalFont, boldFont, false, 16f);
        addMetaCell(table, "Despatch Document No", "", normalFont, boldFont, true, 16f);
        addMetaCell(table, "Delivery Note Date.", "", normalFont, boldFont, false, 16f);
        addMetaCell(table, "Despatched through", "", normalFont, boldFont, true, 16f);
        String dest = customer != null && !nonBlank(customer.getCity()).isBlank() ? "Destination: " + customer.getCity().trim() : "Destination";
        addMetaCell(table, dest, "", normalFont, boldFont, false, 16f);
        addMetaCell(table, "Bill of Lading/LR-RR No.", "", normalFont, boldFont, true, 16f);
        addMetaCell(table, "Motor Vehicle No.", "", normalFont, boldFont, false, 16f);

        Paragraph termP = new Paragraph();
        termP.add(new Phrase("Term of Delivery.", normalFont));
        if (!nonBlank(sale.getRemarks()).isBlank()) {
            termP.add(new Phrase("\n" + sale.getRemarks().trim(), boldFont));
        }
        PdfPCell termCell = new PdfPCell(termP);
        termCell.setColspan(2);
        termCell.setPadding(3f);
        termCell.setBorder(Rectangle.NO_BORDER);
        table.addCell(termCell);
        return table;
    }

    private void addMetaCell(PdfPTable table, String label, String val, Font labelFont, Font valFont, boolean hasRightBorder, float minHeight) {
        Paragraph p = new Paragraph();
        p.add(new Phrase(label, labelFont));
        if (val != null && !val.isBlank()) {
            p.add(new Phrase("\n" + val, valFont));
        }
        PdfPCell cell = new PdfPCell(p);
        cell.setMinimumHeight(minHeight);
        cell.setPadding(2.5f);
        cell.setBorder(hasRightBorder ? Rectangle.RIGHT | Rectangle.BOTTOM : Rectangle.BOTTOM);
        cell.setBorderWidth(0.75f);
        table.addCell(cell);
    }

    private void addItemRow(PdfPTable table, String sno, String desc, String hsn, String qty, String rate, String per, String amt, Font normalFont, Font boldFont) {
        table.addCell(itemCell(sno, normalFont, Element.ALIGN_CENTER, true));
        table.addCell(itemCell(desc, boldFont, Element.ALIGN_LEFT, false));
        table.addCell(itemCell(hsn, normalFont, Element.ALIGN_CENTER, false));
        table.addCell(itemCell(qty, boldFont, Element.ALIGN_RIGHT, false));
        table.addCell(itemCell(rate, boldFont, Element.ALIGN_RIGHT, false));
        table.addCell(itemCell(per, normalFont, Element.ALIGN_CENTER, false));
        table.addCell(itemCell(amt, boldFont, Element.ALIGN_RIGHT, false));
    }

    private void addTaxRow(PdfPTable table, String label, String amt, Font boldFont) {
        table.addCell(itemCell("", boldFont, Element.ALIGN_CENTER, true));
        PdfPCell c = itemCell(label, boldFont, Element.ALIGN_RIGHT, false);
        c.setPaddingRight(28f);
        table.addCell(c);
        table.addCell(itemCell("", boldFont, Element.ALIGN_CENTER, false));
        table.addCell(itemCell("", boldFont, Element.ALIGN_RIGHT, false));
        table.addCell(itemCell("", boldFont, Element.ALIGN_RIGHT, false));
        table.addCell(itemCell("", boldFont, Element.ALIGN_CENTER, false));
        table.addCell(itemCell(amt, boldFont, Element.ALIGN_RIGHT, false));
    }

    private void addGapRow(PdfPTable table, float height) {
        for (int i = 0; i < 7; i++) {
            PdfPCell c = itemCell(" ", new Font(Font.TIMES_ROMAN, 4f), Element.ALIGN_LEFT, i == 0);
            c.setFixedHeight(height);
            c.setPadding(0f);
            table.addCell(c);
        }
    }

    private void addTotalRow(PdfPTable table, String label, String qty, String amt, Font boldFont) {
        int[] aligns = {Element.ALIGN_CENTER, Element.ALIGN_RIGHT, Element.ALIGN_CENTER, Element.ALIGN_RIGHT, Element.ALIGN_RIGHT, Element.ALIGN_CENTER, Element.ALIGN_RIGHT};
        String[] vals = {"", label, "", qty, "", "", amt};
        for (int i = 0; i < 7; i++) {
            PdfPCell c = new PdfPCell(new Phrase(vals[i], boldFont));
            c.setHorizontalAlignment(aligns[i]);
            c.setVerticalAlignment(Element.ALIGN_MIDDLE);
            c.setPadding(3f);
            c.setBorder(i == 0 ? Rectangle.LEFT | Rectangle.RIGHT | Rectangle.TOP | Rectangle.BOTTOM : Rectangle.RIGHT | Rectangle.TOP | Rectangle.BOTTOM);
            c.setBorderWidth(0.75f);
            table.addCell(c);
        }
    }

    private PdfPTable buildHsnTable(Map<String, HsnGroup> hsnMap, boolean isInterstate, BigDecimal totTaxable, BigDecimal totCgst, BigDecimal totSgst, BigDecimal totIgst, BigDecimal totTax, Font smallFont, Font smallBoldFont) throws DocumentException {
        PdfPTable table = isInterstate ? new PdfPTable(5) : new PdfPTable(7);
        table.setWidthPercentage(100);
        if (isInterstate) {
            table.setWidths(new float[]{26f, 16f, 14f, 22f, 22f});
        } else {
            table.setWidths(new float[]{31f, 11f, 7.5f, 13.5f, 7.5f, 13.5f, 16f});
        }

        // Row 1 headers
        PdfPCell h1 = hsnCell("HSN/SAC", smallFont, Element.ALIGN_CENTER, true);
        h1.setRowspan(2);
        table.addCell(h1);

        PdfPCell h2 = hsnCell("Taxable\nValue", smallFont, Element.ALIGN_CENTER, false);
        h2.setRowspan(2);
        table.addCell(h2);

        if (isInterstate) {
            PdfPCell h3 = hsnCell("Integrated Tax", smallFont, Element.ALIGN_CENTER, false);
            h3.setColspan(2);
            table.addCell(h3);
        } else {
            PdfPCell h3 = hsnCell("Central Tax", smallFont, Element.ALIGN_CENTER, false);
            h3.setColspan(2);
            table.addCell(h3);
            PdfPCell h4 = hsnCell("State Tax", smallFont, Element.ALIGN_CENTER, false);
            h4.setColspan(2);
            table.addCell(h4);
        }

        PdfPCell hLast = hsnCell("Total\nTax Amount", smallFont, Element.ALIGN_CENTER, false);
        hLast.setRowspan(2);
        table.addCell(hLast);

        // Row 2 headers
        if (isInterstate) {
            table.addCell(hsnCell("Rate", smallFont, Element.ALIGN_CENTER, false));
            table.addCell(hsnCell("Amount", smallFont, Element.ALIGN_CENTER, false));
        } else {
            table.addCell(hsnCell("Rate", smallFont, Element.ALIGN_CENTER, false));
            table.addCell(hsnCell("Amount", smallFont, Element.ALIGN_CENTER, false));
            table.addCell(hsnCell("Rate", smallFont, Element.ALIGN_CENTER, false));
            table.addCell(hsnCell("Amount", smallFont, Element.ALIGN_CENTER, false));
        }

        // Data rows
        for (HsnGroup g : hsnMap.values()) {
            table.addCell(hsnCell(g.hsnCode, smallBoldFont, Element.ALIGN_LEFT, true));
            table.addCell(hsnCell(fmtNum(g.taxable), smallBoldFont, Element.ALIGN_RIGHT, false));
            BigDecimal singleRate = g.rates.size() == 1 ? g.rates.iterator().next() : null;
            if (isInterstate) {
                BigDecimal igstRate = singleRate != null ? singleRate : (g.taxable.compareTo(BigDecimal.ZERO) > 0
                        ? g.igst.multiply(BigDecimal.valueOf(100)).divide(g.taxable, 2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
                table.addCell(hsnCell(fmtRate(igstRate), smallBoldFont, Element.ALIGN_CENTER, false));
                table.addCell(hsnCell(fmtNum(g.igst), smallBoldFont, Element.ALIGN_RIGHT, false));
            } else {
                BigDecimal halfRate = singleRate != null ? singleRate.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP)
                        : (g.taxable.compareTo(BigDecimal.ZERO) > 0
                            ? g.cgst.multiply(BigDecimal.valueOf(100)).divide(g.taxable, 2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
                table.addCell(hsnCell(fmtRate(halfRate), smallBoldFont, Element.ALIGN_CENTER, false));
                table.addCell(hsnCell(fmtNum(g.cgst), smallBoldFont, Element.ALIGN_RIGHT, false));
                table.addCell(hsnCell(fmtRate(halfRate), smallBoldFont, Element.ALIGN_CENTER, false));
                table.addCell(hsnCell(fmtNum(g.sgst), smallBoldFont, Element.ALIGN_RIGHT, false));
            }
            table.addCell(hsnCell(fmtNum(g.totalTax), smallBoldFont, Element.ALIGN_RIGHT, false));
        }

        // Total row
        table.addCell(hsnCell("Total", smallBoldFont, Element.ALIGN_LEFT, true));
        table.addCell(hsnCell(fmtNum(totTaxable), smallBoldFont, Element.ALIGN_RIGHT, false));
        if (isInterstate) {
            table.addCell(hsnCell("", smallBoldFont, Element.ALIGN_CENTER, false));
            table.addCell(hsnCell(fmtNum(totIgst), smallBoldFont, Element.ALIGN_RIGHT, false));
        } else {
            table.addCell(hsnCell("", smallBoldFont, Element.ALIGN_CENTER, false));
            table.addCell(hsnCell(fmtNum(totCgst), smallBoldFont, Element.ALIGN_RIGHT, false));
            table.addCell(hsnCell("", smallBoldFont, Element.ALIGN_CENTER, false));
            table.addCell(hsnCell(fmtNum(totSgst), smallBoldFont, Element.ALIGN_RIGHT, false));
        }
        table.addCell(hsnCell(fmtNum(totTax), smallBoldFont, Element.ALIGN_RIGHT, false));

        return table;
    }

    private PdfPCell itemCell(String text, Font font, int align, boolean isLeftmost) {
        PdfPCell c = new PdfPCell(new Phrase(text, font));
        c.setHorizontalAlignment(align);
        c.setVerticalAlignment(Element.ALIGN_TOP);
        c.setPadding(2.5f);
        c.setBorder(isLeftmost ? Rectangle.LEFT | Rectangle.RIGHT : Rectangle.RIGHT);
        c.setBorderWidth(0.75f);
        return c;
    }

    private PdfPCell hsnCell(String text, Font font, int align, boolean isLeftmost) {
        PdfPCell c = new PdfPCell(new Phrase(text, font));
        c.setHorizontalAlignment(align);
        c.setVerticalAlignment(Element.ALIGN_MIDDLE);
        c.setPadding(2.5f);
        c.setBorder(isLeftmost ? Rectangle.BOX : Rectangle.TOP | Rectangle.RIGHT | Rectangle.BOTTOM);
        c.setBorderWidth(0.75f);
        return c;
    }

    private PdfPCell noBorderCell(Phrase phrase, int align) {
        PdfPCell c = new PdfPCell(phrase);
        c.setHorizontalAlignment(align);
        c.setBorder(Rectangle.NO_BORDER);
        c.setPadding(0);
        return c;
    }

    private Long resolveStateCode(Long stateId, String gstin) {
        if (stateId != null && stateId > 0) return stateId;
        if (gstin != null) {
            String clean = gstin.trim();
            if (clean.length() >= 2 && Character.isDigit(clean.charAt(0)) && Character.isDigit(clean.charAt(1))) {
                try {
                    return Long.parseLong(clean.substring(0, 2));
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return null;
    }

    private BigDecimal bd(BigDecimal val) {
        return val != null ? val : BigDecimal.ZERO;
    }

    private String fmtNum(BigDecimal val) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.forLanguageTag("en-IN"));
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return nf.format(val != null ? val : BigDecimal.ZERO);
    }

    private String fmtRate(BigDecimal rate) {
        BigDecimal clean = rate != null ? rate.stripTrailingZeros() : BigDecimal.ZERO;
        return clean.toPlainString() + "%";
    }

    private String nonBlank(String s) {
        return s != null ? s.trim() : "";
    }

    private String dashIfBlank(String s) {
        return s != null && !s.isBlank() ? s.trim() : "—";
    }

    private String upper(String s) {
        return s != null ? s.trim().toUpperCase() : "";
    }

    private boolean containsIgnoreCase(String haystack, String needle) {
        if (haystack == null || needle == null || needle.isBlank()) return false;
        return haystack.toLowerCase().contains(needle.trim().toLowerCase());
    }

    private String joinNonBlank(String sep, String... parts) {
        List<String> list = new ArrayList<>();
        for (String p : parts) {
            if (p != null && !p.isBlank()) list.add(p.trim());
        }
        return String.join(sep, list);
    }

    private String amountToInrWords(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) == 0) {
            return "Zero INR Only";
        }
        BigDecimal abs = amount.abs().setScale(2, RoundingMode.HALF_UP);
        long rupees = abs.longValue();
        int paise = abs.subtract(BigDecimal.valueOf(rupees)).multiply(BigDecimal.valueOf(100)).intValue();

        StringBuilder sb = new StringBuilder();
        if (rupees > 0) {
            long crores = rupees / 10000000L;
            rupees %= 10000000L;
            long lakhs = rupees / 100000L;
            rupees %= 100000L;
            long thousands = rupees / 1000L;
            long rest = rupees % 1000L;

            if (crores > 0) sb.append(convertLtThousand((int) crores)).append(" Crore ");
            if (lakhs > 0) sb.append(convertLtThousand((int) lakhs)).append(" Lakh ");
            if (thousands > 0) sb.append(convertLtThousand((int) thousands)).append(" Thousand ");
            if (rest > 0) sb.append(convertLtThousand((int) rest)).append(" ");
            sb.append("INR");
        }
        if (paise > 0) {
            if (sb.length() > 0) sb.append(" and ");
            sb.append(convertLtThousand(paise)).append(" Paise");
        }
        return (sb.toString().trim() + " Only").replaceAll("\\s+", " ");
    }

    private String convertLtThousand(int num) {
        StringBuilder sb = new StringBuilder();
        if (num >= 100) {
            sb.append(ONES[num / 100]).append(" Hundred ");
            num %= 100;
        }
        if (num >= 20) {
            sb.append(TENS[num / 10]);
            if (num % 10 != 0) sb.append("-").append(ONES[num % 10]);
            sb.append(" ");
        } else if (num > 0) {
            sb.append(ONES[num]).append(" ");
        }
        return sb.toString().trim();
    }

    private static class HsnGroup {
        final String hsnCode;
        BigDecimal taxable = BigDecimal.ZERO;
        BigDecimal cgst = BigDecimal.ZERO;
        BigDecimal sgst = BigDecimal.ZERO;
        BigDecimal igst = BigDecimal.ZERO;
        BigDecimal totalTax = BigDecimal.ZERO;
        final Set<BigDecimal> rates = new LinkedHashSet<>();

        HsnGroup(String hsnCode) {
            this.hsnCode = hsnCode;
        }
    }
}
