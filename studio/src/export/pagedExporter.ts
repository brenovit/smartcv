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

  // Append style element for user styles
  const styleEl = document.createElement("style");
  styleEl.textContent = customCss;
  sourceWrapper.prepend(styleEl);

  const paged = new Previewer();
  const flow = await paged.preview(sourceWrapper, [], targetContainer);

  return {
    totalCount: flow?.total || 1,
  };
}
