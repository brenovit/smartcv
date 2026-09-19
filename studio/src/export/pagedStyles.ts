export const PAGED_PREVIEW_STYLES = `/* Paged.js print preview pagination styles */
.pagedjs_pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 20px 0;
  width: 100%;
}

.pagedjs_page {
  background: white;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
  margin-bottom: 24px;
}

@media screen {
  .pagedjs_page {
    border: 1px solid #e2e8f0;
  }
}

@media print {
  body {
    background: transparent !important;
  }
  .pagedjs_pages {
    gap: 0;
    padding: 0;
  }
  .pagedjs_page {
    box-shadow: none !important;
    border: none !important;
    margin: 0 !important;
  }
}
`;
