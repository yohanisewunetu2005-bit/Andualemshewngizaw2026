# Acceptance Test Verification Checklist
**Military Hospital – Trauma Preparedness Unit Performance System**  
**Developed by Dr. Andualem Shewangizaw (MD) © 2026**

- [ ] **Test 1 – Staff Registration:** Register/edit three doctors, assign different supervisors, confirm Medical License # & Phone # mask for non-authorized roles, export staff CSV.
- [ ] **Test 2 – Daily Monitoring:** Log attendance (including Authorized Leave excluded from penalty), routine clinical/academic activities, casualty/preparedness drills, and Private Wing shifts.
- [ ] **Test 3 – Six-Domain Competency Assessment:** Complete items across all 6 domains (80 items), test `N/O` exclusion, verify mandatory comments for ratings `1` or `5`, confirm `<40%` insufficient data guardrail and automatic weighted calculation.
- [ ] **Test 4 – Performance Analysis:** Open Individual & Unit Dashboards, verify Radar/Bar/Line/Donut charts, inspect Automated Gap Analysis narrative & recommendations, convert a recommendation into an IPIP.
- [ ] **Test 5 – Offline Operation:** Install PWA on Android/Desktop, enable Airplane Mode (or click **Offline Test**), enter attendance & competency ratings, close and reopen browser, confirm records persist in IndexedDB with `PENDING` status.
- [ ] **Test 6 – Multi-Supervisor Synchronization:** Reconnect internet, click **Refresh & Sync**, open on a second supervisor device with the Share Link, confirm all attendance & assessments appear with zero duplicates.
- [ ] **Test 7 – Official Reporting:** Generate Monthly, Quarterly, Attendance, Casualty, Private Wing, and Departmental reports; export to **PDF (Print)**, **Excel (.xls)**, and **CSV**; verify scoring accuracy and developer attribution (`Dr. Andualem Shewangizaw (MD) © 2026`).
