import { convert } from "@asciidoctor/core";

export interface CompileResult {
  html: string;
  error?: string;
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

      const output: any = convert(content, options);
      const html = typeof output?.then === "function" ? await output : output;
      return { html: String(html || "") };
    } catch (err: any) {
      console.error("AsciiDoc compilation error:", err);
      return {
        html: "",
        error: err?.message || "Failed to compile AsciiDoc",
      };
    }
  }
}
