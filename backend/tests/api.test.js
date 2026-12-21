import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_apollo_tyres_123456';

const { createApp } = await import('../src/app.js');
const { ensureSeedData } = await import('../src/utils/seed.js');
const { env } = await import('../src/config/env.js');

let mongod;
let app;
let superAdminToken;
let limitedUserToken;
let createdUserId;
let userRoleId;
let firstVisitorDbId;
let firstVisitorCode;
let firstAssessmentId;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);
  await ensureSeedData();
  app = createApp();
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test('1. Health check endpoint responds ok', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('2. Super Admin login succeeds and returns JWT & permissions', async () => {
  const res = await request(app).post('/api/auth/login').send({
    email: env.seedSuperAdminEmail,
    password: env.seedSuperAdminPassword
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data.token);
  assert.equal(res.body.data.user.roleType, 'super_admin');
  superAdminToken = res.body.data.token;
});

test('3. Create User with restricted permissions and enforce RBAC on backend', async () => {
  const rolesRes = await request(app)
    .get('/api/roles')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(rolesRes.status, 200);
  const userRole = rolesRes.data?.find?.((r) => r.slug === 'user') ||
    rolesRes.body.data.find((r) => r.slug === 'user');
  userRoleId = userRole._id;

  const createRes = await request(app)
    .post('/api/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: 'Gate Security Officer',
      email: 'security@apollotyres.local',
      password: 'Password@123',
      roleId: userRoleId,
      department: 'Gate Security',
      isActive: true,
      useCustomPermissions: true,
      permissions: ['access_checking']
    });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.data.passwordHash, undefined);
  createdUserId = createRes.body.data.id;

  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'security@apollotyres.local',
    password: 'Password@123'
  });
  assert.equal(loginRes.status, 200);
  limitedUserToken = loginRes.body.data.token;

  // Limited user CAN access checking
  const checkRes = await request(app)
    .get('/api/checking/search?q=test')
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(checkRes.status, 200);

  // Limited user CANNOT access restricted routes (Users, Settings, Reports)
  const forbiddenUsers = await request(app)
    .get('/api/users')
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(forbiddenUsers.status, 403);

  const forbiddenSettings = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(forbiddenSettings.status, 403);

  const forbiddenReports = await request(app)
    .get('/api/reports/visitors')
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(forbiddenReports.status, 403);
});

test('4. Super Admin configures Appearance, Content, Declarations, and Validity Duration', async () => {
  const appRes = await request(app)
    .put('/api/settings/appearance')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      primaryColor: '#512D6D',
      secondaryColor: '#E31837',
      accentColor: '#7C3AED',
      sidebarBg: '#2B1640',
      sidebarTextColor: '#F8F7FC',
      buttonPrimaryBg: '#512D6D',
      buttonPrimaryText: '#FFFFFF',
      appBackground: '#F5F4F8',
      themeMode: 'light',
      logoUrl: '',
      faviconUrl: ''
    });
  assert.equal(appRes.status, 200);

  const contentRes = await request(app)
    .put('/api/settings/content')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      appTitle: 'Apollo Tyres Visitor Assessment',
      dashboardHeading: 'Visitor Safety Overview',
      loginTitle: 'Apollo Tyres Portal',
      loginSubtitle: 'Corporate login',
      visitorRegistrationHeading: 'Visitor Safety Registration',
      instructionMessage: 'Complete all five steps.',
      footerText: 'Apollo Tyres Ltd.',
      announcementBanner: 'Mandatory PPE inside plant.',
      buAreas: ['Manufacturing', 'Engineering & Maintenance'],
      declarationAcknowledgementText: 'I confirm all declarations are true.',
      healthDeclarations: [
        {
          id: 'decl_fever',
          text: 'Do you currently have fever or flu-like symptoms?',
          required: true,
          active: true
        }
      ]
    });
  assert.equal(contentRes.status, 200);

  const validityRes = await request(app)
    .put('/api/settings/validity')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      durationValue: 2,
      durationUnit: 'days',
      ruleMode: 'end_of_expiry_day'
    });
  assert.equal(validityRes.status, 200);
  assert.equal(validityRes.body.data.validityConfig.isConfigured, true);
});

test('5. Question management (Add, Edit, Delete, Auto-Evaluate validation, Publish v1)', async () => {
  // Add Q1
  const add1 = await request(app)
    .post('/api/questionnaires/questions')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      prompt: 'Is safety helmet mandatory inside the manufacturing area?',
      type: 'true_false',
      marks: 2,
      explanation: 'Helmets protect against overhead hazards.',
      isEnabled: true,
      isRequired: true,
      options: [
        { optionId: 'opt_true', text: 'True' },
        { optionId: 'opt_false', text: 'False' }
      ],
      correctOptionIds: ['opt_true']
    });
  assert.equal(add1.status, 201);
  const q1Id = add1.body.data.questions[0].questionId;

  // Add Q2
  const add2 = await request(app)
    .post('/api/questionnaires/questions')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      prompt: 'Select required PPE for plant floor visitors.',
      type: 'multiple_choice',
      marks: 3,
      explanation: 'Safety shoes and high-visibility vest are required.',
      isEnabled: true,
      isRequired: true,
      options: [
        { optionId: 'opt_shoes', text: 'Safety Shoes' },
        { optionId: 'opt_vest', text: 'High-Vis Vest' },
        { optionId: 'opt_sandals', text: 'Open Sandals' }
      ],
      correctOptionIds: ['opt_shoes', 'opt_vest']
    });
  assert.equal(add2.status, 201);

  // Add Q3 and then delete it
  const add3 = await request(app)
    .post('/api/questionnaires/questions')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      prompt: 'Temporary question to delete',
      type: 'single_choice',
      marks: 1,
      options: [
        { optionId: 'a', text: 'A' },
        { optionId: 'b', text: 'B' }
      ],
      correctOptionIds: ['a']
    });
  assert.equal(add3.status, 201);
  const q3Id = add3.body.data.questions[2].questionId;

  const del3 = await request(app)
    .delete(`/api/questionnaires/questions/${q3Id}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(del3.status, 200);
  assert.equal(del3.body.data.questions.length, 2);

  // Edit Q1 marks to 4
  const edit1 = await request(app)
    .put(`/api/questionnaires/questions/${q1Id}`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      prompt: 'Is safety helmet mandatory inside the manufacturing area?',
      type: 'true_false',
      marks: 4,
      explanation: 'Helmets protect against overhead hazards.',
      isEnabled: true,
      isRequired: true,
      options: [
        { optionId: 'opt_true', text: 'True' },
        { optionId: 'opt_false', text: 'False' }
      ],
      correctOptionIds: ['opt_true']
    });
  assert.equal(edit1.status, 200);

  // Enable auto evaluation
  const metaRes = await request(app)
    .put('/api/questionnaires/meta')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      title: 'Apollo Tyres Official Safety Test',
      description: 'Mandatory visitor safety test',
      passPercentage: null,
      autoEvaluateEnabled: true
    });
  assert.equal(metaRes.status, 200);

  // Publish v1
  const pubRes = await request(app)
    .post('/api/questionnaires/publish')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.body.data.publishedVersion.versionNumber, 1);
  assert.equal(pubRes.body.data.publishedVersion.totalMarks, 7);
});

test('6. Fixed QR Code generation and retrieval', async () => {
  const qrRes = await request(app)
    .get('/api/qr')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(qrRes.status, 200);
  assert.ok(qrRes.body.data.qrDataUrl.startsWith('data:image/png;base64,'));
  assert.equal(qrRes.body.data.isActive, true);
});

test('7. Public 5-step visitor registration, backend grading, idempotency, and privacy', async () => {
  const initRes = await request(app).get('/api/visitors/public/init');
  assert.equal(initRes.status, 200);
  const initData = initRes.body.data;
  assert.equal(initData.serverNow.timezone, 'Asia/Kolkata');
  assert.equal(initData.questionnaire.questions.length, 2);

  // Ensure correctOptionIds & explanation are NOT exposed before submission
  assert.equal(initData.questionnaire.questions[0].correctOptionIds, undefined);
  assert.equal(initData.questionnaire.questions[0].explanation, undefined);

  const q1 = initData.questionnaire.questions[0];
  const q2 = initData.questionnaire.questions[1];

  const visitorDetails = {
    visitorName: 'Ramesh Kumar',
    companyName: 'Apex Industrial Logistics',
    whomToMeet: 'Vikram Singh',
    buArea: 'Curing Plant Area',
    visitDateString: initData.serverNow.dateString,
    visitTimeString: initData.serverNow.timeString,
    mobileNumber: '+91 9876543210'
  };

  // Submit invalid mobile number first -> expect 400
  const badMobile = await request(app)
    .post('/api/visitors/public/assessment/submit')
    .send({
      visitorDetails: { ...visitorDetails, mobileNumber: '12345' },
      answers: []
    });
  assert.equal(badMobile.status, 400);

  // Submit valid assessment (Q1 correct = 4 marks, Q2 wrong = 0 marks -> 4/7)
  const submitAssess = await request(app)
    .post('/api/visitors/public/assessment/submit')
    .send({
      visitorDetails,
      answers: [
        { questionId: q1.questionId, selectedOptionIds: ['opt_true'] },
        { questionId: q2.questionId, selectedOptionIds: ['opt_sandals'] }
      ]
    });
  assert.equal(submitAssess.status, 201);
  const { attemptToken, assessmentResultId, summary } = submitAssess.body.data;
  firstAssessmentId = assessmentResultId;
  assert.equal(summary.maximumMarks, 7);
  assert.equal(summary.obtainedMarks, 4);
  assert.equal(summary.correctCount, 1);
  assert.equal(summary.incorrectCount, 1);
  assert.equal(summary.assessmentStatus, 'Completed');

  // Missing signatureText -> expect 400
  const missingSigRes = await request(app)
    .post('/api/visitors/public/register')
    .send({
      visitorDetails,
      attemptToken,
      healthDeclaration: {
        responses: [{ declarationId: 'decl_fever', answer: 'No' }],
        acknowledged: true
      },
      signatureText: '',
      submissionIdempotencyKey: 'missing-sig-key'
    });
  assert.equal(missingSigRes.status, 400);

  // Final Step 5 registration
  const idempotencyKey = 'test-idempotency-key-0001';
  const regPayload = {
    visitorDetails,
    attemptToken,
    healthDeclaration: {
      responses: [{ declarationId: 'decl_fever', answer: 'No' }],
      acknowledged: true
    },
    signatureText: 'Ramesh Kumar',
    submissionIdempotencyKey: idempotencyKey
  };

  const regRes = await request(app)
    .post('/api/visitors/public/register')
    .send(regPayload);
  assert.equal(regRes.status, 201);
  firstVisitorCode = regRes.body.data.visitorId;
  assert.ok(firstVisitorCode.startsWith('AT-'));
  assert.equal(regRes.body.data.mobileNumber, '9876543210');
  assert.equal(regRes.body.data.signatureText, 'Ramesh Kumar');
  assert.ok(regRes.body.data.expiryDate);
  // Private health answers must NOT be exposed in public response
  assert.equal(regRes.body.data.healthDeclaration, undefined);

  // Duplicate submission with same idempotencyKey must NOT create duplicate record
  const dupRes = await request(app)
    .post('/api/visitors/public/register')
    .send(regPayload);
  assert.equal(dupRes.status, 200);
  assert.equal(dupRes.body.duplicatePrevented, true);
  assert.equal(dupRes.body.data.visitorId, firstVisitorCode);
});

test('8. Historical assessment records remain preserved after new question paper is published', async () => {
  // Delete Q2 from draft and publish v2
  const qRes = await request(app)
    .get('/api/questionnaires')
    .set('Authorization', `Bearer ${superAdminToken}`);
  const q2Id = qRes.body.data.questionnaire.questions[1].questionId;

  await request(app)
    .delete(`/api/questionnaires/questions/${q2Id}`)
    .set('Authorization', `Bearer ${superAdminToken}`);

  const pubV2 = await request(app)
    .post('/api/questionnaires/publish')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(pubV2.status, 200);
  assert.equal(pubV2.body.data.publishedVersion.versionNumber, 2);

  // Verify visitor 1's historical assessment still shows v1 and 2 questions / 7 max marks!
  const histRes = await request(app)
    .get(`/api/assessments/${firstAssessmentId}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(histRes.status, 200);
  assert.equal(histRes.body.data.versionNumber, 1);
  assert.equal(histRes.body.data.totalQuestionsEvaluated, 2);
  assert.equal(histRes.body.data.maximumMarks, 7);
  assert.equal(histRes.body.data.obtainedMarks, 4);
});

test('9. Reports, Checking, and Dashboard reflect live MongoDB data', async () => {
  const reportsRes = await request(app)
    .get('/api/reports/visitors?search=Ramesh')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(reportsRes.status, 200);
  assert.equal(reportsRes.body.data.items.length, 1);
  firstVisitorDbId = reportsRes.body.data.items[0].id;
  assert.equal(reportsRes.body.data.items[0].validityStatus, 'Active');
  assert.equal(reportsRes.body.data.items[0].signatureText, 'Ramesh Kumar');

  const detailRes = await request(app)
    .get(`/api/reports/visitors/${firstVisitorDbId}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.body.data.signature.signatureText, 'Ramesh Kumar');

  // Checking page search by limited user
  const checkRes = await request(app)
    .get('/api/checking/search?q=9876543210')
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(checkRes.status, 200);
  assert.equal(checkRes.body.data.matches.length, 1);
  assert.equal(checkRes.body.data.matches[0].validityStatus, 'Active');

  // Checking non-existent visitor
  const notFoundCheck = await request(app)
    .get('/api/checking/search?q=0000000000')
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(notFoundCheck.status, 200);
  assert.equal(notFoundCheck.body.data.matches.length, 0);

  // Restricted health declaration accessible by Super Admin, forbidden to limited user
  const healthSuper = await request(app)
    .get(`/api/reports/visitors/${firstVisitorDbId}/health-declaration`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(healthSuper.status, 200);
  assert.equal(healthSuper.body.data.responses[0].answer, 'No');

  const healthLimited = await request(app)
    .get(`/api/reports/visitors/${firstVisitorDbId}/health-declaration`)
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(healthLimited.status, 403);

  // Dashboard analytics
  const dashRes = await request(app)
    .get('/api/dashboard/summary')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.data.summaryCards.totalVisitors, 1);
  assert.equal(dashRes.body.data.summaryCards.activeVisitors, 1);
  assert.equal(dashRes.body.data.summaryCards.assessmentsCompleted, 1);
  assert.equal(dashRes.body.data.summaryCards.assessmentsPending, 0);
  assert.equal(dashRes.body.data.summaryCards.assessmentsCompletedOnly, 1);
  assert.equal(dashRes.body.data.summaryCards.assessmentsPassed, 0);
  assert.equal(dashRes.body.data.summaryCards.assessmentsFailed, 0);
  assert.ok(Array.isArray(dashRes.body.data.charts.dailyRegistration));
  assert.ok(dashRes.body.data.charts.dailyRegistration.length >= 1);
  assert.ok(Array.isArray(dashRes.body.data.charts.buWiseStats));
  assert.ok(dashRes.body.data.charts.buWiseStats.length >= 1);
  assert.ok(Array.isArray(dashRes.body.data.charts.assessmentStatusBreakdown));

  // Deactivate created user & verify login blocked
  await request(app)
    .put(`/api/users/${createdUserId}`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: 'Gate Security Officer',
      email: 'security@apollotyres.local',
      roleId: userRoleId,
      department: 'Gate Security',
      isActive: false,
      useCustomPermissions: true,
      permissions: ['access_checking']
    });

  const blockedLogin = await request(app).post('/api/auth/login').send({
    email: 'security@apollotyres.local',
    password: 'Password@123'
  });
  assert.equal(blockedLogin.status, 403);
});

test('10. Official Apollo Tyres 10-question S.No. 1-10 mapping, Q3 removed, and official answer key validation', async () => {
  const impRes = await request(app)
    .post('/api/questionnaires/import-official')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ force: true });
  assert.equal(impRes.status, 200);
  const qList = impRes.body.data.questionnaire.questions;
  assert.equal(qList.length, 10);
  assert.equal(
    qList.some((q) => q.questionId === 'apollo_q3'),
    false
  );
  assert.deepEqual(
    qList.map((q) => ({ order: q.order, id: q.questionId })),
    [
      { order: 1, id: 'apollo_q1' },
      { order: 2, id: 'apollo_q2' },
      { order: 3, id: 'apollo_q4' },
      { order: 4, id: 'apollo_q5' },
      { order: 5, id: 'apollo_q6' },
      { order: 6, id: 'apollo_q7' },
      { order: 7, id: 'apollo_q8' },
      { order: 8, id: 'apollo_q9' },
      { order: 9, id: 'apollo_q10' },
      { order: 10, id: 'apollo_q11' }
    ]
  );

  const initRes = await request(app).get('/api/visitors/public/init');
  assert.equal(initRes.status, 200);
  const initData = initRes.body.data;
  assert.equal(initData.questionnaire.documentReference, 'FR-89S-91/00/14.02.2023');
  assert.equal(initData.questionnaire.questions.length, 10);
  assert.equal(initData.questionnaire.autoEvaluateEnabled, true);

  const baseVisitor = {
    visitorName: 'Anita Sharma',
    companyName: 'SafeTech Engineering',
    whomToMeet: 'Plant Safety Head',
    buArea: 'Curing Plant Area',
    visitDateString: initData.serverNow.dateString,
    visitTimeString: initData.serverNow.timeString,
    mobileNumber: '9876501234'
  };

  // Test 10a: Submit all 10 exact official answers -> 10/10 (100%)
  const perfectSubmit = await request(app)
    .post('/api/visitors/public/assessment/submit')
    .send({
      visitorDetails: baseVisitor,
      answers: [
        { questionId: 'apollo_q1', selectedOptionIds: ['q1_opt4'] },
        { questionId: 'apollo_q2', selectedOptionIds: ['q2_opt2'] },
        { questionId: 'apollo_q4', selectedOptionIds: ['q4_opt3'] },
        { questionId: 'apollo_q5', selectedOptionIds: ['q5_opt1'] },
        { questionId: 'apollo_q6', selectedOptionIds: ['q6_opt2'] },
        { questionId: 'apollo_q7', selectedOptionIds: ['q7_opt1', 'q7_opt2'] },
        { questionId: 'apollo_q8', selectedOptionIds: ['q8_opt2'] },
        { questionId: 'apollo_q9', selectedOptionIds: ['q9_opt2'] },
        { questionId: 'apollo_q10', selectedOptionIds: ['q10_opt1'] },
        { questionId: 'apollo_q11', selectedOptionIds: ['q11_opt4'] }
      ]
    });
  assert.equal(perfectSubmit.status, 201);
  assert.equal(perfectSubmit.body.data.summary.totalQuestionsEvaluated, 10);
  assert.equal(perfectSubmit.body.data.summary.maximumMarks, 10);
  assert.equal(perfectSubmit.body.data.summary.obtainedMarks, 10);
  assert.equal(perfectSubmit.body.data.summary.percentage, 100);
  assert.equal(perfectSubmit.body.data.summary.correctCount, 10);
  assert.equal(perfectSubmit.body.data.summary.incorrectCount, 0);

  // Test 10b: Multi-select rules:
  // S.No. 4 (apollo_q5) selecting A + B must NOT get marks;
  // S.No. 6 (apollo_q7) selecting only A must NOT get marks -> 8/10 (80%)
  const partialMultiSubmit = await request(app)
    .post('/api/visitors/public/assessment/submit')
    .send({
      visitorDetails: baseVisitor,
      answers: [
        { questionId: 'apollo_q1', selectedOptionIds: ['q1_opt4'] },
        { questionId: 'apollo_q2', selectedOptionIds: ['q2_opt2'] },
        { questionId: 'apollo_q4', selectedOptionIds: ['q4_opt3'] },
        { questionId: 'apollo_q5', selectedOptionIds: ['q5_opt1', 'q5_opt2'] },
        { questionId: 'apollo_q6', selectedOptionIds: ['q6_opt2'] },
        { questionId: 'apollo_q7', selectedOptionIds: ['q7_opt1'] },
        { questionId: 'apollo_q8', selectedOptionIds: ['q8_opt2'] },
        { questionId: 'apollo_q9', selectedOptionIds: ['q9_opt2'] },
        { questionId: 'apollo_q10', selectedOptionIds: ['q10_opt1'] },
        { questionId: 'apollo_q11', selectedOptionIds: ['q11_opt4'] }
      ]
    });
  assert.equal(partialMultiSubmit.status, 201);
  assert.equal(partialMultiSubmit.body.data.summary.obtainedMarks, 8);
  assert.equal(partialMultiSubmit.body.data.summary.percentage, 80);
  assert.equal(partialMultiSubmit.body.data.summary.correctCount, 8);
  assert.equal(partialMultiSubmit.body.data.summary.incorrectCount, 2);

  // Test 10c: Historical result from earlier version remains preserved
  const histCheck = await request(app)
    .get(`/api/assessments/${firstAssessmentId}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(histCheck.status, 200);
  assert.equal(histCheck.body.data.versionNumber, 1);
  assert.equal(histCheck.body.data.maximumMarks, 7);
});

test('11. Excel Bulk Data Upload template, validation preview, duplicate skipping, import, and history', async () => {
  // Reactivate limited user (deactivated in Test 9) to prove active non-super-admin receives 403 on bulk endpoints
  await request(app)
    .put(`/api/users/${createdUserId}`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: 'Gate Security Officer',
      email: 'security@apollotyres.local',
      roleId: userRoleId,
      department: 'Gate Security',
      isActive: true,
      useCustomPermissions: true,
      permissions: ['access_checking', 'view_assessment_panel']
    });
  const activeUserLogin = await request(app).post('/api/auth/login').send({
    email: 'security@apollotyres.local',
    password: 'Password@123'
  });
  assert.equal(activeUserLogin.status, 200);
  const activeUserToken = activeUserLogin.body.data.token;

  const forbiddenTpl = await request(app)
    .get('/api/assessments/bulk-template')
    .set('Authorization', `Bearer ${activeUserToken}`);
  assert.equal(forbiddenTpl.status, 403);

  // Download Excel template
  const tplRes = await request(app)
    .get('/api/assessments/bulk-template')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .buffer(true)
    .parse((res, cb) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
  assert.equal(tplRes.status, 200);
  assert.ok(Buffer.isBuffer(tplRes.body) && tplRes.body.length > 500);

  const XLSX = (await import('xlsx')).default;
  const wb = XLSX.read(tplRes.body, { type: 'buffer' });
  assert.deepEqual(wb.SheetNames, [
    'Visitor Assessment Template',
    'Instructions',
    'Sample Data (Examples)'
  ]);

  // Build mixed upload rows: 1 valid, 1 duplicate of existing visitorId, 1 duplicate within file, 1 invalid format/missing
  const previewRows = [
    {
      'Visitor ID': '',
      'Visitor Name *': 'Suresh Menon',
      'Company Name *': 'Bharat Heavy Engineering',
      'Whom to Meet *': 'Plant Safety Lead',
      'BU / Area of Visit *': 'Plant Operations',
      'Mobile Number *': '9811122233',
      'Visit Date (DD/MM/YYYY) *': '14/12/2026',
      'Visit Time (HH:mm)': '10:30',
      'Obtained Marks *': 9,
      'Maximum Marks': 10,
      'Total Questions': 10,
      'Assessment Status': 'Completed',
      'Signature *': 'Suresh Menon',
      'Health Declaration': 'Yes'
    },
    {
      // Duplicate of firstVisitorCode in DB
      'Visitor ID': firstVisitorCode,
      'Visitor Name *': 'Dup Existing ID',
      'Company Name *': 'Acme Corp',
      'Whom to Meet *': 'Safety Officer',
      'BU / Area of Visit *': 'Plant Operations',
      'Mobile Number *': '9811122244',
      'Visit Date (DD/MM/YYYY) *': '14/12/2026',
      'Visit Time (HH:mm)': '11:00',
      'Obtained Marks *': 8,
      'Maximum Marks': 10,
      'Signature *': 'Dup Existing ID'
    },
    {
      // Duplicate of row 1 mobile + date within same sheet
      'Visitor ID': '',
      'Visitor Name *': 'Suresh Menon Duplicate',
      'Company Name *': 'Bharat Heavy Engineering',
      'Whom to Meet *': 'Plant Safety Lead',
      'BU / Area of Visit *': 'Plant Operations',
      'Mobile Number *': '9811122233',
      'Visit Date (DD/MM/YYYY) *': '14/12/2026',
      'Visit Time (HH:mm)': '12:00',
      'Obtained Marks *': 8,
      'Maximum Marks': 10,
      'Signature *': 'Suresh Menon'
    },
    {
      // Invalid row: bad mobile, bad date, missing signature, marks > max
      'Visitor ID': '',
      'Visitor Name *': 'Invalid Visitor',
      'Company Name *': 'Test Co',
      'Whom to Meet *': 'Host',
      'BU / Area of Visit *': 'Maintenance',
      'Mobile Number *': '12345',
      'Visit Date (DD/MM/YYYY) *': '32/13/2026',
      'Obtained Marks *': 15,
      'Maximum Marks': 10,
      'Signature *': ''
    }
  ];

  const previewRes = await request(app)
    .post('/api/assessments/bulk-preview')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ rows: previewRows });

  assert.equal(previewRes.status, 200);
  const preview = previewRes.body.data;
  assert.equal(preview.validityConfigured, true);
  assert.equal(preview.summary.totalRows, 4);
  assert.equal(preview.summary.validCount, 1);
  assert.equal(preview.summary.duplicateCount, 2);
  assert.equal(preview.summary.failedCount, 1);
  assert.equal(preview.rows[0].status, 'VALID');
  assert.equal(preview.rows[1].status, 'DUPLICATE');
  assert.equal(preview.rows[2].status, 'DUPLICATE');
  assert.equal(preview.rows[3].status, 'INVALID');
  assert.ok(preview.rows[3].errors.length >= 3);

  // Confirm bulk import
  const importRes = await request(app)
    .post('/api/assessments/bulk-import')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      rows: preview.rows.map((r) => ({ rowNumber: r.rowNumber, rawRow: r.rawRow })),
      filename: 'bulk-test.xlsx'
    });

  assert.equal(importRes.status, 201);
  const batch = importRes.body.data.batch;
  assert.equal(batch.totalRows, 4);
  assert.equal(batch.successfulCount, 1);
  assert.equal(batch.failedCount, 1);
  assert.equal(batch.duplicateCount, 2);
  assert.equal(batch.status, 'PARTIAL');

  const importedVisitorCode = batch.records[0].visitorId;
  assert.ok(importedVisitorCode.startsWith('AT-20261214-'));

  // Imported visitor shows up in Assessment Panel, Reports, and Checking
  const assessRes = await request(app)
    .get('/api/assessments?search=Suresh')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(assessRes.status, 200);
  assert.ok(assessRes.body.data.items.some((i) => i.visitorId === importedVisitorCode));

  const checkRes = await request(app)
    .get('/api/checking/search?q=9811122233')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(checkRes.status, 200);
  assert.ok(checkRes.body.data.matches.some((m) => m.visitorId === importedVisitorCode));

  const reportRes = await request(app)
    .get('/api/reports/visitors?search=9811122233')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(reportRes.status, 200);
  assert.ok(
    reportRes.body.data.items.some(
      (i) => i.visitorId === importedVisitorCode && i.signatureText === 'Suresh Menon'
    )
  );

  // History and downloadable report work
  const histRes = await request(app)
    .get('/api/assessments/bulk-history')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(histRes.status, 200);
  assert.ok(histRes.body.data.batches.some((b) => b.batchId === batch.batchId));

  const batchRptRes = await request(app)
    .get(`/api/assessments/bulk-report/${batch.batchId}/all`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(batchRptRes.status, 200);
});

test('12. Create User by User ID & Password (without email) under a role and login with User ID', async () => {
  const roleRes = await request(app)
    .post('/api/roles')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: 'Safety Desk',
      description: 'Checks visitor passes',
      permissions: ['access_checking', 'view_reports']
    });
  assert.equal(roleRes.status, 201);
  const customRoleId = roleRes.body.data._id;

  const user1Res = await request(app)
    .post('/api/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: 'Gate Guard 1',
      userId: 'gate-01',
      email: '',
      password: 'Password@123',
      roleId: customRoleId,
      department: 'Main Gate',
      isActive: true,
      useCustomPermissions: false,
      permissions: []
    });
  assert.equal(user1Res.status, 201);
  assert.equal(user1Res.body.data.userId, 'GATE-01');
  assert.equal(user1Res.body.data.email, '');

  // Second user without email must also succeed (sparse unique index)
  const user2Res = await request(app)
    .post('/api/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: 'Gate Guard 2',
      userId: 'GATE-02',
      email: '',
      password: 'Password@123',
      roleId: customRoleId
    });
  assert.equal(user2Res.status, 201);

  // Login using User ID (case-insensitive)
  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'gate-01',
    password: 'Password@123'
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.body.data.user.userId, 'GATE-01');
  assert.deepEqual(
    loginRes.body.data.user.permissions.sort(),
    ['access_checking', 'view_reports']
  );

  // Allowed route succeeds, restricted route fails
  const repRes = await request(app)
    .get('/api/reports/visitors')
    .set('Authorization', `Bearer ${loginRes.body.data.token}`);
  assert.equal(repRes.status, 200);

  const settingsRes = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${loginRes.body.data.token}`);
  assert.equal(settingsRes.status, 403);
});

test('13. Root (/) and /health endpoints return 200 when database is connected', async () => {
  const rootRes = await request(app).get('/');
  assert.equal(rootRes.status, 200);
  assert.equal(rootRes.body.success, true);
  assert.equal(rootRes.body.message, 'Apollo Tyres Visitor Assessment API is running');
  assert.equal(rootRes.body.status, 'healthy');
  assert.equal(rootRes.body.environment, 'test');

  const healthRes = await request(app).get('/health');
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.body.success, true);
  assert.equal(healthRes.body.status, 'healthy');
  assert.equal(healthRes.body.dbConnected, true);
  assert.equal(healthRes.body.database, 'connected');
});

test('14. Active mobile number returns alreadyRegistered and blocks assessment, while expired number can re-register', async () => {
  // 9876543210 from Test 7 is currently Active
  const checkActive = await request(app)
    .post('/api/visitors/public/check-mobile')
    .send({ mobileNumber: '+91 9876543210' });
  assert.equal(checkActive.status, 200);
  assert.equal(checkActive.body.data.alreadyRegistered, true);
  assert.equal(checkActive.body.data.activeVisitor.visitorId, firstVisitorCode);
  assert.equal(checkActive.body.data.activeVisitor.validityStatus, 'Active');

  // Direct assessment submission for active mobile must be blocked (409)
  const blockedSubmit = await request(app)
    .post('/api/visitors/public/assessment/submit')
    .send({
      visitorDetails: {
        visitorName: 'Ramesh Kumar',
        companyName: 'ABC Logistics',
        whomToMeet: 'Plant Manager',
        buArea: 'Plant Operations',
        visitDateString: '2026-12-18',
        visitTimeString: '12:30',
        mobileNumber: '9876543210'
      },
      answers: []
    });
  assert.equal(blockedSubmit.status, 409);
  assert.equal(blockedSubmit.body.code, 'ALREADY_REGISTERED_ACTIVE');

  // Expire the visitor record and verify mobile check allows re-registration
  const { Visitor } = await import('../src/models/Visitor.js');
  await Visitor.updateOne(
    { visitorId: firstVisitorCode },
    { $set: { expiryDate: new Date(Date.now() - 60 * 60 * 1000) } }
  );

  const checkExpired = await request(app)
    .post('/api/visitors/public/check-mobile')
    .send({ mobileNumber: '9876543210' });
  assert.equal(checkExpired.status, 200);
  assert.equal(checkExpired.body.data.alreadyRegistered, false);
});

test('15. Concurrent registrations for same active mobile number allow only one entry (no duplicates)', async () => {
  const initRes = await request(app).get('/api/visitors/public/init');
  assert.equal(initRes.status, 200);
  const questions = initRes.body.data.questionnaire.questions;
  const answers = questions.map((q) => ({
    questionId: q.questionId,
    selectedOptionIds: [q.options[0].optionId]
  }));
  const declResponses = (initRes.body.data.healthDeclarations || []).map((d) => ({
    declarationId: d.id,
    answer: 'No'
  }));

  const details = {
    visitorName: 'Concurrent Visitor',
    companyName: 'Test Logistics',
    whomToMeet: 'Host Officer',
    buArea: 'Plant Operations',
    visitDateString: initRes.body.data.serverNow.dateString,
    visitTimeString: initRes.body.data.serverNow.timeString,
    mobileNumber: '9888777666'
  };

  const [sub1, sub2] = await Promise.all([
    request(app).post('/api/visitors/public/assessment/submit').send({ visitorDetails: details, answers }),
    request(app).post('/api/visitors/public/assessment/submit').send({ visitorDetails: details, answers })
  ]);
  assert.equal(sub1.status, 201);
  assert.equal(sub2.status, 201);

  const [reg1, reg2] = await Promise.all([
    request(app).post('/api/visitors/public/register').send({
      visitorDetails: details,
      attemptToken: sub1.body.data.attemptToken,
      healthDeclaration: { responses: declResponses, acknowledged: true },
      signatureText: 'Concurrent Visitor',
      submissionIdempotencyKey: 'concurrent-key-1-123456'
    }),
    request(app).post('/api/visitors/public/register').send({
      visitorDetails: details,
      attemptToken: sub2.body.data.attemptToken,
      healthDeclaration: { responses: declResponses, acknowledged: true },
      signatureText: 'Concurrent Visitor',
      submissionIdempotencyKey: 'concurrent-key-2-123456'
    })
  ]);

  const statuses = [reg1.status, reg2.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  const { Visitor } = await import('../src/models/Visitor.js');
  const count = await Visitor.countDocuments({ mobileNumber: '9888777666' });
  assert.equal(count, 1);
});

test('16. Detailed assessment PDF report API filters by assessmentDate, validates date range, and enforces export_reports', async () => {
  // Invalid range: fromDate > toDate
  const invalidRes = await request(app)
    .get('/api/reports/assessments/detailed?fromDate=2026-12-20&toDate=2026-12-10&previewOnly=true')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(invalidRes.status, 400);
  assert.equal(invalidRes.body.code, 'INVALID_DATE_RANGE');

  // Preview count with wide range covering test assessments
  const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
    new Date()
  );
  const previewRes = await request(app)
    .get(`/api/reports/assessments/detailed?fromDate=2026-12-01&toDate=${todayIst}&previewOnly=true`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(previewRes.status, 200);
  assert.ok(previewRes.body.data.totalVisitors >= 2);
  assert.equal(previewRes.body.data.expectedPages, previewRes.body.data.totalVisitors);

  // Limited user without export_reports cannot fetch full detailed export
  const forbiddenRes = await request(app)
    .get(`/api/reports/assessments/detailed?fromDate=2026-12-01&toDate=${todayIst}`)
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(forbiddenRes.status, 403);

  // Super Admin receives complete detailed records with questions, options, answers & full declaration
  const fullRes = await request(app)
    .get(`/api/reports/assessments/detailed?fromDate=2026-12-01&toDate=${todayIst}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(fullRes.status, 200);
  const records = fullRes.body.data.records;
  assert.equal(records.length, previewRes.body.data.totalVisitors);

  const concurrentRec = records.find((r) => r.mobileNumber === '9888777666');
  assert.ok(concurrentRec);
  assert.ok(concurrentRec.questions.length >= 10);
  assert.ok(concurrentRec.questions[0].options.length >= 2);
  assert.ok(concurrentRec.questions[0].selectedAnswers.length >= 1);
  assert.equal(concurrentRec.safetyDeclaration.status, 'Accepted');
  assert.ok(Array.isArray(concurrentRec.safetyDeclaration.responses));
  assert.ok(concurrentRec.safetyDeclaration.responses.length >= 1);
  assert.ok(concurrentRec.safetyDeclaration.responses[0].statement);
  assert.ok(['Yes', 'No'].includes(concurrentRec.safetyDeclaration.responses[0].answer));
  assert.ok(concurrentRec.safetyDeclaration.text.length >= 10);
  assert.ok(concurrentRec.safetyDeclaration.signatureText);
});

test('17. Assessment detail includes detailedReportRecord and DELETE /api/assessments/:id removes record cleanly', async () => {
  const listRes = await request(app)
    .get('/api/assessments?search=Concurrent')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(listRes.status, 200);
  const target = listRes.body.data.items.find((i) => i.mobileNumber === '9888777666');
  assert.ok(target);

  const detailRes = await request(app)
    .get(`/api/assessments/${target.id}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(detailRes.status, 200);
  assert.ok(detailRes.body.data.detailedReportRecord);
  assert.equal(detailRes.body.data.detailedReportRecord.visitorId, target.visitorId);

  // Limited user cannot delete
  const forbiddenDel = await request(app)
    .delete(`/api/assessments/${target.id}`)
    .set('Authorization', `Bearer ${limitedUserToken}`);
  assert.equal(forbiddenDel.status, 403);

  // Super Admin deletes assessment & linked visitor record
  const delRes = await request(app)
    .delete(`/api/assessments/${target.id}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(delRes.status, 200);
  assert.equal(delRes.body.success, true);

  const afterDetail = await request(app)
    .get(`/api/assessments/${target.id}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(afterDetail.status, 404);
});

test('18. BU / Area of Visit 49 defaults, idempotent seeding, RBAC, CRUD, and historical visitor retention', async () => {
  const { ensureDefaultVisitAreas } = await import('../src/utils/defaultVisitAreas.js');

  // Re-running seed must NOT duplicate the 49 default areas
  await ensureDefaultVisitAreas({ force: true });
  await ensureDefaultVisitAreas({ force: true });

  const publicRes = await request(app).get('/api/areas/public');
  assert.equal(publicRes.status, 200);
  assert.equal(publicRes.body.data.length, 49);
  assert.equal(publicRes.body.data[0].name, 'IT-Department');
  assert.equal(publicRes.body.data[48].name, 'Project Site Office');

  // /api/visitors/public/init must expose all 49 active areas dynamically
  const initRes = await request(app).get('/api/visitors/public/init');
  assert.equal(initRes.status, 200);
  assert.equal(initRes.body.data.buAreas.length, 49);
  assert.ok(initRes.body.data.buAreas.includes('Safety Training Center'));

  // Unauthenticated and unauthorized access to admin areas endpoint must fail
  const unauthRes = await request(app).get('/api/areas');
  assert.equal(unauthRes.status, 401);

  const forbiddenAreaRes = await request(app)
    .post('/api/areas')
    .set('Authorization', `Bearer ${limitedUserToken}`)
    .send({ name: 'Unauthorized Gate' });
  assert.equal(forbiddenAreaRes.status, 403);

  // Empty name validation
  const emptyRes = await request(app)
    .post('/api/areas')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ name: '   ' });
  assert.equal(emptyRes.status, 400);

  // Case-insensitive duplicate rejection on default area
  const dupDefaultRes = await request(app)
    .post('/api/areas')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ name: 'it-department' });
  assert.equal(dupDefaultRes.status, 409);

  // Add new custom area
  const createRes = await request(app)
    .post('/api/areas')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ name: 'Solar Power Plant' });
  assert.equal(createRes.status, 201);
  const areaId = createRes.body.data._id;

  // Register a visitor using this newly added area (steps 2 & 5)
  const pubQuestions = initRes.body.data.questionnaire.questions;
  const declResponses = (initRes.body.data.healthDeclarations || []).map((d) => ({
    declarationId: d.id,
    answer: 'No'
  }));
  const visitorDetails = {
    visitorName: 'Area Retention Visitor',
    companyName: 'Grid Corp',
    whomToMeet: 'Plant Head',
    buArea: 'Solar Power Plant',
    visitDateString: initRes.body.data.serverNow.dateString,
    visitTimeString: initRes.body.data.serverNow.timeString,
    mobileNumber: '9777666555'
  };
  const submitAssess = await request(app)
    .post('/api/visitors/public/assessment/submit')
    .send({
      visitorDetails,
      answers: pubQuestions.map((q) => ({
        questionId: q.questionId,
        selectedOptionIds: [q.options[0].optionId]
      }))
    });
  assert.equal(submitAssess.status, 201);

  const registerRes = await request(app)
    .post('/api/visitors/public/register')
    .send({
      visitorDetails,
      attemptToken: submitAssess.body.data.attemptToken,
      healthDeclaration: {
        responses: declResponses,
        acknowledged: true
      },
      signatureText: 'Area Retention Visitor',
      submissionIdempotencyKey: 'area-retention-test-001'
    });
  assert.equal(registerRes.status, 201);

  // Rename custom area
  const renameRes = await request(app)
    .put(`/api/areas/${areaId}`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ name: 'Solar Annex Gate' });
  assert.equal(renameRes.status, 200);
  assert.equal(renameRes.body.data.name, 'Solar Annex Gate');

  // Deactivate area -> hidden from /api/areas/public, visible as Inactive in /api/areas
  const deactRes = await request(app)
    .patch(`/api/areas/${areaId}/status`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ isActive: false });
  assert.equal(deactRes.status, 200);

  const pubAfterDeact = await request(app).get('/api/areas/public');
  assert.equal(
    pubAfterDeact.body.data.some((a) => a._id === areaId),
    false
  );

  const adminAfterDeact = await request(app)
    .get('/api/areas')
    .set('Authorization', `Bearer ${superAdminToken}`);
  const deactivatedItem = adminAfterDeact.body.data.find((a) => a._id === areaId);
  assert.equal(deactivatedItem?.isActive, false);

  // Reactivate then delete area
  const reactRes = await request(app)
    .patch(`/api/areas/${areaId}/status`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ isActive: true });
  assert.equal(reactRes.status, 200);

  const delAreaRes = await request(app)
    .delete(`/api/areas/${areaId}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(delAreaRes.status, 200);

  // Previously submitted visitor & historical report MUST still show 'Solar Power Plant'
  const reportsFilterRes = await request(app)
    .get('/api/reports/visitors?search=9777666555')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(reportsFilterRes.status, 200);
  assert.equal(reportsFilterRes.body.data.items[0].buArea, 'Solar Power Plant');
  assert.ok(reportsFilterRes.body.data.filters.buAreas.includes('Solar Power Plant'));

  const createdVisitorId = reportsFilterRes.body.data.items[0].id;
  const reportDetailRes = await request(app)
    .get(`/api/reports/visitors/${createdVisitorId}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(reportDetailRes.status, 200);
  assert.equal(reportDetailRes.body.data.buArea, 'Solar Power Plant');
});

test('19. Whom to Meet default employee list, idempotent seeding, RBAC, CRUD, and historical visitor retention', async () => {
  const { ensureDefaultHostEmployees, DEFAULT_HOST_EMPLOYEES } = await import(
    '../src/utils/defaultHostEmployees.js'
  );

  // Re-running seed must NOT insert duplicates
  await ensureDefaultHostEmployees({ force: true });
  await ensureDefaultHostEmployees({ force: true });

  const publicRes = await request(app).get('/api/employees/public');
  assert.equal(publicRes.status, 200);
  assert.equal(publicRes.body.data.length, DEFAULT_HOST_EMPLOYEES.length);
  assert.equal(publicRes.body.data[0].name, 'Darsi Prasad');
  assert.equal(
    publicRes.body.data[publicRes.body.data.length - 1].name,
    'Hari Krishnaswamy K V'
  );
  assert.ok(publicRes.body.data.some((e) => e.name === 'Kothandan  Rajendiran'));
  assert.ok(publicRes.body.data.some((e) => e.name === 'Rupesh .'));

  // /api/visitors/public/init exposes active employee names
  const initRes = await request(app).get('/api/visitors/public/init');
  assert.equal(initRes.status, 200);
  assert.equal(initRes.body.data.whomToMeetOptions.length, DEFAULT_HOST_EMPLOYEES.length);
  assert.ok(initRes.body.data.whomToMeetOptions.includes('Darsi Prasad'));

  // RBAC: unauthenticated 401 and restricted user 403
  const unauthRes = await request(app).get('/api/employees');
  assert.equal(unauthRes.status, 401);

  const forbiddenRes = await request(app)
    .post('/api/employees')
    .set('Authorization', `Bearer ${limitedUserToken}`)
    .send({ name: 'Unauthorized Employee' });
  assert.equal(forbiddenRes.status, 403);

  // Empty name validation (400) & case-insensitive duplicate rejection (409)
  const emptyRes = await request(app)
    .post('/api/employees')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ name: '   ' });
  assert.equal(emptyRes.status, 400);

  const dupDefaultRes = await request(app)
    .post('/api/employees')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ name: 'darsi prasad' });
  assert.equal(dupDefaultRes.status, 409);

  // Add new custom employee
  const createRes = await request(app)
    .post('/api/employees')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ name: 'Vikramaditya Rao K' });
  assert.equal(createRes.status, 201);
  const employeeId = createRes.body.data._id;

  // Register a visitor selecting this employee
  const pubQuestions = initRes.body.data.questionnaire.questions;
  const declResponses = (initRes.body.data.healthDeclarations || []).map((d) => ({
    declarationId: d.id,
    answer: 'No'
  }));
  const visitorDetails = {
    visitorName: 'Host Retention Visitor',
    companyName: 'Apollo Partner Co',
    whomToMeet: 'Vikramaditya Rao K',
    buArea: 'IT-Department',
    visitDateString: initRes.body.data.serverNow.dateString,
    visitTimeString: initRes.body.data.serverNow.timeString,
    mobileNumber: '9666555444'
  };
  const submitAssess = await request(app)
    .post('/api/visitors/public/assessment/submit')
    .send({
      visitorDetails,
      answers: pubQuestions.map((q) => ({
        questionId: q.questionId,
        selectedOptionIds: [q.options[0].optionId]
      }))
    });
  assert.equal(submitAssess.status, 201);

  const registerRes = await request(app)
    .post('/api/visitors/public/register')
    .send({
      visitorDetails,
      attemptToken: submitAssess.body.data.attemptToken,
      healthDeclaration: { responses: declResponses, acknowledged: true },
      signatureText: 'Host Retention Visitor',
      submissionIdempotencyKey: 'host-retention-test-001'
    });
  assert.equal(registerRes.status, 201);

  // Edit employee name
  const renameRes = await request(app)
    .put(`/api/employees/${employeeId}`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ name: 'Vikramaditya K.' });
  assert.equal(renameRes.status, 200);
  assert.equal(renameRes.body.data.name, 'Vikramaditya K.');

  // Deactivate employee -> hidden from /api/employees/public, present in /api/employees
  const deactRes = await request(app)
    .patch(`/api/employees/${employeeId}/status`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ isActive: false });
  assert.equal(deactRes.status, 200);

  const pubAfterDeact = await request(app).get('/api/employees/public');
  assert.equal(
    pubAfterDeact.body.data.some((e) => e._id === employeeId),
    false
  );

  const adminAfterDeact = await request(app)
    .get('/api/employees')
    .set('Authorization', `Bearer ${superAdminToken}`);
  const deactivatedEmp = adminAfterDeact.body.data.find((e) => e._id === employeeId);
  assert.equal(deactivatedEmp?.isActive, false);

  // Reactivate then delete employee
  const reactRes = await request(app)
    .patch(`/api/employees/${employeeId}/status`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ isActive: true });
  assert.equal(reactRes.status, 200);

  const delEmpRes = await request(app)
    .delete(`/api/employees/${employeeId}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(delEmpRes.status, 200);

  const pubAfterDel = await request(app).get('/api/employees/public');
  assert.equal(
    pubAfterDel.body.data.some((e) => e._id === employeeId),
    false
  );

  // Historical visitor record & reports MUST retain 'Vikramaditya Rao K'
  const reportsRes = await request(app)
    .get('/api/reports/visitors?search=9666555444')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(reportsRes.status, 200);
  assert.equal(reportsRes.body.data.items[0].whomToMeet, 'Vikramaditya Rao K');

  const detailRes = await request(app)
    .get(`/api/reports/visitors/${reportsRes.body.data.items[0].id}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.body.data.whomToMeet, 'Vikramaditya Rao K');
});
