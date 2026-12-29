#!/usr/bin/env node
'use strict';

/**
 * Idempotent demo data seeder for Dream Wave.
 *
 * Usage:
 *   npm run seed:demo
 *   npm run seed:demo:clean
 *   node scripts/seed-demo.js --db dreamwave_demo_test
 *   node scripts/seed-demo.js --clean --db dreamwave_demo_test
 *
 * Security:
 * - Reads connection URI from process.env.MONGODB_URL (fallback MONGODB_URI).
 * - Never prints connection strings, API keys, or environment secrets.
 */

const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mongoose = require('mongoose');
const User = require('../models/User');
const Institution = require('../models/Institution');
const CompanyProfile = require('../models/CompanyProfile');
const Job = require('../models/Job');
const Internship = require('../models/Internship');
const LibraryBook = require('../models/LibraryBook');
const Goal = require('../models/Goal');
const Roadmap = require('../models/Roadmap');
const Task = require('../models/Task');
const Resume = require('../models/Resume');
const Application = require('../models/Application');
const Notification = require('../models/Notification');

const SEED_TAG = 'demo';
const DEMO_PREFIX = '[Demo] ';
const DEMO_TAG_TOKEN = 'seed:demo';

const DEMO_ACCOUNTS = {
  student: {
    name: `${DEMO_PREFIX}Aarav Sharma`,
    email: 'demo.student@dreamwave.demo',
    password: 'DemoStudent@2026',
    role: 'student',
    learningGoal: 'Full-Stack Cloud & AI Systems Engineer',
    level: 4,
    credits: 480,
    streak: 7,
  },
  institutionAdmin: {
    name: `${DEMO_PREFIX}Dr. Meera Nair`,
    email: 'demo.institution@dreamwave.demo',
    password: 'DemoInst@2026',
    role: 'institution',
    organizationName: `${DEMO_PREFIX}Aurora Institute of Technology`,
  },
  companyAdmin: {
    name: `${DEMO_PREFIX}Rohan Verma`,
    email: 'demo.company@dreamwave.demo',
    password: 'DemoCompany@2026',
    role: 'company',
    organizationName: `${DEMO_PREFIX}Nimbus Cloud Systems`,
  },
};

// Deterministic synthetic owner ObjectIds for the 2nd & 3rd institutions/companies
// (Institution.ownerUserId has a unique index, while keeping User count to 3 demo accounts).
const SYNTHETIC_OWNERS = {
  institution2: new mongoose.Types.ObjectId('66d000000000000000000102'),
  institution3: new mongoose.Types.ObjectId('66d000000000000000000103'),
  company2: new mongoose.Types.ObjectId('66d000000000000000000202'),
  company3: new mongoose.Types.ObjectId('66d000000000000000000203'),
};

function parseArgs(argv) {
  const args = { clean: false, dbName: process.env.SEED_DB_NAME || '' };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--clean') {
      args.clean = true;
    } else if (token === '--db' && argv[i + 1]) {
      args.dbName = argv[i + 1];
      i += 1;
    } else if (token.startsWith('--db=')) {
      args.dbName = token.slice('--db='.length);
    }
  }
  return args;
}

function schemaAllowsSeedTag(Model) {
  if (!Model?.schema) return false;
  return Boolean(Model.schema.path('seedTag')) || Model.schema.options?.strict === false;
}

function withSeedMarker(Model, doc) {
  if (schemaAllowsSeedTag(Model)) {
    return { ...doc, seedTag: SEED_TAG };
  }
  return { ...doc };
}

function daysFromNow(offsetDays) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  d.setUTCHours(12, 0, 0, 0);
  return d;
}

async function upsertDemoUser(spec, extra = {}) {
  let user = await User.findOne({ email: spec.email, role: spec.role });
  const payload = withSeedMarker(User, {
    name: spec.name,
    email: spec.email,
    role: spec.role,
    organizationName: spec.organizationName || '',
    learningGoal: spec.learningGoal || '',
    level: spec.level ?? 1,
    credits: spec.credits ?? 0,
    streak: spec.streak ?? 0,
    emailVerified: true,
    emailVerifiedAt: new Date(),
    onboardingCompleted: true,
    registrationComplete: true,
    accountStatus: 'ACTIVE',
    suspended: false,
    ...extra,
  });

  if (!user) {
    user = new User({ ...payload, password: spec.password });
    await user.save();
    return user;
  }

  Object.assign(user, payload);
  const passwordMatches = await user.comparePassword(spec.password);
  if (!passwordMatches) {
    user.password = spec.password;
  }
  await user.save();
  return user;
}

async function upsertByFilter(Model, filter, fields) {
  const payload = withSeedMarker(Model, fields);
  let doc = await Model.findOne(filter);
  if (!doc) {
    doc = new Model(payload);
  } else {
    Object.assign(doc, payload);
  }
  await doc.save();
  return doc;
}

function buildInstitutions(institutionAdminId) {
  return [
    {
      slug: 'demo-aurora-institute-of-technology',
      ownerId: institutionAdminId,
      ownerUserId: institutionAdminId,
      name: `${DEMO_PREFIX}Aurora Institute of Technology`,
      institutionType: 'engineering',
      type: 'college',
      code: 'DEMO-AIT',
      establishedYear: 2004,
      ranking: 18,
      verified: true,
      status: 'approved',
      isPublic: true,
      about: 'Autonomous engineering institute focused on cloud systems, applied AI, and industry-integrated capstones.',
      mission: 'Advance practical engineering education through open research and industry mentorship.',
      vision: 'Empower graduates to build resilient, human-centered technology.',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      email: 'admissions@aurora-demo.edu',
      website: 'https://aurora-demo.example.edu',
      departments: ['Computer Science', 'Artificial Intelligence', 'Electronics & Robotics', 'Data Engineering'],
      programs: ['B.Tech CSE', 'B.Tech AI & DS', 'M.Tech Cloud Computing'],
      facilities: ['Cloud Lab', 'Robotics Makerspace', '24x7 Digital Library', 'Incubation Hub'],
      stats: {
        studentCount: 4200,
        facultyCount: 265,
        placementRate: 94,
        highestPackage: 4200000,
        averagePackage: 1150000,
        aiRating: 4.7,
      },
    },
    {
      slug: 'demo-meridian-school-of-engineering',
      ownerId: SYNTHETIC_OWNERS.institution2,
      ownerUserId: SYNTHETIC_OWNERS.institution2,
      name: `${DEMO_PREFIX}Meridian School of Engineering`,
      institutionType: 'university',
      type: 'university',
      code: 'DEMO-MSE',
      establishedYear: 1998,
      ranking: 27,
      verified: true,
      status: 'approved',
      isPublic: true,
      about: 'Multidisciplinary technical university recognized for cybersecurity, embedded systems, and clean-energy labs.',
      mission: 'Bridge foundational science with real-world systems engineering.',
      vision: 'Cultivate ethical technologists solving global infrastructure challenges.',
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India',
      email: 'info@meridian-demo.edu',
      website: 'https://meridian-demo.example.edu',
      departments: ['Cyber Security', 'Computer Engineering', 'Electrical Systems'],
      programs: ['B.Tech Cyber Security', 'B.Tech CSE', 'M.S. Distributed Systems'],
      facilities: ['Cyber Range', 'High-Performance Computing Cluster', 'Innovation Commons'],
      stats: {
        studentCount: 5800,
        facultyCount: 340,
        placementRate: 91,
        highestPackage: 3600000,
        averagePackage: 980000,
        aiRating: 4.5,
      },
    },
    {
      slug: 'demo-pacific-sciences-university',
      ownerId: SYNTHETIC_OWNERS.institution3,
      ownerUserId: SYNTHETIC_OWNERS.institution3,
      name: `${DEMO_PREFIX}Pacific Sciences University`,
      institutionType: 'university',
      type: 'university',
      code: 'DEMO-PSU',
      establishedYear: 2011,
      ranking: 35,
      verified: true,
      status: 'approved',
      isPublic: true,
      about: 'Research-driven university combining computational sciences, product design, and quantitative analytics.',
      mission: 'Deliver accessible, interdisciplinary education grounded in scientific rigor.',
      vision: 'Shape curious learners into collaborative research and product leaders.',
      city: 'Pune',
      state: 'Maharashtra',
      country: 'India',
      email: 'hello@pacific-demo.edu',
      website: 'https://pacific-demo.example.edu',
      departments: ['Data Science', 'Software Systems', 'Computational Mathematics'],
      programs: ['B.Sc Data Science', 'B.Tech Software Engineering', 'M.Sc Applied ML'],
      facilities: ['Quantitative Research Lab', 'Design Studio', 'Open Knowledge Archive'],
      stats: {
        studentCount: 3100,
        facultyCount: 190,
        placementRate: 89,
        highestPackage: 3100000,
        averagePackage: 920000,
        aiRating: 4.4,
      },
    },
  ];
}

function buildCompanies(companyAdminId) {
  return [
    {
      slug: 'demo-nimbus-cloud-systems',
      ownerId: companyAdminId,
      name: `${DEMO_PREFIX}Nimbus Cloud Systems`,
      status: 'approved',
      verified: true,
      isPublic: true,
      industry: 'Cloud Infrastructure & DevOps',
      companySize: '201-500',
      foundedYear: 2018,
      about: 'Cloud observability and developer workflow platform serving distributed engineering teams.',
      mission: 'Make production cloud systems transparent, resilient, and effortless to operate.',
      culture: 'High ownership, blameless postmortems, asynchronous writing, and weekly learning demos.',
      techStack: ['Node.js', 'TypeScript', 'React', 'Go', 'Kubernetes', 'MongoDB', 'PostgreSQL'],
      careers: {
        overview: 'Early-career engineers ship production features in their first month alongside staff mentors.',
        benefits: 'Learning stipend, hybrid flexibility, wellness coverage, and conference sponsorship.',
      },
      contact: {
        email: 'careers@nimbus-demo.example.com',
        website: 'https://nimbus-demo.example.com',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
      },
      stats: { employeeCount: 320, jobOpenings: 2, internshipCount: 2, hiringRate: 88, aiRating: 4.8 },
    },
    {
      slug: 'demo-quantalytics-ai',
      ownerId: SYNTHETIC_OWNERS.company2,
      name: `${DEMO_PREFIX}Quantalytics AI`,
      status: 'approved',
      verified: true,
      isPublic: true,
      industry: 'Artificial Intelligence & Data Analytics',
      companySize: '51-200',
      foundedYear: 2020,
      about: 'Decision-intelligence studio building evaluation pipelines and retrieval systems for enterprise data.',
      mission: 'Turn messy operational telemetry into trustworthy, auditable insights.',
      culture: 'Research curiosity paired with pragmatic software craftsmanship.',
      techStack: ['Python', 'PyTorch', 'FastAPI', 'React', 'Vector Search', 'Docker'],
      careers: {
        overview: 'Work across applied ML, data engineering, and interactive analytics interfaces.',
        benefits: 'GPU compute budget, flexible remote days, and mentorship from published researchers.',
      },
      contact: {
        email: 'talent@quantalytics-demo.example.com',
        website: 'https://quantalytics-demo.example.com',
        city: 'Hyderabad',
        state: 'Telangana',
        country: 'India',
      },
      stats: { employeeCount: 115, jobOpenings: 2, internshipCount: 1, hiringRate: 84, aiRating: 4.6 },
    },
    {
      slug: 'demo-veridian-robotics',
      ownerId: SYNTHETIC_OWNERS.company3,
      name: `${DEMO_PREFIX}Veridian Robotics`,
      status: 'approved',
      verified: true,
      isPublic: true,
      industry: 'Robotics & Autonomous Systems',
      companySize: '51-200',
      foundedYear: 2019,
      about: 'Autonomous warehouse and inspection robotics company integrating edge perception with fleet cloud control.',
      mission: 'Deploy safe, reliable robotic fleets for industrial logistics.',
      culture: 'Hands-on prototyping, simulation-first testing, and tight hardware-software collaboration.',
      techStack: ['C++', 'Python', 'ROS2', 'React', 'WebSockets', 'Linux'],
      careers: {
        overview: 'Build real-time fleet dashboards, simulation tooling, and onboard autonomy stacks.',
        benefits: 'Hardware lab access, relocation support, and structured rotational onboarding.',
      },
      contact: {
        email: 'hiring@veridian-demo.example.com',
        website: 'https://veridian-demo.example.com',
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
      },
      stats: { employeeCount: 140, jobOpenings: 2, internshipCount: 1, hiringRate: 82, aiRating: 4.5 },
    },
  ];
}

function buildJobs(companies) {
  const [nimbus, quantalytics, veridian] = companies;
  return [
    {
      companyId: nimbus._id,
      title: `${DEMO_PREFIX}Associate Full-Stack Engineer`,
      category: 'Software Engineering',
      department: 'Core Platform',
      description: 'Build interactive telemetry views and resilient Node.js/React APIs for cloud service monitoring.',
      location: 'Bengaluru',
      workMode: 'hybrid',
      type: 'full-time',
      experience: '0-2 years',
      education: 'B.Tech / B.E. in CS or equivalent practical experience',
      responsibilities: 'Design REST/WebSocket endpoints, write automated tests, and collaborate on UI performance.',
      benefits: 'Annual learning budget, health insurance, hybrid work setup',
      hiringProcess: 'Resume review → Practical coding pairing → Architecture chat → Offer',
      salaryMin: 900000,
      salaryMax: 1400000,
      skills: ['JavaScript', 'React', 'Node.js', 'MongoDB', 'REST APIs'],
      openings: 3,
      status: 'open',
      deadline: daysFromNow(45),
    },
    {
      companyId: nimbus._id,
      title: `${DEMO_PREFIX}Cloud Reliability Engineer`,
      category: 'Cloud Computing',
      department: 'Infrastructure',
      description: 'Automate Kubernetes deployments, CI/CD pipelines, and latency alerting across multi-region clusters.',
      location: 'Bengaluru',
      workMode: 'remote',
      type: 'full-time',
      experience: '1-3 years',
      education: 'Degree in Computer Science or Cloud Certifications',
      responsibilities: 'Maintain infrastructure-as-code, improve deployment safety, and tune observability.',
      benefits: 'Home office grant, flexible hours, certification reimbursement',
      hiringProcess: 'Technical screen → Troubleshooting lab → Team panel',
      salaryMin: 1100000,
      salaryMax: 1700000,
      skills: ['Docker', 'Kubernetes', 'Linux', 'CI/CD', 'Go'],
      openings: 2,
      status: 'open',
      deadline: daysFromNow(50),
    },
    {
      companyId: quantalytics._id,
      title: `${DEMO_PREFIX}Applied AI & RAG Engineer`,
      category: 'Artificial Intelligence',
      department: 'AI Systems',
      description: 'Develop grounded retrieval pipelines, prompt evaluation harnesses, and latency-optimized inference services.',
      location: 'Hyderabad',
      workMode: 'hybrid',
      type: 'full-time',
      experience: '0-2 years',
      education: 'B.Tech / M.Tech in AI, CS, or Data Science',
      responsibilities: 'Benchmark retrieval quality, build evaluation datasets, and ship FastAPI/Node integrations.',
      benefits: 'Compute credits, research reading group, health coverage',
      hiringProcess: 'Take-home retrieval mini-task → System design review → Founder chat',
      salaryMin: 1000000,
      salaryMax: 1600000,
      skills: ['Python', 'LLMs', 'Vector Search', 'APIs', 'Evaluation'],
      openings: 2,
      status: 'open',
      deadline: daysFromNow(40),
    },
    {
      companyId: quantalytics._id,
      title: `${DEMO_PREFIX}Data Platform Engineer`,
      category: 'Data Engineering',
      department: 'Data Foundations',
      description: 'Architect streaming ingestion pipelines and schema validation layers for analytics workloads.',
      location: 'Hyderabad',
      workMode: 'onsite',
      type: 'graduate',
      experience: '0-1 years',
      education: 'B.Tech / B.Sc in CS, Data Science, or Mathematics',
      responsibilities: 'Build ETL workflows, monitor data quality SLAs, and optimize query indexes.',
      benefits: 'Mentorship track, catered lunches, wellness allowance',
      hiringProcess: 'SQL & Python assessment → Data modeling interview',
      salaryMin: 850000,
      salaryMax: 1250000,
      skills: ['Python', 'SQL', 'MongoDB', 'Data Pipelines', 'Testing'],
      openings: 3,
      status: 'open',
      deadline: daysFromNow(35),
    },
    {
      companyId: veridian._id,
      title: `${DEMO_PREFIX}Robotics Fleet UI Engineer`,
      category: 'Frontend Engineering',
      department: 'Fleet Control',
      description: 'Create real-time browser control interfaces visualizing robot telemetry, maps, and mission queues.',
      location: 'Pune',
      workMode: 'hybrid',
      type: 'full-time',
      experience: '0-2 years',
      education: 'B.Tech in CS, Design, or Robotics',
      responsibilities: 'Optimize canvas/SVG rendering, WebSocket state sync, and operator accessibility.',
      benefits: 'Robotics lab access, hybrid schedule, health insurance',
      hiringProcess: 'UI implementation pairing → Product walkthrough',
      salaryMin: 900000,
      salaryMax: 1350000,
      skills: ['React', 'TypeScript', 'WebSockets', 'Canvas', 'CSS'],
      openings: 2,
      status: 'open',
      deadline: daysFromNow(42),
    },
    {
      companyId: veridian._id,
      title: `${DEMO_PREFIX}Embedded Autonomy Software Engineer`,
      category: 'Systems Engineering',
      department: 'Autonomy',
      description: 'Implement motion-planning and sensor health modules in modern C++ and Python on Linux.',
      location: 'Pune',
      workMode: 'onsite',
      type: 'full-time',
      experience: '1-3 years',
      education: 'B.Tech / M.Tech in Robotics, ECE, or CS',
      responsibilities: 'Write deterministic C++ modules, run simulation regressions, and support field trials.',
      benefits: 'Relocation assistance, patent bonus, learning stipend',
      hiringProcess: 'C++/algorithms screen → Simulation debugging session → Team fit',
      salaryMin: 1050000,
      salaryMax: 1650000,
      skills: ['C++', 'Python', 'Linux', 'ROS2', 'Algorithms'],
      openings: 2,
      status: 'open',
      deadline: daysFromNow(60),
    },
  ];
}

function buildInternships(companies) {
  const [nimbus, quantalytics, veridian] = companies;
  return [
    {
      companyId: nimbus._id,
      title: `${DEMO_PREFIX}Full-Stack Product Engineering Intern`,
      category: 'Software Engineering',
      description: 'Ship user-facing workflow enhancements in React and Express with dedicated mentor code reviews.',
      duration: '6 months',
      stipend: 35000,
      eligibility: '3rd or final-year undergraduate students in CS/IT',
      location: 'Bengaluru',
      workMode: 'hybrid',
      skills: ['React', 'Node.js', 'MongoDB', 'Git'],
      projects: 'Build an interactive service dependency timeline and automated alert digest.',
      certificate: true,
      conversionOpportunity: true,
      openings: 4,
      status: 'open',
      deadline: daysFromNow(30),
    },
    {
      companyId: nimbus._id,
      title: `${DEMO_PREFIX}DevOps & Cloud Automation Intern`,
      category: 'Cloud Computing',
      description: 'Learn container orchestration, preview environments, and synthetic health checks.',
      duration: '3 months',
      stipend: 30000,
      eligibility: 'Students familiar with Linux, Docker, and scripting',
      location: 'Remote',
      workMode: 'remote',
      skills: ['Linux', 'Docker', 'GitHub Actions', 'Bash'],
      projects: 'Automate ephemeral PR preview environments and build-time benchmarks.',
      certificate: true,
      conversionOpportunity: true,
      openings: 2,
      status: 'open',
      deadline: daysFromNow(28),
    },
    {
      companyId: quantalytics._id,
      title: `${DEMO_PREFIX}AI Evaluation & Data Science Intern`,
      category: 'Artificial Intelligence',
      description: 'Curate benchmark suites and analyze structured LLM outputs across domain tasks.',
      duration: '4 months',
      stipend: 32000,
      eligibility: 'Undergraduate or graduate students in AI, Data Science, or Mathematics',
      location: 'Hyderabad',
      workMode: 'hybrid',
      skills: ['Python', 'Statistics', 'Prompt Evaluation', 'SQL'],
      projects: 'Design an automated hallucination and citation verification scorecard.',
      certificate: true,
      conversionOpportunity: true,
      openings: 3,
      status: 'open',
      deadline: daysFromNow(32),
    },
    {
      companyId: veridian._id,
      title: `${DEMO_PREFIX}Robotics Simulation & Telemetry Intern`,
      category: 'Engineering',
      description: 'Build scenario generators and browser replay tools for autonomous warehouse robots.',
      duration: '6 months',
      stipend: 30000,
      eligibility: 'Engineering students with Python or JavaScript visualization experience',
      location: 'Pune',
      workMode: 'onsite',
      skills: ['Python', 'React', 'Simulation', 'Data Visualization'],
      projects: 'Create a web-based telemetry replay inspector for simulated warehouse runs.',
      certificate: true,
      conversionOpportunity: false,
      openings: 2,
      status: 'open',
      deadline: daysFromNow(38),
    },
  ];
}

/**
 * 8 Library books — metadata ONLY (no copyrighted full text).
 */
function getLibraryStorageRoot() {
  return path.resolve(process.env.LIBRARY_STORAGE_ROOT || path.join(__dirname, '..', 'uploads', 'library'));
}

function generateSampleBookPdf(spec, storageRoot = getLibraryStorageRoot()) {
  const relPath = `demo/${spec.isbn.toLowerCase()}.pdf`;
  const absPath = path.resolve(storageRoot, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });

  const subjects = (spec.subjects || []).join(', ') || spec.category;
  const cleanTitle = String(spec.title || '').replace(/^\[Demo\]\s*/i, '');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 54, info: { Title: cleanTitle, Author: spec.author || 'Dream Wave' } });
    const stream = fs.createWriteStream(absPath);
    stream.on('finish', () => resolve({ relPath, absPath, pages: 4 }));
    stream.on('error', reject);
    doc.on('error', reject);
    doc.pipe(stream);

    // Page 1: Title & Overview
    doc.fontSize(11).fillColor('#6366F1').text('DREAM WAVE OPEN EDUCATIONAL SAMPLE', { align: 'left' });
    doc.moveDown(0.5);
    doc.fontSize(22).fillColor('#111827').text(cleanTitle);
    if (spec.subtitle) {
      doc.moveDown(0.3);
      doc.fontSize(13).fillColor('#4B5563').text(spec.subtitle);
    }
    doc.moveDown(1);
    doc.fontSize(10).fillColor('#6B7280').text(`Author: ${spec.author}   |   Category: ${spec.category}   |   Difficulty: ${spec.difficulty || 'intermediate'}   |   ISBN: ${spec.isbn}`);
    doc.moveDown(1.2);
    doc.fontSize(14).fillColor('#111827').text('1. Overview & Learning Objectives');
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('#1F2937').text(
      `This original Dream Wave demo study guide introduces key foundations of ${cleanTitle}. ` +
      `It is designed for self-paced learners building practical fluency in ${subjects}. ` +
      `Use the reader toolbar to bookmark sections, highlight key takeaways, and test yourself with the AI Reading Assistant.`,
      { lineGap: 4 }
    );
    doc.moveDown(0.8);
    doc.fontSize(11).fillColor('#1F2937').text('Key Learning Outcomes:', { underline: true });
    doc.moveDown(0.3);
    (spec.subjects || [spec.category]).forEach((subj, i) => {
      doc.text(`${i + 1}. Explain core trade-offs and mental models in ${subj}.`, { indent: 14, lineGap: 3 });
    });

    // Page 2: Core Concepts & Architecture
    doc.addPage();
    doc.fontSize(16).fillColor('#111827').text('2. Core Concepts & Mental Models');
    doc.moveDown(0.6);
    doc.fontSize(11).fillColor('#1F2937').text(
      `Mastering ${cleanTitle} starts with separating invariant principles from implementation details. ` +
      `In production engineering teams, strong fundamentals in ${subjects} help diagnose bottlenecks early, ` +
      `communicate design choices clearly, and avoid brittle workarounds.`,
      { lineGap: 4 }
    );
    doc.moveDown(0.8);
    (spec.subjects || [spec.category]).forEach((subj) => {
      doc.fontSize(12).fillColor('#4F46E5').text(`Concept Focus: ${subj}`);
      doc.moveDown(0.2);
      doc.fontSize(10.5).fillColor('#374151').text(
        `When working with ${subj}, define measurable correctness criteria first, verify edge cases with small reproducible inputs, ` +
        `and document assumptions alongside your implementation so future maintainers can reason about behavior safely.`,
        { lineGap: 3 }
      );
      doc.moveDown(0.6);
    });

    // Page 3: Guided Practice & Patterns
    doc.addPage();
    doc.fontSize(16).fillColor('#111827').text('3. Guided Patterns & Worked Practice');
    doc.moveDown(0.6);
    doc.fontSize(11).fillColor('#1F2937').text(
      `Active practice converts passive reading into durable engineering skill. ` +
      `Work through the three structured drills below in a 60-minute focus session:`,
      { lineGap: 4 }
    );
    doc.moveDown(0.8);
    const drills = [
      `Drill A — Baseline Walkthrough: Pick one sub-topic from ${subjects} and write a 1-page summary from memory without consulting notes.`,
      `Drill B — Small Prototype: Build a minimal, testable example demonstrating ${spec.subjects?.[0] || spec.category} under normal and edge-case inputs.`,
      `Drill C — Failure Analysis: Introduce a deliberate defect or bottleneck, observe the failure mode, and record how you diagnosed and fixed it.`,
    ];
    drills.forEach((d) => {
      doc.fontSize(11).fillColor('#1F2937').text(`• ${d}`, { indent: 10, lineGap: 4 });
      doc.moveDown(0.5);
    });

    // Page 4: Review Checklist & Next Steps
    doc.addPage();
    doc.fontSize(16).fillColor('#111827').text('4. Review Checklist & Next Steps');
    doc.moveDown(0.6);
    doc.fontSize(11).fillColor('#1F2937').text(
      `Before moving to the next module in your Dream Wave roadmap, verify that you can complete each checkpoint:`,
      { lineGap: 4 }
    );
    doc.moveDown(0.6);
    const checks = [
      `I can explain the purpose and trade-offs of ${cleanTitle} in plain language.`,
      `I have completed at least one hands-on exercise covering ${spec.subjects?.[0] || spec.category}.`,
      `I can identify two common pitfalls and explain how to prevent them.`,
      `I have logged my takeaways and linked this book to an active learning goal.`,
    ];
    checks.forEach((c) => {
      doc.fontSize(11).fillColor('#1F2937').text(`[ ] ${c}`, { indent: 10, lineGap: 4 });
      doc.moveDown(0.4);
    });
    doc.moveDown(1);
    doc.fontSize(9.5).fillColor('#6B7280').text('License: CC-BY-4.0 — Original sample study guide generated by Dream Wave Demo Seeder.');

    doc.end();
  });
}

function buildLibraryBooks(institutionId) {
  const baseLicense = {
    type: 'open-educational-resource',
    licenseCode: 'CC-BY-4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    attribution: 'Original Open Educational Sample (Dream Wave Demo Seed)',
    verificationStatus: 'verified',
    verifiedAt: new Date(),
    externalOnly: false,
    allowDownload: false,
    allowPrint: false,
  };

  const specs = [
    {
      title: `${DEMO_PREFIX}Foundations of Data Structures & Algorithmic Thinking`,
      subtitle: 'Complexity, Trees, Graphs, and Problem Decomposition',
      author: 'Dream Wave Open Curriculum Collective',
      category: 'Data Structures',
      difficulty: 'intermediate',
      pages: 320,
      estimatedMinutes: 480,
      isbn: 'DEMO-OER-0001',
      subjects: ['Arrays & Hashing', 'Trees', 'Graphs', 'Dynamic Programming'],
      description: 'Metadata-only open educational guide covering core data structures, asymptotic analysis, and graph traversal patterns.',
      featured: true,
      aiPick: true,
    },
    {
      title: `${DEMO_PREFIX}Modern Web Architecture with React & Node`,
      subtitle: 'Component Patterns, REST APIs, and State Management',
      author: 'Dream Wave Open Curriculum Collective',
      category: 'Programming',
      difficulty: 'intermediate',
      pages: 280,
      estimatedMinutes: 420,
      isbn: 'DEMO-OER-0002',
      subjects: ['React', 'Node.js', 'Express', 'API Design'],
      description: 'Metadata-only reference outlining modular full-stack web architecture, authentication flows, and client performance.',
      featured: true,
      editorsPick: true,
    },
    {
      title: `${DEMO_PREFIX}Cloud-Native Distributed Systems Primer`,
      subtitle: 'Containers, Observability, Caching, and Fault Tolerance',
      author: 'Aurora Systems Faculty Group',
      category: 'Cloud Computing',
      difficulty: 'advanced',
      pages: 350,
      estimatedMinutes: 540,
      isbn: 'DEMO-OER-0003',
      subjects: ['Containers', 'Replication', 'Caching', 'SRE'],
      description: 'Metadata-only curriculum companion on service reliability, horizontal scaling, and observability signals.',
      featured: true,
    },
    {
      title: `${DEMO_PREFIX}Practical Database Modeling & Query Tuning`,
      subtitle: 'Document Schemas, Relational Normal Forms, and Indexing',
      author: 'Dream Wave Open Curriculum Collective',
      category: 'Databases',
      difficulty: 'intermediate',
      pages: 260,
      estimatedMinutes: 390,
      isbn: 'DEMO-OER-0004',
      subjects: ['MongoDB', 'PostgreSQL', 'Indexing', 'Transactions'],
      description: 'Metadata-only study reference comparing document and relational modeling, compound indexes, and query plans.',
      editorsPick: true,
    },
    {
      title: `${DEMO_PREFIX}Applied Machine Learning & Evaluation Workflows`,
      subtitle: 'Feature Pipelines, Validation Splits, and Error Analysis',
      author: 'Pacific Open AI Lab',
      category: 'Machine Learning',
      difficulty: 'intermediate',
      pages: 310,
      estimatedMinutes: 470,
      isbn: 'DEMO-OER-0005',
      subjects: ['Supervised Learning', 'Model Evaluation', 'Embeddings'],
      description: 'Metadata-only handbook focused on reproducible ML experiments, metrics selection, and deployment guardrails.',
      aiPick: true,
    },
    {
      title: `${DEMO_PREFIX}Operating Systems & Concurrency Essentials`,
      subtitle: 'Processes, Virtual Memory, Scheduling, and Locks',
      author: 'Meridian Computing Press (OER)',
      category: 'Operating Systems',
      difficulty: 'intermediate',
      pages: 340,
      estimatedMinutes: 510,
      isbn: 'DEMO-OER-0006',
      subjects: ['Processes', 'Threads', 'Memory Management', 'File Systems'],
      description: 'Metadata-only syllabus text summarizing OS abstractions, synchronization primitives, and I/O subsystems.',
    },
    {
      title: `${DEMO_PREFIX}Secure Application Engineering Handbook`,
      subtitle: 'Threat Modeling, OWASP Controls, and Session Hygiene',
      author: 'Meridian Cyber Range OER',
      category: 'Cyber Security',
      difficulty: 'beginner',
      pages: 215,
      estimatedMinutes: 320,
      isbn: 'DEMO-OER-0007',
      subjects: ['Authentication', 'CORS', 'Input Validation', 'Least Privilege'],
      description: 'Metadata-only security checklist and conceptual guide for defensive web and API engineering.',
    },
    {
      title: `${DEMO_PREFIX}Engineering Career Readiness & Technical Communication`,
      subtitle: 'Portfolios, Design Docs, and Behavioural Storytelling',
      author: 'Dream Wave Career Mentors (OER)',
      category: 'Self Improvement',
      difficulty: 'beginner',
      pages: 175,
      estimatedMinutes: 240,
      isbn: 'DEMO-OER-0008',
      subjects: ['Technical Writing', 'System Design Interviews', 'Portfolios'],
      description: 'Metadata-only guide to writing crisp RFCs, presenting capstone trade-offs, and structuring engineering resumes.',
    },
  ];

  return specs.map((item, idx) => ({
    ...item,
    authors: [item.author],
    publisher: 'Dream Wave Open Educational Catalog',
    publicationYear: 2025,
    language: 'en',
    categories: [item.category],
    tags: [DEMO_TAG_TOKEN, item.category.toLowerCase().replace(/\s+/g, '-'), 'oer'],
    pdfUrl: `demo/${item.isbn.toLowerCase()}.pdf`,
    pages: 4,
    tableOfContents: [
      { title: '1. Overview & Learning Objectives', page: 1 },
      { title: '2. Core Concepts & Mental Models', page: 2 },
      { title: '3. Guided Patterns & Worked Practice', page: 3 },
      { title: '4. Review Checklist & Next Steps', page: 4 },
    ],
    license: {
      ...baseLicense,
      sourceUrl: '',
    },
    ownerType: idx < 4 ? 'platform' : 'institution',
    institutionId: idx < 4 ? undefined : institutionId,
    resourceType: 'reference',
    processingStatus: 'ready',
    status: 'active',
  }));
}

function buildGoals(studentId, books) {
  return [
    {
      userId: studentId,
      title: `${DEMO_PREFIX}Become a Full-Stack Cloud Engineer`,
      description: 'Master production React, Node.js/Express APIs, MongoDB indexing, and containerized cloud deployments.',
      category: 'Career',
      priority: 'High',
      estimatedDuration: '12 weeks',
      weeklyStudyHours: 12,
      difficulty: 'Intermediate',
      status: 'active',
      progress: 45,
      completed: false,
      deadline: daysFromNow(60),
      milestones: [
        { title: 'Build authenticated REST API with JWT refresh', status: 'completed', progress: 100, targetDate: daysFromNow(-7), completedAt: daysFromNow(-8) },
        { title: 'Ship responsive dashboard & search workflows', status: 'in-progress', progress: 60, targetDate: daysFromNow(14) },
        { title: 'Containerize and deploy with health checks & CI', status: 'not-started', progress: 0, targetDate: daysFromNow(45) },
      ],
      resources: {
        books: books.slice(1, 4).map((b) => ({
          title: b.title,
          url: `/library/books/${b._id}`,
          bookId: b._id,
          source: 'Dream Wave Library',
          reason: 'Core architecture & database reference',
        })),
      },
    },
    {
      userId: studentId,
      title: `${DEMO_PREFIX}Master Data Structures & Algorithmic Problem Solving`,
      description: 'Build fluency across trees, graphs, heaps, and dynamic programming for technical interviews.',
      category: 'Technical Skill',
      priority: 'High',
      estimatedDuration: '8 weeks',
      weeklyStudyHours: 8,
      difficulty: 'Intermediate',
      status: 'active',
      progress: 60,
      completed: false,
      deadline: daysFromNow(35),
      milestones: [
        { title: 'Arrays, hashing, sliding window, and two pointers', status: 'completed', progress: 100, targetDate: daysFromNow(-14), completedAt: daysFromNow(-15) },
        { title: 'Trees, tries, and graph shortest-path patterns', status: 'in-progress', progress: 70, targetDate: daysFromNow(10) },
        { title: 'Dynamic programming & timed mock assessments', status: 'not-started', progress: 0, targetDate: daysFromNow(30) },
      ],
      resources: {
        books: [
          {
            title: books[0].title,
            url: `/library/books/${books[0]._id}`,
            bookId: books[0]._id,
            source: 'Dream Wave Library',
            reason: 'Primary algorithms & complexity reference',
          },
        ],
      },
    },
    {
      userId: studentId,
      title: `${DEMO_PREFIX}Publish Capstone System Design Portfolio`,
      description: 'Document architecture trade-offs, benchmarks, and live demos for two end-to-end engineering projects.',
      category: 'Project',
      priority: 'Medium',
      estimatedDuration: '6 weeks',
      weeklyStudyHours: 6,
      difficulty: 'Intermediate',
      status: 'active',
      progress: 25,
      completed: false,
      deadline: daysFromNow(42),
      milestones: [
        { title: 'Write architecture RFC and data model diagrams', status: 'completed', progress: 100, targetDate: daysFromNow(-3), completedAt: daysFromNow(-4) },
        { title: 'Record 3-minute walkthrough & latency benchmarks', status: 'in-progress', progress: 25, targetDate: daysFromNow(18) },
      ],
    },
  ];
}

function buildRoadmap(studentId, primaryGoal, books) {
  return {
    userId: studentId,
    goalId: primaryGoal._id,
    status: 'active',
    version: 1,
    architecture: {
      schemaVersion: 'learning-roadmap-v1',
      source: 'manual',
      generatedAt: new Date(),
      estimatedCompletion: daysFromNow(60),
    },
    data: {
      seedTag: SEED_TAG,
      title: `${DEMO_PREFIX}Full-Stack Cloud Engineering Roadmap`,
      currentStage: 'Stage 2: Backend APIs & Data Modeling',
      overview: 'Structured 4-stage progression from frontend architecture and secure APIs to cloud deployment and interview readiness.',
      nextSteps: [
        'Complete compound index tuning lab on MongoDB collections',
        'Implement rate-limited background job & webhook handlers',
        'Add integration test coverage for auth & search endpoints',
      ],
      skills: ['React', 'Node.js', 'Express', 'MongoDB', 'Docker', 'CI/CD', 'System Design'],
      timeline: '12 Weeks',
    },
    learningStages: [
      {
        title: 'Stage 1: Modern Frontend & State Architecture',
        description: 'Accessible component systems, routing, and resilient API data hooks.',
        order: 1,
        status: 'completed',
        progress: 100,
        skills: ['React', 'Tailwind CSS', 'Accessibility'],
        targetDate: daysFromNow(-10),
        libraryBookIds: [books[1]._id],
      },
      {
        title: 'Stage 2: Backend APIs & Data Modeling',
        description: 'Express REST design, JWT session rotation, validation, and MongoDB indexing.',
        order: 2,
        status: 'in-progress',
        progress: 65,
        skills: ['Node.js', 'Express', 'MongoDB', 'Security'],
        targetDate: daysFromNow(14),
        libraryBookIds: [books[3]._id, books[6]._id],
      },
      {
        title: 'Stage 3: Cloud Deployment & Observability',
        description: 'Docker multi-stage builds, health probes, structured logging, and zero-downtime deploys.',
        order: 3,
        status: 'available',
        progress: 15,
        skills: ['Docker', 'CI/CD', 'Observability'],
        targetDate: daysFromNow(38),
        libraryBookIds: [books[2]._id],
      },
      {
        title: 'Stage 4: Capstone Polish & Technical Interviews',
        description: 'Load testing, architecture documentation, and mock system design interviews.',
        order: 4,
        status: 'available',
        progress: 0,
        skills: ['System Design', 'Technical Writing'],
        targetDate: daysFromNow(58),
        libraryBookIds: [books[7]._id],
      },
    ],
    weeklyPlans: [
      { week: 1, focus: 'Component composition & theme tokens', outcomes: ['Reusable UI states'], studyHours: 12, completed: true },
      { week: 2, focus: 'REST controllers, validation & auth guards', outcomes: ['JWT refresh flow'], studyHours: 12, completed: true },
      { week: 3, focus: 'Database indexing & search aggregation', outcomes: ['Sub-50ms query plans'], studyHours: 12, completed: false },
      { week: 4, focus: 'Containerization & automated smoke tests', outcomes: ['CI pipeline green'], studyHours: 12, completed: false },
    ],
    monthlyPlans: [
      { month: 1, focus: 'Core Full-Stack Application Layer', outcomes: ['End-to-end CRUD + Auth'], completed: false },
      { month: 2, focus: 'Cloud Reliability & Capstone Launch', outcomes: ['Public deployment + benchmarks'], completed: false },
    ],
    practiceProjects: [
      {
        title: 'Multi-Portal Learning & Hiring Workspace',
        description: 'Role-scoped web platform with AI study tools, search, and opportunity tracking.',
        status: 'in-progress',
      },
    ],
    progress: {
      percent: 45,
      completedSteps: 5,
      totalSteps: 12,
      lastUpdatedAt: new Date(),
    },
  };
}

function buildTasks(studentId, goals, roadmapId) {
  const [careerGoal, dsaGoal, projectGoal] = goals;
  const specs = [
    { goalId: careerGoal._id, roadmapId, title: `${DEMO_PREFIX}Design JWT access & refresh session middleware`, type: 'practice', priority: 'High', category: 'Backend', status: 'completed', completed: true, progress: 100, estimatedMinutes: 60, dueDate: daysFromNow(-5) },
    { goalId: careerGoal._id, roadmapId, title: `${DEMO_PREFIX}Build responsive dashboard state & error boundaries`, type: 'practice', priority: 'High', category: 'Frontend', status: 'completed', completed: true, progress: 100, estimatedMinutes: 50, dueDate: daysFromNow(-3) },
    { goalId: dsaGoal._id, title: `${DEMO_PREFIX}Solve 5 binary tree & LCA traversal problems`, type: 'practice', priority: 'High', category: 'Algorithms', status: 'completed', completed: true, progress: 100, estimatedMinutes: 75, dueDate: daysFromNow(-2) },
    { goalId: projectGoal._id, title: `${DEMO_PREFIX}Draft capstone system architecture & ER diagram`, type: 'learn', priority: 'Medium', category: 'System Design', status: 'completed', completed: true, progress: 100, estimatedMinutes: 45, dueDate: daysFromNow(-1) },
    { goalId: careerGoal._id, roadmapId, title: `${DEMO_PREFIX}Add compound MongoDB indexes and verify explain plans`, type: 'practice', priority: 'High', category: 'Databases', status: 'in-progress', completed: false, progress: 60, estimatedMinutes: 45, dueDate: daysFromNow(0) },
    { goalId: dsaGoal._id, title: `${DEMO_PREFIX}Practice Dijkstra & topological sort graph problems`, type: 'practice', priority: 'High', category: 'Algorithms', status: 'in-progress', completed: false, progress: 40, estimatedMinutes: 60, dueDate: daysFromNow(0) },
    { goalId: careerGoal._id, roadmapId, title: `${DEMO_PREFIX}Write integration tests for community & search endpoints`, type: 'practice', priority: 'Medium', category: 'Testing', status: 'todo', completed: false, progress: 0, estimatedMinutes: 50, dueDate: daysFromNow(1) },
    { goalId: careerGoal._id, roadmapId, title: `${DEMO_PREFIX}Review OWASP API security & CORS origin rules`, type: 'revise', priority: 'Medium', category: 'Security', status: 'todo', completed: false, progress: 0, estimatedMinutes: 35, dueDate: daysFromNow(2) },
    { goalId: dsaGoal._id, title: `${DEMO_PREFIX}Complete timed 45-minute dynamic programming quiz`, type: 'quiz', priority: 'High', category: 'Algorithms', status: 'todo', completed: false, progress: 0, estimatedMinutes: 45, dueDate: daysFromNow(3) },
    { goalId: projectGoal._id, title: `${DEMO_PREFIX}Benchmark API p95 latency and document caching strategy`, type: 'practice', priority: 'Medium', category: 'Performance', status: 'todo', completed: false, progress: 0, estimatedMinutes: 60, dueDate: daysFromNow(4) },
    { goalId: careerGoal._id, roadmapId, title: `${DEMO_PREFIX}Create multi-stage Dockerfile and healthcheck script`, type: 'learn', priority: 'Medium', category: 'Cloud', status: 'todo', completed: false, progress: 0, estimatedMinutes: 55, dueDate: daysFromNow(6) },
    { goalId: projectGoal._id, title: `${DEMO_PREFIX}Record 3-minute capstone demo walkthrough video`, type: 'practice', priority: 'Low', category: 'Portfolio', status: 'todo', completed: false, progress: 0, estimatedMinutes: 40, dueDate: daysFromNow(8) },
  ];

  return specs.map((item, idx) => ({
    userId: studentId,
    source: item.roadmapId ? 'roadmap' : 'manual',
    day: idx + 1,
    description: `Focused learning task #${idx + 1} for ${DEMO_ACCOUNTS.student.name}.`,
    estimatedTime: `${item.estimatedMinutes} min`,
    tags: [DEMO_TAG_TOKEN, item.category.toLowerCase().replace(/\s+/g, '-')],
    completedAt: item.completed ? item.dueDate : undefined,
    ...item,
  }));
}

function buildResume(studentUser, institution) {
  return {
    userId: studentUser._id,
    title: `${DEMO_PREFIX}Full-Stack & Cloud Engineering Resume`,
    template: 'modern',
    status: 'active',
    isDefault: true,
    personal: {
      fullName: 'Aarav Sharma',
      headline: 'Final-Year Computer Science Student · Full-Stack & Cloud Systems',
      email: studentUser.email,
      phone: '+91 98765 43210',
      location: 'Bengaluru, India',
      summary: 'Final-year B.Tech CSE student experienced in building accessible React applications, resilient Node.js/Express APIs, and indexed MongoDB data layers.',
      portfolio: 'https://aarav-demo.example.dev',
      github: 'https://github.com/example-aarav-demo',
      linkedin: 'https://linkedin.com/in/example-aarav-demo',
    },
    education: [
      {
        institution: institution.name,
        degree: 'B.Tech',
        field: 'Computer Science & Engineering',
        startDate: '2023',
        endDate: '2027',
        cgpa: '8.9 / 10',
        description: 'Coursework: Data Structures, Operating Systems, Distributed Cloud Systems, Database Internals.',
      },
    ],
    skills: [
      { name: 'JavaScript (ES2023)', category: 'Languages', level: 88 },
      { name: 'React & Tailwind CSS', category: 'Frontend', level: 85 },
      { name: 'Node.js & Express', category: 'Backend', level: 84 },
      { name: 'MongoDB & SQL', category: 'Databases', level: 80 },
      { name: 'Docker & GitHub Actions', category: 'Cloud & DevOps', level: 74 },
    ],
    projects: [
      {
        title: 'CloudPulse — Service Health & Incident Timeline',
        description: 'Built a real-time service health dashboard with WebSocket alerts, structured incident logs, and role-based access control.',
        technologies: ['React', 'Node.js', 'MongoDB', 'Docker'],
        githubUrl: 'https://github.com/example-aarav-demo/cloudpulse',
        demoUrl: 'https://cloudpulse-demo.example.dev',
      },
      {
        title: 'StudyGraph — Adaptive Revision Planner',
        description: 'Created a spaced-repetition planner linking syllabus milestones, practice quizzes, and focus timer sessions.',
        technologies: ['React', 'Express', 'REST API'],
        githubUrl: 'https://github.com/example-aarav-demo/studygraph',
      },
    ],
    internships: [
      {
        title: 'Software Engineering Summer Trainee',
        organization: 'Aurora Campus Incubation Lab',
        location: 'Bengaluru',
        startDate: 'May 2025',
        endDate: 'Jul 2025',
        current: false,
        description: 'Migrated campus event portal APIs and reduced median query latency by 38% using compound indexes.',
        highlights: ['Added automated endpoint tests', 'Improved Lighthouse accessibility score to 96'],
      },
    ],
    certifications: [
      {
        title: 'Cloud Native Foundations Associate',
        issuer: 'Linux & Cloud Open Academy',
        issuedAt: '2025',
        credentialId: 'DEMO-CNFA-2025',
      },
    ],
    languages: [
      { name: 'English', proficiency: 'Professional' },
      { name: 'Hindi', proficiency: 'Native' },
    ],
    atsSnapshot: {
      strength: 86,
      formattingScore: 92,
      keywordMatch: 84,
      missingSections: [],
      missingSkills: ['Kubernetes'],
      suggestions: ['Quantify throughput metrics on StudyGraph project'],
      analyzedAt: new Date(),
      engine: 'rules-v1',
    },
  };
}

async function cleanDemoData() {
  const demoEmails = Object.values(DEMO_ACCOUNTS).map((a) => a.email);
  const demoInstSlugs = [
    'demo-aurora-institute-of-technology',
    'demo-meridian-school-of-engineering',
    'demo-pacific-sciences-university',
  ];
  const demoCompSlugs = [
    'demo-nimbus-cloud-systems',
    'demo-quantalytics-ai',
    'demo-veridian-robotics',
  ];
  const prefixRegex = /^\[Demo\] /;

  const [demoUsers, demoInstitutions, demoCompanies] = await Promise.all([
    User.find({ $or: [{ email: { $in: demoEmails } }, { name: prefixRegex }, { seedTag: SEED_TAG }] }).select('_id').lean(),
    Institution.find({ $or: [{ slug: { $in: demoInstSlugs } }, { name: prefixRegex }, { seedTag: SEED_TAG }] }).select('_id').lean(),
    CompanyProfile.find({ $or: [{ slug: { $in: demoCompSlugs } }, { name: prefixRegex }, { seedTag: SEED_TAG }] }).select('_id').lean(),
  ]);

  const userIds = demoUsers.map((u) => u._id);
  const instIds = demoInstitutions.map((i) => i._id);
  const compIds = demoCompanies.map((c) => c._id);

  const results = {};
  results.applications = (await Application.deleteMany({
    $or: [
      { notes: prefixRegex },
      ...(userIds.length ? [{ studentId: { $in: userIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  if (userIds.length) {
    results.notifications = (await Notification.deleteMany({ userId: { $in: userIds } })).deletedCount;
  } else {
    results.notifications = 0;
  }

  results.resumes = (await Resume.deleteMany({
    $or: [
      { title: prefixRegex },
      ...(userIds.length ? [{ userId: { $in: userIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  results.tasks = (await Task.deleteMany({
    $or: [
      { title: prefixRegex },
      { tags: DEMO_TAG_TOKEN },
      ...(userIds.length ? [{ userId: { $in: userIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  results.roadmaps = (await Roadmap.deleteMany({
    $or: [
      { 'data.seedTag': SEED_TAG },
      { 'data.title': prefixRegex },
      ...(userIds.length ? [{ userId: { $in: userIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  results.goals = (await Goal.deleteMany({
    $or: [
      { title: prefixRegex },
      ...(userIds.length ? [{ userId: { $in: userIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  results.jobs = (await Job.deleteMany({
    $or: [
      { title: prefixRegex },
      ...(compIds.length ? [{ companyId: { $in: compIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  results.internships = (await Internship.deleteMany({
    $or: [
      { title: prefixRegex },
      ...(compIds.length ? [{ companyId: { $in: compIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  results.books = (await LibraryBook.deleteMany({
    $or: [
      { title: prefixRegex },
      { tags: DEMO_TAG_TOKEN },
      { seedTag: SEED_TAG },
      { pdfUrl: /oer-catalog\.example\.org/i },
    ],
  })).deletedCount;

  // Remove generated local demo PDFs
  const demoPdfDir = path.join(getLibraryStorageRoot(), 'demo');
  if (fs.existsSync(demoPdfDir)) {
    for (const file of fs.readdirSync(demoPdfDir)) {
      if (/^demo-oer-\d+\.pdf$/i.test(file)) {
        try { fs.unlinkSync(path.join(demoPdfDir, file)); } catch {}
      }
    }
    try {
      if (fs.readdirSync(demoPdfDir).length === 0) fs.rmdirSync(demoPdfDir);
    } catch {}
  }

  results.institutions = (await Institution.deleteMany({
    $or: [
      { slug: { $in: demoInstSlugs } },
      { name: prefixRegex },
      ...(instIds.length ? [{ _id: { $in: instIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  results.companies = (await CompanyProfile.deleteMany({
    $or: [
      { slug: { $in: demoCompSlugs } },
      { name: prefixRegex },
      ...(compIds.length ? [{ _id: { $in: compIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  results.users = (await User.deleteMany({
    $or: [
      { email: { $in: demoEmails } },
      { name: prefixRegex },
      ...(userIds.length ? [{ _id: { $in: userIds } }] : []),
      { seedTag: SEED_TAG },
    ],
  })).deletedCount;

  return results;
}

async function seedDemoData() {
  // 1. Users (1 student, 1 institution admin, 1 company account)
  const institutionAdmin = await upsertDemoUser(DEMO_ACCOUNTS.institutionAdmin);
  const companyAdmin = await upsertDemoUser(DEMO_ACCOUNTS.companyAdmin);
  const studentUser = await upsertDemoUser(DEMO_ACCOUNTS.student);

  // 2. 3 Institutions with public profiles and slugs
  const institutions = [];
  for (const spec of buildInstitutions(institutionAdmin._id)) {
    const inst = await upsertByFilter(Institution, { slug: spec.slug }, spec);
    institutions.push(inst);
  }

  // Link demo student to primary demo institution
  if (String(studentUser.institutionId || '') !== String(institutions[0]._id)) {
    studentUser.institutionId = institutions[0]._id;
    await studentUser.save();
  }

  // 3. 3 Companies with public profiles and slugs
  const companies = [];
  for (const spec of buildCompanies(companyAdmin._id)) {
    const comp = await upsertByFilter(CompanyProfile, { slug: spec.slug }, spec);
    companies.push(comp);
  }

  // 4. 6 Jobs across the 3 companies
  const jobs = [];
  for (const spec of buildJobs(companies)) {
    const job = await upsertByFilter(Job, { companyId: spec.companyId, title: spec.title }, spec);
    jobs.push(job);
  }

  // 5. 4 Internships across the 3 companies
  const internships = [];
  for (const spec of buildInternships(companies)) {
    const internship = await upsertByFilter(Internship, { companyId: spec.companyId, title: spec.title }, spec);
    internships.push(internship);
  }

  // 6. 8 Library books with original 4-page local sample PDFs
  const storageRoot = getLibraryStorageRoot();
  const books = [];
  for (const spec of buildLibraryBooks(institutions[0]._id)) {
    const generated = await generateSampleBookPdf(spec, storageRoot);
    spec.pdfUrl = generated.relPath;
    spec.pages = generated.pages;
    const book = await upsertByFilter(LibraryBook, { isbn: spec.isbn }, spec);
    books.push(book);
  }

  // 7. 3 Goals for the demo student
  const goals = [];
  for (const spec of buildGoals(studentUser._id, books)) {
    const goal = await upsertByFilter(Goal, { userId: studentUser._id, title: spec.title }, spec);
    goals.push(goal);
  }

  // 8. 1 Roadmap linked to primary goal
  const roadmapSpec = buildRoadmap(studentUser._id, goals[0], books);
  const roadmap = await upsertByFilter(
    Roadmap,
    { userId: studentUser._id, goalId: goals[0]._id },
    roadmapSpec
  );

  // 9. 12 Tasks for the demo student
  const tasks = [];
  for (const spec of buildTasks(studentUser._id, goals, roadmap._id)) {
    const task = await upsertByFilter(Task, { userId: studentUser._id, title: spec.title }, spec);
    tasks.push(task);
  }

  // Sync studentUser.goals & studentUser.tasks references idempotently
  studentUser.goals = goals.map((g) => g._id);
  studentUser.tasks = tasks.map((t) => t._id);
  await studentUser.save();

  // 10. 1 Resume for the demo student
  const resumeSpec = buildResume(studentUser, institutions[0]);
  const resume = await upsertByFilter(
    Resume,
    { userId: studentUser._id, title: resumeSpec.title },
    resumeSpec
  );

  // 11. 2 Applications (1 job + 1 internship)
  const applicationSpecs = [
    {
      studentId: studentUser._id,
      targetType: 'job',
      targetId: jobs[0]._id,
      companyId: jobs[0].companyId,
      resumeId: resume._id,
      status: 'shortlisted',
      coverLetter: 'Excited to apply my full-stack React/Node and MongoDB experience to Nimbus Cloud Systems.',
      notes: `${DEMO_PREFIX}Seeded job application (seedTag:${SEED_TAG})`,
      statusHistory: [
        { status: 'pending', changedAt: daysFromNow(-4), note: 'Submitted via demo seed' },
        { status: 'shortlisted', changedAt: daysFromNow(-1), note: 'Shortlisted for technical pairing' },
      ],
    },
    {
      studentId: studentUser._id,
      targetType: 'internship',
      targetId: internships[2]._id,
      companyId: internships[2].companyId,
      resumeId: resume._id,
      status: 'reviewing',
      coverLetter: 'Interested in building reproducible evaluation scorecards with Quantalytics AI.',
      notes: `${DEMO_PREFIX}Seeded internship application (seedTag:${SEED_TAG})`,
      statusHistory: [
        { status: 'pending', changedAt: daysFromNow(-3), note: 'Submitted via demo seed' },
        { status: 'reviewing', changedAt: daysFromNow(-1), note: 'Under mentor review' },
      ],
    },
  ];

  const applications = [];
  for (const spec of applicationSpecs) {
    const app = await upsertByFilter(
      Application,
      { studentId: spec.studentId, targetType: spec.targetType, targetId: spec.targetId },
      spec
    );
    applications.push(app);
  }

  return {
    users: 3,
    institutions: institutions.length,
    companies: companies.length,
    jobs: jobs.length,
    internships: internships.length,
    books: books.length,
    goals: goals.length,
    roadmaps: 1,
    tasks: tasks.length,
    resumes: 1,
    applications: applications.length,
  };
}

async function run() {
  const { clean, dbName } = parseArgs(process.argv.slice(2));
  const uri = process.env.MONGODB_URL || process.env.MONGODB_URI;

  if (!uri) {
    console.error('[seed-demo] ERROR: MONGODB_URL is not set in environment or server/.env.');
    process.exit(1);
  }

  const connectOptions = {};
  if (dbName) {
    connectOptions.dbName = dbName;
  }

  await mongoose.connect(uri, connectOptions);
  const activeDbName = mongoose.connection.name || '(default)';
  console.log(`[seed-demo] Connected to database: ${activeDbName}`);

  try {
    if (clean) {
      const removed = await cleanDemoData();
      console.log('[seed-demo] Cleaned demo records:', removed);
      return;
    }

    const summary = await seedDemoData();
    console.log('[seed-demo] Seed complete (idempotent):', summary);
    console.log('\n=== Demo Portal Credentials ===');
    console.log(`Student Portal     -> email: ${DEMO_ACCOUNTS.student.email} | password: ${DEMO_ACCOUNTS.student.password}`);
    console.log(`Institution Portal -> email: ${DEMO_ACCOUNTS.institutionAdmin.email} | password: ${DEMO_ACCOUNTS.institutionAdmin.password}`);
    console.log(`Company Portal     -> email: ${DEMO_ACCOUNTS.companyAdmin.email} | password: ${DEMO_ACCOUNTS.companyAdmin.password}`);
    console.log('===============================\n');
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  run().catch(async (err) => {
    console.error('[seed-demo] Fatal error:', err?.message || 'Unknown error');
    try {
      await mongoose.disconnect();
    } catch {
      // ignore disconnect error
    }
    process.exit(1);
  });
}

module.exports = { seedDemoData, cleanDemoData, DEMO_ACCOUNTS };
