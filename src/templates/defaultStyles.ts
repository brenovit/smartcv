export const DEFAULT_STYLES = `/* Modern Clean Printable CV Stylesheet */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

:root {
  --primary: #1e293b;
  --accent: #2563eb;
  --text-main: #0f172a;
  --text-muted: #475569;
  --border-light: #e2e8f0;
  --bg-subtle: #f8fafc;
}

* {
  box-sizing: border-box;
}

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color: var(--text-main);
  background: #ffffff;
  line-height: 1.55;
  font-size: 13.5px;
  margin: 0;
  padding: 40px 48px;
}

/* Header & Main Name */
h1:first-of-type {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--primary);
  margin: 0 0 6px 0;
  border-bottom: 2px solid var(--accent);
  padding-bottom: 8px;
}

/* Contact Details Header Bar */
.cv-contact-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  margin: 10px 0 16px 0;
  font-size: 12.5px;
  color: var(--text-muted);
}

.cv-contact-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-muted);
}

.cv-contact-item a {
  color: inherit;
  text-decoration: none;
  transition: color 0.15s ease;
}

.cv-contact-item a:hover {
  color: var(--accent);
  text-decoration: underline;
}

.cv-contact-icon {
  width: 13.5px;
  height: 13.5px;
  flex-shrink: 0;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  fill: none;
  opacity: 0.75;
}

.lead {
  font-size: 14px;
  color: var(--text-muted);
  line-height: 1.6;
  margin-bottom: 20px;
  font-weight: 400;
}

/* Section Headings */
h2 {
  font-size: 15px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--accent);
  border-bottom: 1px solid var(--border-light);
  padding-bottom: 4px;
  margin-top: 22px;
  margin-bottom: 12px;
}

/* Role / Job Titles */
h3 {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--primary);
  margin-top: 14px;
  margin-bottom: 2px;
}

/* Sub-metadata (Date, Location) */
p > em:first-child {
  display: block;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 8px;
  font-style: normal;
  font-weight: 500;
}

/* Bullet Points */
ul {
  margin: 6px 0 14px 18px;
  padding: 0;
}

li {
  margin-bottom: 5px;
  line-height: 1.5;
  color: #334155;
}

strong {
  font-weight: 600;
  color: var(--text-main);
}

code {
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  background: var(--bg-subtle);
  padding: 2px 5px;
  border-radius: 4px;
  border: 1px solid var(--border-light);
}

/* Print & Paged Media Specific Rules */
@page {
  size: A4 portrait;
  margin: 18mm 18mm 18mm 18mm;
  @bottom-right {
    content: counter(page) " / " counter(pages);
    font-family: 'Inter', sans-serif;
    font-size: 9px;
    color: #94a3b8;
  }
}

@media print {
  body {
    padding: 0;
    font-size: 12px;
    background: transparent;
  }

  h1:first-of-type {
    font-size: 22px;
  }

  .cv-contact-bar {
    margin: 6px 0 12px 0;
    font-size: 11px;
    gap: 4px 12px;
  }

  .cv-contact-item a {
    color: var(--text-muted) !important;
    text-decoration: none !important;
  }

  h2 {
    font-size: 13px;
    margin-top: 16px;
    margin-bottom: 8px;
    break-after: avoid;
    page-break-after: avoid;
  }

  h3 {
    font-size: 13px;
    break-after: avoid;
    page-break-after: avoid;
  }

  ul {
    margin-bottom: 10px;
  }

  li {
    margin-bottom: 3px;
  }
}
`;
