# Page Layout

!> Page Layout requires an understanding of [Sections](usage/sections.md).

Page layout options control the physical appearance of your document pages, including size, margins, orientation, and borders.

## Page Size

Set custom page dimensions:

```ts live
import { Document, Paragraph, convertMillimetersToTwip } from "docx";

const doc = new Document({
    sections: [
        {
            properties: {
                page: {
                    size: {
                        width: convertMillimetersToTwip(210), // A4 width
                        height: convertMillimetersToTwip(297), // A4 height
                    },
                },
            },
            children: [new Paragraph("A4 sized page")],
        },
    ],
});
```

### Common Page Sizes

| Size   | Width (mm) | Height (mm) |
| ------ | ---------- | ----------- |
| Letter | 216        | 279         |
| Legal  | 216        | 356         |
| A4     | 210        | 297         |
| A3     | 297        | 420         |
| A5     | 148        | 210         |

## Page Orientation

Set portrait or landscape orientation:

```ts live
import { Document, PageOrientation, Paragraph, convertMillimetersToTwip } from "docx";

// Landscape A4
// Note: For landscape, give the portrait width and height; docx swaps them so the larger dimension becomes the width
const doc = new Document({
    sections: [
        {
            properties: {
                page: {
                    size: {
                        orientation: PageOrientation.LANDSCAPE,
                        width: convertMillimetersToTwip(210), // A4 width becomes landscape height
                        height: convertMillimetersToTwip(297), // A4 height becomes landscape width
                    },
                },
            },
            children: [new Paragraph("Landscape page")],
        },
    ],
});
```

?> When switching to landscape, give the page's portrait width and height: with `orientation: PageOrientation.LANDSCAPE`, docx swaps them for you, so don't swap them yourself. Without a `width` and `height`, the page is A4 turned on its side.

## Printer Paper Code

Use `page.size.code` to specify a paper size code when the dimensions could match multiple paper sizes. Common codes include `1` (Letter), `5` (Legal), `8` (A3), and `9` (A4).

```ts live
import { Document, Paragraph, convertMillimetersToTwip } from "docx";

const doc = new Document({
    sections: [
        {
            properties: {
                page: {
                    size: {
                        width: convertMillimetersToTwip(210),
                        height: convertMillimetersToTwip(297),
                        code: 9, // A4 paper code
                    },
                },
            },
            children: [new Paragraph("Page with A4 printer paper code")],
        },
    ],
});
```

### Common Printer Paper Codes

| Code | Paper Size          |
| ---- | ------------------- |
| 1    | Letter (8.5" x 11") |
| 5    | Legal (8.5" x 14")  |
| 8    | A3 (297 x 420mm)    |
| 9    | A4 (210 x 297mm)    |
| 11   | A5 (148 x 210mm)    |

?> The `code` value is passed directly to the printer and is not interpreted by the library. Refer to your printer's documentation for supported codes.

## Paper Source

Use `page.paperSource` to select a section's printer trays. In Word, these settings are under **Layout > Page Setup > Paper > Paper source**. The optional `first` and `other` codes correspond to **First page** and **Other pages**.

?> `paperSource` needs docx 9.26.0, which isn't released yet.

This example uses the upper tray for letterhead and the lower tray for plain paper.

```ts
import { Document, Paragraph } from "docx";

const doc = new Document({
    sections: [
        {
            properties: { page: { paperSource: { first: 1, other: 2 } } },
            children: [new Paragraph("Dear reader,"), new Paragraph({ text: "Continued on plain paper.", pageBreakBefore: true })],
        },
    ],
});
```

The printer driver defines which codes are available. Windows defines `DMBIN_UPPER` (1), `DMBIN_LOWER` (2), `DMBIN_MANUAL` (4), and `DMBIN_AUTO` (7), and reserves 256 and above for driver-specific codes.

## Page Margins

Set margins for the page:

```ts live
import { Document, Paragraph, convertInchesToTwip } from "docx";

const doc = new Document({
    sections: [
        {
            properties: {
                page: {
                    margin: {
                        top: convertInchesToTwip(1),
                        right: convertInchesToTwip(1),
                        bottom: convertInchesToTwip(1),
                        left: convertInchesToTwip(1.5), // Extra for binding
                    },
                },
            },
            children: [new Paragraph("Page with custom margins")],
        },
    ],
});
```

### Margin Options

| Property | Type     | Description                                                                                                                                                                              |
| -------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| top      | `number` | Top margin (twips). A negative margin is exact: the header doesn't push the text below it, as in [Full-Page Background Images](usage/headers-and-footers.md#full-page-background-images) |
| right    | `number` | Right margin                                                                                                                                                                             |
| bottom   | `number` | Bottom margin. A negative margin is exact: the footer doesn't push the text above it                                                                                                     |
| left     | `number` | Left margin                                                                                                                                                                              |
| header   | `number` | Header margin                                                                                                                                                                            |
| footer   | `number` | Footer margin                                                                                                                                                                            |
| gutter   | `number` | Gutter margin (extra space for binding in double-sided printing)                                                                                                                         |

## Multiple Pages

Word's Page Setup has a choice of how the pages are printed, under Margins > Pages > Multiple pages: one to a sheet, with mirrored margins for pages printed on both sides of the paper, two to a sheet, or folded as a booklet. Set it for the whole document with `multiplePages`:

```ts live
import { Document, MultiplePagesType, PageBreak, Paragraph, convertInchesToTwip } from "docx";

const doc = new Document({
    multiplePages: { type: MultiplePagesType.MIRROR_MARGINS },
    sections: [
        {
            properties: {
                page: {
                    margin: {
                        left: convertInchesToTwip(1.25), // The inside margin, next to the binding
                        right: convertInchesToTwip(0.75), // The outside margin
                        gutter: convertInchesToTwip(0.5),
                    },
                },
            },
            children: [
                new Paragraph("A right-hand page, with its gutter and inside margin on the left"),
                new Paragraph({ children: [new PageBreak()] }),
                new Paragraph("A left-hand page, with its gutter and inside margin on the right"),
            ],
        },
    ],
});
```

?> `multiplePages` needs docx 9.18.0.

| `type`                                  | In Word           | What it does                                                                                                                                                                                  |
| --------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MultiplePagesType.NORMAL`              | Normal            | Each page on a sheet of its own, with the same margins on every page. The default, which writes nothing                                                                                       |
| `MultiplePagesType.MIRROR_MARGINS`      | Mirror margins    | Pages that face each other, as in a book: the left margin and the gutter are on the left of odd pages and on the right of even ones. Word calls the left and right margins Inside and Outside |
| `MultiplePagesType.TWO_PAGES_PER_SHEET` | 2 pages per sheet | Two pages printed on each sheet of paper                                                                                                                                                      |
| `MultiplePagesType.BOOK_FOLD`           | Book fold         | Pages printed two to each side of a sheet, in the order that makes a booklet when the sheets are folded in half                                                                               |
| `MultiplePagesType.REVERSE_BOOK_FOLD`   | Reverse book fold | A booklet folded the other way round, for text that runs from right to left. Word for Windows offers it when a language written from right to left is turned on                               |

A book fold puts all the pages in one booklet. To print a long document as several booklets, to be bound one after another, give the number of pages in each with `sheetsPerBooklet`, Word's "Sheets per booklet": a multiple of 4, as each sheet folded in half holds four pages.

```ts live
import { Document, MultiplePagesType, PageOrientation, Paragraph } from "docx";

const doc = new Document({
    multiplePages: { type: MultiplePagesType.BOOK_FOLD, sheetsPerBooklet: 8 },
    sections: [
        {
            properties: {
                page: {
                    size: { orientation: PageOrientation.LANDSCAPE },
                },
            },
            children: [new Paragraph("Printed as booklets of 8 pages, on 2 sheets each")],
        },
    ],
});
```

?> `multiplePages` needs docx 9.18.0.

How big each page is when it is printed two to a sheet or as a booklet differs between Word for Windows and Word for Mac:

- Word for Windows, as the OOXML standard has it, prints each page on half of the section's page size, so give the section the size of the sheet of paper: an A4 sheet turned sideways for a booklet of A5 pages, as above. When you pick Book fold in its Page Setup, it turns the page sideways.
- Word for Mac lays out and prints each page at the section's whole page size. When you pick 2 pages per sheet or Book fold in its Format > Document, it halves the section's page size itself.

`docx` writes the section's page size as you give it, and doesn't change it. Mirrored margins are the same in both, so [`estimatePageNumbers`](usage/layout.md) lays out a document with mirrored margins as Word does, and leaves the page numbers blank in a document printed two to a sheet or as a booklet, as they depend on which Word opens it.

## Page Borders

Add borders around pages:

```ts live
import { BorderStyle, Document, Paragraph } from "docx";

// Note: Border size is measured in 1/8 points (so size: 8 = 1pt, size: 16 = 2pt)
const doc = new Document({
    sections: [
        {
            properties: {
                page: {
                    borders: {
                        pageBorderTop: {
                            style: BorderStyle.SINGLE,
                            size: 8, // 1pt (8 eighths of a point)
                            color: "000000",
                        },
                        pageBorderRight: {
                            style: BorderStyle.SINGLE,
                            size: 8,
                            color: "000000",
                        },
                        pageBorderBottom: {
                            style: BorderStyle.DOUBLE,
                            size: 16, // 2pt
                            color: "FF0000",
                        },
                        pageBorderLeft: {
                            style: BorderStyle.SINGLE,
                            size: 8,
                            color: "000000",
                        },
                    },
                },
            },
            children: [new Paragraph("Page with borders")],
        },
    ],
});
```

### Border Options

| Property | Type                   | Description                                          |
| -------- | ---------------------- | ---------------------------------------------------- |
| style    | `BorderStyle`          | Border style                                         |
| size     | `number`               | Border width in 1/8 points (e.g., 8 = 1pt, 16 = 2pt) |
| color    | `string \| ThemeColor` | Hex color code, or a color of the document's theme   |
| space    | `number`               | Space from text (points)                             |

### Border Styles

Common border styles include:

- `BorderStyle.SINGLE` - Single line
- `BorderStyle.DOUBLE` - Double line
- `BorderStyle.DASHED` - Dashed line
- `BorderStyle.DOTTED` - Dotted line
- `BorderStyle.THICK` - Thick line
- `BorderStyle.WAVE` - Wavy line

### Page Border Display Options

Control when and how borders appear:

```ts live
import { BorderStyle, Document, PageBorderDisplay, PageBorderOffsetFrom, PageBorderZOrder, Paragraph } from "docx";

const border = { style: BorderStyle.SINGLE, size: 8, color: "000000" };

const doc = new Document({
    sections: [
        {
            properties: {
                page: {
                    borders: {
                        pageBorders: {
                            display: PageBorderDisplay.ALL_PAGES, // or FIRST_PAGE, NOT_FIRST_PAGE
                            offsetFrom: PageBorderOffsetFrom.TEXT, // or PAGE
                            zOrder: PageBorderZOrder.FRONT, // or BACK
                        },
                        // individual border definitions
                        pageBorderTop: border,
                        pageBorderRight: border,
                        pageBorderBottom: border,
                        pageBorderLeft: border,
                    },
                },
            },
            children: [new Paragraph("Page with borders measured from the text")],
        },
    ],
});
```

## Complete Example

Combining multiple layout options:

```ts live
import { BorderStyle, Document, PageBorderDisplay, PageOrientation, Paragraph, convertInchesToTwip, convertMillimetersToTwip } from "docx";

const doc = new Document({
    sections: [
        {
            properties: {
                page: {
                    size: {
                        orientation: PageOrientation.PORTRAIT,
                        width: convertMillimetersToTwip(210),
                        height: convertMillimetersToTwip(297),
                    },
                    margin: {
                        top: convertInchesToTwip(1),
                        right: convertInchesToTwip(1),
                        bottom: convertInchesToTwip(1),
                        left: convertInchesToTwip(1.25),
                    },
                    borders: {
                        pageBorderTop: {
                            style: BorderStyle.SINGLE,
                            size: 8,
                            color: "4472C4",
                        },
                        pageBorderRight: {
                            style: BorderStyle.SINGLE,
                            size: 8,
                            color: "4472C4",
                        },
                        pageBorderBottom: {
                            style: BorderStyle.SINGLE,
                            size: 8,
                            color: "4472C4",
                        },
                        pageBorderLeft: {
                            style: BorderStyle.SINGLE,
                            size: 8,
                            color: "4472C4",
                        },
                        pageBorders: {
                            display: PageBorderDisplay.ALL_PAGES,
                        },
                    },
                },
            },
            children: [new Paragraph("This page has A4 size, 1-inch margins, and blue borders.")],
        },
    ],
});
```

## Demos

### Page Borders

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/page-layout/page-border-styles.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/page-layout/page-border-styles.ts_

### Page Sizes

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/page-layout/page-sizes.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/page-layout/page-sizes.ts_

### Landscape Orientation

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/page-layout/landscape.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/page-layout/landscape.ts_

### Multiple Pages

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/page-layout/multiple-pages.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/page-layout/multiple-pages.ts_
