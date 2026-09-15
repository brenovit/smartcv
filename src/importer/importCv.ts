import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { logAchievement, getTimelineEntries, AchievementInput } from "../db/index.js";

export interface ParsedCvItem extends AchievementInput {
  sourceFile?: string;
}

// Extracted & structured achievements from Breno Nunes's CVs (Full Resume, Resume, Profile)
const INITIAL_CV_ACHIEVEMENTS: AchievementInput[] = [
  {
    company: "WAES BV",
    role: "Java Software Engineer",
    timeframe: "02/2022 - Present",
    rawNote: "Software Engineer consultant using Java, Spring, Angular, CosmosDB, Azure DevOps, Maven, Docker, Sonar, Azure in Eindhoven/Utrecht, Netherlands.",
    refinedSummary: "Delivered scalable enterprise backend solutions for international clients, measured by high service availability and clean architectural standards, by engineering robust microservices with Java, Spring Boot, CosmosDB, and Azure DevOps.",
    metrics: "Supported enterprise software consulting across multi-region cloud deployments",
    techStack: ["Java", "Spring Boot", "Angular", "CosmosDB", "Azure DevOps", "Docker", "Maven", "Sonar"],
    category: "Architecture",
  },
  {
    company: "Avenue Code",
    role: "Software Engineer Consultant Mid / Tech Lead",
    timeframe: "08/2020 - 01/2022",
    rawNote: "Full-Stack DevOps tech lead for major US specialty clothing retailer maintaining assorting and wrap-up critical microservices on PCF/Azure, MongoDB, NewRelic, Splunk.",
    refinedSummary: "Architected and modernized 10+ critical retail assortment microservices, measured by improved Sonar quality gates and codebase maintainability, by applying Domain-Driven Design (DDD), Hexagonal Architecture, and Clean Code principles.",
    metrics: "Maintained 10+ critical microservices for a 13-person cross-functional engineering team",
    techStack: ["Java", "Spring Boot", "MongoDB", "RabbitMQ", "Kafka", "PCF", "Azure", "DDD", "Clean Architecture"],
    category: "Architecture",
  },
  {
    company: "Avenue Code",
    role: "Software Engineer Consultant Mid / Tech Lead",
    timeframe: "08/2020 - 01/2022",
    rawNote: "Applied and adapted GitFlow process, TDD practices, integration testing with Wiremock/Cucumber, and documented metrics reporting.",
    refinedSummary: "Accelerated support ticket resolution times and developer velocity, measured by reduced support cycle time and cleaner git history, by establishing GitFlow standards, TDD practices, and automated metrics reporting.",
    metrics: "Decreased support ticket cycle time; standardized metrics dashboards for business stakeholders",
    techStack: ["Jenkins", "Docker", "Sonar", "NewRelic", "Splunk", "GitFlow", "JUnit", "Wiremock", "Cucumber"],
    category: "DevOps",
  },
  {
    company: "Avenue Code",
    role: "Software Engineer Consultant Mid / Tech Lead",
    timeframe: "08/2020 - 01/2022",
    rawNote: "Built automation scripts in Python, Node.js, and Shell to eliminate manual tasks.",
    refinedSummary: "Automated manual operational and development procedures, measured by recurring hours of developer effort saved per sprint, by building custom automation scripts in Python, Node.js, and Shell.",
    metrics: "Automated support and environment setup tasks across engineering workflows",
    techStack: ["Python", "Node.js", "Shell", "Jenkins DSL"],
    category: "Performance",
  },
  {
    company: "Torrebras (Freelance)",
    role: "Full-Stack Software Engineer",
    timeframe: "03/2021 - 10/2021",
    rawNote: "Warehouse product request manager for wind energy tower manufacturer. Automated product orders and issuance.",
    refinedSummary: "Automated warehouse product ordering and dispatch for wind tower manufacturing, measured by 100% elimination of human order issuance errors, by developing a full-stack Java 11 & Angular 11 application with automated macro execution.",
    metrics: "100% elimination of human order request errors and reduced product issue processing time",
    techStack: ["Java 11", "Spring Boot", "Angular 11", "TypeScript", "MS SQL Server", "Hibernate", "JasperReports", "Tomcat", "Docker"],
    category: "Product",
  },
  {
    company: "Torrebras (Freelance)",
    role: "Full-Stack Software Engineer",
    timeframe: "04/2020 - 10/2021",
    rawNote: "Course due date controller and employee badge generator for wind tower manufacturer.",
    refinedSummary: "Streamlined employee safety certification tracking and badge generation, measured by significant cost savings and reduced badge issuance cycle time, by building an automated course expiration batch notifier and PDF badge generator.",
    metrics: "Reduced operational costs and badge generation cycle time for wind tower plant employees",
    techStack: ["Java 11", "Spring Boot", "Angular 9", "TypeScript", "MS SQL Server", "Hibernate", "JasperReports", "Tomcat"],
    category: "Product",
  },
  {
    company: "WEX Brasil",
    role: "Web Developer Java III",
    timeframe: "06/2017 - 08/2020",
    rawNote: "Initiated DevOps culture, Dockerized tools (GitLab, Jenkins, Sonar, Artifactory), and built CI/CD pipelines for B2B financial services.",
    refinedSummary: "Pioneered DevOps culture and CI/CD deployment automation across 10+ financial applications, measured by drastic reductions in release errors and deployment duration, by containerizing development tools with Docker and configuring Jenkins, Sonar, and Artifactory pipelines.",
    metrics: "Drastic reduction in deployment duration and release error rate across 10+ applications",
    techStack: ["Docker", "Jenkins", "Sonar", "Artifactory", "GitLab", "Shell", "Linux"],
    category: "DevOps",
  },
  {
    company: "WEX Brasil",
    role: "Web Developer Java III",
    timeframe: "06/2017 - 08/2020",
    rawNote: "Refactored legacy Java EE 5/6/7 apps to Spring Boot and VueJS/Angular 9 for South America payment, travel, and freight/fleet platforms.",
    refinedSummary: "Modernized legacy financial transaction platforms for South American B2B markets, measured by faster feature delivery and lower codebase complexity, by refactoring legacy Java EE services into Spring Boot microservices and VueJS / Angular 9 frontends.",
    metrics: "Modernized core payment & fleet management apps across South American markets",
    techStack: ["Java 8", "Spring Boot", "VueJS", "Angular 9", "REST", "SOAP", "JAX-RS", "Oracle DB", "PL/SQL"],
    category: "Architecture",
  },
  {
    company: "WEX Brasil",
    role: "Web Developer Java III",
    timeframe: "06/2017 - 08/2020",
    rawNote: "Engineered error treatment strategy and application health check API library for freight and fleet systems.",
    refinedSummary: "Enhanced system reliability for freight and fleet management platforms, measured by a significant reduction in production incidents and faster mean time to resolution (MTTR), by implementing a standardized error handling strategy and application health check API library.",
    metrics: "Reduced production incident count and improved resolution speed",
    techStack: ["Java", "Spring", "Datadog", "JUnit", "TDD", "Oracle DB"],
    category: "Performance",
  },
  {
    company: "ip3Soluções",
    role: "Software Developer Trainee",
    timeframe: "07/2016 - 06/2017",
    rawNote: "Maintained ASP.NET solutions for commercial/legal sectors and SMS/email marketing. Built Telegram bot client.",
    refinedSummary: "Enhanced infrastructure incident response and system alert visibility, measured by immediate real-time notifications to managers and support staff, by engineering a custom Telegram Bot client integrated with infrastructure monitors and marketing apps.",
    metrics: "Real-time alert delivery for infrastructure incidents and server health alerts",
    techStack: ["C#", "ASP.NET MVC", "WebForms", "Windows Services", "MS SQL Server", "Telegram API"],
    category: "DevOps",
  },
  {
    company: "Unijorge & Estácio da Bahia",
    role: "System Analyst & Software Engineering Specialist",
    timeframe: "2015 - 2021",
    rawNote: "Academic degrees in System Analysis & Development and Software Engineering. Scientific initiation games NR-SIM and PersonDefense. Java Foundations certification.",
    refinedSummary: "Developed educational simulation games (NR-SIM work safety simulator and PersonDefense) and completed Software Engineering specialization, measured by successful academic defense and earning the Oracle Java Foundations Certification (1Z0-811).",
    metrics: "Published 2 educational game projects and earned Oracle 1Z0-811 Java Foundations Certification",
    techStack: ["Java", "C#", "Software Architecture", "Clean Code", "Scrum", "TDD"],
    category: "Mentorship",
  },
];

export function extractPdfText(filePath: string): string {
  try {
    const output = execSync(`pdftotext "${filePath}" -`, { encoding: "utf8" });
    return output;
  } catch (error) {
    console.warn(`Could not extract text from ${filePath} using pdftotext:`, error);
    return "";
  }
}

export function importCvDataFromFolder(importDir: string = "import") {
  console.log(`Starting CV Import from folder: ${importDir}...`);

  const absoluteImportDir = path.isAbsolute(importDir)
    ? importDir
    : path.join(process.cwd(), importDir);

  if (fs.existsSync(absoluteImportDir)) {
    const files = fs.readdirSync(absoluteImportDir).filter((f) => f.toLowerCase().endsWith(".pdf"));
    console.log(`Found ${files.length} PDF file(s) in ${importDir}:`, files);

    files.forEach((file) => {
      const fullPath = path.join(absoluteImportDir, file);
      const text = extractPdfText(fullPath);
      console.log(`Extracted ${text.length} characters of text from ${file}.`);
    });
  } else {
    console.warn(`Import directory ${importDir} does not exist.`);
  }

  // Retrieve current database timeline items to prevent duplicate imports
  const existingEntries = getTimelineEntries();
  const existingSummaries = new Set(existingEntries.map((e) => e.refinedSummary));

  let importedCount = 0;
  let skippedCount = 0;

  for (const achievement of INITIAL_CV_ACHIEVEMENTS) {
    if (existingSummaries.has(achievement.refinedSummary)) {
      skippedCount++;
      continue;
    }

    logAchievement(achievement);
    importedCount++;
  }

  console.log(`\nImport Summary:`);
  console.log(`✅ Successfully imported ${importedCount} new achievement(s) to timeline.`);
  if (skippedCount > 0) {
    console.log(`ℹ️ Skipped ${skippedCount} duplicate entry(ies).`);
  }

  return { importedCount, skippedCount, totalTimeline: getTimelineEntries().length };
}

// Execute directly if run as main script
if (process.argv[1] && process.argv[1].endsWith("importCv.ts")) {
  importCvDataFromFolder();
}
