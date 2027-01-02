# Hyperlinks

!> Hyperlinks require an understanding of [Paragraphs](usage/paragraph.md) and [Text](usage/text.md).

There are two types of hyperlinks: internal (pointing to a bookmark inside the document) and external (pointing to an external url).

## Internal

To create an internal hyperlink you need first to create a `Bookmark`, which contains the content that will be the destination of the hyperlink.

A bookmark is composed of an anchor (an identifier) and the text displayed. After creating a bookmark just add it to a paragraph. For example, creating a bookmarked heading:

```ts live
import { Bookmark, Document, HeadingLevel, Paragraph, TextRun } from "docx";

const chapter1 = new Paragraph({
    heading: HeadingLevel.HEADING_1,
    children: [
        new Bookmark({
            id: "anchorForChapter1",
            children: [new TextRun("Chapter 1")],
        }),
    ],
});

const doc = new Document({
    sections: [
        {
            children: [chapter1],
        },
    ],
});
```

Then you can create an hyperlink pointing to that bookmark with an `InternalHyperLink`:

```ts live
import { Bookmark, Document, HeadingLevel, InternalHyperlink, Paragraph, TextRun } from "docx";

const link = new InternalHyperlink({
    children: [
        new TextRun({
            text: "See Chapter 1",
            style: "Hyperlink",
        }),
    ],
    anchor: "anchorForChapter1",
});

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({ children: [link] }),
                new Paragraph({
                    heading: HeadingLevel.HEADING_1,
                    pageBreakBefore: true,
                    children: [new Bookmark({ id: "anchorForChapter1", children: [new TextRun("Chapter 1")] })],
                }),
            ],
        },
    ],
});
```

### Page reference

You can also get the page number of the bookmark by creating a page reference to it:

```ts live
import { Bookmark, Document, HeadingLevel, PageReference, Paragraph, TextRun } from "docx";

const paragraph = new Paragraph({
    children: [new TextRun("Chapter 1 can be seen on page "), new PageReference("anchorForChapter1")],
});

const doc = new Document({
    sections: [
        {
            children: [
                paragraph,
                new Paragraph({
                    heading: HeadingLevel.HEADING_1,
                    pageBreakBefore: true,
                    children: [new Bookmark({ id: "anchorForChapter1", children: [new TextRun("Chapter 1")] })],
                }),
            ],
        },
    ],
});
```

### Numbered item reference

You can also create cross references for numbered items with `NumberedItemReference`.

```ts live
import { AlignmentType, Bookmark, Document, LevelFormat, NumberedItemReference, Paragraph, TextRun } from "docx";

const paragraph = new Paragraph({
    children: [new TextRun("See Paragraph "), new NumberedItemReference("anchorForParagraph1", "1.1")],
});

const doc = new Document({
    numbering: {
        config: [
            {
                reference: "paragraph-numbering",
                levels: [
                    { level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.START },
                    { level: 1, format: LevelFormat.DECIMAL, text: "%1.%2.", alignment: AlignmentType.START },
                ],
            },
        ],
    },
    sections: [
        {
            children: [
                paragraph,
                new Paragraph({ text: "Introduction", numbering: { reference: "paragraph-numbering", level: 0 } }),
                new Paragraph({
                    numbering: { reference: "paragraph-numbering", level: 1 },
                    children: [new Bookmark({ id: "anchorForParagraph1", children: [new TextRun("The paragraph being referenced")] })],
                }),
            ],
        },
    ],
});
```

> [!NOTE]
> The `NumberedItemReference` currently needs a cached value (in this case `1.1`)

## External

To create an external hyperlink you just need to specify the url and the text of the link, then add it to a paragraph:

```ts live
import { Document, ExternalHyperlink, Paragraph, TextRun } from "docx";

const paragraph = new Paragraph({
    children: [
        new ExternalHyperlink({
            children: [
                new TextRun({
                    text: "This is an external link!",
                    style: "Hyperlink",
                }),
            ],
            link: "https://docx.js.org",
        }),
    ],
});

const doc = new Document({
    sections: [
        {
            children: [paragraph],
        },
    ],
});
```

## Tooltip

?> `tooltip` needs docx 9.17.0.

Both `InternalHyperlink` and `ExternalHyperlink` take a `tooltip`, the text Word shows when the pointer is over the link (its ScreenTip). Word reads at most 260 characters of it. [docx/html](usage/html.md#links-and-bookmarks) writes the `title` of an HTML link as its tooltip.

```ts live
import { Document, ExternalHyperlink, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new ExternalHyperlink({
                            children: [new TextRun({ text: "docx", style: "Hyperlink" })],
                            link: "https://docx.js.org",
                            tooltip: "Documentation of docx",
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

## Target Frame

?> `targetFrame` needs docx 9.26.0, which isn't released yet.

Both `InternalHyperlink` and `ExternalHyperlink` accept `targetFrame`. It names the frame or window in which an HTML page made from the document, or a program that honors the setting, opens the link. Use `_top`, `_self`, `_parent`, `_blank`, or a frame name. In Word's Insert Hyperlink dialog, **Target Frame** has a **New window** option that corresponds to `_blank`.

```ts
import { ExternalHyperlink, TextRun } from "docx";

const link = new ExternalHyperlink({
    children: [new TextRun({ text: "docx", style: "Hyperlink" })],
    link: "https://docx.js.org",
    targetFrame: "_blank",
});
```

## Related Topics

- **[Bookmarks](usage/bookmarks.md)** - For detailed coverage of bookmarks, internal hyperlinks, and page references

## Demo

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/links-and-bookmarks/hyperlinks.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/links-and-bookmarks/hyperlinks.ts_

## Styling hyperlinks

It is possible to set the style of the text of both internal and external hyperlinks. This can be done applying run formatting on any of the `TextRun` children of the hyperlink. Use the `style: "Hyperlink"` property to show the default link styles, which can be combined with any other style.

Example:

```ts live
import { Document, ExternalHyperlink, Paragraph, TextRun } from "docx";

const styledLink = new ExternalHyperlink({
    children: [
        new TextRun({
            text: "This is a ",
            style: "Hyperlink",
        }),
        new TextRun({
            text: "bold",
            bold: true,
            style: "Hyperlink",
        }),
        new TextRun({
            text: " link!",
            style: "Hyperlink",
        }),
    ],
    link: "https://docx.js.org",
});

const doc = new Document({
    sections: [
        {
            children: [new Paragraph({ children: [styledLink] })],
        },
    ],
});
```
