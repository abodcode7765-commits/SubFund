import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';

export interface ExcelSummaryRow {
  label: string;
  value: string | number;
}

export function buildReportWorkbook(options: {
  sheetName: string;
  title: string;
  metaLines: string[];
  summaryRows: ExcelSummaryRow[];
  headers: string[];
  rows: (string | number)[][];
}): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const aoa: (string | number)[][] = [
    [options.title],
    ...options.metaLines.map((line) => [line]),
    [],
    ...options.summaryRows.map((s) => [s.label, s.value]),
    [],
    options.headers,
    ...options.rows,
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!views'] = [{ rightToLeft: true }];

  const colCount = Math.max(
    2,
    options.headers.length,
    ...options.rows.map((r) => r.length)
  );
  ws['!cols'] = Array.from({ length: colCount }, (_, colIdx) => {
    const headerLen = String(options.headers[colIdx] ?? '').length;
    const maxDataLen = options.rows.reduce(
      (max, row) => Math.max(max, String(row[colIdx] ?? '').length),
      0
    );
    const width = Math.min(48, Math.max(14, Math.max(headerLen, maxDataLen) + 6));
    return { wch: width };
  });

  const safeSheetName = options.sheetName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'التقرير';
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  return wb;
}

export function downloadReportExcel(options: {
  filename: string;
  sheetName: string;
  title: string;
  metaLines: string[];
  summaryRows: ExcelSummaryRow[];
  headers: string[];
  rows: (string | number)[][];
}): void {
  const wb = buildReportWorkbook(options);
  XLSX.writeFile(wb, options.filename.endsWith('.xlsx') ? options.filename : `${options.filename}.xlsx`);
}

// Enhanced PDF export with proper RTL support and theme matching
export async function downloadReportPdfFromElement(
  element: HTMLElement,
  filename: string,
  options?: {
    title?: string;
    subtitle?: string;
    pageSize?: 'a4' | 'a3' | 'letter';
    orientation?: 'portrait' | 'landscape';
    margins?: { top: number; bottom: number; left: number; right: number };
  }
): Promise<void> {
  const title = options?.title || 'تقرير صندوق الإشراف - ذوي محسن';
  const subtitle = options?.subtitle || '';
  const pageSize = options?.pageSize || 'a4';
  const orientation = options?.orientation || 'portrait';
  const margins = options?.margins || { top: 15, bottom: 15, left: 15, right: 15 };

  // Ensure the element has proper RTL styles for capture
  const originalDir = element.dir;
  const originalStyle = element.style.cssText;
  element.dir = 'rtl';
  element.style.cssText = originalStyle + '; direction: rtl;';

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: Math.max(element.scrollWidth, 960),
      foreignObjectRendering: true, // Better for RTL and complex CSS
    });

    const imgData = canvas.toDataURL('image/png', 1.0);
    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: pageSize,
    });

    // Add custom fonts for Arabic if needed (using built-in helvetica for now)
    pdf.setFont('helvetica');

    // Theme colors
    const primaryColor = [40, 120, 200]; // #2878C8
    const textColor = [23, 43, 69]; // #172B45
    const mutedColor = [74, 85, 104]; // #4A5568

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margins.left - margins.right;

    // Helper to add header/footer
    const addHeaderFooter = (pageNum: number, totalPages: number) => {
      // Header
      pdf.setFillColor(234, 243, 252); // #EAF3FC
      pdf.rect(0, 0, pageWidth, 20, 'F');
      
      pdf.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('صندوق الإشراف - ذوي محسن', margins.left, 13);
      
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
      const today = new Date().toLocaleDateString('ar-SA');
      pdf.text(today, pageWidth - margins.right - 30, 13);

      // Footer
      pdf.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      pdf.setLineWidth(0.3);
      pdf.line(margins.left, pageHeight - 10, pageWidth - margins.right, pageHeight - 10);
      
      pdf.setFontSize(8);
      pdf.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
      pdf.setFont('helvetica', 'normal');
      pdf.text(
        `صفحة ${pageNum} من ${totalPages}`,
        pageWidth / 2,
        pageHeight - 5,
        { align: 'center' }
      );
    };

    // First, calculate total pages by doing a dry run
    const imgWidth = contentWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    const availableHeight = pageHeight - margins.top - margins.bottom;
    const totalPages = Math.ceil(imgHeight / availableHeight);

    // Now render pages
    let heightLeft = imgHeight;
    let position = margins.top;
    let pageNum = 1;

    // First page
    addHeaderFooter(pageNum, totalPages);
    pdf.addImage(imgData, 'PNG', margins.left, position, imgWidth, imgHeight, undefined, 'FAST');
    heightLeft -= availableHeight;

    while (heightLeft > 0) {
      pageNum++;
      pdf.addPage();
      position = margins.top - (imgHeight - heightLeft);
      addHeaderFooter(pageNum, totalPages);
      pdf.addImage(imgData, 'PNG', margins.left, position, imgWidth, imgHeight, undefined, 'FAST');
      heightLeft -= availableHeight;
    }

    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
  } finally {
    // Restore original styles
    element.dir = originalDir || 'auto';
    element.style.cssText = originalStyle;
  }
}