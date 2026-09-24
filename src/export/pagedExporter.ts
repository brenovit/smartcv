import { Previewer } from "pagedjs";

export interface PaginationResult {
  totalCount: number;
}

/**
 * Renders HTML content + CSS through Paged.js into a target container element.
 * Paged.js handles CSS paged media rules (@page, margins, page breaks, headers/footers)
 * producing multi-page DOM nodes ready for seamless preview and window.print().
 */
export async function renderPagedCv(
  contentHtml: string,
  customCss: string,
  targetContainer: HTMLElement
): Promise<PaginationResult> {
  // Clear container
  targetContainer.innerHTML = "";

  // Dedicated wrapper for source content to be paginated
  const sourceWrapper = document.createElement("div");
  sourceWrapper.id = "paged-source-content";
  sourceWrapper.innerHTML = contentHtml;

  const baseContactStyles = `
    .cv-contact-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 14px;
      margin: 8px 0 14px 0;
      font-size: 11.5px;
      color: #475569;
    }
    .cv-contact-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: #475569;
    }
    .cv-contact-item a {
      color: inherit;
      text-decoration: none;
    }
    .cv-contact-icon {
      width: 12px;
      height: 12px;
      flex-shrink: 0;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      fill: none;
      opacity: 0.75;
    }
  `;

  // Append style element for user styles
  const styleEl = document.createElement("style");
  styleEl.textContent = `${baseContactStyles}\n${customCss}`;
  sourceWrapper.prepend(styleEl);

  const paged = new Previewer();
  const flow = await paged.preview(sourceWrapper, [], targetContainer);

  return {
    totalCount: flow?.total || 1,
  };
}
