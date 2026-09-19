import * as monaco from "monaco-editor";
import { EditorAdapter } from "./adapter";

// Register custom AsciiDoc language tokens in Monaco
monaco.languages.register({ id: "asciidoc" });
monaco.languages.setMonarchTokensProvider("asciidoc", {
  tokenizer: {
    root: [
      [/^(=+)\s+(.*)$/, ["keyword", "type.identifier"]], // Section titles: = Title, == Subtitle
      [/^\[.*\]$/, "annotation"],                         // Block attributes: [source,json]
      [/^\.[^.\s].*$/, "string.quote"],                   // Block title: .Code block
      [/^:[\w-]+:.*$/, "variable"],                       // Document attributes: :doctype:
      [/^\s*\*+\s+/, "keyword"],                          // Unordered list
      [/^\s*\.+\s+/, "keyword"],                          // Ordered list
      [/\*([^*]+)\*/, "strong"],                          // *bold*
      [/_([^_]+)_/, "emphasis"],                          // _italic_
      [/`([^`]+)`/, "variable.predefined"],               // `monospace`
      [/https?:\/\/[^\s\[]+/, "link"],                    // Links
    ],
  },
});

export class MonacoEditorAdapter implements EditorAdapter {
  private editor: monaco.editor.IStandaloneCodeEditor;

  constructor(container: HTMLElement, initialValue: string, language: string = "asciidoc") {
    this.editor = monaco.editor.create(container, {
      value: initialValue,
      language: language,
      theme: "vs-dark",
      automaticLayout: true,
      fontSize: 14,
      fontFamily: "'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, monospace",
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      renderLineHighlight: "all",
      lineNumbers: "on",
      tabSize: 2,
      wordWrap: "on",
      padding: { top: 12, bottom: 12 },
    });
  }

  public getValue(): string {
    return this.editor.getValue();
  }

  public setValue(value: string): void {
    if (this.getValue() !== value) {
      this.editor.setValue(value);
    }
  }

  public onDidChangeContent(callback: (value: string) => void): () => void {
    const disposable = this.editor.onDidChangeModelContent(() => {
      callback(this.editor.getValue());
    });
    return () => disposable.dispose();
  }

  public layout(): void {
    this.editor.layout();
  }

  public destroy(): void {
    this.editor.dispose();
  }
}
