declare module "*.svelte" {
  import type { Component } from "svelte";
  const component: Component<any, any, any>;
  export default component;
}

declare module "*.css" {
  const content: Record<string, string>;
  export default content;
}

declare module "pagedjs" {
  export class Previewer {
    constructor(options?: any);
    preview(
      content: Element | string,
      stylesheets?: string[],
      renderTo?: Element
    ): Promise<any>;
  }
}
