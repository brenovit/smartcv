import { convert, load } from "@asciidoctor/core";

export interface CompileResult {
  html: string;
  error?: string;
}

const CONTACT_KEY_MAP: Record<string, string> = {
  email: "email",
  mail: "email",
  phone: "phone",
  tel: "phone",
  telephone: "phone",
  mobile: "phone",
  location: "location",
  address: "location",
  city: "location",
  linkedin: "linkedin",
  github: "github",
  gitlab: "github",
  website: "website",
  site: "website",
  portfolio: "website",
  url: "website",
  web: "website",
  twitter: "twitter",
  x: "twitter",
  bluesky: "website",
  mastodon: "website",
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getContactIcon(type: string): string {
  switch (type) {
    case "email":
      return `<svg class="cv-contact-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
    case "phone":
      return `<svg class="cv-contact-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
    case "location":
      return `<svg class="cv-contact-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>`;
    case "linkedin":
      return `<svg class="cv-contact-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>`;
    case "github":
      return `<svg class="cv-contact-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>`;
    case "website":
      return `<svg class="cv-contact-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`;
    case "twitter":
      return `<svg class="cv-contact-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/></svg>`;
    default:
      return `<svg class="cv-contact-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`;
  }
}

function renderContactItem(type: string, value: string): string {
  const icon = getContactIcon(type);
  const escVal = escapeHtml(value);
  let innerHtml = "";

  switch (type) {
    case "email":
      innerHtml = `<a href="mailto:${escVal}">${escVal}</a>`;
      break;

    case "phone": {
      const cleanTel = value.replace(/[^+\d]/g, "");
      innerHtml = `<a href="tel:${cleanTel}">${escVal}</a>`;
      break;
    }

    case "location":
      innerHtml = `<span>${escVal}</span>`;
      break;

    case "linkedin": {
      let href = value;
      if (!href.startsWith("http://") && !href.startsWith("https://")) {
        if (href.startsWith("linkedin.com/")) {
          href = `https://${href}`;
        } else if (href.startsWith("in/")) {
          href = `https://linkedin.com/${href}`;
        } else {
          href = `https://linkedin.com/in/${href}`;
        }
      }
      const label = value.replace(/^https?:\/\/(www\.)?/, "");
      innerHtml = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
      break;
    }

    case "github": {
      let href = value;
      if (!href.startsWith("http://") && !href.startsWith("https://")) {
        if (href.startsWith("github.com/")) {
          href = `https://${href}`;
        } else {
          href = `https://github.com/${href}`;
        }
      }
      const label = value.replace(/^https?:\/\/(www\.)?/, "");
      innerHtml = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
      break;
    }

    case "website": {
      const href = value.startsWith("http://") || value.startsWith("https://") ? value : `https://${value}`;
      const label = value.replace(/^https?:\/\/(www\.)?/, "");
      innerHtml = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
      break;
    }

    case "twitter": {
      let href = value;
      if (!href.startsWith("http://") && !href.startsWith("https://")) {
        if (href.startsWith("@")) {
          href = `https://x.com/${href.slice(1)}`;
        } else if (href.startsWith("twitter.com/") || href.startsWith("x.com/")) {
          href = `https://${href}`;
        } else {
          href = `https://x.com/${href}`;
        }
      }
      const label = value.replace(/^https?:\/\/(www\.)?/, "");
      innerHtml = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
      break;
    }

    default:
      if (value.startsWith("http://") || value.startsWith("https://")) {
        const label = value.replace(/^https?:\/\/(www\.)?/, "");
        innerHtml = `<a href="${escapeHtml(value)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
      } else {
        innerHtml = `<span>${escVal}</span>`;
      }
      break;
  }

  return `<span class="cv-contact-item cv-contact-${type}">${icon}${innerHtml}</span>`;
}

function extractContactItems(content: string, doc: any): Array<{ type: string; value: string }> {
  const items: Array<{ type: string; value: string }> = [];
  const seenTypes = new Set<string>();

  const lines = content.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("==")) break; // Stop at first section
    const match = trimmed.match(/^:([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (match) {
      const rawKey = match[1].toLowerCase();
      const mappedType = CONTACT_KEY_MAP[rawKey];
      if (mappedType && !seenTypes.has(mappedType)) {
        seenTypes.add(mappedType);
        const resolvedVal =
          (doc?.getAttribute ? doc.getAttribute(rawKey) : match[2]) || match[2];
        const strVal = String(resolvedVal || "").trim();
        if (strVal) {
          items.push({ type: mappedType, value: strVal });
        }
      }
    }
  }

  // Also check if doc has author email if not seen
  if (!seenTypes.has("email") && doc?.getAttribute) {
    const email = doc.getAttribute("email");
    if (email && typeof email === "string" && email.trim()) {
      seenTypes.add("email");
      items.push({ type: "email", value: email.trim() });
    }
  }

  return items;
}

function injectContactBar(html: string, items: Array<{ type: string; value: string }>): string {
  if (items.length === 0) return html;

  const renderedItems = items.map((item) => renderContactItem(item.type, item.value)).join("\n    ");
  const barHtml = `\n<div class="cv-contact-bar" data-testid="cv-contact-bar">\n    ${renderedItems}\n</div>\n`;

  const h1EndRegex = /(<\/h1>)/i;
  const match = html.match(h1EndRegex);
  if (match && match.index !== undefined) {
    const insertIndex = match.index + match[0].length;
    return html.slice(0, insertIndex) + barHtml + html.slice(insertIndex);
  }

  return barHtml + html;
}

export class AsciiDocCompiler {
  public async compile(content: string): Promise<CompileResult> {
    try {
      const options = {
        safe: "safe",
        standalone: false, // Return document body fragment
        attributes: {
          showtitle: true,
          sectanchors: false,
          "source-highlighter": "highlight.js",
          icons: "font",
        },
      };

      let doc: any = null;
      try {
        doc = await load(content, options);
      } catch (_) {
        // Fallback to direct conversion if load throws
      }

      const output: any = doc ? await doc.convert() : convert(content, options);
      const rawHtml = String(
        (typeof output?.then === "function" ? await output : output) || ""
      );

      const contactItems = extractContactItems(content, doc);
      const finalHtml = injectContactBar(rawHtml, contactItems);

      return { html: finalHtml };
    } catch (err: any) {
      console.error("AsciiDoc compilation error:", err);
      return {
        html: "",
        error: err?.message || "Failed to compile AsciiDoc",
      };
    }
  }
}
