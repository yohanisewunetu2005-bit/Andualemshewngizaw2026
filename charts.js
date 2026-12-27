/* ==========================================================================
   Pure SVG Visualizations (Radar, Bar, Line Trend, Donut, Cross-Unit)
   Zero external dependencies – 100% offline compatible
   Developed by Dr. Andualem Shewangizaw (MD) © 2026
   ========================================================================== */

window.TPU_CHARTS = (function () {
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // 1. Six-Domain Radar Chart
  function radarChart(domains, prevDomains = null) {
    const cx = 175, cy = 148, r = 98;
    const count = domains.length || 6;
    const angles = domains.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / count);

    let gridSvg = "";
    [20, 40, 60, 80, 100].forEach((lvl) => {
      const pts = angles.map((a) => {
        const rr = (r * lvl) / 100;
        return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
      }).join(" ");
      gridSvg += `<polygon points="${pts}" fill="none" stroke="#d8e0eb" stroke-width="1"/>`;
    });

    let axesSvg = "";
    angles.forEach((a, i) => {
      const x2 = cx + r * Math.cos(a);
      const y2 = cy + r * Math.sin(a);
      axesSvg += `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#cbd5e1" stroke-width="1"/>`;

      const lx = cx + (r + 24) * Math.cos(a);
      const ly = cy + (r + 18) * Math.sin(a);
      const anchor = Math.abs(Math.cos(a)) < 0.2 ? "middle" : Math.cos(a) > 0 ? "start" : "end";
      const val = domains[i].score !== null ? `${domains[i].score}%` : "N/O";
      axesSvg += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="10.5" font-weight="700" fill="#0f2544">${esc(domains[i].shortName)}</text>`;
      axesSvg += `<text x="${lx.toFixed(1)}" y="${(ly + 12).toFixed(1)}" text-anchor="${anchor}" font-size="10" fill="#5a6a7e">${val}</text>`;
    });

    let prevPoly = "";
    if (prevDomains && prevDomains.length === count) {
      const pPts = angles.map((a, i) => {
        const rr = (r * (prevDomains[i].score || 0)) / 100;
        return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
      }).join(" ");
      prevPoly = `<polygon points="${pPts}" fill="rgba(183,110,0,0.12)" stroke="#b76e00" stroke-width="1.8" stroke-dasharray="4,3"/>`;
    }

    const currPts = angles.map((a, i) => {
      const rr = (r * (domains[i].score || 0)) / 100;
      return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
    }).join(" ");

    let dots = "";
    angles.forEach((a, i) => {
      const rr = (r * (domains[i].score || 0)) / 100;
      dots += `<circle cx="${(cx + rr * Math.cos(a)).toFixed(1)}" cy="${(cy + rr * Math.sin(a)).toFixed(1)}" r="4" fill="#1e4b85" stroke="#fff" stroke-width="1.5"/>`;
    });

    return `
      <svg viewBox="0 0 350 305" style="width:100%;max-width:360px;height:auto;display:block;margin:0 auto;">
        ${gridSvg}
        ${axesSvg}
        ${prevPoly}
        <polygon points="${currPts}" fill="rgba(30,75,133,0.24)" stroke="#0f2544" stroke-width="2.2"/>
        ${dots}
        <g transform="translate(20, 292)">
          <rect width="10" height="10" fill="#0f2544" rx="2"/><text x="15" y="9" font-size="10.5" fill="#162436">Current</text>
          ${prevDomains ? `<rect x="85" width="10" height="10" fill="#b76e00" rx="2"/><text x="100" y="9" font-size="10.5" fill="#162436">Previous</text>` : ""}
        </g>
      </svg>`;
  }

  // 2. Horizontal Bar Chart (Domains or Cross-Unit Comparison)
  function horizontalBars(items, suffix = "%", maxVal = 100) {
    if (!items || items.length === 0) return `<p class="muted text-sm">No data available yet.</p>`;
    return items.map((it) => {
      const val = it.value !== null && it.value !== undefined ? Number(it.value) : 0;
      const pct = maxVal > 0 ? Math.min(100, Math.round((val / maxVal) * 100)) : 0;
      let color = "#1e4b85";
      if (suffix === "%") {
        color = val >= 80 ? "#1b7a46" : val >= 70 ? "#175cd3" : val >= 60 ? "#b76e00" : "#b42318";
      } else if (it.color) {
        color = it.color;
      }
      const display = it.value === null || it.value === undefined ? "N/O" : `${val}${suffix}`;
      return `
        <div style="margin-bottom:10px;">
          <div class="space-between" style="font-size:12.5px;margin-bottom:3px;">
            <span style="font-weight:600;color:#162436;">${esc(it.label)}</span>
            <span style="font-weight:700;color:${color};">${display}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%;background:${color};"></div>
          </div>
        </div>`;
    }).join("");
  }

  // 3. Monthly Performance Line Chart
  function lineTrendChart(points) {
    if (!points || points.length === 0) {
      return `<p class="muted text-sm">Complete at least one competency assessment to view performance trends.</p>`;
    }
    const w = 420, h = 195, padL = 38, padR = 24, padT = 18, padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    let grid = "";
    [0, 25, 50, 75, 100].forEach((v) => {
      const y = padT + plotH - (v / 100) * plotH;
      grid += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#e5ebf3" stroke-width="1"/>`;
      grid += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="#5a6a7e">${v}%</text>`;
    });

    const coords = points.map((p, i) => {
      const x = points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
      const y = padT + plotH - ((p.competencyScore || 0) / 100) * plotH;
      return { x, y, label: p.period, val: p.competencyScore };
    });

    const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    let markers = "";
    coords.forEach((c) => {
      markers += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#0f2544" stroke="#fff" stroke-width="2"/>`;
      markers += `<text x="${c.x.toFixed(1)}" y="${(c.y - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f2544">${c.val}%</text>`;
      markers += `<text x="${c.x.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="10" fill="#5a6a7e">${esc(c.label)}</text>`;
    });

    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
        ${grid}
        ${coords.length > 1 ? `<polyline points="${poly}" fill="none" stroke="#1e4b85" stroke-width="2.6" stroke-linejoin="round"/>` : ""}
        ${markers}
      </svg>`;
  }

  // 4. Attendance Breakdown Donut Chart
  function attendanceDonut(stats) {
    const segs = [
      { label: "Present", val: stats.presentDays || 0, color: "#1b7a46" },
      { label: "Late / Early", val: (stats.lateDays || 0) + (stats.earlyDep || 0), color: "#d97706" },
      { label: "Authorized / Sick", val: stats.excusedDays || 0, color: "#175cd3" },
      { label: "Absent", val: stats.absentDays || 0, color: "#b42318" }
    ];
    const total = segs.reduce((a, b) => a + b.val, 0);
    const radius = 52;
    const circ = 2 * Math.PI * radius;
    let offset = 0;
    let arcs = "";

    if (total === 0) {
      arcs = `<circle cx="70" cy="70" r="${radius}" fill="none" stroke="#e2e8f0" stroke-width="18"/>`;
    } else {
      segs.forEach((s) => {
        if (s.val <= 0) return;
        const dash = (s.val / total) * circ;
        arcs += `<circle cx="70" cy="70" r="${radius}" fill="none" stroke="${s.color}" stroke-width="18" stroke-dasharray="${dash.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 70 70)"/>`;
        offset += dash;
      });
    }

    const pctLabel = stats.attendancePct !== null && stats.attendancePct !== undefined ? `${stats.attendancePct}%` : "N/A";
    const legend = segs.map((s) => `
      <div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:5px;">
        <span style="width:10px;height:10px;border-radius:3px;background:${s.color};display:inline-block;"></span>
        <span style="flex:1;color:#162436;">${s.label}</span>
        <strong>${s.val}</strong>
      </div>`).join("");

    return `
      <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
        <svg viewBox="0 0 140 140" width="136" height="136" style="flex-shrink:0;">
          ${arcs}
          <text x="70" y="68" text-anchor="middle" font-size="18" font-weight="800" fill="#0f2544">${pctLabel}</text>
          <text x="70" y="84" text-anchor="middle" font-size="9.5" fill="#5a6a7e">Attendance</text>
        </svg>
        <div style="flex:1;min-width:140px;">${legend}</div>
      </div>`;
  }

  return {
    radarChart,
    horizontalBars,
    lineTrendChart,
    attendanceDonut
  };
})();
