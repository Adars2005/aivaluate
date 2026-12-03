# aivaluate — 2026–27 Monetization & Execution Plan

**Goal:** turn the working aivaluate evaluator into a paid product that reaches **₹1 lakh/month revenue** as fast as realistically possible, then **₹10 lakh/month**, with a credible path to a large academic-intelligence company.

**Date:** 4 December 2026
**Starting point:** working Next.js + Supabase app with email/password auth, multi-page marksheet scanning, one-call AI evaluation, cached history, teacher mark overrides, CSV/PDF export, classroom/assignment shells.

---

## 0. Reality check (read this first)

| Claim | Honest answer |
| --- | --- |
| "Earn ₹1 lakh in December 2026" | Not realistic from a standing start. You can launch, run pilots and collect the **first ₹10k–₹50k** in December–January if you sell directly. |
| "Earn ₹1 lakh/month" | Realistic in **3–6 months** with 150–200 paying teachers **or** 5–10 small schools. |
| "Earn ₹10 lakh/month" | Realistic in **12–24 months** with 40–80 schools, a sales channel and low churn. |
| "Build a unicorn" | A unicorn is an outcome, not a plan. The plan is to reach **₹1 crore ARR**, prove retention, then raise or scale into a multi-product academic-intelligence platform. |

The fastest path is **not** building every feature in the roadmap. It is selling one painful, repeatable workflow to one buyer: **a teacher who spends 6–15 hours grading a class set of answer sheets.**

**Wedge:** *Upload a marksheet once. aivaluate maps every answer, suggests marks with evidence, and lets the teacher approve or override in minutes. Re-opening the result costs zero AI tokens.*

---

## 1. Product positioning

### One-line pitch
> **aivaluate grades handwritten answer sheets in minutes, shows evidence for every mark, and keeps the teacher in control.**

### Category
Start as an **AI answer-sheet evaluation tool**. Expand into an **AI Academic Intelligence Platform** for Indian K–12 schools.

### Ideal first customer
- Private CBSE/ICSE schools, classes 6–12
- 1–3 departments first: Mathematics, Science, English
- 20–60 teachers, 500–2,000 students
- Already scan or photograph answer sheets
- Principal/coordinator feels teacher correction workload

### Buyer vs user
| Role | What they care about |
| --- | --- |
| Teacher | Saves hours, less manual marking, easy corrections |
| Head of department | Consistency, moderation, question-wise analysis |
| Principal | Turnaround time, parent complaints, teacher workload, results |
| Parent/student | Clear feedback, faster results |
| School IT/admin | Privacy, roles, audit trail, integration |

### Why now (India, 2026)
- CBSE and state boards push competency-based and internal assessment; more descriptive answers, more teacher workload.
- Smartphone cameras are good enough to scan pages; schools already use WhatsApp for coordination.
- School software is still fragmented: ERP for fees/attendance, Excel for marks, WhatsApp for reports.
- DPDP compliance is becoming a buying requirement; a privacy-first, school-controlled tool can win trust.
- Vision-language models are now good enough for handwriting + diagrams, and cost is falling.

---

## 2. What is already built vs what must be sold

### Already built (foundation)
- Email + password signup/login, password reset, in-app password change.
- Per-user isolation with Supabase RLS and private storage.
- Multi-page camera scan + PDF upload, direct-to-storage signed uploads.
- One OpenRouter evaluation call per marksheet, cached result, zero-token re-views.
- Teacher review screen, mark override, CSV and text-PDF export.
- Dashboard, library search/filter, classroom/assignment shells.

### Must build before charging schools (P0 revenue blockers)
| Gap | Why it blocks money | Build size |
| --- | --- | --- |
| Answer-key / rubric upload | Teachers cannot trust marks without a scheme | Medium |
| Question-wise rubric + partial marking | Core value; differentiates from a generic OCR tool | Medium |
| Batch upload + batch evaluation | A teacher has 40+ sheets, not one | Medium |
| Class + student records | Needed for reports, history and school sales | Medium |
| Teacher approval workflow + audit trail | Schools require human sign-off | Small |
| School/teacher roles (admin, teacher) | One account per school; prevents shared passwords | Medium |
| Payment + subscription + invoices | Cannot collect money without it | Small–medium |
| Parent/student report export | Principal-visible ROI | Small |
| Data-processing agreement + privacy page | Required for school procurement | Small |

### Build after first revenue (P1)
- Class analytics: average, pass %, question difficulty, learning gaps.
- Student performance history across exams.
- AI feedback per student (approved by teacher).
- Shareable read-only result link.
- WhatsApp/email report delivery.
- Mobile PWA improvements for scanning.
- Hindi/Telugu OCR + feedback.

### Do **not** build yet
- Full LMS, attendance, fee management, timetable.
- Student/parent portals.
- Voice assistant.
- Multi-agent orchestration.
- Multi-school enterprise admin.
- These are good later; they distract before ₹1 lakh MRR.

---

## 3. Pricing (INR)

Start simple. One individual plan, one school plan, one pilot offer.

| Plan | Price | Included | Target |
| --- | --- | --- | --- |
| **Free trial** | ₹0 for 14 days | 10 marksheets, 1 teacher, watermark on exports | Trial users |
| **Teacher Pro** | **₹799/month** or **₹7,999/year** | 100 marksheets/month, no watermark, history, exports | Individual teachers |
| **Department** | **₹2,999/month** or **₹29,999/year** | 5 teachers, 500 marksheets/month, shared library, basic analytics | HOD / small school |
| **School** | **₹49,999/year** (up to 50 teachers, 2,000 students) | All teachers, admin dashboard, audit log, onboarding, priority support | Private school |
| **School+** | **₹99,999/year** | Multi-section analytics, parent reports, SSO, custom retention, training | Larger school group |
| **Extra credits** | ₹299 / 100 marksheets | Top-up | Heavy users |

**Pilot offer:** 1 month free for up to 3 teachers, in exchange for a signed feedback/testimonial and a 30-minute case study. Do not give free pilots to schools that will not commit to a decision date.

### Unit economics (conservative)
| Item | Per 100 marksheets |
| --- | --- |
| Price (Teacher Pro) | ₹799 |
| Paid AI model fallback budget | ₹100–₹300 |
| Supabase + storage + hosting | ₹40–₹80 |
| Payment gateway (~2.5%) | ₹20 |
| Support / onboarding reserve | ₹100 |
| **Gross margin** | **~55–70%** |

Use free OpenRouter models for the free trial and low tiers; use a paid, reliable vision model for paying schools. Reliability is worth more than saving ₹200.

### Path to ₹1 lakh/month
| Mix | Math |
| --- | --- |
| 126 Teacher Pro | 126 × ₹799 = ₹1,00,674 |
| 4 Department plans | 4 × ₹2,999 = ₹11,996 + 110 Pro = ₹87,890 → ~₹1L |
| 2 School plans + 60 Pro | 2 × ₹4,167/mo + 60 × ₹799 = ₹8,334 + ₹47,940 = ₹56,274 |
| **Recommended mix** | **6 schools × ~₹8,300/mo + 60 Pro × ₹799 = ₹49,800 + ₹47,940 ≈ ₹97,740** |

> A school paying ₹49,999/year counts as ~₹4,167/month. To hit ₹1L/month you need roughly **20 small school contracts** or **~125 Pro teachers**. A mix is more realistic.

### Path to ₹10 lakh/month
- 80 schools × ₹1,00,000/year average = ₹80 lakh/year ≈ ₹6.7 lakh/month
- Plus 300 Pro teachers × ₹799 = ₹2.4 lakh/month
- Total ≈ ₹9.1 lakh/month

That is the first real company. A unicorn needs this to become ₹80–100 crore ARR with international expansion and a data/network moat.

---

## 4. Go-to-market: how to get the first 10 paying schools

### Phase A — Design partners (weeks 1–4)
1. List 30 schools within 60 km. Prioritise schools where you know a teacher, principal or parent.
2. Ask for a **30-minute evaluation audit**, not a demo: "How many hours did your teachers spend grading the last Class 10 exam?"
3. Run a free pilot with **2–3 teachers in one department** for one exam.
4. Sit with the teachers during the first evaluation. Watch where they hesitate. Fix the review UI, not the pitch.
5. Convert to a paid Department plan at the end of the pilot.

**Pilot success criteria:** 80%+ of AI-suggested marks accepted or lightly edited; teacher saves at least 50% of grading time; no unresolved privacy objection.

### Phase B — Teacher-led growth (months 1–4)
- Create 20 short videos: "Grade a 30-page answer sheet in 4 minutes", "CBSE Class 10 Maths evaluation walkthrough", "How to handle partial marks".
- Post in teacher WhatsApp/Telegram groups, YouTube Shorts, Instagram Reels, LinkedIn.
- Offer a **free evaluation** for the first 50 teachers who bring a real answer sheet.
- Referral: both teachers get 1 month Pro free after the referred teacher's first paid month.

### Phase C — School channel (months 3–9)
- Partner with school ERP vendors, teacher-training companies, printing/scanning vendors and CBSE resource centres.
- Offer 20–25% recurring commission or a white-label option.
- Run free principal webinars: "How to cut result turnaround from 3 weeks to 3 days."
- Attend 2–3 school leadership events per quarter; do not sponsor expensive booths early.

### Phase D — Inbound engine (months 6–12)
- SEO pages: "CBSE answer sheet evaluation software", "AI marksheet scanner", "report card remarks generator", "question paper analysis".
- Case studies with real time saved and teacher quotes.
- Free tools: marksheet scan checklist, rubric template, parent-report generator.
- Webinar recordings and YouTube library.

### First 30 days outreach targets
| Activity | Target |
| --- | --- |
| Schools contacted | 50 |
| Evaluation audits completed | 15 |
| Pilots started | 5 |
| Pilots converted to paid | 2 |
| Teachers onboarded | 10 |
| Case study / testimonial | 1 |

---

## 5. Sales assets you need this month

1. **One-page PDF**: problem, before/after, 3 screenshots, price, privacy.
2. **2-minute demo video** using a real (anonymised) answer sheet.
3. **Pilot agreement**: scope, 1 month, data handling, success criteria, decision date.
4. **DPA + privacy policy**: data processor, retention, deletion, subprocessors, grievance officer.
5. **ROI calculator**: teachers × papers × minutes saved × hourly cost.
6. **Case study template**: school, subject, pages, time before/after, teacher quote.

### Cold email template
> Subject: Cutting Class 10 answer-sheet checking from 12 hours to 2
>
> Respected [Name] Sir/Madam,
>
> I am building aivaluate, an AI answer-sheet evaluation tool for Indian schools. A teacher photographs the answer sheets; aivaluate maps each answer to the question, suggests marks with evidence, and the teacher approves or changes them.
>
> In our pilot, a 30-paper set that took ~12 hours was reviewed in ~2.5 hours.
>
> Could I show you a 10-minute recording using one of your recent exams? No commitment — I will share the time-saved report either way.
>
> Regards,
> [Name] · [Phone] · [Link]

### Objection handling
| Objection | Response |
| --- | --- |
| "AI cannot grade handwriting." | "It doesn't replace the teacher. It suggests marks with evidence; the teacher approves every score. We measure agreement against your teachers." |
| "Student data is sensitive." | "Private storage, per-school isolation, audit log, no training on your data, DPA, deletion on request." |
| "We already use Excel." | "Keep Excel. We export CSV. aivaluate replaces the 12 hours of reading, not your mark register." |
| "Too expensive." | "One teacher's overtime for one exam costs more. Start with 3 teachers for one exam." |
| "We need to ask management." | "Let's run the pilot and give you a one-page time-saved report for that meeting." |

---

## 6. 90-day sprint plan

### Weeks 1–2 — Make it sellable
- Add answer-key/rubric upload and question-wise mark scheme.
- Add explicit "AI suggested → teacher approved" state with audit fields.
- Add batch upload and a class set view.
- Add school/teacher roles (admin + teacher at minimum).
- Add privacy page, DPA template and data-retention setting.
- Record the demo video and one-page PDF.

### Weeks 3–4 — First pilots
- Onboard 3 schools / 10 teachers.
- Watch 5 real evaluation sessions end-to-end.
- Fix the top 5 friction points, not new features.
- Collect baseline: minutes per paper before vs after, override rate.

### Weeks 5–8 — Convert and charge
- Add Razorpay/Stripe checkout, invoices, plan limits and grace period.
- Convert 2 pilots to paid Department plans.
- Publish first case study.
- Start teacher-led content: 3 videos/week.

### Weeks 9–12 — Repeatable sales
- Build a simple CRM sheet: school, contact, stage, next action, decision date.
- Run 10 principal webinars or in-person demos.
- Sign 3 more paid schools.
- Target: **₹50k–₹1L/month run-rate** by end of the sprint.

### Weekly scorecard
| Metric | Target by week 12 |
| --- | --- |
| Schools contacted | 150 |
| Demos / audits | 40 |
| Pilots started | 10 |
| Paid schools | 5 |
| Paying teachers | 30–50 |
| Marksheets evaluated | 1,500 |
| Teacher mark acceptance rate | >80% |
| Time saved per paper | >50% |
| MRR | ₹50k–₹1L |

---

## 7. 12-month roadmap (Dec 2026 → Dec 2027)

| Quarter | Product | Revenue / GTM | Target |
| --- | --- | --- | --- |
| **Q1 2027** (Jan–Mar) | Rubrics, batch, roles, audit trail, payments, privacy/DPA | 5 design partners, 2 paid schools, teacher content engine | ₹50k–₹1L MRR |
| **Q2 2027** (Apr–Jun) | Class analytics, student history, parent reports, share links | 10–15 schools, 2 channel partners | ₹2–3L MRR |
| **Q3 2027** (Jul–Sep) | Question bank, remedial assignments, Hindi/Telugu OCR pilot, PWA scanner | 25 schools, first school-group deal | ₹5–7L MRR |
| **Q4 2027** (Oct–Dec) | Multi-school admin, integrations, SSO, advanced moderation | 40–60 schools, case studies, seed round optional | ₹10L+ MRR |

### Funding stance
- Bootstrap through the first 5–10 paying schools.
- If growth is pull-driven at ₹3–5L MRR, raise ₹1–3 crore angel/seed at a valuation you can justify with retention and revenue.
- Do not raise before you know why customers stay. A funded product with no retention is an expensive way to learn nothing.

---

## 8. Moat: why this can become big

1. **Workflow lock-in:** Once a school's rubrics, question bank, mark schemes and student history live in aivaluate, switching cost rises every term.
2. **Calibration data:** Teacher overrides teach the system school-specific grading standards. That is a proprietary feedback loop.
3. **Question intelligence:** Question difficulty, learning outcomes and failure patterns create analytics no generic OCR tool has.
4. **Distribution:** Teacher-led adoption inside a school spreads department by department; principals then buy school-wide.
5. **Trust:** Human-in-the-loop + audit trail + Indian data residency can beat cheaper foreign tools in school procurement.

**Not a moat:** "We use GPT/Claude/Gemini." Models are interchangeable. The moat is the workflow, data structure, distribution and trust.

---

## 9. Compliance & trust checklist (India)

- [ ] Register a private limited company; GST registration when turnover crosses the threshold.
- [ ] Publish privacy policy, terms of service, refund policy and grievance officer contact.
- [ ] Sign a Data Processing Agreement with every school; school is data fiduciary, aivaluate is processor.
- [ ] Host data in an India region (Supabase Mumbai / ap-south-1 if available) or document cross-border transfer.
- [ ] Collect only what is needed: student name/roll optional; avoid Aadhaar, address, phone.
- [ ] Support deletion of a student's data and a school's entire workspace on request.
- [ ] Keep an audit log of AI suggestions, teacher changes and final marks.
- [ ] Require teacher approval before publishing final marks.
- [ ] Do not train models on school data; set provider retention to zero where possible.
- [ ] For users under 18, rely on the school's legitimate educational use and parental consent processes; get legal review before launch.
- [ ] Run a security review: RLS tests, signed URL expiry, service-role key isolation, rate limiting, backups.

---

## 10. Metrics that decide whether to continue

| Metric | Healthy signal |
| --- | --- |
| Activation | Teacher completes first evaluation within 24 hours |
| Time to first value | <15 minutes from signup to reviewed result |
| Weekly retention | >40% of paid teachers active each week |
| Marksheet volume | >20 sheets/teacher/month |
| AI–teacher agreement | >80% of suggested marks accepted unchanged or with small edits |
| Time saved | >50% vs manual grading |
| School renewal | >85% annual renewal |
| CAC payback | <6 months |
| Gross margin | >60% |
| Support load | <1 ticket per 100 marksheets |

If agreement is below 70%, stop selling and fix accuracy before spending on marketing.

---

## 11. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Handwriting accuracy is poor | High-res scans, paid vision model for paying users, confidence flags, teacher approval, subject-specific prompts |
| Free models are unreliable | Use paid model for paid tiers; keep free models for trial; model fallback before the single call |
| Schools buy slowly | Start with one department, one exam, 30-day pilot, decision date |
| Price pressure from free tools | Compete on workflow, evidence, audit trail, school isolation and support — not on "AI" |
| Data breach destroys trust | RLS, private bucket, least privilege, DPA, audit logs, deletion, incident plan |
| Teacher resistance | Position as assistant; let teachers override; show time saved and evidence |
| Founder burnout / scattered roadmap | One buyer, one workflow, one metric per sprint |
| Seasonal revenue (exam months) | Annual contracts, monthly Pro plans, question-bank/analytics use in off-season |

---

## 12. What to do in the next 7 days

1. Pick **one subject and one class** (e.g. Class 10 Mathematics, CBSE).
2. Create a rubric template and 3 anonymised sample evaluations.
3. Record a 2-minute demo video on a real phone.
4. List 30 schools and 50 teachers; send 20 personalised messages.
5. Book 5 evaluation audits.
6. Add the payment link and a simple pilot agreement.
7. Track every conversation in one sheet; do not build features until 5 teachers have watched a real evaluation.

**The only question that matters this week:** will a teacher who just used aivaluate on a real answer sheet pay ₹799/month to use it again next exam?

If yes, double down. If no, ask why and fix that before anything else.

---

## 13. Unicorn narrative (only after ₹1 crore ARR)

> aivaluate becomes the academic intelligence layer for Indian schools: every exam, answer sheet, rubric, learning gap and intervention in one system. It starts by saving teachers hours on grading, then becomes the source of truth for what students know, what teachers should teach next, and what principals need to report. The wedge is evaluation; the platform is academic decision-making.

That is a venture-scale story. But it is earned in this order:

1. **₹1 lakh/month** from teachers and small schools.
2. **₹10 lakh/month** from school-wide contracts and channel partners.
3. **₹1 crore ARR** with strong retention and a repeatable sales motion.
4. Then raise and expand into analytics, interventions, parent communication and international markets.

Do not pitch a unicorn at step zero. Sell the first 10 schools.
