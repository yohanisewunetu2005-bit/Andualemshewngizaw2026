/* ==========================================================================
   Configuration, Competency Framework (6 Domains / 80 Items), Defaults & Seed Data
   Developed by Dr. Andualem Shewangizaw (MD) © 2026
   ========================================================================== */

window.TPU_CONFIG = (function () {
  const APP_META = {
    hospitalName: "Ethiopian Military Hospital – Trauma Preparedness Unit",
    shortTitle: "Ethiopian Military Hospital TPU",
    subtitle: "Staff Doctors Performance Monitoring, Competency Assessment & CPD System",
    developer: "Dr. Andualem Shewangizaw (MD) © 2026",
    defaultLogo: "./icons/emblem.svg",
    version: "2.1.0",
    dbName: "EthiopianMilitaryHospitalTPU_DB_v2",
    dbVersion: 1
  };

  // Official Ethiopian National Defense Force (ENDF) Medical Officer & Clinical Ranks
  const MILITARY_RANKS = [
    { code: "Brig. Gen.", label: "Brigadier General (ብርጋዴር ጄኔራል)", group: "General Officer" },
    { code: "Col.", label: "Colonel (ኮሎኔል)", group: "Senior Field Officer" },
    { code: "Lt. Col.", label: "Lieutenant Colonel (ሌተናል ኮሎኔል)", group: "Senior Field Officer" },
    { code: "Maj.", label: "Major (ሻለቃ)", group: "Field Officer" },
    { code: "Capt.", label: "Captain (ሻምበል)", group: "Company Officer" },
    { code: "1st Lt.", label: "First Lieutenant (መቶ አለቃ)", group: "Company Officer" },
    { code: "2nd Lt.", label: "Second Lieutenant (ምክትል መቶ አለቃ)", group: "Company Officer" },
    { code: "Civilian Specialist", label: "Civilian Specialist / Consultant (ሲቪል ስፔሻሊስት)", group: "Civilian Medical Staff" },
    { code: "Civilian MD", label: "Civilian Medical Officer (ሲቪል ሐኪም)", group: "Civilian Medical Staff" }
  ];

  const RATING_SCALE = [
    { value: 1, label: "Poor", desc: "Significantly below expected standards", requiresComment: true },
    { value: 2, label: "Needs improvement", desc: "Below expected standards", requiresComment: false },
    { value: 3, label: "Satisfactory", desc: "Meets basic expectations", requiresComment: false },
    { value: 4, label: "Good", desc: "Above expected standards", requiresComment: false },
    { value: 5, label: "Excellent", desc: "Consistently outstanding", requiresComment: true },
    { value: "NO", label: "N/O – Not Observed", desc: "Not observed during period (excluded from score)", requiresComment: false }
  ];

  const DEFAULT_SETTINGS = {
    id: "global_settings",
    hospitalName: "Ethiopian Military Hospital – Trauma Preparedness Unit",
    developer: "Dr. Andualem Shewangizaw (MD) © 2026",
    customLogoDataUrl: "",
    showDemoQuickLogin: true,
    competencyWeights: {
      medical_knowledge: 20,
      patient_care: 25,
      professionalism: 20,
      systems_based: 10,
      practice_based: 10,
      communication: 15
    },
    operationalWeights: {
      attendance: 30,
      clinical_activity: 25,
      casualty_preparedness: 25,
      teamwork: 10,
      administrative: 10
    },
    finalBlend: {
      competency: 70,
      operational: 30
    },
    minCoveragePercent: 40,
    categories: [
      { min: 90, max: 100, label: "Outstanding", color: "green" },
      { min: 80, max: 89.99, label: "Very good", color: "green" },
      { min: 70, max: 79.99, label: "Satisfactory", color: "blue" },
      { min: 60, max: 69.99, label: "Needs improvement", color: "amber" },
      { min: 0, max: 59.99, label: "Unsatisfactory – requires structured review", color: "red" }
    ]
  };

  // All 6 Clinical Competency Domains & All 80 Assessment Items from Master Specification
  const COMPETENCY_DOMAINS = [
    {
      key: "medical_knowledge",
      name: "Medical Knowledge",
      shortName: "Med. Knowledge",
      methods: ["Clinical case discussions", "Morning presentations", "Direct observation", "Supervisor questioning", "Clinical teaching participation"],
      items: [
        { id: "mk_1", text: "Knowledge of psychopathology and diagnostic criteria", rec: "Review DSM-5-TR / ICD-11 diagnostic criteria and present structured diagnostic formulations in morning meetings." },
        { id: "mk_2", text: "Ability to establish differential diagnoses", rec: "Practice systematic differential diagnosis checklists during ward rounds and case discussions." },
        { id: "mk_3", text: "Understanding of biopsychosocial treatment approaches", rec: "Integrate biological, psychological, and social interventions explicitly into every treatment plan." },
        { id: "mk_4", text: "Knowledge of psychotropic medications, indications, doses, adverse effects, and interactions", rec: "Review clinical psychopharmacology guidelines focusing on dosing, drug interactions, and side-effect monitoring." },
        { id: "mk_5", text: "Understanding of basic pharmacological mechanisms and receptor profiles", rec: "Complete focused self-study on receptor pharmacology and discuss mechanisms with senior supervisors." },
        { id: "mk_6", text: "Recognition and management of medication adverse effects", rec: "Use standardized adverse-effect screening checklists during inpatient and outpatient follow-ups." },
        { id: "mk_7", text: "Basic neuroscience knowledge", rec: "Participate in neuroscience topic reviews and link neurobiology to clinical presentations." },
        { id: "mk_8", text: "Understanding of psychological theories and psychotherapy", rec: "Attend psychotherapy seminars and review core evidence-based psychosocial modalities." },
        { id: "mk_9", text: "Understanding of ECT", rec: "Review institutional ECT clinical protocols, indications, workup, and safety monitoring." },
        { id: "mk_10", text: "Comprehensive understanding of complex clinical problems", rec: "Discuss complex multi-morbid cases in multidisciplinary conferences with supervisor feedback." },
        { id: "mk_11", text: "Evidence-based clinical decision-making", rec: "Anchor clinical decisions to current peer-reviewed guidelines and cite evidence during case rounds." }
      ]
    },
    {
      key: "patient_care",
      name: "Patient Care",
      shortName: "Patient Care",
      methods: ["Direct clinical observation", "Mini-CEX", "Chart audit", "Emergency/trauma drills"],
      items: [
        { id: "pc_1", text: "Comprehensive patient evaluation", rec: "Use structured initial assessment templates to ensure thorough baseline evaluations." },
        { id: "pc_2", text: "Appropriate history-taking", rec: "Conduct supervised history-taking sessions using focused Mini-CEX feedback." },
        { id: "pc_3", text: "Mental status examination", rec: "Standardize MSE documentation across all domains including insight, judgment, and cognition." },
        { id: "pc_4", text: "Suicide, violence, and other risk assessment", rec: "Apply structured risk assessment tools and document safety plans on every high-risk encounter." },
        { id: "pc_5", text: "Clinical formulation", rec: "Prepare biopsychosocial clinical formulations for weekly supervisor review." },
        { id: "pc_6", text: "Differential diagnosis", rec: "Document ranked differential diagnoses with supporting clinical reasoning in charts." },
        { id: "pc_7", text: "Appropriate management plans", rec: "Review acute and maintenance management plans with supervising consultants before finalization." },
        { id: "pc_8", text: "Clinical prioritization", rec: "Practice triaging high-acuity ward and emergency tasks at the start of every shift." },
        { id: "pc_9", text: "Psychoeducation", rec: "Deliver structured patient and family psychoeducation covering diagnosis, treatment, and relapse signs." },
        { id: "pc_10", text: "Patient safety", rec: "Complete hospital patient-safety checklists and escalate safety risks immediately." },
        { id: "pc_11", text: "Assessment of medical stability before psychiatric admission", rec: "Verify vital signs, targeted physical exam, and baseline labs prior to psychiatric clearance." },
        { id: "pc_12", text: "Regular inpatient review", rec: "Maintain consistent daily inpatient progress reviews and timely plan updates." },
        { id: "pc_13", text: "Timely clinical documentation", rec: "Complete encounter notes, orders, and discharge summaries within hospital turnaround standards." },
        { id: "pc_14", text: "Evaluation of treatment response", rec: "Track treatment response systematically using objective clinical indicators and rating scales." },
        { id: "pc_15", text: "Consideration of patients' quality of life", rec: "Incorporate functional recovery and quality-of-life goals into patient care reviews." },
        { id: "pc_16", text: "[Trauma Preparedness] Emergency recognition", rec: "Attend acute deterioration and emergency recognition refresher drills." },
        { id: "pc_17", text: "[Trauma Preparedness] Triage and prioritization", rec: "Complete mass-casualty triage simulation exercises and review START/military triage protocols." },
        { id: "pc_18", text: "[Trauma Preparedness] Following emergency protocols", rec: "Review unit emergency SOPs and participate in protocol walkthrough simulations." },
        { id: "pc_19", text: "[Trauma Preparedness] Appropriate escalation and referral", rec: "Clarify escalation pathways and practice early senior notification during emergencies." },
        { id: "pc_20", text: "[Trauma Preparedness] Coordination during emergency management", rec: "Take an active defined role in multidisciplinary trauma preparedness drills." }
      ]
    },
    {
      key: "professionalism",
      name: "Professionalism",
      shortName: "Professionalism",
      methods: ["Attendance tracking", "360-degree feedback", "Supervisor appraisal"],
      items: [
        { id: "pr_1", text: "Reliable attendance", rec: "Maintain consistent shift coverage and communicate authorized leave in advance." },
        { id: "pr_2", text: "Punctuality", rec: "Arrive on or before scheduled reporting times for morning meetings, wards, and shifts." },
        { id: "pr_3", text: "Ownership and accountability", rec: "Follow assigned tasks and patient handovers through to verified completion." },
        { id: "pr_4", text: "Patient confidentiality", rec: "Strictly uphold confidentiality in clinical spaces, discussions, and digital records." },
        { id: "pr_5", text: "Medical ethics and integrity", rec: "Review medical ethics guidelines and consult supervisors on ethical dilemmas." },
        { id: "pr_6", text: "Respect for patients and families", rec: "Demonstrate courteous, dignified, and compassionate engagement in all patient encounters." },
        { id: "pr_7", text: "Respectful interaction with colleagues", rec: "Foster collegial teamwork and constructive peer dialogue across all cadres." },
        { id: "pr_8", text: "Professional boundaries", rec: "Maintain clear ethical and therapeutic boundaries at all times." },
        { id: "pr_9", text: "Appropriate professional appearance", rec: "Adhere strictly to military hospital dress code, ID visibility, and clinical attire standards." },
        { id: "pr_10", text: "Timely medical documentation", rec: "Eliminate documentation backlog by completing notes during scheduled clinical blocks." },
        { id: "pr_11", text: "Timely response to consultations", rec: "Respond promptly to inpatient, emergency, and Private Wing consultation requests." },
        { id: "pr_12", text: "Willingness to seek assistance during emergencies", rec: "Escalate early when encountering high-acuity or unfamiliar emergency situations." },
        { id: "pr_13", text: "Prioritization of patient care", rec: "Ensure urgent clinical needs consistently take precedence during duty hours." },
        { id: "pr_14", text: "Responsible use of hospital resources", rec: "Order investigations and utilize supplies judiciously per clinical guidelines." }
      ]
    },
    {
      key: "systems_based",
      name: "Systems-Based Practice",
      shortName: "Systems-Based",
      methods: ["QI audit review", "Referral/discharge review", "Departmental coordination"],
      items: [
        { id: "sb_1", text: "Appropriate admission and discharge decisions", rec: "Review institutional admission/discharge criteria and discuss borderline cases with supervisors." },
        { id: "sb_2", text: "Safety assessments and referrals", rec: "Strengthen knowledge of internal and external referral pathways and safety clearance steps." },
        { id: "sb_3", text: "Appropriate use of hospital resources", rec: "Audit lab, imaging, and bed utilization against evidence-based hospital standards." },
        { id: "sb_4", text: "Awareness of healthcare costs and quality", rec: "Balance cost-effectiveness with clinical quality in diagnostic and therapeutic planning." },
        { id: "sb_5", text: "Participation in quality improvement", rec: "Join an active departmental Quality Improvement (QI) project or clinical audit this quarter." },
        { id: "sb_6", text: "Coordination with other hospital departments", rec: "Improve inter-departmental handover communication with surgical, medical, and emergency teams." },
        { id: "sb_7", text: "Understanding of medical and psychosocial needs", rec: "Engage social workers, nurses, and allied health early for holistic discharge planning." },
        { id: "sb_8", text: "Appropriate utilization of community resources", rec: "Map available rehabilitation and community follow-up resources for discharged patients." },
        { id: "sb_9", text: "Advocacy for quality patient care", rec: "Identify and constructively report systemic workflow barriers affecting patient care." },
        { id: "sb_10", text: "Contribution to hospital service improvement", rec: "Propose practical workflow enhancements during departmental governance meetings." },
        { id: "sb_11", text: "Understanding of emergency preparedness systems", rec: "Review Military Hospital mass-casualty incident command structure and activation SOPs." }
      ]
    },
    {
      key: "practice_based",
      name: "Practice-Based Learning and Improvement",
      shortName: "Practice-Based",
      methods: ["Journal club", "CPD logs", "Research/Audit review", "Feedback application"],
      items: [
        { id: "pb_1", text: "Use of scientific evidence", rec: "Consult current guidelines and primary literature regularly to inform clinical care." },
        { id: "pb_2", text: "Participation in continuing medical education", rec: "Attend scheduled CME sessions and log completed credit hours consistently." },
        { id: "pb_3", text: "Sharing knowledge with colleagues", rec: "Lead at least two case presentations or brief teaching sessions next month." },
        { id: "pb_4", text: "Participation in journal clubs", rec: "Participate actively in departmental journal clubs and present a critical appraisal." },
        { id: "pb_5", text: "Critical appraisal of scientific studies", rec: "Use structured appraisal checklists (e.g., CASP) when reviewing clinical research papers." },
        { id: "pb_6", text: "Identification of personal knowledge gaps", rec: "Maintain a personal learning log identifying weekly clinical questions to research." },
        { id: "pb_7", text: "Self-directed learning", rec: "Set monthly self-directed reading goals aligned with individual gap analysis." },
        { id: "pb_8", text: "Application of supervision feedback", rec: "Translate supervisor feedback into concrete behavioral adjustments on subsequent shifts." },
        { id: "pb_9", text: "Acceptance of constructive criticism", rec: "Engage openly and reflectively during appraisal and case-based feedback discussions." },
        { id: "pb_10", text: "Participation in research and clinical audits", rec: "Contribute to a unit clinical audit or operational research initiative." },
        { id: "pb_11", text: "Participation in case reviews", rec: "Attend morbidity, mortality, and complex case review meetings consistently." },
        { id: "pb_12", text: "Demonstrated improvement after feedback", rec: "Track progress on IPIP milestones with scheduled supervisor follow-up reviews." }
      ]
    },
    {
      key: "communication",
      name: "Interpersonal and Communication Skills",
      shortName: "Communication",
      methods: ["Direct observation", "360-degree feedback", "Case presentations", "Emergency drills"],
      items: [
        { id: "cm_1", text: "Honest and clear patient communication", rec: "Use plain, jargon-free language and teach-back methods to verify patient understanding." },
        { id: "cm_2", text: "Empathy and rapport", rec: "Practice active listening and validating statements during supervised clinical encounters." },
        { id: "cm_3", text: "Effective family communication", rec: "Hold structured family meetings to align expectations and discharge plans." },
        { id: "cm_4", text: "Multidisciplinary teamwork", rec: "Communicate daily care goals clearly with nursing, pharmacy, and allied health staff." },
        { id: "cm_5", text: "Communication with supervisors", rec: "Provide concise, timely clinical updates and escalate concerns proactively." },
        { id: "cm_6", text: "Clinical case presentation", rec: "Structure oral case presentations clearly (SBAR / standard medical format)." },
        { id: "cm_7", text: "Accurate clinical summarization", rec: "Synthesize key clinical findings concisely in handovers and consultation notes." },
        { id: "cm_8", text: "Communication with fellow doctors", rec: "Ensure structured written and verbal shift handovers with peer physicians." },
        { id: "cm_9", text: "Cultural sensitivity", rec: "Incorporate culturally respectful inquiry and explanatory models in patient interviews." },
        { id: "cm_10", text: "Appropriate communication with different age and cognitive groups", rec: "Adapt communication pace and complexity for elderly, pediatric, or cognitively impaired patients." },
        { id: "cm_11", text: "Constructive participation in team discussions", rec: "Contribute focused, respectful clinical input during morning and multidisciplinary meetings." },
        { id: "cm_12", text: "Effective emergency communication", rec: "Practice closed-loop communication during emergency response and mass-casualty drills." }
      ]
    }
  ];

  const ROUTINE_CLINICAL_ACTIVITIES = [
    "Morning clinical meetings",
    "Ward rounds",
    "Patient evaluation",
    "Clinical consultations",
    "Follow-up of admitted patients",
    "Clinical documentation",
    "Case presentations",
    "Clinical discussions",
    "Assigned clinical responsibilities",
    "Multidisciplinary meetings"
  ];

  const ACADEMIC_ADMIN_ACTIVITIES = [
    "Teaching activities",
    "Clinical supervision",
    "Journal club participation",
    "Case discussions",
    "Research activities",
    "Clinical audits",
    "Report preparation",
    "Departmental meetings",
    "Quality improvement activities",
    "Continuing medical education"
  ];

  const PRIVATE_WING_CLINICAL = [
    "Participation in ward rounds",
    "Patient evaluation",
    "Clinical consultations",
    "Patient follow-up",
    "Referral activities",
    "Clinical documentation",
    "Timely response to consultations",
    "Completion of assigned responsibilities",
    "Coordination with nurses and other healthcare professionals"
  ];

  const PRIVATE_WING_CONDUCT = [
    "Interaction with patients and families",
    "Interaction with colleagues",
    "Teamwork",
    "Professional communication",
    "Accountability",
    "Compliance with hospital protocols"
  ];

  const CASUALTY_CRITERIA = [
    "Attendance and response readiness",
    "Timeliness of response",
    "Participation in patient assessment",
    "Clinical decision-making",
    "Triage and prioritization",
    "Emergency protocol adherence",
    "Communication with team members",
    "Coordination with other healthcare professionals",
    "Leadership and responsibility",
    "Appropriate referral and escalation",
    "Documentation and reporting"
  ];

  const ROLES = {
    SUPER_ADMIN: {
      key: "SUPER_ADMIN",
      label: "Super Administrator",
      desc: "Full control, user management, scoring config, sync & backup",
      permissions: ["all", "manage_users", "configure_settings", "view_restricted", "edit_staff", "record_daily", "conduct_assessment", "approve_ipip", "view_all_reports", "view_audit"]
    },
    UNIT_HEAD: {
      key: "UNIT_HEAD",
      label: "Unit Head",
      desc: "View all staff, conduct assessments, approve IPIPs, generate reports",
      permissions: ["view_all", "view_restricted", "edit_staff", "record_daily", "conduct_assessment", "approve_ipip", "view_all_reports", "view_audit"]
    },
    SUPERVISOR: {
      key: "SUPERVISOR",
      label: "Supervisor",
      desc: "Record daily activities, attendance, casualty, Private Wing & assessments",
      permissions: ["view_all", "record_daily", "conduct_assessment", "view_all_reports"]
    },
    DOCTOR: {
      key: "DOCTOR",
      label: "Doctor",
      desc: "View personal dashboard, feedback, IPIPs & log personal CPD",
      permissions: ["view_own", "log_own_cpd", "comment_assessment"]
    },
    MANAGEMENT: {
      key: "MANAGEMENT",
      label: "Hospital Management",
      desc: "View authorized departmental reports and executive summaries",
      permissions: ["view_all", "view_all_reports"]
    }
  };

  function hasPermission(user, perm) {
    if (!user || !user.role) return false;
    const roleDef = ROLES[user.role];
    if (!roleDef) return false;
    return roleDef.permissions.includes("all") || roleDef.permissions.includes(perm);
  }

  // Deterministic seed data (3 fictional military hospital doctors + 3 months history)
  function getSeedData() {
    const now = new Date().toISOString();
    const d = (daysAgo) => {
      const dt = new Date(Date.now() - daysAgo * 86400000);
      return dt.toISOString().slice(0, 10);
    };

    const users = [
      {
        id: "usr_admin",
        username: "admin",
        passwordHash: "admin123",
        rank: "Colonel (ኮሎኔል)",
        title: "System Super Administrator",
        fullName: "Col. Dr. Andualem Shewangizaw (MD)",
        role: "SUPER_ADMIN",
        linkedDoctorId: null,
        active: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED"
      },
      {
        id: "usr_unithead",
        username: "unithead",
        passwordHash: "unit123",
        rank: "Lieutenant Colonel (ሌተናል ኮሎኔል)",
        title: "Trauma Preparedness Unit Head",
        fullName: "Lt. Col. Dr. Girma Tesfaye",
        role: "UNIT_HEAD",
        linkedDoctorId: null,
        active: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED"
      },
      {
        id: "usr_sup1",
        username: "supervisor1",
        passwordHash: "sup123",
        rank: "Major (ሻለቃ)",
        title: "Clinical & Ward Supervisor",
        fullName: "Maj. Dr. Hanna Mekonnen",
        role: "SUPERVISOR",
        linkedDoctorId: null,
        active: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED"
      },
      {
        id: "usr_sup2",
        username: "supervisor2",
        passwordHash: "sup123",
        rank: "Major (ሻለቃ)",
        title: "Emergency & Private Wing Supervisor",
        fullName: "Maj. Dr. Samuel Kebede",
        role: "SUPERVISOR",
        linkedDoctorId: null,
        active: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED"
      },
      {
        id: "usr_doc1",
        username: "dr.dawit",
        passwordHash: "doc123",
        rank: "Major (ሻለቃ)",
        title: "Senior Clinician",
        fullName: "Maj. Dr. Dawit Bekele",
        role: "DOCTOR",
        linkedDoctorId: "doc_001",
        active: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED"
      },
      {
        id: "usr_mgmt",
        username: "director",
        passwordHash: "dir123",
        rank: "Brigadier General (ብርጋዴር ጄኔራል)",
        title: "Hospital Medical Director",
        fullName: "Brig. Gen. Dr. Tadesse Worku",
        role: "MANAGEMENT",
        linkedDoctorId: null,
        active: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED"
      }
    ];

    const staff = [
      {
        id: "doc_001",
        staffId: "EMH-TPU-101",
        fullName: "Maj. Dr. Dawit Bekele",
        photo: "",
        licenseNumber: "ETH-MD-44821",
        qualification: "MD, Specialist in Psychiatry & Trauma Care",
        specialty: "Trauma Psychiatry & Emergency",
        rank: "Major (ሻለቃ)",
        clinicalPosition: "Senior Clinician",
        positionRank: "Major (ሻለቃ) / Senior Clinician",
        dateAssigned: "2023-04-10",
        department: "Trauma Preparedness Unit",
        phone: "+251-911-204411",
        supervisor: "Lt. Col. Dr. Girma Tesfaye",
        status: "Active",
        remarks: "Lead clinician for acute stress & trauma stabilization protocols.",
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED",
        recordOrigin: "CENTRAL"
      },
      {
        id: "doc_002",
        staffId: "EMH-TPU-102",
        fullName: "Capt. Dr. Selamawit Tadesse",
        photo: "",
        licenseNumber: "ETH-MD-51903",
        qualification: "MD, General Practitioner – Trauma Fellowship",
        specialty: "Emergency & Trauma Medicine",
        rank: "Captain (ሻምበል)",
        clinicalPosition: "Attending Physician",
        positionRank: "Captain (ሻምበል) / Attending Physician",
        dateAssigned: "2024-01-15",
        department: "Trauma Preparedness Unit",
        phone: "+251-912-338822",
        supervisor: "Maj. Dr. Hanna Mekonnen",
        status: "Active",
        remarks: "Strong emergency triage leadership; active Private Wing clinician.",
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED",
        recordOrigin: "CENTRAL"
      },
      {
        id: "doc_003",
        staffId: "EMH-TPU-103",
        fullName: "1st Lt. Dr. Bereket Alemu",
        photo: "",
        licenseNumber: "ETH-MD-60214",
        qualification: "MD, Medical Officer",
        specialty: "General Medicine / TPU Rotation",
        rank: "First Lieutenant (መቶ አለቃ)",
        clinicalPosition: "Medical Officer",
        positionRank: "First Lieutenant (መቶ አለቃ) / Medical Officer",
        dateAssigned: "2025-03-01",
        department: "Trauma Preparedness Unit",
        phone: "+251-913-774509",
        supervisor: "Maj. Dr. Samuel Kebede",
        status: "Active",
        remarks: "Recently joined TPU; prioritized for structured journal club and systems orientation.",
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED",
        recordOrigin: "CENTRAL"
      },
      {
        id: "doc_004",
        staffId: "EMH-TPU-104",
        fullName: "2nd Lt. Dr. Tigist Hailu",
        photo: "",
        licenseNumber: "ETH-MD-64908",
        qualification: "MD, Medical Officer",
        specialty: "Emergency & Trauma Care",
        rank: "Second Lieutenant (ምክትል መቶ አለቃ)",
        clinicalPosition: "Junior Medical Officer",
        positionRank: "Second Lieutenant (ምክትል መቶ አለቃ) / Junior Medical Officer",
        dateAssigned: "2026-01-12",
        department: "Trauma Preparedness Unit",
        phone: "+251-914-882104",
        supervisor: "Maj. Dr. Hanna Mekonnen",
        status: "Active",
        remarks: "Strong punctuality and ward follow-up; actively building disaster triage experience.",
        createdAt: now,
        updatedAt: now,
        syncStatus: "SYNCED",
        recordOrigin: "CENTRAL"
      }
    ];

    const attendance = [
      { id: "att_1", doctorId: "doc_001", date: d(1), scheduledTime: "08:00", arrivalTime: "07:52", departureTime: "16:30", status: "Present", reason: "", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_2", doctorId: "doc_001", date: d(2), scheduledTime: "08:00", arrivalTime: "07:55", departureTime: "16:40", status: "Present", reason: "", evaluatorName: "Lt. Col. Dr. Girma Tesfaye", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_3", doctorId: "doc_001", date: d(3), scheduledTime: "08:00", arrivalTime: "08:00", departureTime: "16:30", status: "Present", reason: "", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_4", doctorId: "doc_001", date: d(5), scheduledTime: "08:00", arrivalTime: "", departureTime: "", status: "Authorized Leave", reason: "Official medical board conference", evaluatorName: "Lt. Col. Dr. Girma Tesfaye", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_5", doctorId: "doc_002", date: d(1), scheduledTime: "08:00", arrivalTime: "07:45", departureTime: "16:45", status: "Present", reason: "", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_6", doctorId: "doc_002", date: d(2), scheduledTime: "08:00", arrivalTime: "08:18", departureTime: "16:30", status: "Late Arrival", reason: "Delayed traffic checkpoint", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_7", doctorId: "doc_002", date: d(3), scheduledTime: "08:00", arrivalTime: "07:55", departureTime: "16:35", status: "Present", reason: "", evaluatorName: "Maj. Dr. Samuel Kebede", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_8", doctorId: "doc_003", date: d(1), scheduledTime: "08:00", arrivalTime: "08:25", departureTime: "16:20", status: "Late Arrival", reason: "Missed morning briefing", evaluatorName: "Maj. Dr. Samuel Kebede", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_9", doctorId: "doc_003", date: d(2), scheduledTime: "08:00", arrivalTime: "08:02", departureTime: "16:30", status: "Present", reason: "", evaluatorName: "Maj. Dr. Samuel Kebede", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_10", doctorId: "doc_003", date: d(4), scheduledTime: "08:00", arrivalTime: "", departureTime: "", status: "Absent", reason: "Unnotified absence from morning ward round", evaluatorName: "Maj. Dr. Samuel Kebede", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_11", doctorId: "doc_004", date: d(1), scheduledTime: "08:00", arrivalTime: "07:50", departureTime: "16:35", status: "Present", reason: "", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "att_12", doctorId: "doc_004", date: d(2), scheduledTime: "08:00", arrivalTime: "07:56", departureTime: "16:30", status: "Present", reason: "", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" }
    ];

    const activities = [
      { id: "act_1", doctorId: "doc_001", date: d(1), category: "Clinical", unit: "Trauma Preparedness Unit", items: ["Morning clinical meetings", "Ward rounds", "Patient evaluation", "Clinical consultations", "Clinical documentation", "Multidisciplinary meetings"], teamworkRating: 5, adminRating: 4, notes: "Led morning case handover and stabilized two high-acuity trauma referrals.", evaluatorName: "Lt. Col. Dr. Girma Tesfaye", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "act_2", doctorId: "doc_001", date: d(2), category: "Academic & Administrative", unit: "Main Hospital", items: ["Teaching activities", "Clinical supervision", "Journal club participation", "Quality improvement activities"], teamworkRating: 5, adminRating: 5, notes: "Presented updated psychopharmacology safety review.", evaluatorName: "Lt. Col. Dr. Girma Tesfaye", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "act_3", doctorId: "doc_002", date: d(1), category: "Clinical", unit: "Trauma Preparedness Unit", items: ["Morning clinical meetings", "Ward rounds", "Patient evaluation", "Follow-up of admitted patients", "Clinical documentation"], teamworkRating: 4, adminRating: 4, notes: "Thorough ward rounds and rapid emergency consult turnarounds.", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "act_4", doctorId: "doc_002", date: d(3), category: "Academic & Administrative", unit: "Trauma Preparedness Unit", items: ["Case discussions", "Departmental meetings", "Continuing medical education"], teamworkRating: 4, adminRating: 4, notes: "Active participant in trauma triage review.", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "act_5", doctorId: "doc_003", date: d(1), category: "Clinical", unit: "Main Hospital", items: ["Ward rounds", "Patient evaluation", "Clinical documentation"], teamworkRating: 3, adminRating: 3, notes: "Completed ward documentation; encouraged to join multidisciplinary meetings.", evaluatorName: "Maj. Dr. Samuel Kebede", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" }
    ];

    const casualties = [
      {
        id: "cas_1", doctorId: "doc_001", date: d(4),
        activityType: "Preparedness Drill", isMassCasualty: true,
        role: "Triage & Stabilization Lead",
        ratings: {
          "Attendance and response readiness": 5, "Timeliness of response": 5, "Participation in patient assessment": 5,
          "Clinical decision-making": 5, "Triage and prioritization": 5, "Emergency protocol adherence": 5,
          "Communication with team members": 4, "Coordination with other healthcare professionals": 5,
          "Leadership and responsibility": 5, "Appropriate referral and escalation": 4, "Documentation and reporting": 4
        },
        contribution: "Coordinated 24-bed mass-casualty tabletop and live triage simulation; reduced red-zone triage time by 18%.",
        observations: "Calm command presence and strict adherence to military triage SOPs.",
        evaluatorName: "Lt. Col. Dr. Girma Tesfaye", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL"
      },
      {
        id: "cas_2", doctorId: "doc_002", date: d(4),
        activityType: "Actual Casualty", isMassCasualty: false,
        role: "Primary Emergency Responder",
        ratings: {
          "Attendance and response readiness": 5, "Timeliness of response": 4, "Participation in patient assessment": 5,
          "Clinical decision-making": 4, "Triage and prioritization": 5, "Emergency protocol adherence": 4,
          "Communication with team members": 4, "Coordination with other healthcare professionals": 5,
          "Leadership and responsibility": 4, "Appropriate referral and escalation": 4, "Documentation and reporting": 4
        },
        contribution: "Managed acute polytrauma intake, coordinated surgical escalation rapidly.",
        observations: "Reliable emergency performance under pressure.",
        evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL"
      },
      {
        id: "cas_3", doctorId: "doc_003", date: d(6),
        activityType: "Simulation", isMassCasualty: true,
        role: "Secondary Assessment Officer",
        ratings: {
          "Attendance and response readiness": 3, "Timeliness of response": 3, "Participation in patient assessment": 3,
          "Clinical decision-making": 3, "Triage and prioritization": 2, "Emergency protocol adherence": 3,
          "Communication with team members": 3, "Coordination with other healthcare professionals": 3,
          "Leadership and responsibility": 3, "Appropriate referral and escalation": 3, "Documentation and reporting": 3
        },
        contribution: "Assisted with secondary trauma survey during simulated mass-casualty exercise.",
        observations: "Needs additional practice on rapid START triage categorization and escalation timing.",
        evaluatorName: "Maj. Dr. Samuel Kebede", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL"
      }
    ];

    const privateWing = [
      {
        id: "pw_1", doctorId: "doc_001", date: d(2), shift: "Evening (16:00–20:00)", scheduledHours: 4,
        arrivalTime: "15:55", departureTime: "20:05", attendanceStatus: "Present", supervisor: "Lt. Col. Dr. Girma Tesfaye",
        clinicalActivities: ["Participation in ward rounds", "Patient evaluation", "Clinical consultations", "Clinical documentation", "Timely response to consultations", "Completion of assigned responsibilities", "Coordination with nurses and other healthcare professionals"],
        conductRatings: { "Interaction with patients and families": 5, "Interaction with colleagues": 5, "Teamwork": 5, "Professional communication": 5, "Accountability": 5, "Compliance with hospital protocols": 5 },
        outstandingTasks: "None", performanceGaps: "None",
        comments: "Exemplary patient-family communication and punctual consultation clearance.",
        evaluatorName: "Lt. Col. Dr. Girma Tesfaye", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL"
      },
      {
        id: "pw_2", doctorId: "doc_002", date: d(1), shift: "Afternoon (13:00–17:00)", scheduledHours: 4,
        arrivalTime: "13:00", departureTime: "17:10", attendanceStatus: "Present", supervisor: "Maj. Dr. Hanna Mekonnen",
        clinicalActivities: ["Patient evaluation", "Clinical consultations", "Patient follow-up", "Referral activities", "Clinical documentation", "Timely response to consultations"],
        conductRatings: { "Interaction with patients and families": 4, "Interaction with colleagues": 4, "Teamwork": 5, "Professional communication": 4, "Accountability": 4, "Compliance with hospital protocols": 5 },
        outstandingTasks: "None", performanceGaps: "None",
        comments: "Strong Private Wing clinic flow and nurse coordination.",
        evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL"
      },
      {
        id: "pw_3", doctorId: "doc_003", date: d(3), shift: "Evening (16:00–20:00)", scheduledHours: 4,
        arrivalTime: "16:20", departureTime: "19:50", attendanceStatus: "Late Arrival", supervisor: "Maj. Dr. Samuel Kebede",
        clinicalActivities: ["Patient evaluation", "Patient follow-up", "Clinical documentation"],
        conductRatings: { "Interaction with patients and families": 4, "Interaction with colleagues": 3, "Teamwork": 3, "Professional communication": 3, "Accountability": 3, "Compliance with hospital protocols": 3 },
        outstandingTasks: "One follow-up consultation note completed next morning", performanceGaps: "Timeliness of arrival and documentation completion",
        comments: "Discussed shift handover discipline and timely documentation.",
        evaluatorName: "Maj. Dr. Samuel Kebede", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL"
      }
    ];

    // Helper to build full 80-item competency ratings
    function makeRatings(domainTargets) {
      const ratings = {};
      const itemComments = {};
      COMPETENCY_DOMAINS.forEach((dom) => {
        const base = domainTargets[dom.key] || 4;
        dom.items.forEach((it, idx) => {
          let val = base;
          if (idx % 5 === 0 && base > 2 && base < 5) val = Math.min(5, base + 1);
          if (idx % 7 === 0 && base > 2) val = Math.max(2, base - 1);
          if (idx === dom.items.length - 1 && dom.key === "medical_knowledge" && base === 3) val = "NO";
          ratings[it.id] = val;
          if (val === 5) itemComments[it.id] = "Consistently demonstrated above-standard clinical mastery in observed cases.";
          if (val === 1) itemComments[it.id] = "Requires immediate structured mentoring and direct observation.";
        });
      });
      return { ratings, itemComments };
    }

    const r1_prev = makeRatings({ medical_knowledge: 4, patient_care: 4, professionalism: 5, systems_based: 4, practice_based: 4, communication: 4 });
    const r1_curr = makeRatings({ medical_knowledge: 5, patient_care: 5, professionalism: 5, systems_based: 4, practice_based: 4, communication: 5 });

    const r2_prev = makeRatings({ medical_knowledge: 4, patient_care: 4, professionalism: 4, systems_based: 3, practice_based: 3, communication: 4 });
    const r2_curr = makeRatings({ medical_knowledge: 4, patient_care: 5, professionalism: 4, systems_based: 3, practice_based: 4, communication: 4 });

    const r3_prev = makeRatings({ medical_knowledge: 3, patient_care: 3, professionalism: 3, systems_based: 2, practice_based: 2, communication: 3 });
    const r3_curr = makeRatings({ medical_knowledge: 3, patient_care: 4, professionalism: 3, systems_based: 3, practice_based: 2, communication: 3 });

    const assessments = [
      { id: "asm_1_p", doctorId: "doc_001", period: "2026-10", date: "2026-10-28", evaluatorName: "Lt. Col. Dr. Girma Tesfaye", status: "Approved", ratings: r1_prev.ratings, itemComments: r1_prev.itemComments, supervisorFeedback: "Consistently strong clinical judgment and professionalism.", doctorComment: "Thank you for the constructive appraisal; focusing on QI leadership next month.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "asm_1_c", doctorId: "doc_001", period: "2026-12", date: d(2), evaluatorName: "Lt. Col. Dr. Girma Tesfaye", status: "Approved", ratings: r1_curr.ratings, itemComments: r1_curr.itemComments, supervisorFeedback: "Outstanding performance across trauma stabilization, supervision, and Private Wing duties.", doctorComment: "Acknowledged. Planning a unit clinical audit in Q1 2027.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "asm_2_p", doctorId: "doc_002", period: "2026-10", date: "2026-10-29", evaluatorName: "Maj. Dr. Hanna Mekonnen", status: "Approved", ratings: r2_prev.ratings, itemComments: r2_prev.itemComments, supervisorFeedback: "Strong acute clinical care; expand participation in QI and systems audits.", doctorComment: "Will join the hospital discharge-pathway review.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "asm_2_c", doctorId: "doc_002", period: "2026-12", date: d(1), evaluatorName: "Maj. Dr. Hanna Mekonnen", status: "Approved", ratings: r2_curr.ratings, itemComments: r2_curr.itemComments, supervisorFeedback: "Noticeable growth in practice-based learning and emergency patient care.", doctorComment: "", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "asm_3_p", doctorId: "doc_003", period: "2026-10", date: "2026-10-30", evaluatorName: "Maj. Dr. Samuel Kebede", status: "Approved", ratings: r3_prev.ratings, itemComments: r3_prev.itemComments, supervisorFeedback: "Good potential; needs structured support in systems-based practice, journal club participation, and punctuality.", doctorComment: "Committed to attending all journal clubs and weekly case reviews.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "asm_3_c", doctorId: "doc_003", period: "2026-12", date: d(1), evaluatorName: "Maj. Dr. Samuel Kebede", status: "Pending Review", ratings: r3_curr.ratings, itemComments: r3_curr.itemComments, supervisorFeedback: "Patient care improved; continue focused work on Practice-Based Learning and Systems-Based Practice.", doctorComment: "", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "asm_4_c", doctorId: "doc_004", period: "2026-12", date: d(1), evaluatorName: "Maj. Dr. Hanna Mekonnen", status: "Approved", ratings: r2_prev.ratings, itemComments: r2_prev.itemComments, supervisorFeedback: "Dependable junior officer with solid patient care and teamwork; continue mass-casualty drill leadership.", doctorComment: "Appreciated; signed up for next month's triage drill.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" }
    ];

    const ipips = [
      {
        id: "ipip_1", doctorId: "doc_003", domainKey: "practice_based",
        weakness: "Limited participation in journal clubs and clinical teaching",
        expectedCompetency: "Active participation in evidence-based learning and case presentations (>=75% domain score)",
        intervention: "Present at least two clinical cases and lead one journal club critical appraisal during the next month",
        supervisor: "Maj. Dr. Samuel Kebede",
        targetDate: "2027-01-31",
        status: "In progress",
        baselineScore: 48,
        followUpScore: 54,
        followUpNotes: "Completed first case presentation on acute trauma triage.",
        improvementAchieved: "Partial – second presentation scheduled",
        approvedBy: "Lt. Col. Dr. Girma Tesfaye",
        createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL"
      },
      {
        id: "ipip_2", doctorId: "doc_002", domainKey: "systems_based",
        weakness: "Limited engagement in hospital quality improvement projects",
        expectedCompetency: "Active contribution to unit referral/discharge QI initiatives (>=80% domain score)",
        intervention: "Co-lead Q1 Trauma Preparedness handover & referral audit with Unit Head",
        supervisor: "Lt. Col. Dr. Girma Tesfaye",
        targetDate: "2027-02-15",
        status: "Pending",
        baselineScore: 66,
        followUpScore: null,
        followUpNotes: "",
        improvementAchieved: "Pending review",
        approvedBy: "Lt. Col. Dr. Girma Tesfaye",
        createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL"
      }
    ];

    const governance = [
      { id: "gov_1", doctorId: "doc_001", type: "Mini-CEX", date: d(5), title: "Acute Trauma & Psychiatric Comorbidity Intake", rating: 5, assessor: "Lt. Col. Dr. Girma Tesfaye", details: "History: 5, Exam/MSE: 5, Clinical Judgment: 5, Communication: 5, Overall: 5. Exemplary structured evaluation.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "gov_2", doctorId: "doc_002", type: "DOPS", date: d(4), title: "Rapid Emergency Airway & Trauma Stabilization Checklist", rating: 4, assessor: "Maj. Dr. Hanna Mekonnen", details: "Followed sterile and emergency sequence accurately; confident team direction.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "gov_3", doctorId: "doc_003", type: "CBD", date: d(3), title: "Complex Polytrauma Delirium & Medication Safety Case", rating: 3, assessor: "Maj. Dr. Samuel Kebede", details: "Sound basic differential; reviewed structured medical-stability clearance criteria.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "gov_4", doctorId: "doc_001", type: "360-Feedback", date: d(2), title: "Nursing & Multidisciplinary Team Peer Feedback", rating: 5, assessor: "Senior Charge Nurse Tigist H.", details: "Respectful, clear emergency orders, always approachable during night calls.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" }
    ];

    const cpd = [
      { id: "cpd_1", doctorId: "doc_001", date: d(10), category: "CME / Conference", title: "Military Disaster Medicine & Mass-Casualty Command Symposium", hours: 8, notes: "Certificate verified.", evaluatorName: "Lt. Col. Dr. Girma Tesfaye", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "cpd_2", doctorId: "doc_002", date: d(7), category: "Training / Workshop", title: "ATLS & Rapid Triage Refresher Workshop", hours: 6, notes: "Completed practical triage simulation.", evaluatorName: "Maj. Dr. Hanna Mekonnen", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "cpd_3", doctorId: "doc_003", date: d(3), category: "Journal Club", title: "Critical Appraisal: Early Psychological First Aid in Combat Trauma", hours: 2, notes: "Active discussant.", evaluatorName: "Maj. Dr. Samuel Kebede", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" }
    ];

    const qiResearch = [
      { id: "qi_1", doctorId: "doc_001", date: d(12), type: "Clinical Audit", title: "Door-to-Triage Turnaround Time Audit in TPU", status: "Completed", role: "Principal Investigator", summary: "Reduced average emergency triage intake delay from 14 min to 8.5 min.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
      { id: "qi_2", doctorId: "doc_002", date: d(6), type: "Quality Improvement", title: "Private Wing Consultation Response Time Standardization", status: "In Progress", role: "Co-Lead", summary: "Implementing standardized consult escalation sheet with ward nurses.", createdAt: now, updatedAt: now, syncStatus: "SYNCED", recordOrigin: "CENTRAL" }
    ];

    const auditLogs = [
      { id: "aud_1", timestamp: now, actor: "Col. Dr. Andualem Shewangizaw (MD)", role: "SUPER_ADMIN", action: "SYSTEM_INIT", details: "Initialized Military Hospital TPU Performance System with baseline governance records.", syncStatus: "SYNCED" }
    ];

    return {
      settings: [DEFAULT_SETTINGS],
      users,
      staff,
      attendance,
      activities,
      casualties,
      privateWing,
      assessments,
      ipips,
      governance,
      cpd,
      qiResearch,
      auditLogs
    };
  }

  return {
    APP_META,
    MILITARY_RANKS,
    RATING_SCALE,
    DEFAULT_SETTINGS,
    COMPETENCY_DOMAINS,
    ROUTINE_CLINICAL_ACTIVITIES,
    ACADEMIC_ADMIN_ACTIVITIES,
    PRIVATE_WING_CLINICAL,
    PRIVATE_WING_CONDUCT,
    CASUALTY_CRITERIA,
    ROLES,
    hasPermission,
    getSeedData
  };
})();
