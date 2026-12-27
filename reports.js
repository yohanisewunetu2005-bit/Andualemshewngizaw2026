/* ==========================================================================
   Official Reporting Engine (11 Report Types)
   Exports: PDF (Print-Optimized Report), Excel (.xls), and CSV (.csv)
   Developed by Dr. Andualem Shewangizaw (MD) © 2026
   ========================================================================== */

window.TPU_REPORTS = (function () {
  const REPORT_TYPES = [
    { key: "departmental_summary", name: "Departmental Performance Summary" },
    { key: "monthly_individual", name: "Monthly Individual Performance Report" },
    { key: "quarterly_staff", name: "Quarterly Staff Performance Report" },
    { key: "annual_staff", name: "Annual Staff Performance Report" },
    { key: "daily_activity", name: "Daily Activity Report" },
    { key: "weekly_attendance", name: "Weekly Attendance Report" },
    { key: "casualty_participation", name: "Casualty & Emergency Participation Report" },
    { key: "private_wing", name: "Private Wing Participation Report" },
    { key: "individual_competency", name: "Individual Competency Assessment Report" },
    { key: "performance_gap", name: "Performance Gap Report" },
    { key: "individual_ipip", name: "Individual Improvement Plan (IPIP) Report" }
  ];

  function esc(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function buildReportData(reportKey, data, settings, filters = {}) {
    const staffMap = {};
    (data.staff || []).forEach((s) => (staffMap[s.id] = s));
    const targetStaff = filters.doctorId && filters.doctorId !== "ALL"
      ? (data.staff || []).filter((s) => s.id === filters.doctorId)
      : (data.staff || []);

    const docEvals = targetStaff.map((doc) => TPU_SCORING.evaluateDoctor(doc, data, settings));
    const reportDef = REPORT_TYPES.find((r) => r.key === reportKey) || REPORT_TYPES[0];

    let headers = [];
    let rows = [];
    let summaryNote = `Scoring Methodology: 70% Six-Domain Clinical Competency (N/O excluded) + 30% Operational Performance (Private Wing integrated without double-counting). Approved leave excluded from attendance penalties.`;

    if (["departmental_summary", "monthly_individual", "quarterly_staff", "annual_staff"].includes(reportKey)) {
      headers = ["Staff ID", "Doctor", "Rank / Position", "Supervisor", "Attendance %", "Competency %", "Operational %", "Final Score %", "Category", "Coverage %", "Status"];
      rows = docEvals.map((ev) => [
        ev.doctor.staffId,
        ev.doctor.fullName,
        ev.doctor.positionRank,
        ev.doctor.supervisor,
        ev.operational.attendanceStats.attendancePct ?? "N/A",
        ev.latestComp && ev.latestComp.competencyScore !== null ? ev.latestComp.competencyScore : "Insufficient",
        ev.operational.operationalScore ?? "N/A",
        ev.finalScore ?? "N/A",
        ev.category.label,
        ev.latestComp ? `${ev.latestComp.overallCoverage}%` : "0%",
        ev.latestAssessment ? ev.latestAssessment.status : "No Assessment"
      ]);
    } else if (reportKey === "daily_activity") {
      headers = ["Date", "Doctor", "Category", "Unit", "Activities Completed", "Teamwork (1-5)", "Admin (1-5)", "Evaluator", "Sync"];
      const list = (data.activities || []).filter((a) => !filters.doctorId || filters.doctorId === "ALL" || a.doctorId === filters.doctorId);
      rows = list.sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((a) => [
        a.date,
        (staffMap[a.doctorId] || {}).fullName || a.doctorId,
        a.category,
        a.unit,
        (a.items || []).join("; "),
        a.teamworkRating || "-",
        a.adminRating || "-",
        a.evaluatorName || "-",
        a.syncStatus || "SYNCED"
      ]);
    } else if (reportKey === "weekly_attendance") {
      headers = ["Date", "Doctor", "Scheduled", "Arrival", "Departure", "Status", "Reason", "Recorded By", "Origin"];
      const list = (data.attendance || []).filter((a) => !filters.doctorId || filters.doctorId === "ALL" || a.doctorId === filters.doctorId);
      rows = list.sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((a) => [
        a.date,
        (staffMap[a.doctorId] || {}).fullName || a.doctorId,
        a.scheduledTime,
        a.arrivalTime || "-",
        a.departureTime || "-",
        a.status,
        a.reason || "-",
        a.evaluatorName || "-",
        a.recordOrigin || "CENTRAL"
      ]);
    } else if (reportKey === "casualty_participation") {
      headers = ["Date", "Doctor", "Type", "Mass Casualty / Disaster", "Assigned Role", "Avg Rating (1-5)", "Specific Contribution", "Evaluator"];
      const list = (data.casualties || []).filter((c) => !filters.doctorId || filters.doctorId === "ALL" || c.doctorId === filters.doctorId);
      rows = list.sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((c) => {
        const vals = Object.values(c.ratings || {}).filter((v) => v !== "NO" && !isNaN(Number(v))).map(Number);
        const avg = vals.length ? (vals.reduce((x, y) => x + y, 0) / vals.length).toFixed(2) : "N/O";
        return [
          c.date,
          (staffMap[c.doctorId] || {}).fullName || c.doctorId,
          c.activityType,
          c.isMassCasualty ? "Yes" : "No",
          c.role,
          avg,
          c.contribution || "-",
          c.evaluatorName || "-"
        ];
      });
    } else if (reportKey === "private_wing") {
      headers = ["Date", "Doctor", "Shift", "Hours", "Status", "Clinical Activities (#)", "Conduct Avg (1-5)", "Outstanding Tasks", "Supervisor"];
      const list = (data.privateWing || []).filter((p) => !filters.doctorId || filters.doctorId === "ALL" || p.doctorId === filters.doctorId);
      rows = list.sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((p) => {
        const vals = Object.values(p.conductRatings || {}).filter((v) => !isNaN(Number(v))).map(Number);
        const avg = vals.length ? (vals.reduce((x, y) => x + y, 0) / vals.length).toFixed(2) : "N/A";
        return [
          p.date,
          (staffMap[p.doctorId] || {}).fullName || p.doctorId,
          p.shift,
          p.scheduledHours,
          p.attendanceStatus,
          (p.clinicalActivities || []).length,
          avg,
          p.outstandingTasks || "None",
          p.supervisor || p.evaluatorName || "-"
        ];
      });
    } else if (reportKey === "individual_competency") {
      headers = ["Doctor", "Period", "Med. Knowledge %", "Patient Care %", "Professionalism %", "Systems-Based %", "Practice-Based %", "Communication %", "Weighted Comp. %", "Coverage %", "Evaluator", "Approval"];
      const list = (data.assessments || []).filter((a) => !filters.doctorId || filters.doctorId === "ALL" || a.doctorId === filters.doctorId);
      rows = list.map((a) => {
        const sc = TPU_SCORING.scoreAssessment(a, settings);
        const byKey = {};
        sc.domains.forEach((d) => (byKey[d.key] = d.score ?? "N/O"));
        return [
          (staffMap[a.doctorId] || {}).fullName || a.doctorId,
          a.period || a.date,
          byKey.medical_knowledge,
          byKey.patient_care,
          byKey.professionalism,
          byKey.systems_based,
          byKey.practice_based,
          byKey.communication,
          sc.competencyScore ?? "Insufficient",
          `${sc.overallCoverage}%`,
          a.evaluatorName || "-",
          a.status || "Pending"
        ];
      });
    } else if (reportKey === "performance_gap") {
      headers = ["Doctor", "Overall Score %", "Strengths", "Lowest Domains", "Personalized Narrative", "Top Recommendations"];
      rows = docEvals.map((ev) => [
        ev.doctor.fullName,
        ev.finalScore ?? "N/A",
        ev.gapAnalysis.strengths.map((s) => `${s.name} (${s.score}%)`).join("; "),
        ev.gapAnalysis.weaknesses.map((w) => `${w.name} (${w.score}%)`).join("; "),
        ev.gapAnalysis.narrative,
        ev.gapAnalysis.recommendations.slice(0, 3).map((r) => r.recommendation).join(" | ")
      ]);
    } else if (reportKey === "individual_ipip") {
      headers = ["Doctor", "Identified Gap", "Recommended Intervention", "Responsible Supervisor", "Target Date", "Status", "Baseline %", "Follow-Up %", "Approved By"];
      const list = (data.ipips || []).filter((i) => !filters.doctorId || filters.doctorId === "ALL" || i.doctorId === filters.doctorId);
      rows = list.map((i) => [
        (staffMap[i.doctorId] || {}).fullName || i.doctorId,
        i.weakness,
        i.intervention,
        i.supervisor,
        i.targetDate,
        i.status,
        i.baselineScore ?? "-",
        i.followUpScore ?? "-",
        i.approvedBy || "Pending"
      ]);
    }

    const hospName = (settings && settings.hospitalName) || TPU_CONFIG.APP_META.hospitalName;
    const logoUrl = (settings && settings.customLogoDataUrl) || TPU_CONFIG.APP_META.defaultLogo;
    return {
      hospitalName: hospName,
      logoUrl,
      title: reportDef.name,
      generatedAt: new Date().toLocaleString(),
      evaluator: filters.currentUser ? `${filters.currentUser.fullName} (${filters.currentUser.role})` : "Authorized Evaluator",
      summaryNote,
      headers,
      rows
    };
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCSV(report) {
    const metaLines = [
      `"${report.hospitalName || TPU_CONFIG.APP_META.hospitalName}"`,
      `"Report: ${report.title}"`,
      `"Generated: ${report.generatedAt}","Prepared By: ${report.evaluator}"`,
      `"Developer: ${TPU_CONFIG.APP_META.developer}"`,
      `""`
    ];
    const csvRows = [report.headers, ...report.rows].map((row) =>
      row.map((cell) => `"${String(cell === null || cell === undefined ? "" : cell).replace(/"/g, '""')}"`).join(",")
    );
    const content = "\uFEFF" + metaLines.concat(csvRows).join("\r\n");
    const slug = report.title.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    downloadFile(`TPU_${slug}_${new Date().toISOString().slice(0, 10)}.csv`, content, "text/csv;charset=utf-8;");
  }

  function exportExcel(report) {
    const ths = report.headers.map((h) => `<th style="background:#0f2544;color:#ffffff;font-weight:bold;border:1px solid #cbd5e1;padding:6px;">${esc(h)}</th>`).join("");
    const trs = report.rows.map((r, idx) => {
      const bg = idx % 2 === 0 ? "#ffffff" : "#f3f6fb";
      return `<tr>${r.map((c) => `<td style="background:${bg};border:1px solid #d8e0eb;padding:5px;">${esc(c)}</td>`).join("")}</tr>`;
    }).join("");

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8"/></head>
      <body>
        <h2>${esc(report.hospitalName || TPU_CONFIG.APP_META.hospitalName)}</h2>
        <h3>${esc(report.title)}</h3>
        <p><strong>Generated:</strong> ${esc(report.generatedAt)} | <strong>Prepared By:</strong> ${esc(report.evaluator)}</p>
        <p><em>${esc(report.summaryNote)}</em></p>
        <table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>
        <p style="margin-top:16px;font-size:11px;color:#555;">System Developed by ${esc(TPU_CONFIG.APP_META.developer)} | Clinical Accountability & Continuous Professional Development System</p>
      </body></html>`;
    const slug = report.title.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    downloadFile(`TPU_${slug}_${new Date().toISOString().slice(0, 10)}.xls`, html, "application/vnd.ms-excel;charset=utf-8;");
  }

  function exportPrintPDF(report) {
    const win = window.open("", "_blank", "width=1024,height=760");
    if (!win) {
      alert("Please allow pop-ups in your browser to print or save the PDF report.");
      return;
    }
    const ths = report.headers.map((h) => `<th>${esc(h)}</th>`).join("");
    const trs = report.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8"/>
        <title>${esc(report.title)} – Military Hospital TPU</title>
        <style>
          body { font-family: Arial, sans-serif; color: #162436; margin: 24px; font-size: 12px; }
          .hdr { border-bottom: 3px solid #0f2544; padding-bottom: 10px; margin-bottom: 14px; display:flex; justify-content:space-between; align-items:flex-end; }
          .hdr h1 { margin: 0; font-size: 18px; color: #0f2544; }
          .hdr h2 { margin: 4px 0 0; font-size: 14px; color: #1e4b85; }
          .meta { background: #f3f6fb; border: 1px solid #d8e0eb; padding: 10px 12px; border-radius: 6px; margin-bottom: 14px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11.5px; }
          th { background: #0f2544; color: #fff; padding: 7px 6px; text-align: left; border: 1px solid #0f2544; }
          td { padding: 6px; border: 1px solid #d8e0eb; vertical-align: top; }
          tr:nth-child(even) td { background: #f8fafd; }
          .sig { margin-top: 32px; display: flex; justify-content: space-between; gap: 24px; }
          .sig-box { flex: 1; border-top: 1px solid #0f2544; padding-top: 6px; font-size: 11px; }
          .foot { margin-top: 24px; border-top: 1px solid #cbd5e1; padding-top: 8px; font-size: 10.5px; color: #5a6a7e; display:flex; justify-content:space-between; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="no-print" style="margin-bottom:14px;">
          <button onclick="window.print()" style="background:#0f2544;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:bold;">Print / Save as PDF</button>
        </div>
        <div style="height:4px;background:linear-gradient(90deg,#078930 0%,#078930 33.3%,#fcdd09 33.3%,#fcdd09 66.6%,#da121a 66.6%,#da121a 100%);margin-bottom:10px;"></div>
        <div class="hdr">
          <div style="display:flex;align-items:center;gap:12px;">
            <img src="${esc(report.logoUrl || './icons/emblem.svg')}" alt="Ethiopian Military Hospital Emblem" style="width:54px;height:54px;object-fit:contain;border-radius:8px;"/>
            <div>
              <h1>${esc(report.hospitalName || TPU_CONFIG.APP_META.hospitalName)}</h1>
              <h2>${esc(report.title)}</h2>
            </div>
          </div>
          <div style="text-align:right;font-size:11px;color:#5a6a7e;">
            <div><strong>Date:</strong> ${esc(report.generatedAt)}</div>
            <div><strong>Governance Status:</strong> Official CPD &amp; Accountability Record</div>
          </div>
        </div>
        <div class="meta">
          <div><strong>Prepared / Authorized By:</strong> ${esc(report.evaluator)}</div>
          <div style="margin-top:4px;"><strong>Methodology:</strong> ${esc(report.summaryNote)}</div>
          <div style="margin-top:4px;color:#b42318;"><strong>Ethical Safeguard:</strong> No identifiable patient information included. Continuous professional development &amp; clinical governance use only.</div>
        </div>
        <table><thead><tr>${ths}</tr></thead><tbody>${trs || `<tr><td colspan="${report.headers.length}">No matching records found.</td></tr>`}</tbody></table>
        <div class="sig">
          <div class="sig-box"><strong>Evaluator / Supervisor Signature &amp; Date</strong></div>
          <div class="sig-box"><strong>Unit Head Approval &amp; Date</strong></div>
          <div class="sig-box"><strong>Medical Director Review &amp; Date</strong></div>
        </div>
        <div class="foot">
          <span>${esc(report.hospitalName || TPU_CONFIG.APP_META.hospitalName)}</span>
          <span><strong>Developed by ${esc(TPU_CONFIG.APP_META.developer)}</strong></span>
        </div>
      </body>
      </html>`);
    win.document.close();
  }

  return {
    REPORT_TYPES,
    buildReportData,
    exportCSV,
    exportExcel,
    exportPrintPDF
  };
})();
