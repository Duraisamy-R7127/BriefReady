import { jsPDF } from 'jspdf';
import { Project, ProjectBrief } from '../types';

export function exportBriefToPdf(project: Project, brief: ProjectBrief) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 56;
    }
  };

  // Header Banner
  doc.setFillColor(38, 122, 88); // Emerald Green #267A58
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(project.title, margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `BriefReady Project Brief  |  Version v${brief.current_version}  |  Generated ${new Date().toLocaleDateString()}`,
    margin,
    60
  );

  y = 112;
  doc.setTextColor(37, 40, 32);

  const addSection = (title: string, body: string | string[]) => {
    ensureSpace(44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(38, 122, 88);
    doc.text(title.toUpperCase(), margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(37, 40, 32);

    const linesInput = Array.isArray(body) ? body : [body];
    if (linesInput.length === 0 || (linesInput.length === 1 && !linesInput[0])) {
      doc.text('Not specified.', margin, y);
      y += 18;
      return;
    }

    linesInput.forEach((entry) => {
      const prefix = Array.isArray(body) ? '• ' : '';
      const wrapped = doc.splitTextToSize(`${prefix}${entry}`, maxWidth);
      wrapped.forEach((line: string) => {
        ensureSpace(16);
        doc.text(line, margin, y);
        y += 14;
      });
      y += 3;
    });
    y += 8;
  };

  addSection('Project Metadata', [
    `Category: ${project.category}`,
    `Client: ${project.client_name || 'N/A'} (${project.client_email || 'N/A'})`,
    `Target Audience: ${project.target_audience || 'N/A'}`,
    `Status: ${project.status.replace('_', ' ')}`,
  ]);
  addSection('Executive Summary', brief.executive_summary);
  addSection('Problem Statement', brief.problem_statement);
  addSection('Objectives', brief.objectives);
  addSection('Project Scope', brief.scope);
  addSection('Functional Requirements', brief.functional_requirements);
  addSection('Non-Functional Requirements', brief.non_functional_requirements);
  addSection('User Roles', brief.user_roles);
  addSection('System Modules', brief.modules);
  addSection('Technology Suggestions', brief.technology_suggestions);
  addSection('Assumptions', brief.assumptions);
  addSection('Constraints', brief.constraints);
  addSection('Risks', brief.risks);
  addSection('Deliverables', brief.deliverables);
  addSection('Acceptance Criteria', brief.acceptance_criteria);

  // Page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(119, 120, 111);
    doc.text(`BriefReady — Page ${i} of ${totalPages}`, margin, pageHeight - 24);
  }

  const safeTitle = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`${safeTitle}-brief-v${brief.current_version}.pdf`);
}
