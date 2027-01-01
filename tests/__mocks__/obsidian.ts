export const App = jest.fn();

export class TAbstractFile {
  path = "";
  name = "";
}

export class TFile extends TAbstractFile {
  basename = "";
  extension = "";
}

export class TFolder extends TAbstractFile {
  children: TAbstractFile[] = [];
}

export const Notice = jest.fn();
export class Vault {
  getAbstractFileByPath = jest.fn();
  getFolderByPath = jest.fn();
  getRoot = jest.fn();
  create = jest.fn();
  getFiles = jest.fn();
  cachedRead = jest.fn();
  getAllFolders = jest.fn();

  static recurseChildren(root: TFolder, cb: (file: TAbstractFile) => void): void {
    cb(root);
    for (const child of root.children) {
      if (child instanceof TFolder) {
        Vault.recurseChildren(child, cb);
      } else {
        cb(child);
      }
    }
  }
}

type DomElementInfo = {
  cls?: string | string[];
  text?: string;
  type?: string;
  attr?: Record<string, string | number | boolean | null>;
};

function attachDomHelpers(el: HTMLElement): HTMLElement {
  const target = el as HTMLElement & {
    createEl: <K extends keyof HTMLElementTagNameMap>(tag: K, o?: DomElementInfo | string) => HTMLElementTagNameMap[K];
    createDiv: (o?: DomElementInfo | string) => HTMLDivElement;
    empty: () => void;
  };

  target.createEl = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    o?: DomElementInfo | string,
  ): HTMLElementTagNameMap[K] => {
    const child = document.createElement(tag);
    if (typeof o === "string") {
      child.className = o;
    } else if (o) {
      if (o.cls) {
        child.className = Array.isArray(o.cls) ? o.cls.join(" ") : o.cls;
      }
      if (o.text !== undefined) {
        child.textContent = o.text;
      }
      if (o.type !== undefined && "type" in child) {
        (child as HTMLInputElement).type = o.type;
      }
      if (o.attr) {
        for (const [key, value] of Object.entries(o.attr)) {
          if (value !== null) {
            child.setAttribute(key, String(value));
          }
        }
      }
    }
    attachDomHelpers(child);
    el.appendChild(child);
    return child;
  };

  target.createDiv = (o?: DomElementInfo | string): HTMLDivElement => {
    return target.createEl("div", o);
  };

  target.empty = () => {
    el.textContent = "";
  };

  return el;
}

export class Modal {
  app: unknown;
  contentEl: HTMLElement;
  modalEl: HTMLElement;
  constructor(app: unknown) {
    this.app = app;
    this.contentEl = attachDomHelpers(document.createElement("div"));
    this.modalEl = attachDomHelpers(document.createElement("div"));
  }
  open() {}
  close() {}
}

export class SuggestModal<T> extends Modal {
  getSuggestions(_query: string): T[] {
    return [] as T[];
  }
  renderSuggestion(_value: T, _el: HTMLElement) {}
  onChooseSuggestion(_value: T, _evt: MouseEvent | KeyboardEvent) {}
}

export class AbstractInputSuggest<_T> {
  app: unknown;
  inputEl: HTMLInputElement;
  constructor(app: unknown, inputEl: HTMLInputElement) {
    this.app = app;
    this.inputEl = inputEl;
  }
  close() {}
}

export const normalizePath = (path: string): string => {
  const normalized = path
    .replace(/\\/g, "/")
    .replace(/\/+/g, "/")
    .replace(/^\/+|\/+$/g, "");
  return normalized || "/";
};
