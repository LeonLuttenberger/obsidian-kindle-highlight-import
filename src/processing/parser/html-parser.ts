import type { BookHighlights, ChapterHighlights } from "src/processing/model";
import { parseAuthors } from "./parser-utils";

function getElementValue(htmlDoc: Document, className: string): string {
  const elements = htmlDoc.getElementsByClassName(className);

  if (elements.length === 0) {
    throw Error(`Element ${className} not present.`);
  }

  const textContent = elements[0].textContent;

  if (!textContent) {
    throw Error(`Element ${className} is empty.`);
  }

  return textContent.trim();
}

function getPageNumber(text: string): number | undefined {
  const matches = text.match(/Page (\d+)/i);
  if (matches) {
    return Number(matches[1]);
  }
  return undefined;
}

function getLocation(text: string): number | undefined {
  const matches = text.match(/Location ([\d,]+)/i);
  if (matches) {
    return Number(matches[1].replace(/,/g, ""));
  }
  return undefined;
}

// Kindle notes attached to a highlight use the highlight's end location rather than its start location.
// One Kindle location is roughly 128-150 bytes (including markup), so 80 chars/location gives a safe upper bound.
const CHARS_PER_KINDLE_LOCATION_LOWER_BOUND = 80;

function isNoteAtHighlightLocation(quoteText: string, quoteLocation: number, noteLocation: number): boolean {
  const locationDelta = noteLocation - quoteLocation;
  const maxLocationDelta = Math.ceil(quoteText.length / CHARS_PER_KINDLE_LOCATION_LOWER_BOUND) + 1;
  return locationDelta >= 0 && locationDelta <= maxLocationDelta;
}

function getNoteType(text: string): "quote" | "note" {
  if (text.startsWith("Highlight")) {
    return "quote";
  } else {
    return "note";
  }
}

export function parseKindleHtml(text: string): BookHighlights {
  const parser = new DOMParser();
  const htmlDoc = parser.parseFromString(text, "text/html");

  const title = getElementValue(htmlDoc, "bookTitle");
  const authors = parseAuthors(getElementValue(htmlDoc, "authors"));
  const chapterHighlights: ChapterHighlights[] = [];
  let lastQuoteLocation: number | undefined;

  Array.from(htmlDoc.querySelectorAll(".sectionHeading,.noteText")).forEach((element) => {
    const className = element.className;

    if (className === "sectionHeading") {
      const chapterName = element.textContent?.trim();
      if (!chapterName) {
        throw Error("Chapter name is empty.");
      }
      chapterHighlights.push({ chapterName, highlights: [] });
      lastQuoteLocation = undefined;
      return;
    }

    const chapter = chapterHighlights[chapterHighlights.length - 1];

    const noteTextContent = element.textContent?.trim();
    if (!noteTextContent) {
      // Skip empty note text elements - these can occur in some Kindle exports
      return;
    }

    const noteHeadingElement = element.previousElementSibling;
    const noteHeadingTextContent = noteHeadingElement?.textContent?.trim();

    if (!noteHeadingTextContent || noteHeadingElement?.className !== "noteHeading") {
      // Skip notes without valid headings
      return;
    }

    const pageNumber = getPageNumber(noteHeadingTextContent);
    const location = getLocation(noteHeadingTextContent);
    const noteType = getNoteType(noteHeadingTextContent);

    if (noteType === "note") {
      const previousHighlight = chapter.highlights[chapter.highlights.length - 1];
      const matchesLocation =
        previousHighlight !== undefined &&
        lastQuoteLocation !== undefined &&
        location !== undefined &&
        isNoteAtHighlightLocation(previousHighlight.text, lastQuoteLocation, location);
      const matchesPageOnly =
        (lastQuoteLocation === undefined || location === undefined) &&
        previousHighlight?.pageNumber !== undefined &&
        pageNumber !== undefined &&
        previousHighlight.pageNumber === pageNumber;

      if (previousHighlight?.type === "quote" && !previousHighlight.note && (matchesLocation || matchesPageOnly)) {
        previousHighlight.note = noteTextContent;
        lastQuoteLocation = undefined;
        return;
      }
    }

    chapter.highlights.push({
      text: noteTextContent,
      pageNumber: pageNumber,
      type: noteType,
    });
    lastQuoteLocation = noteType === "quote" ? location : undefined;
  });

  return { title, authors, chapterHighlights };
}
