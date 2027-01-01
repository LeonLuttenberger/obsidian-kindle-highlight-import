import { type App, Modal, Notice } from "obsidian";
import { ACCEPTED_EXTENSIONS } from "src/components/component-utils";
import { exportToMarkdown } from "src/processing/export";
import type { BookHighlights } from "src/processing/model";
import { parseKindleHtml } from "src/processing/parser/html-parser";
import { parseKindlePdf } from "src/processing/parser/pdf-parser";
import type { KindleImportPluginSettings } from "src/settings/pluginSettings";

const FILE_PICKER_TRIGGER_DELAY_MS = 10;

export class FileUploadModal extends Modal {
  settings: KindleImportPluginSettings;

  constructor(app: App, settings: KindleImportPluginSettings) {
    super(app);

    this.settings = settings;
  }

  private async handleFileChange(fileInput: HTMLInputElement): Promise<void> {
    const file = fileInput.files?.[0];

    if (file) {
      try {
        let notebook: BookHighlights;

        if (file.name.endsWith(".pdf")) {
          const content = await file.arrayBuffer();
          notebook = await parseKindlePdf(content);
        } else {
          const content = await file.text();
          notebook = parseKindleHtml(content);
        }
        await exportToMarkdown(notebook, this.app, this.settings);
      } catch (error: unknown) {
        console.error("Error parsing Kindle file:", error);
        const message = error instanceof Error ? error.message : String(error);
        new Notice(`Failed to import Kindle highlights: ${message}`);
      }
    }

    this.close();
  }

  onOpen() {
    const { contentEl } = this;

    // Hide the entire modal container so that only the file picker shows up
    this.modalEl.classList.add("kindle-import-hidden-modal");

    // Create and configure the file input element safely
    const fileInput = contentEl.createEl("input", {
      type: "file",
      attr: {
        accept: ACCEPTED_EXTENSIONS.map((ext) => `.${ext}`).join(","),
      },
    });
    fileInput.multiple = false;

    // Parse file when the user selects it
    fileInput.addEventListener("change", () => {
      void this.handleFileChange(fileInput);
    });

    // Close the modal when the user cancels the file selection
    fileInput.addEventListener("cancel", (_event) => {
      this.close();
    });

    // Auto-focus and open file picker on desktop/mobile
    window.setTimeout(() => fileInput.click(), FILE_PICKER_TRIGGER_DELAY_MS);
  }

  onClose() {
    this.contentEl.empty();
  }
}
