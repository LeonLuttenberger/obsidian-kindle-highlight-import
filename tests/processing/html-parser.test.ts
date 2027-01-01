import type { BookHighlights } from "../../src/processing/model";
import { parseKindleHtml } from "../../src/processing/parser/html-parser";

const htmlString = `
<html>
<body>

<div class="bookTitle">
    Armageddon Averted: The Soviet Collapse, 1970-2000
</div>
<div class="authors">
    Kotkin, Stephen
</div>

<div class="sectionHeading">
    Introduction
</div>

<div class="noteHeading">
    Highlight(<span class="highlight_yellow">yellow</span>) - Page 20 · Location 173
</div>
<div class="noteText">
    First quote.
</div>

<div class="noteHeading">
    Highlight(<span class="highlight_yellow">yellow</span>) - Page 23 · Location 202
</div>
<div class="noteText">
    Second quote.
</div>

<div class="sectionHeading">
    1 History's Cruel Tricks
</div>

<div class="noteHeading">
    Highlight(<span class="highlight_yellow">yellow</span>) - Page 28 · Location 264
</div>
<div class="noteText">
    Third quote.
</div>
<div class="noteHeading">
    Page 28 · Location 264
</div>
<div class="noteText">
    First note.
</div>

</body>
</html>
`;

describe("Parser", () => {
  test("should parse Kindle highlights correctly", () => {
    const bookHighlights: BookHighlights = parseKindleHtml(htmlString);

    expect(bookHighlights.title).toBe("Armageddon Averted: The Soviet Collapse, 1970-2000");
    expect(bookHighlights.authors).toEqual(["Stephen Kotkin"]);

    const chapterHighlights = bookHighlights.chapterHighlights;
    expect(chapterHighlights.length).toBe(2);

    expect(chapterHighlights[0].chapterName).toBe("Introduction");
    expect(chapterHighlights[0].highlights.length).toBe(2);

    expect(chapterHighlights[0].highlights[0].text).toBe("First quote.");
    expect(chapterHighlights[0].highlights[0].type).toBe("quote");
    expect(chapterHighlights[0].highlights[0].pageNumber).toBe(20);

    expect(chapterHighlights[0].highlights[1].text).toBe("Second quote.");
    expect(chapterHighlights[0].highlights[1].type).toBe("quote");
    expect(chapterHighlights[0].highlights[1].pageNumber).toBe(23);

    expect(chapterHighlights[1].chapterName).toBe("1 History's Cruel Tricks");
    expect(chapterHighlights[1].highlights.length).toBe(1);

    expect(chapterHighlights[1].highlights[0].text).toBe("Third quote.");
    expect(chapterHighlights[1].highlights[0].type).toBe("quote");
    expect(chapterHighlights[1].highlights[0].pageNumber).toBe(28);
    expect(chapterHighlights[1].highlights[0].note).toBe("First note.");
  });

  test("throws when required elements missing", () => {
    const badHtml = `<html><body><div class="authors">Author</div></body></html>`;
    expect(() => parseKindleHtml(badHtml)).toThrow("bookTitle");
  });

  test("skips notes with missing heading", () => {
    const badHtml = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading">Chapter</div>
        <div class="noteText">Text without heading</div>
        <div class="noteHeading">Highlight - Page 1</div>
        <div class="noteText">Valid text</div>
      </body></html>`;
    const parsed = parseKindleHtml(badHtml);
    expect(parsed.chapterHighlights[0].highlights.length).toBe(1);
    expect(parsed.chapterHighlights[0].highlights[0].text).toBe("Valid text");
  });

  test("skips notes when previous note heading absent", () => {
    const badHtml = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading">Chapter</div>
        <div><div class="noteText">Text</div></div>
        <div class="noteHeading">Highlight - Page 1</div>
        <div class="noteText">Valid text</div>
      </body></html>`;
    const parsed = parseKindleHtml(badHtml);
    expect(parsed.chapterHighlights[0].highlights.length).toBe(1);
    expect(parsed.chapterHighlights[0].highlights[0].text).toBe("Valid text");
  });

  test("returns undefined page number when not present", () => {
    const noPageHtml = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading">Chapter</div>
        <div class="noteHeading">Highlight - Location 10</div>
        <div class="noteText">Quote</div>
      </body></html>`;

    const parsed = parseKindleHtml(noPageHtml);
    expect(parsed.chapterHighlights[0].highlights[0].pageNumber).toBeUndefined();
  });

  test("throws when book title empty", () => {
    const badHtml = `
      <html><body>
        <div class="bookTitle"></div>
        <div class="authors">Author</div>
      </body></html>`;
    expect(() => parseKindleHtml(badHtml)).toThrow("is empty");
  });

  test("throws when chapter name empty", () => {
    const badHtml = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading"></div>
        <div class="noteHeading">Highlight - Page 1</div>
        <div class="noteText">Text</div>
      </body></html>`;
    expect(() => parseKindleHtml(badHtml)).toThrow("Chapter name is empty");
  });

  test("skips empty note text", () => {
    const badHtml = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading">Chapter</div>
        <div class="noteHeading">Highlight - Page 1</div>
        <div class="noteText"></div>
        <div class="noteHeading">Highlight - Page 2</div>
        <div class="noteText">Valid text</div>
      </body></html>`;
    const parsed = parseKindleHtml(badHtml);
    expect(parsed.chapterHighlights[0].highlights.length).toBe(1);
    expect(parsed.chapterHighlights[0].highlights[0].text).toBe("Valid text");
  });

  test("keeps author order when name has multiple commas", () => {
    const html = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Doe, John, Jr.</div>
        <div class="sectionHeading">Chapter</div>
        <div class="noteHeading">Highlight - Page 1</div>
        <div class="noteText">Text</div>
      </body></html>`;
    const parsed = parseKindleHtml(html);
    expect(parsed.authors).toEqual(["Doe, John, Jr."]);
  });

  test("links note to preceding quote by location when page number is absent", () => {
    const html = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading">Chapter</div>
        <div class="noteHeading">Highlight(yellow) - Location 1,024</div>
        <div class="noteText">Quote text</div>
        <div class="noteHeading">Note - Location 1,024</div>
        <div class="noteText">Linked note</div>
      </body></html>`;
    const parsed = parseKindleHtml(html);
    expect(parsed.chapterHighlights[0].highlights).toEqual([
      {
        text: "Quote text",
        pageNumber: undefined,
        type: "quote",
        note: "Linked note",
      },
    ]);
  });

  test("links note to preceding quote by page number when location is absent", () => {
    const html = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading">Chapter</div>
        <div class="noteHeading">Highlight - Page 5</div>
        <div class="noteText">Quote text</div>
        <div class="noteHeading">Note - Page 5</div>
        <div class="noteText">Linked note</div>
      </body></html>`;
    const parsed = parseKindleHtml(html);
    expect(parsed.chapterHighlights[0].highlights).toEqual([
      {
        text: "Quote text",
        pageNumber: 5,
        type: "quote",
        note: "Linked note",
      },
    ]);
  });

  test("links note to preceding long quote when note uses highlight end location", () => {
    const longQuote =
      "Carol Bell pointed out that the trading networks of the Aegean and Eastern Mediterranean are examples of complex systems. " +
      "She therefore cited the work of Ken Dark, of the University of Reading, who noted that as such systems become more complex, " +
      "and the degree of interdependence between their constituent parts grows, keeping the overall system stable becomes more difficult. " +
      "Known as hyper-coherence, this occurs when each part of the system becomes so dependent upon each other that change in any part produces instability.";
    const html = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading">Chapter</div>
        <div class="noteHeading">Highlight(<span class="annotation_yellow">yellow</span>)\n - Page 176 · Location 3994</div>
        <div class="noteText">${longQuote}</div>
        <div class="noteHeading">Note - Page 176 · Location 3997</div>
        <div class="noteText">Couldn't one argue the opposite point, that such a system is more robust?</div>
      </body></html>`;
    const parsed = parseKindleHtml(html);
    expect(parsed.chapterHighlights[0].highlights).toEqual([
      {
        text: longQuote,
        pageNumber: 176,
        type: "quote",
        note: "Couldn't one argue the opposite point, that such a system is more robust?",
      },
    ]);
  });

  test("keeps standalone notes unlinked when location differs or no preceding quote exists", () => {
    const html = `
      <html><body>
        <div class="bookTitle">Title</div>
        <div class="authors">Author</div>
        <div class="sectionHeading">Chapter</div>
        <div class="noteHeading">Note - Page 1 · Location 10</div>
        <div class="noteText">Opening standalone note</div>
        <div class="noteHeading">Highlight(yellow) - Page 2 · Location 20</div>
        <div class="noteText">Quote text</div>
        <div class="noteHeading">Note - Page 2 · Location 35</div>
        <div class="noteText">Same page different location note</div>
      </body></html>`;
    const parsed = parseKindleHtml(html);
    expect(parsed.chapterHighlights[0].highlights).toEqual([
      {
        text: "Opening standalone note",
        pageNumber: 1,
        type: "note",
      },
      {
        text: "Quote text",
        pageNumber: 2,
        type: "quote",
      },
      {
        text: "Same page different location note",
        pageNumber: 2,
        type: "note",
      },
    ]);
  });
});
