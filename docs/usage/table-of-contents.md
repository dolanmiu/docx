# Table of Contents

You can generate table of contents with `docx`. More information can be found [here](http://officeopenxml.com/WPtableOfContents.php).

A Table of Contents is a field. `docx` writes it with an entry for each heading it includes, linked to the heading, so it isn't empty when the document is opened, whether or not the application updates fields.

It is written in a content control of Word's Table of Contents gallery, as Word writes the tables of contents it inserts. So when you click in it in Word, Word shows it as a table of contents, with Update Table, rather than as a content control named by its alias (the first argument, such as `"Summary"`).

The page numbers depend on how the document is laid out on the page, so `docx` leaves them for Word to fill in when it updates the field. With `updateFields` on, Word asks "This document contains fields that may refer to other files. Do you want to update the fields in this document?" when the document is opened. Say yes, and Word fills in the page numbers. Applications that don't update fields, such as LibreOffice, show the entries without page numbers until the table is updated there.

To write the page numbers with the document, give it `pageNumbers: estimatePageNumbers` from `docx/layout`, which lays out its pages as Word would. The table is then written as it is, so Word shows it as it is written, and with `updateFields` off, opens the document without asking to update the fields. A page number it couldn't work out is left blank until the table is updated. See [Layout](usage/layout.md#opening-the-document-in-word).

The complete documentation can be found [here](https://www.ecma-international.org/publications/standards/Ecma-376.htm) (at Part 1, Page 1251).

## How to

All you need to do is create a `TableOfContents` object and assign it to the document.

**Note**: turn on the `updateFields` feature, so Word fills in the page numbers when the document is opened.

```ts live
import { Document, HeadingLevel, Paragraph, TableOfContents } from "docx";

const doc = new Document({
    features: {
        updateFields: true,
    },
    sections: [
        {
            children: [
                new TableOfContents("Summary", {
                    hyperlink: true,
                    headingStyleRange: "1-5",
                }),
                new Paragraph({
                    text: "Header #1",
                    heading: HeadingLevel.HEADING_1,
                    pageBreakBefore: true,
                }),
            ],
        },
    ],
});
```

## Entries from the headings

The entries are written for the paragraphs the options include, as Word includes them:

- `headingStyleRange` (`\o`): paragraphs with the built-in heading styles in the range, such as `HeadingLevel.HEADING_1` to `HeadingLevel.HEADING_3` for `"1-3"`
- `stylesWithLevels` (`\t`): paragraphs with the styles listed, by id or name, at their levels (see [List separators in Word](#list-separators-in-word))
- `useAppliedParagraphOutlineLevel` (`\u`): paragraphs by their outline level, or their style's
- `entriesFromBookmark` (`\b`): only the paragraphs in the bookmark

With none of these, the headings Heading 1 to Heading 9 are included. Each entry uses the `TOC1` to `TOC9` paragraph style for its level (see [Styling the entries](#styling-the-entries)). A Table of Contents of captions or of TC fields (`captionLabel`, `captionLabelIncludingNumbers`, `tcFieldIdentifier` or `tcFieldLevelRange` alone) is left empty for Word to fill in.

### List separators in Word

`docx` separates the style names and levels in `stylesWithLevels` with commas. Word for Windows reads the list using the reader's system list separator (Region > Additional settings). In many regions, such as Germany and Indonesia, this is a semicolon.

With a semicolon, the entries `docx` wrote are shown until the table is updated. When you update the entire table, Word replaces them with "No table of contents entries found."

To avoid this, give your styles outline levels and use `useAppliedParagraphOutlineLevel` (`\u`). There is no list to separate. Set `paragraph: { outlineLevel: 0 }` for level 1 in the table.

`\u` includes every paragraph with an outline level, not just those with your chosen styles. This includes paragraphs with the built-in heading styles, such as Heading 2 below.

```ts live
import { Document, HeadingLevel, Paragraph, TableOfContents } from "docx";

const doc = new Document({
    styles: {
        paragraphStyles: [{ id: "ChapterTitle", name: "Chapter Title", basedOn: "Normal", paragraph: { outlineLevel: 0 } }],
    },
    sections: [
        {
            children: [
                new TableOfContents("Contents", { useAppliedParagraphOutlineLevel: true }),
                new Paragraph({ text: "Introduction", style: "ChapterTitle" }),
                new Paragraph({ text: "Background", heading: HeadingLevel.HEADING_2 }),
            ],
        },
    ],
});
```

### Numbered headings

When Word fills in the table, the entry of a numbered heading starts with the heading's number, such as `1.2`, then a tab and the heading. Counting the numbers of a document's lists takes `docx/layout`, so `docx` writes them when the document is given `pageNumbers: estimatePageNumbers`. Without it, the entries are written without the numbers, and Word adds them when it updates the table.

Word gives each entry a tab stop after its number. It places it by its own Normal template, not by the document's font: past the number, measured in Aptos 12 pt, by 240 twips, and 240 more for each level below the first, at the next multiple of 240 twips, or just past the number once it is past 1920 twips. `docx` places it the same way. After the entries at levels 7 to 9, Word places the stops of the entries after them on multiples of 200 twips instead, which `docx` doesn't follow. A heading whose number is followed by a space or by nothing (`suffix`) has its number and a space in its entry, with no tab stop, as in Word.

```ts live
import { AlignmentType, Document, HeadingLevel, LevelFormat, Paragraph, TableOfContents } from "docx";
import { estimatePageNumbers } from "docx/layout";

const heading = (text: string, heading: (typeof HeadingLevel)[keyof typeof HeadingLevel], level: number) =>
    new Paragraph({ text, heading, numbering: { reference: "headings", level }, pageBreakBefore: level === 0 });

const doc = new Document({
    pageNumbers: estimatePageNumbers,
    numbering: {
        config: [
            {
                reference: "headings",
                levels: [
                    { level: 0, format: LevelFormat.DECIMAL, text: "%1", alignment: AlignmentType.START },
                    { level: 1, format: LevelFormat.DECIMAL, text: "%1.%2", alignment: AlignmentType.START },
                ],
            },
        ],
    },
    sections: [
        {
            children: [
                new TableOfContents("Contents", { hyperlink: true, headingStyleRange: "1-2" }),
                heading("Introduction", HeadingLevel.HEADING_1, 0),
                heading("Background", HeadingLevel.HEADING_2, 1),
                heading("Method", HeadingLevel.HEADING_1, 0),
                heading("Results", HeadingLevel.HEADING_2, 1),
            ],
        },
    ],
});
```

## Styling the entries

`docx` writes the `TOC1` to `TOC9` paragraph styles as Word adds them: with 5 points of space after each entry, and each level indented by the size of the document's font more than the level above, so 10 points with `docx`'s default font, or 11 points with `styles.default.document.run.size` set to `22`. LibreOffice indents the levels with them when it updates the table too.

To change how the entries look, such as their size or spacing, define the `TOC1` to `TOC9` paragraph styles in `paragraphStyles`, with the names `toc 1` to `toc 9`. A paragraph style named `toc 1` to `toc 9` in `externalStyles`, such as a template's saved by Word in another language, is used in place of `docx`'s too.

When Word updates the table, it copies the formatting set on a heading's text onto the heading's entry, such as `bold: true` on a `TextRun`. That formatting is set on the entry's text, so it takes priority over the `TOC1` style, and `bold: false` in the style doesn't remove it. Formatting that comes from the heading's style isn't copied.

So to have bold headings without bold entries, make the heading style bold instead of the heading's text. Here Heading 1 is made bold with `styles.default.heading1`, and the entries are plain:

```ts live
import { Document, HeadingLevel, Paragraph, TableOfContents } from "docx";

const doc = new Document({
    features: {
        updateFields: true,
    },
    styles: {
        default: {
            heading1: {
                run: {
                    size: 32,
                    bold: true,
                },
            },
        },
        paragraphStyles: [
            {
                id: "TOC1",
                name: "toc 1",
                basedOn: "Normal",
                next: "Normal",
                run: {
                    size: 22,
                },
                paragraph: {
                    spacing: {
                        after: 120,
                    },
                },
            },
        ],
    },
    sections: [
        {
            children: [
                new TableOfContents("Contents", {
                    hyperlink: true,
                    headingStyleRange: "1-1",
                }),
                new Paragraph({ text: "Introduction", heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
                new Paragraph("Bold from the Heading 1 style, so its entry isn't bold."),
                new Paragraph({ text: "Getting started", heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
                new Paragraph("Bold from the Heading 1 style too."),
            ],
        },
    ],
});
```

A heading of your own can be a paragraph style with `run: { bold: true }` instead, listed in the table with `stylesWithLevels`.

### Tab leader

By default, dots fill the space between each entry and its page number. To fill it with something else, or leave it empty, set `tabLeader`, as the "Tab leader" of Word's Table of Contents dialog does: `"none"`, `"hyphen"`, `"underscore"` or `"middleDot"`, or `"dot"`, the default. These are the values of `LeaderType`.

Word keeps it when it updates the table, whether it updates the page numbers only or the entire table.

```ts live
import { Document, HeadingLevel, Paragraph, TableOfContents } from "docx";

const doc = new Document({
    features: {
        updateFields: true,
    },
    sections: [
        {
            children: [
                new TableOfContents("Contents", {
                    hyperlink: true,
                    headingStyleRange: "1-2",
                    tabLeader: "none",
                }),
                new Paragraph({ text: "Introduction", heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
                new Paragraph({ text: "Background", heading: HeadingLevel.HEADING_2 }),
                new Paragraph({ text: "Method", heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
            ],
        },
    ],
});
```

## Table of Contents Options

Here is the list of all options that you can use to generate your tables of contents:

| Option                          | Type         | TOC Field Switch | Description                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------- | ------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| captionLabel                    | string       | `\a`             | Includes captioned items, but omits caption labels and numbers. The identifier designated by `text` in this switch's field-argument corresponds to the caption label. Use `\c` to build a table of captions with labels and numbers.                                                                                                                                                                             |
| entriesFromBookmark             | string       | `\b`             | Includes entries only from the portion of the document marked by the bookmark named by `text` in this switch's field-argument.                                                                                                                                                                                                                                                                                   |
| captionLabelIncludingNumbers    | string       | `\c`             | Includes figures, tables, charts, and other items that are numbered by a SEQ field (§17.16.5.56). The sequence identifier designated by `text` in this switch's field-argument, which corresponds to the caption label, shall match the identifier in the corresponding SEQ field.                                                                                                                               |
| sequenceAndPageNumbersSeparator | string       | `\d`             | When used with `\s`, the `text` in this switch's field-argument defines the separator between sequence and page numbers. The default separator is a hyphen (-).                                                                                                                                                                                                                                                  |
| tcFieldIdentifier               | string       | `\f`             | Includes only those TC fields whose identifier exactly matches the `text` in this switch's field-argument (which is typically a letter).                                                                                                                                                                                                                                                                         |
| hyperlink                       | boolean      | `\h`             | Makes the table of contents entries hyperlinks.                                                                                                                                                                                                                                                                                                                                                                  |
| tcFieldLevelRange               | string       | `\l`             | Includes TC fields that assign entries to one of the levels specified by `text` in this switch's field-argument as a range having the form startLevel-endLevel, where startLevel and endLevel are integers, and startLevel has a value equal-to or less-than endLevel. TC fields that assign entries to lower levels are skipped.                                                                                |
| pageNumbersEntryLevelsRange     | string       | `\n`             | Without field-argument, omits page numbers from the table of contents. Page numbers are omitted from all levels unless a range of entry levels is specified by `text` in this switch's field-argument. A range is specified as for `\l`.                                                                                                                                                                         |
| headingStyleRange               | string       | `\o`             | Uses paragraphs formatted with all or the specified range of builtin heading styles. Headings in a style range are specified by `text` in this switch's field-argument using the notation specified as for `\l`, where each integer corresponds to the style with a style ID of HeadingX (e.g. 1 corresponds to Heading1). If no heading range is specified, all heading levels used in the document are listed. |
| entryAndPageNumberSeparator     | string       | `\p`             | `text` in this switch's field-argument specifies a sequence of characters that separate an entry and its page number. The default is a tab with leader dots.                                                                                                                                                                                                                                                     |
| seqFieldIdentifierForPrefix     | string       | `\s`             | For entries numbered with a SEQ field (§17.16.5.56), adds a prefix to the page number. The prefix depends on the type of entry. `text` in this switch's field-argument shall match the identifier in the SEQ field.                                                                                                                                                                                              |
| stylesWithLevels                | StyleLevel[] | `\t`             | Uses paragraphs formatted with styles other than the built-in heading styles. `text` in this switch's field-argument specifies those styles as a set of comma-separated doublets, with each doublet being a comma-separated set of style name and table of content level. `\t` can be combined with `\o`.                                                                                                        |
| useAppliedParagraphOutlineLevel | boolean      | `\u`             | Uses the applied paragraph outline level.                                                                                                                                                                                                                                                                                                                                                                        |
| preserveTabInEntries            | boolean      | `\w`             | Preserves tab entries within table entries.                                                                                                                                                                                                                                                                                                                                                                      |
| preserveNewLineInEntries        | boolean      | `\x`             | Preserves newline characters within table entries.                                                                                                                                                                                                                                                                                                                                                               |
| hideTabAndPageNumbersInWebView  | boolean      | `\z`             | Hides tab leader and page numbers in web page view (§17.18.102).                                                                                                                                                                                                                                                                                                                                                 |

## Cached entries

By default, the entries are written from the headings, without page numbers. If you want to write the entries yourself, such as with page numbers you know, you can provide them via the `cachedEntries` option instead. Word will still prompt to update the field, but the cached content is visible before that happens.

Each entry is a `ToCEntry` object with the following properties:

| Property | Type   | Required | Description                                                                      |
| -------- | ------ | -------- | -------------------------------------------------------------------------------- |
| `title`  | string | Yes      | The display text of the TOC entry                                                |
| `level`  | number | Yes      | The heading level (1-based, maps to `TOC1`, `TOC2`, … paragraph styles)          |
| `page`   | number | No       | The page number to display                                                       |
| `href`   | string | No       | Bookmark anchor ID for an internal hyperlink (requires `hyperlink: true` on TOC) |

Entry indentation comes from paragraph styles applied to each level. The defaults are `TOC1`, `TOC2`, etc. You can override these with the `stylesWithLevels` (`\t`) option — entries will use the style whose `level` matches the entry's `level`.

```ts live
import { Bookmark, Document, HeadingLevel, Paragraph, TableOfContents } from "docx";

const doc = new Document({
    features: {
        updateFields: true,
    },
    sections: [
        {
            children: [
                new TableOfContents("Summary", {
                    hyperlink: true,
                    headingStyleRange: "1-5",
                    cachedEntries: [
                        {
                            title: "Header #1",
                            level: 1,
                            page: 1,
                            href: "anchorForHeader1",
                        },
                        {
                            title: "Header #2",
                            level: 1,
                            page: 2,
                        },
                        {
                            title: "Header #2.1",
                            level: 2,
                        },
                    ],
                }),
                new Paragraph({
                    text: "Header #1",
                    heading: HeadingLevel.HEADING_1,
                    pageBreakBefore: true,
                    children: [
                        new Bookmark({
                            id: "anchorForHeader1",
                            children: [],
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

## Additional Options

These options control the TOC structure rather than field switches:

| Option          | Type                         | Default | Description                                                                                                                                                                                                                                                     |
| --------------- | ---------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| contentChildren | `(XmlComponent \| string)[]` | `[]`    | Additional content to include inside the TOC between the field begin and end markers. Useful for placeholder entries.                                                                                                                                           |
| beginDirty      | `boolean`                    | `true`  | When `true`, marks the field as needing update, prompting Word to regenerate the TOC on open. When it isn't given and the document has `pageNumbers`, the field isn't marked, so Word doesn't ask (see [Layout](usage/layout.md#opening-the-document-in-word)). |
| tabLeader       | `LeaderType`                 | `"dot"` | What fills the space between each entry and its page number: `"dot"`, `"hyphen"`, `"underscore"`, `"middleDot"` or `"none"` (see [Tab leader](#tab-leader)).                                                                                                    |

### Example with contentChildren

You can provide placeholder content that will be displayed until the TOC is updated:

```ts live
import { Document, HeadingLevel, Paragraph, TableOfContents } from "docx";

const doc = new Document({
    features: {
        updateFields: true,
    },
    sections: [
        {
            children: [
                new TableOfContents("Summary", {
                    hyperlink: true,
                    headingStyleRange: "1-5",
                    contentChildren: [new Paragraph({ text: "Chapter 1..........1" }), new Paragraph({ text: "Chapter 2..........5" })],
                }),
                new Paragraph({ text: "Chapter 1", heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
                new Paragraph({ text: "Chapter 2", heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
            ],
        },
    ],
});
```

## Examples

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/fields/table-of-contents.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/fields/table-of-contents.ts_
