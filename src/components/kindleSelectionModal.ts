import { type App, Notice, normalizePath, SuggestModal, TFile, Vault } from "obsidian";
import { ACCEPTED_EXTENSIONS } from "src/components/component-utils";
import { exportToMarkdown } from "src/processing/export";
import type { BookHighlights } from "src/processing/model";
import { parseKindleHtml } from "src/processing/parser/html-parser";
import { parseKindlePdf } from "src/processing/parser/pdf-parser";
import type { KindleImportPluginSettings } from "src/settings/pluginSettings";

export class KindleSelectionModal extends SuggestModal<TFile> {
  settings: KindleImportPluginSettings;

  constructor(app: App, settings: KindleImportPluginSettings) {
    super(app);

    this.settings = settings;
  }

  // Returns all available suggestions.
  getSuggestions(query: string): TFile[] {
    const trimmedLocation = this.settings.notebooksLocation.trim();
    const normalizedLocation = trimmedLocation ? normalizePath(trimmedLocation) : "";
    const rootFolder =
      !normalizedLocation || normalizedLocation === "/"
        ? this.app.vault.getRoot()
        : this.app.vault.getFolderByPath(normalizedLocation);

    if (!rootFolder) {
      return [];
    }

    const lowerQuery = query.toLowerCase();
    const files: TFile[] = [];

    Vault.recurseChildren(rootFolder, (child) => {
      if (
        child instanceof TFile &&
        ACCEPTED_EXTENSIONS.includes(child.extension) &&
        child.name.toLowerCase().includes(lowerQuery)
      ) {
        files.push(child);
      }
    });

    return files;
  }

  // Renders each suggestion item.
  renderSuggestion(book: TFile, el: HTMLElement): void {
    el.createDiv({ text: book.name });
  }

  // Perform action on the selected suggestion.
  onChooseSuggestion(file: TFile, _evt: MouseEvent | KeyboardEvent): void {
    let notebookPromise: Promise<BookHighlights>;

    if (file.extension === "pdf") {
      notebookPromise = this.app.vault.readBinary(file).then(async (content) => {
        return await parseKindlePdf(content);
      });
    } else if (file.extension === "html") {
      notebookPromise = this.app.vault.cachedRead(file).then((content) => {
        return parseKindleHtml(content);
      });
    } else {
      new Notice("Unsupported file type. Please select a PDF or HTML file.");
      return;
    }

    notebookPromise
      .then((notebook) => {
        return exportToMarkdown(notebook, this.app, this.settings);
      })
      .catch((error) => {
        console.error("Error parsing Kindle file:", error);
        new Notice(`Failed to import Kindle highlights: ${error.message}`);
      });
  }
}
