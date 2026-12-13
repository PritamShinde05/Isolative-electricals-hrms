package com.isolative.hrms.payroll;

import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.document.FileVaultService;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.NumberFormat;
import java.util.Locale;

@Service
public class PayslipPdfService {
    private final FileVaultService fileVaultService;

    public PayslipPdfService(FileVaultService fileVaultService) {
        this.fileVaultService = fileVaultService;
    }

    public String generateAndStorePayslipPdf(Payslip payslip, PayrollDetail detail) {
        String relativePath = "payslips/" + payslip.getPayslipNumber() + ".pdf";
        Path destination = fileVaultService.resolveSafePath(relativePath);
        try {
            Files.createDirectories(destination.getParent());
            byte[] pdfBytes = buildPdfBytes(payslip, detail);
            try (OutputStream os = Files.newOutputStream(destination)) {
                os.write(pdfBytes);
            }
            return relativePath;
        } catch (Exception e) {
            throw new BusinessRuleException("Failed to generate payslip PDF: " + e.getMessage());
        }
    }

    public byte[] buildPdfBytes(Payslip payslip, PayrollDetail d) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 36, 36, 36, 36);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16, new Color(15, 23, 42));
            Font subFont = FontFactory.getFont(FontFactory.HELVETICA, 10, new Color(71, 85, 105));
            Font sectionFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, new Color(15, 23, 42));
            Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 9.5f, new Color(15, 23, 42));
            Font boldBody = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9.5f, new Color(15, 23, 42));

            Paragraph header = new Paragraph("ISOLATIVE ELECTRICAL PVT. LTD.", titleFont);
            header.setAlignment(Element.ALIGN_CENTER);
            doc.add(header);

            Paragraph sub = new Paragraph("SALARY PAYSLIP — " + d.getPayrollRun().getPeriodLabel().toUpperCase(), subFont);
            sub.setAlignment(Element.ALIGN_CENTER);
            sub.setSpacingAfter(14);
            doc.add(sub);

            PdfPTable meta = new PdfPTable(4);
            meta.setWidthPercentage(100);
            meta.setSpacingAfter(12);
            addCell(meta, "Payslip Number", boldBody);
            addCell(meta, payslip.getPayslipNumber(), bodyFont);
            addCell(meta, "Employee Code", boldBody);
            addCell(meta, d.getEmployee().getEmployeeCode(), bodyFont);

            addCell(meta, "Employee Name", boldBody);
            addCell(meta, d.getEmployee().getFullName(), bodyFont);
            addCell(meta, "Department", boldBody);
            addCell(meta, d.getEmployee().getDepartment() != null ? d.getEmployee().getDepartment().getName() : "-", bodyFont);

            addCell(meta, "Designation", boldBody);
            addCell(meta, d.getEmployee().getDesignation() != null ? d.getEmployee().getDesignation().getTitle() : "-", bodyFont);
            addCell(meta, "PAN / UAN", boldBody);
            addCell(meta, safe(d.getEmployee().getPanNumber()) + " / " + safe(d.getEmployee().getUanNumber()), bodyFont);

            addCell(meta, "Payable Days", boldBody);
            addCell(meta, d.getPayableDays() + " / " + d.getWorkingDays(), bodyFont);
            addCell(meta, "LWP Days", boldBody);
            addCell(meta, d.getLwpDays().toPlainString(), bodyFont);
            doc.add(meta);

            PdfPTable table = new PdfPTable(4);
            table.setWidthPercentage(100);
            table.setWidths(new float[]{3.2f, 1.8f, 3.2f, 1.8f});
            table.setSpacingAfter(12);

            addHeaderCell(table, "EARNINGS", sectionFont);
            addHeaderCell(table, "AMOUNT (INR)", sectionFont);
            addHeaderCell(table, "DEDUCTIONS", sectionFont);
            addHeaderCell(table, "AMOUNT (INR)", sectionFont);

            addRow(table, "Basic Salary", fmt(d.getBasicPay()), "Employee PF", fmt(d.getEmployeePf()), bodyFont);
            addRow(table, "House Rent Allowance (HRA)", fmt(d.getHraPay()), "Employee ESI", fmt(d.getEmployeeEsi()), bodyFont);
            addRow(table, "Conveyance Allowance", fmt(d.getConveyancePay()), "Professional Tax", fmt(d.getProfessionalTax()), bodyFont);
            addRow(table, "Other Allowances", fmt(d.getOtherAllowancesPay()), "TDS", fmt(d.getTdsDeduction()), bodyFont);
            addRow(table, "Overtime & Bonus", fmt(d.getOvertimePay().add(d.getBonusPay())), "Other Deductions", fmt(d.getOtherDeductions()), bodyFont);
            addRow(table, "Gross Earnings", fmt(d.getGrossEarnings()), "Total Deductions", fmt(d.getTotalDeductions()), boldBody);
            doc.add(table);

            Paragraph net = new Paragraph("NET PAYABLE SALARY: INR " + fmt(d.getNetSalary()), titleFont);
            net.setSpacingBefore(6);
            net.setSpacingAfter(10);
            doc.add(net);

            Paragraph empContrib = new Paragraph(
                    "Employer Statutory Contributions (Non-Deductible): Employer PF INR " + fmt(d.getEmployerPf()) +
                            " | Employer ESI INR " + fmt(d.getEmployerEsi()),
                    subFont
            );
            empContrib.setSpacingAfter(14);
            doc.add(empContrib);

            Paragraph footer = new Paragraph(
                    "This is a system-generated payslip from Isolative HRMS (Isolative Electrical Pvt. Ltd.).",
                    subFont
            );
            doc.add(footer);
            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new BusinessRuleException("Unable to render payslip PDF: " + e.getMessage());
        }
    }

    private void addHeaderCell(PdfPTable t, String text, Font f) {
        PdfPCell c = new PdfPCell(new Phrase(text, f));
        c.setBackgroundColor(new Color(241, 245, 249));
        c.setPadding(6);
        t.addCell(c);
    }

    private void addCell(PdfPTable t, String text, Font f) {
        PdfPCell c = new PdfPCell(new Phrase(text, f));
        c.setPadding(5);
        t.addCell(c);
    }

    private void addRow(PdfPTable t, String eLabel, String eVal, String dLabel, String dVal, Font f) {
        addCell(t, eLabel, f);
        PdfPCell ev = new PdfPCell(new Phrase(eVal, f));
        ev.setHorizontalAlignment(Element.ALIGN_RIGHT);
        ev.setPadding(5);
        t.addCell(ev);
        addCell(t, dLabel, f);
        PdfPCell dv = new PdfPCell(new Phrase(dVal, f));
        dv.setHorizontalAlignment(Element.ALIGN_RIGHT);
        dv.setPadding(5);
        t.addCell(dv);
    }

    private String fmt(BigDecimal val) {
        NumberFormat nf = NumberFormat.getNumberInstance(new Locale("en", "IN"));
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return nf.format(val != null ? val : BigDecimal.ZERO);
    }

    private String safe(String s) {
        return s == null || s.isBlank() ? "-" : s;
    }
}
