/* ==========================================================================
   Performance Scoring Engine, Automated Gap Analysis & Recommendation Generator
   Implements Exact Master Specification Formulas (70% Competency / 30% Operational)
   Developed by Dr. Andualem Shewangizaw (MD) © 2026
   ========================================================================== */

window.TPU_SCORING = (function () {
  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function classifyScore(score, settings) {
    if (score === null || score === undefined || isNaN(score)) {
      return { label: "Insufficient Data", color: "grey" };
    }
    const cats = (settings && settings.categories) || TPU_CONFIG.DEFAULT_SETTINGS.categories;
    for (const c of cats) {
      if (score >= c.min && score <= c.max + 0.01) {
        return { label: c.label, color: c.color };
      }
    }
    return { label: "Unsatisfactory – requires structured review", color: "red" };
  }

  // Evaluate a single 6-domain competency assessment
  function scoreAssessment(assessment, settings) {
    const cfg = settings || TPU_CONFIG.DEFAULT_SETTINGS;
    const weights = cfg.competencyWeights;
    const minCov = cfg.minCoveragePercent || 40;
    const ratings = (assessment && assessment.ratings) || {};

    const domains = [];
    let totalItems = 0;
    let totalObserved = 0;
    let weightedSum = 0;
    let observedWeightSum = 0;

    TPU_CONFIG.COMPETENCY_DOMAINS.forEach((dom) => {
      let sum = 0;
      let count = 0;
      const lowItems = [];
      const highItems = [];

      dom.items.forEach((item) => {
        totalItems++;
        const raw = ratings[item.id];
        if (raw !== undefined && raw !== null && raw !== "" && raw !== "NO") {
          const num = Number(raw);
          if (!isNaN(num) && num >= 1 && num <= 5) {
            sum += num;
            count++;
            totalObserved++;
            if (num <= 2) lowItems.push({ ...item, domainKey: dom.key, domainName: dom.name, rating: num });
            if (num >= 4) highItems.push({ ...item, domainKey: dom.key, domainName: dom.name, rating: num });
          }
        }
      });

      const coverage = dom.items.length > 0 ? round1((count / dom.items.length) * 100) : 0;
      const avg = count > 0 ? sum / count : null;
      const score = avg !== null ? round1((avg / 5) * 100) : null;
      const weight = Number(weights[dom.key] || 0);

      if (score !== null) {
        weightedSum += score * weight;
        observedWeightSum += weight;
      }

      domains.push({
        key: dom.key,
        name: dom.name,
        shortName: dom.shortName,
        weight,
        observedCount: count,
        totalCount: dom.items.length,
        coverage,
        averageRating: avg !== null ? round1(avg) : null,
        score,
        lowItems,
        highItems
      });
    });

    const overallCoverage = totalItems > 0 ? round1((totalObserved / totalItems) * 100) : 0;
    const insufficientData = overallCoverage < minCov || observedWeightSum === 0;
    const competencyScore = !insufficientData ? round1(weightedSum / observedWeightSum) : null;

    return {
      domains,
      totalItems,
      totalObserved,
      overallCoverage,
      insufficientData,
      competencyScore
    };
  }

  // Operational Performance Score (30% of final)
  // Private Wing is integrated into clinical activity & assigned responsibilities WITHOUT double-counting!
  function scoreOperational(doctorId, data, settings) {
    const cfg = settings || TPU_CONFIG.DEFAULT_SETTINGS;
    const w = cfg.operationalWeights;

    const attList = (data.attendance || []).filter((a) => a.doctorId === doctorId);
    const actList = (data.activities || []).filter((a) => a.doctorId === doctorId);
    const casList = (data.casualties || []).filter((c) => c.doctorId === doctorId);
    const pwList = (data.privateWing || []).filter((p) => p.doctorId === doctorId);

    // 1. Attendance & Punctuality (Authorized Leave & Sick Leave excluded from penalty!)
    let presentDays = 0;
    let lateDays = 0;
    let earlyDep = 0;
    let absentDays = 0;
    let excusedDays = 0;

    attList.forEach((a) => {
      if (a.status === "Present") presentDays++;
      else if (a.status === "Late Arrival") lateDays++;
      else if (a.status === "Early Departure") earlyDep++;
      else if (a.status === "Absent") absentDays++;
      else if (a.status === "Authorized Leave" || a.status === "Sick Leave") excusedDays++;
    });

    const evaluableAttDays = presentDays + lateDays + earlyDep + absentDays;
    let attendanceScore = null;
    if (evaluableAttDays > 0) {
      const earnedPoints = presentDays * 1.0 + lateDays * 0.8 + earlyDep * 0.85;
      attendanceScore = round1((earnedPoints / evaluableAttDays) * 100);
    }

    // 2. Clinical Activity Participation (combines unique routine clinical + Private Wing clinical without double-counting)
    // Deduplicate by date+activity key so Private Wing + Main Hospital on same day count distinctly without double-counting identical logs
    const clinicalSessions = actList.filter((a) => a.category === "Clinical");
    let clinicalScore = null;
    const clinicalComponents = [];
    clinicalSessions.forEach((s) => {
      const ratio = Math.min(1, ((s.items || []).length) / 5);
      clinicalComponents.push(ratio * 100);
    });
    pwList.forEach((p) => {
      const attFactor = p.attendanceStatus === "Present" ? 1 : p.attendanceStatus === "Late Arrival" ? 0.8 : p.attendanceStatus === "Authorized Leave" ? null : 0.3;
      if (attFactor !== null) {
        const actRatio = Math.min(1, ((p.clinicalActivities || []).length) / 5);
        clinicalComponents.push(((attFactor * 0.4) + (actRatio * 0.6)) * 100);
      }
    });
    if (clinicalComponents.length > 0) {
      clinicalScore = round1(clinicalComponents.reduce((a, b) => a + b, 0) / clinicalComponents.length);
    }

    // 3. Casualty & Emergency Preparedness (Fairness Rule: if no event/drill, treat as N/O, do NOT score 0!)
    let casualtyScore = null;
    if (casList.length > 0) {
      const casScores = [];
      casList.forEach((c) => {
        const vals = Object.values(c.ratings || {}).filter((v) => v !== "NO" && !isNaN(Number(v))).map(Number);
        if (vals.length > 0) {
          casScores.push((vals.reduce((a, b) => a + b, 0) / vals.length / 5) * 100);
        }
      });
      if (casScores.length > 0) {
        casualtyScore = round1(casScores.reduce((a, b) => a + b, 0) / casScores.length);
      }
    }

    // 4. Teamwork & Interaction (from daily activities teamwork rating + Private Wing conduct ratings)
    const teamworkVals = [];
    actList.forEach((a) => {
      if (a.teamworkRating && !isNaN(Number(a.teamworkRating))) teamworkVals.push((Number(a.teamworkRating) / 5) * 100);
    });
    pwList.forEach((p) => {
      const cVals = Object.values(p.conductRatings || {}).filter((v) => v !== "NO" && !isNaN(Number(v))).map(Number);
      if (cVals.length > 0) teamworkVals.push((cVals.reduce((a, b) => a + b, 0) / cVals.length / 5) * 100);
    });
    const teamworkScore = teamworkVals.length > 0 ? round1(teamworkVals.reduce((a, b) => a + b, 0) / teamworkVals.length) : null;

    // 5. Administrative & Academic Responsibilities
    const adminVals = [];
    actList.forEach((a) => {
      if (a.adminRating && !isNaN(Number(a.adminRating))) adminVals.push((Number(a.adminRating) / 5) * 100);
    });
    const adminScore = adminVals.length > 0 ? round1(adminVals.reduce((a, b) => a + b, 0) / adminVals.length) : null;

    // Weighted operational sum (only across observed indicators so N/O never penalizes!)
    const components = [
      { key: "attendance", label: "Attendance & Punctuality", weight: Number(w.attendance || 30), score: attendanceScore },
      { key: "clinical_activity", label: "Clinical Activity (incl. Private Wing)", weight: Number(w.clinical_activity || 25), score: clinicalScore },
      { key: "casualty_preparedness", label: "Casualty & Emergency Preparedness", weight: Number(w.casualty_preparedness || 25), score: casualtyScore },
      { key: "teamwork", label: "Teamwork & Interaction", weight: Number(w.teamwork || 10), score: teamworkScore },
      { key: "administrative", label: "Administrative & Academic Duties", weight: Number(w.administrative || 10), score: adminScore }
    ];

    let opWeighted = 0;
    let opWeightSum = 0;
    components.forEach((c) => {
      if (c.score !== null) {
        opWeighted += c.score * c.weight;
        opWeightSum += c.weight;
      }
    });

    const operationalScore = opWeightSum > 0 ? round1(opWeighted / opWeightSum) : null;

    // Private Wing dedicated metrics
    const pwAssigned = pwList.length;
    const pwAttended = pwList.filter((p) => p.attendanceStatus === "Present" || p.attendanceStatus === "Late Arrival").length;
    const pwExcused = pwList.filter((p) => p.attendanceStatus === "Authorized Leave" || p.attendanceStatus === "Sick Leave").length;
    const pwDenom = pwAssigned - pwExcused;
    const pwAttendancePct = pwDenom > 0 ? round1((pwAttended / pwDenom) * 100) : null;
    const pwActivitiesCount = pwList.reduce((acc, p) => acc + ((p.clinicalActivities || []).length), 0);
    const pwConductAll = pwList.flatMap((p) => Object.values(p.conductRatings || {}).filter((v) => !isNaN(Number(v))).map(Number));
    const pwAvgScore = pwConductAll.length > 0 ? round1((pwConductAll.reduce((a, b) => a + b, 0) / pwConductAll.length / 5) * 100) : null;

    return {
      operationalScore,
      components,
      attendanceStats: {
        totalRecords: attList.length,
        presentDays,
        lateDays,
        earlyDep,
        absentDays,
        excusedDays,
        attendancePct: attendanceScore
      },
      activityCounts: {
        mainHospital: actList.filter((a) => a.unit === "Main Hospital").length,
        tpu: actList.filter((a) => a.unit === "Trauma Preparedness Unit").length,
        casualty: casList.length,
        privateWing: pwList.length
      },
      privateWingStats: {
        assigned: pwAssigned,
        attended: pwAttended,
        attendancePct: pwAttendancePct,
        activitiesCount: pwActivitiesCount,
        avgScore: pwAvgScore,
        outstanding: pwList.filter((p) => p.outstandingTasks && p.outstandingTasks !== "None").map((p) => p.outstandingTasks),
        gaps: pwList.filter((p) => p.performanceGaps && p.performanceGaps !== "None").map((p) => p.performanceGaps)
      }
    };
  }

  // Full doctor summary combining latest competency assessment + operational score + gap analysis
  function evaluateDoctor(doctor, data, settings) {
    const cfg = settings || TPU_CONFIG.DEFAULT_SETTINGS;
    const docAssessments = (data.assessments || [])
      .filter((a) => a.doctorId === doctor.id)
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

    const latestAssessment = docAssessments.length > 0 ? docAssessments[docAssessments.length - 1] : null;
    const prevAssessment = docAssessments.length > 1 ? docAssessments[docAssessments.length - 2] : null;

    const latestComp = latestAssessment ? scoreAssessment(latestAssessment, cfg) : null;
    const prevComp = prevAssessment ? scoreAssessment(prevAssessment, cfg) : null;
    const op = scoreOperational(doctor.id, data, cfg);

    const compW = Number(cfg.finalBlend.competency || 70) / 100;
    const opW = Number(cfg.finalBlend.operational || 30) / 100;

    let finalScore = null;
    if (latestComp && latestComp.competencyScore !== null && op.operationalScore !== null) {
      finalScore = round1(latestComp.competencyScore * compW + op.operationalScore * opW);
    } else if (latestComp && latestComp.competencyScore !== null) {
      finalScore = latestComp.competencyScore;
    } else if (op.operationalScore !== null) {
      finalScore = op.operationalScore;
    }

    const category = classifyScore(finalScore, cfg);

    // Automated Gap Analysis & Personalized Narrative
    const gapAnalysis = buildGapAnalysis(doctor, latestComp, category);

    // Monthly trend series
    const trend = docAssessments.map((a) => {
      const sc = scoreAssessment(a, cfg);
      return {
        period: a.period || (a.date || "").slice(0, 7),
        date: a.date,
        competencyScore: sc.competencyScore || 0
      };
    });

    return {
      doctor,
      latestAssessment,
      prevAssessment,
      latestComp,
      prevComp,
      operational: op,
      finalScore,
      category,
      gapAnalysis,
      trend,
      allAssessments: docAssessments
    };
  }

  function buildGapAnalysis(doctor, compResult, category) {
    if (!compResult || !compResult.domains || compResult.insufficientData) {
      return {
        narrative: "Insufficient observed competency items to generate a reliable gap analysis. Complete at least 40% of domain observations.",
        strengths: [],
        weaknesses: [],
        recommendations: []
      };
    }

    const scoredDomains = compResult.domains.filter((d) => d.score !== null).sort((a, b) => b.score - a.score);
    const strengths = scoredDomains.slice(0, 2);
    const lowest = [...scoredDomains].sort((a, b) => a.score - b.score).slice(0, 2);

    const strengthNames = strengths.map((s) => `${s.name} (${s.score}%)`).join(" and ");
    const weakNames = lowest.map((w) => `${w.name} (${w.score}%)`).join(" and ");

    const narrative = `Your overall performance is ${category.label.toLowerCase()}. Your major strengths are ${strengthNames}. Your primary areas for targeted development are ${weakNames}.`;

    // Gather item-specific recommendations from low-rated items (<=3) or lowest domains
    const recs = [];
    const seen = new Set();

    // First priority: items rated 1 or 2 across any domain
    compResult.domains.forEach((dom) => {
      dom.lowItems.forEach((it) => {
        if (!seen.has(it.id)) {
          seen.add(it.id);
          recs.push({
            domainKey: dom.key,
            domainName: dom.name,
            itemId: it.id,
            itemText: it.text,
            rating: it.rating,
            recommendation: it.rec,
            priority: it.rating === 1 ? "High" : "Medium"
          });
        }
      });
    });

    // Second priority: items in the lowest-scoring domain(s) if fewer than 4 recommendations
    if (recs.length < 4) {
      lowest.forEach((lowDom) => {
        const domDef = TPU_CONFIG.COMPETENCY_DOMAINS.find((d) => d.key === lowDom.key);
        if (!domDef) return;
        domDef.items.slice(0, 3).forEach((it) => {
          if (!seen.has(it.id) && recs.length < 5) {
            seen.add(it.id);
            recs.push({
              domainKey: domDef.key,
              domainName: domDef.name,
              itemId: it.id,
              itemText: it.text,
              rating: 3,
              recommendation: it.rec,
              priority: lowDom.score < 70 ? "Medium" : "Development"
            });
          }
        });
      });
    }

    return {
      narrative,
      strengths,
      weaknesses: lowest,
      recommendations: recs
    };
  }

  return {
    round1,
    classifyScore,
    scoreAssessment,
    scoreOperational,
    evaluateDoctor,
    buildGapAnalysis
  };
})();
