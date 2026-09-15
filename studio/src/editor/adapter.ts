export interface EditorAdapter {
  getValue(): string;
  setValue(value: string): void;
  onDidChangeContent(callback: (value: string) => void): () => void;
  layout(): void;
  destroy(): void;
}
