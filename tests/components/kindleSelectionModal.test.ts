import { type App, TFile, TFolder } from "obsidian";
import { KindleSelectionModal } from "../../src/components/kindleSelectionModal";
import { exportToMarkdown } from "../../src/processing/export";
import { parseKindleHtml } from "../../src/processing/parser/html-parser";
import { parseKindlePdf } from "../../src/processing/parser/pdf-parser";
import type { KindleImportPluginSettings } from "../../src/settings/pluginSettings";

jest.mock("../../src/processing/export");
jest.mock("../../src/processing/parser/html-parser");
jest.mock("../../src/processing/parser/pdf-parser");

// Helper for spies that should be called exactly once.
// Works for functions that return void (e.g., exportToMarkdown).
type Fn = (...args: unknown[]) => unknown;

function whenCalledOnce<F extends Fn>(mock: {
  mockImplementationOnce: (fn: (...args: Parameters<F>) => ReturnType<F>) => unknown;
}): Promise<Parameters<F>> {
  return new Promise<Parameters<F>>((resolve) => {
    mock.mockImplementationOnce((...args: Parameters<F>) => {
      resolve(args);
      return undefined as ReturnType<F>;
    });
  });
}

function createMockFile(name: string, extension: string, path: string): TFile {
  const file = new TFile();
  file.name = name;
  file.extension = extension;
  file.path = path;
  return file;
}

function createMockFolder(path: string, children: (TFile | TFolder)[]): TFolder {
  const folder = new TFolder();
  folder.path = path;
  folder.children = children;
  return folder;
}

describe("KindleSelectionModal", () => {
  const parsed = { title: "t", authors: [], chapterHighlights: [] };

  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(parseKindleHtml).mockReturnValue(parsed);
    jest.mocked(parseKindlePdf).mockReturnValue(Promise.resolve(parsed));
  });

  test("reads HTML file and exports", async () => {
    const fileContent = "abc";
    const vault = {
      cachedRead: jest.fn().mockResolvedValue(fileContent),
    };
    const app = { vault } as unknown as App;
    const settings = { notebooksLocation: "", exportLocation: "", queryGoodreads: false } as KindleImportPluginSettings;

    const modal = new KindleSelectionModal(app, settings);
    const file = { extension: "html" } as TFile;

    const done = whenCalledOnce(jest.mocked(exportToMarkdown) as any);

    modal.onChooseSuggestion(file, new MouseEvent("click"));

    await done;

    expect(vault.cachedRead).toHaveBeenCalledWith(file);
    expect(parseKindleHtml).toHaveBeenCalledWith(fileContent);
    expect(exportToMarkdown).toHaveBeenCalledWith(parsed, app, settings);
  });

  test("reads PDF file and exports", async () => {
    const fileContent = "abc";
    const vault = {
      readBinary: jest.fn().mockResolvedValue(fileContent),
    };
    const app = { vault } as unknown as App;
    const settings = { notebooksLocation: "", exportLocation: "", queryGoodreads: false } as KindleImportPluginSettings;

    const modal = new KindleSelectionModal(app, settings);
    const file = { extension: "pdf" } as TFile;

    const done = whenCalledOnce(jest.mocked(exportToMarkdown) as any);

    modal.onChooseSuggestion(file, new MouseEvent("click"));

    const [notebookArg, appArg, settingsArg] = await done;

    expect(vault.readBinary).toHaveBeenCalledWith(file);
    expect(parseKindlePdf).toHaveBeenCalledWith(fileContent);

    expect(notebookArg).toBe(parsed);
    expect(appArg).toBe(app);
    expect(settingsArg).toBe(settings);
  });

  test("lists accepted files recursively within configured notebooksLocation", () => {
    const htmlFile = createMockFile("Dune.html", "html", "notebooks/Dune.html");
    const nestedPdf = createMockFile("Foundation.pdf", "pdf", "notebooks/scifi/Foundation.pdf");
    const ignoredMd = createMockFile("notes.md", "md", "notebooks/notes.md");
    const nestedFolder = createMockFolder("notebooks/scifi", [nestedPdf]);
    const notebooksFolder = createMockFolder("notebooks", [htmlFile, ignoredMd, nestedFolder]);

    const vault = {
      getFolderByPath: jest.fn().mockReturnValue(notebooksFolder),
      getRoot: jest.fn(),
    };
    const app = { vault } as unknown as App;
    const settings = {
      notebooksLocation: "notebooks/",
      exportLocation: "",
      queryGoodreads: false,
    } as KindleImportPluginSettings;

    const modal = new KindleSelectionModal(app, settings);

    expect(modal.getSuggestions("")).toEqual([htmlFile, nestedPdf]);
    expect(modal.getSuggestions("found")).toEqual([nestedPdf]);
    expect(vault.getFolderByPath).toHaveBeenCalledWith("notebooks");
    expect(vault.getRoot).not.toHaveBeenCalled();
  });

  test("returns empty suggestions when configured notebooksLocation does not exist", () => {
    const vault = {
      getFolderByPath: jest.fn().mockReturnValue(null),
      getRoot: jest.fn(),
    };
    const app = { vault } as unknown as App;
    const settings = {
      notebooksLocation: "missing-folder",
      exportLocation: "",
      queryGoodreads: false,
    } as KindleImportPluginSettings;

    const modal = new KindleSelectionModal(app, settings);

    expect(modal.getSuggestions("")).toEqual([]);
    expect(vault.getFolderByPath).toHaveBeenCalledWith("missing-folder");
  });

  test("falls back to vault root when notebooksLocation is empty or root", () => {
    const htmlFile = createMockFile("Book.html", "html", "Book.html");
    const rootFolder = createMockFolder("/", [htmlFile]);
    const vault = {
      getFolderByPath: jest.fn(),
      getRoot: jest.fn().mockReturnValue(rootFolder),
    };
    const app = { vault } as unknown as App;

    const emptySettings = {
      notebooksLocation: "",
      exportLocation: "",
      queryGoodreads: false,
    } as KindleImportPluginSettings;
    const rootSettings = {
      notebooksLocation: "/",
      exportLocation: "",
      queryGoodreads: false,
    } as KindleImportPluginSettings;

    expect(new KindleSelectionModal(app, emptySettings).getSuggestions("")).toEqual([htmlFile]);
    expect(new KindleSelectionModal(app, rootSettings).getSuggestions("")).toEqual([htmlFile]);
    expect(vault.getRoot).toHaveBeenCalledTimes(2);
    expect(vault.getFolderByPath).not.toHaveBeenCalled();
  });
});
