import type { Application } from '../types/application';

function escapePdfText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function wrapLines(text: string, maxChars = 88): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

/**
 * Generates a minimal valid single-page PDF report in the browser
 * for completed AI analyses without requiring backend connectivity.
 */
export function downloadApplicationReportPdf(app: Application): void {
  const contentLines: string[] = [
    'JOB APPLICATION AUTOPILOT - AI FIT REPORT',
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
    '--------------------------------------------------------------------------------',
    `Applicant: ${app.applicantName} (${app.applicantEmail})`,
    `Target Role: ${app.jobTitle} at ${app.companyName}`,
    `Job Fit Score: ${app.fitScore !== null ? `${app.fitScore}%` : 'Pending'}`,
    `AI Status: ${app.aiStatus.toUpperCase()} | Email Status: ${app.emailStatus.toUpperCase()}`,
    `Resume File: ${app.resumeFileName ?? 'N/A'}`,
    '',
    'AI ANALYSIS:',
    ...(app.aiAnalysis ? wrapLines(app.aiAnalysis) : ['Pending AI analysis.']),
    '',
    'STRENGTHS:',
    ...(app.strengths.length > 0
      ? app.strengths.flatMap((item) => wrapLines(`- ${item}`, 84))
      : ['- None recorded']),
    '',
    'MISSING SKILLS:',
    ...(app.missingSkills.length > 0
      ? app.missingSkills.flatMap((item) => wrapLines(`- ${item}`, 84))
      : ['- None identified']),
  ];

  const maxLines = 48;
  const visibleLines = contentLines.slice(0, maxLines);

  const streamOps = [
    'BT',
    '/F1 10 Tf',
    '42 752 Td',
    '14 TL',
    ...visibleLines.map((line, index) =>
      index === 0
        ? `(${escapePdfText(line)}) Tj`
        : `T* (${escapePdfText(line)}) Tj`,
    ),
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamOps.length} >>\nstream\n${streamOps}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = `${app.companyName}-${app.jobTitle}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.href = url;
  link.download = app.reportFileName ?? `ai-report-${safeSlug || app.id}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
