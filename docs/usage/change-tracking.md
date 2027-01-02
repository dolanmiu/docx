# Change Tracking

> Instead of adding a `TextRun` into a `Paragraph`, you can also add an `InsertedTextRun` or `DeletedTextRun` where you need to supply an `id`, `author` and `date` for the change.

```ts live
import { Document, Paragraph, TextRun, InsertedTextRun, DeletedTextRun } from "docx";

const paragraph = new Paragraph({
    children: [
        new TextRun("This is a simple demo "),
        new TextRun({
            text: "on how to ",
        }),
        new InsertedTextRun({
            text: "mark a text as an insertion ",
            id: 0,
            author: "Firstname Lastname",
            date: "2020-10-06T09:00:00Z",
        }),
        new DeletedTextRun({
            text: "or a deletion.",
            id: 1,
            author: "Firstname Lastname",
            date: "2020-10-06T09:00:00Z",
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

Note that for a `InsertedTextRun` and `DeletedTextRun`, it is not possible to simply call it with only a text as in `new TextRun("some text")`, since the additional fields for change tracking need to be provided. Similar to a normal `TextRun` you can add additional text properties.

```ts live
import { Document, Paragraph, TextRun, DeletedTextRun } from "docx";

const paragraph = new Paragraph({
    children: [
        new TextRun("This is a simple demo"),
        new DeletedTextRun({
            text: "with a deletion.",
            color: "ff0000",
            bold: true,
            size: 24,
            id: 0,
            author: "Firstname Lastname",
            date: "2020-10-06T09:00:00Z",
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

To show text that one author inserted and another deleted, give the `InsertedTextRun` a `deletion`:

```ts
new InsertedTextRun({
    text: "inserted, then deleted",
    id: 0,
    author: "First Author",
    date: "2020-10-06T09:00:00Z",
    deletion: {
        id: 1,
        author: "Second Author",
        date: "2020-10-07T09:00:00Z",
    },
});
```

?> The `deletion` of an `InsertedTextRun` needs docx 9.23.0.

In addition to marking text as inserted or deleted, change tracking can also be added via the document settings. This will enable new changes to be tracked as well.

```ts live
import { Document, Paragraph } from "docx";

const doc = new Document({
    features: {
        trackRevisions: true,
    },
    sections: [
        {
            children: [new Paragraph("Changes made to this document in Word are tracked.")],
        },
    ],
});
```

If you want to express a style changes, you can add a `revision` to a `TextRun` which need to include all previous style attributes.

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            bold: true,
                            text: "This text is now bold and was previously not",
                            revision: {
                                id: 1,
                                author: "Firstname Lastname",
                                date: "2020-10-06T09:05:00Z",
                                bold: false,
                            },
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

## Moved Text

Text moved with change tracking on is in the document twice: a `MovedFromTextRun` where it was, and a `MovedToTextRun` where it is now. Each goes between the start and the end of a range, and the `name` of the ranges pairs the two. An end has the `id` of its start.

?> `MovedFromTextRun`, `MovedToTextRun` and their ranges need docx 9.22.0.

```ts live
import {
    Document,
    MovedFromTextRun,
    MovedToTextRun,
    MoveFromRangeEnd,
    MoveFromRangeStart,
    MoveToRangeEnd,
    MoveToRangeStart,
    Paragraph,
    TextRun,
} from "docx";

const change = { author: "Firstname Lastname", date: "2020-10-06T09:00:00Z" };

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Before."),
                        new MoveFromRangeStart({ id: 1, name: "move1", ...change }),
                        new MovedFromTextRun({ id: 2, text: " This sentence was moved.", ...change }),
                        new MoveFromRangeEnd(1),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("After."),
                        new MoveToRangeStart({ id: 3, name: "move1", ...change }),
                        new MovedToTextRun({ id: 4, text: " This sentence was moved.", ...change }),
                        new MoveToRangeEnd(3),
                    ],
                }),
            ],
        },
    ],
});
```

To move a whole paragraph, mark its paragraph mark as moved too, with `moveFrom` or `moveTo` in the paragraph's `run`, and put the end of the range after the paragraph.

```ts live
import {
    Document,
    MovedFromTextRun,
    MovedToTextRun,
    MoveFromRangeEnd,
    MoveFromRangeStart,
    MoveToRangeEnd,
    MoveToRangeStart,
    Paragraph,
} from "docx";

const change = { author: "Firstname Lastname", date: "2020-10-06T09:00:00Z" };

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    run: { moveFrom: { id: 1, ...change } },
                    children: [
                        new MoveFromRangeStart({ id: 2, name: "move1", ...change }),
                        new MovedFromTextRun({ id: 3, text: "This paragraph was moved.", ...change }),
                    ],
                }),
                new MoveFromRangeEnd(2),
                new Paragraph("This paragraph stayed."),
                new Paragraph({
                    run: { moveTo: { id: 4, ...change } },
                    children: [
                        new MoveToRangeStart({ id: 5, name: "move1", ...change }),
                        new MovedToTextRun({ id: 6, text: "This paragraph was moved.", ...change }),
                    ],
                }),
                new MoveToRangeEnd(5),
                new Paragraph("The last paragraph."),
            ],
        },
    ],
});
```

## Paragraph Properties Revisions

You can track changes to paragraph properties (such as alignment, spacing, indentation, borders, heading level, etc.) by adding a `revision` property directly to the `Paragraph` options. The revision must include all previous property values.

```ts live
import { Document, Paragraph, AlignmentType, HeadingLevel } from "docx";

const paragraph = new Paragraph({
    text: "This paragraph has changed alignment and heading",
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.RIGHT,
    spacing: {
        before: 400,
    },
    revision: {
        id: 8,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
        heading: HeadingLevel.HEADING_2,
        alignment: AlignmentType.LEFT,
        spacing: {
            before: 200,
        },
    },
});

const doc = new Document({
    sections: [
        {
            children: [paragraph],
        },
    ],
});
```

The formatting of the paragraph mark, the pilcrow (¶) Word shows at the end of a paragraph with formatting marks on, isn't one of the properties a paragraph's `revision` keeps. You set it with the `run` option of `Paragraph`, which formats only the mark, not the paragraph's text, and a `run` inside the paragraph's `revision` has no effect. To track a change to the mark's formatting, give `run` a `revision` of its own, with all its previous attributes, as for a `TextRun`.

```ts live
import { Document, Paragraph } from "docx";

const paragraph = new Paragraph({
    text: "Only the paragraph mark at the end of this text is now bold and was previously not",
    run: {
        bold: true,
        revision: {
            id: 9,
            author: "Firstname Lastname",
            date: "2020-10-06T09:00:00Z",
            bold: false,
        },
    },
});

const doc = new Document({
    sections: [
        {
            children: [paragraph],
        },
    ],
});
```

## Section Properties Revisions

You can track changes to section properties (such as page size, margins, text direction, columns, vertical alignment, title page, etc.) by adding a `revision` property to the section `properties` object. The revision must include all previous property values.

```ts live
import { Document, Paragraph, TextRun, PageTextDirectionType } from "docx";

const doc = new Document({
    sections: [
        {
            properties: {
                page: {
                    textDirection: PageTextDirectionType.TOP_TO_BOTTOM_RIGHT_TO_LEFT,
                    margin: {
                        top: 2000,
                        right: 1440,
                        bottom: 1440,
                        left: 1440,
                    },
                },
                revision: {
                    id: 11,
                    author: "Firstname Lastname",
                    date: "2020-10-06T09:00:00Z",
                    page: {
                        textDirection: PageTextDirectionType.LEFT_TO_RIGHT_TOP_TO_BOTTOM,
                        margin: {
                            top: 1440,
                            right: 1440,
                            bottom: 1440,
                            left: 1440,
                        },
                    },
                },
            },
            children: [
                new Paragraph({
                    children: [new TextRun("Section with changed text direction")],
                }),
            ],
        },
    ],
});
```

## Table Revisions

### Table Properties Revisions

You can track changes to table properties (such as alignment, borders, width, etc.) by adding a `revision` property to the `Table` options. The revision must include all previous property values.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph, AlignmentType } from "docx";

const table = new Table({
    rows: [
        new TableRow({
            children: [
                new TableCell({
                    children: [new Paragraph("Cell 1")],
                }),
            ],
        }),
    ],
    alignment: AlignmentType.CENTER,
    revision: {
        id: 1,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
        alignment: AlignmentType.RIGHT,
    },
});

const doc = new Document({
    sections: [
        {
            children: [table],
        },
    ],
});
```

### Table Column Widths Revisions

You can track changes to table column widths by providing a `columnWidthsRevision` property. This tracks changes to the grid column widths.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph } from "docx";

const table = new Table({
    rows: [
        new TableRow({
            children: [
                new TableCell({
                    children: [new Paragraph("Cell 1")],
                }),
                new TableCell({
                    children: [new Paragraph("Cell 2")],
                }),
            ],
        }),
    ],
    columnWidths: [1234, 321],
    columnWidthsRevision: {
        id: 1,
        columnWidths: [1000, 555],
    },
});

const doc = new Document({
    sections: [
        {
            children: [table],
        },
    ],
});
```

## Table Row Revisions

### Inserted Table Rows

To mark a table row as inserted, use the `insertion` property in the `TableRow` options. In addition, the text content within the row must also be marked as inserted using the paragraph `run.insertion` property (or by using `InsertedTextRun`). Both are required for Microsoft Word to display the insertion correctly.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph, TextRun } from "docx";

const row = new TableRow({
    children: [
        new TableCell({
            children: [
                new Paragraph({
                    children: [new TextRun("Inserted row")],
                    run: {
                        insertion: {
                            id: 1,
                            author: "Firstname Lastname",
                            date: "2020-10-06T09:00:00Z",
                        },
                    },
                }),
            ],
        }),
    ],
    insertion: {
        id: 1,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
    },
});

const doc = new Document({
    sections: [
        {
            children: [
                new Table({
                    rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Existing row")] })] }), row],
                }),
            ],
        },
    ],
});
```

### Deleted Table Rows

To mark a table row as deleted, use the `deletion` property in the `TableRow` options. In addition, the text content within the row must also be marked as deleted using the paragraph `run.deletion` property (or by using `DeletedTextRun`). Both are required for Microsoft Word to display the deletion correctly.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph, TextRun } from "docx";

const row = new TableRow({
    children: [
        new TableCell({
            children: [
                new Paragraph({
                    children: [new TextRun("Deleted row")],
                    run: {
                        deletion: {
                            id: 2,
                            author: "Firstname Lastname",
                            date: "2020-10-06T09:00:00Z",
                        },
                    },
                }),
            ],
        }),
    ],
    deletion: {
        id: 2,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
    },
});

const doc = new Document({
    sections: [
        {
            children: [
                new Table({
                    rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Existing row")] })] }), row],
                }),
            ],
        },
    ],
});
```

### Table Row Properties Revisions

You can track changes to table row properties (such as height, table header, cant split, etc.) by adding a `revision` property. The revision must include all previous property values.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph, HeightRule } from "docx";

const row = new TableRow({
    children: [
        new TableCell({
            children: [new Paragraph("Cell content")],
        }),
    ],
    height: {
        value: 200,
        rule: HeightRule.EXACT,
    },
    tableHeader: false,
    revision: {
        id: 3,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
        height: {
            value: 300,
            rule: HeightRule.EXACT,
        },
        tableHeader: true,
    },
});

const doc = new Document({
    sections: [
        {
            children: [new Table({ rows: [row] })],
        },
    ],
});
```

## Table Cell Revisions

### Inserted Table Cells

To mark a table cell as inserted, use the `insertion` property in the `TableCell` options. As with table rows, the text content within the cell must also be marked as inserted using the paragraph `run.insertion` property (or by using `InsertedTextRun`). Both are required for Microsoft Word to display the insertion correctly.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph, TextRun } from "docx";

const cell = new TableCell({
    children: [
        new Paragraph({
            children: [new TextRun("Inserted cell")],
            run: {
                insertion: {
                    id: 4,
                    author: "Firstname Lastname",
                    date: "2020-10-06T09:00:00Z",
                },
            },
        }),
    ],
    insertion: {
        id: 4,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
    },
});

const doc = new Document({
    sections: [
        {
            children: [
                new Table({
                    rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Existing cell")] }), cell] })],
                }),
            ],
        },
    ],
});
```

### Deleted Table Cells

To mark a table cell as deleted, use the `deletion` property in the `TableCell` options. As with table rows, the text content within the cell must also be marked as deleted using the paragraph `run.deletion` property (or by using `DeletedTextRun`). Both are required for Microsoft Word to display the deletion correctly.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph, TextRun } from "docx";

const cell = new TableCell({
    children: [
        new Paragraph({
            children: [new TextRun("Deleted cell")],
            run: {
                deletion: {
                    id: 5,
                    author: "Firstname Lastname",
                    date: "2020-10-06T09:00:00Z",
                },
            },
        }),
    ],
    deletion: {
        id: 5,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
    },
});

const doc = new Document({
    sections: [
        {
            children: [
                new Table({
                    rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Existing cell")] }), cell] })],
                }),
            ],
        },
    ],
});
```

### Table Cell Properties Revisions

You can track changes to table cell properties (such as vertical alignment, text direction, borders, shading, etc.) by adding a `revision` property. The revision must include all previous property values.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph, VerticalAlignTable, TextDirection } from "docx";

const cell = new TableCell({
    children: [new Paragraph("Cell content")],
    verticalAlign: VerticalAlignTable.CENTER,
    textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
    revision: {
        id: 6,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
        verticalAlign: VerticalAlignTable.TOP,
        textDirection: TextDirection.LEFT_TO_RIGHT_TOP_TO_BOTTOM,
    },
});

const doc = new Document({
    sections: [
        {
            children: [new Table({ rows: [new TableRow({ children: [cell] })] })],
        },
    ],
});
```

### Cell Merge Revisions

You can track changes to cell merging (vertical merge) by using the `cellMerge` property.

```ts live
import { Document, Table, TableRow, TableCell, Paragraph } from "docx";

const cell = new TableCell({
    children: [new Paragraph("Merged cell")],
    cellMerge: {
        id: 7,
        author: "Firstname Lastname",
        date: "2020-10-06T09:00:00Z",
        verticalMerge: "cont", // or "rest", for the cell the merge starts at
    },
});

const doc = new Document({
    sections: [
        {
            children: [
                new Table({
                    rows: [
                        new TableRow({ children: [new TableCell({ children: [new Paragraph("Cell above")] })] }),
                        new TableRow({ children: [cell] }),
                    ],
                }),
            ],
        },
    ],
});
```

### Multiple Revisions on One Cell

A cell can have an `insertion`, a `deletion` and a `cellMerge` together, and docx writes each one it's given. Word reads them all and keeps them when it saves the document. If a cell has both an `insertion` and a `deletion`, **Accept All Changes** and **Reject All Changes** each remove it.

?> The OOXML schema allows only one of the three in a cell, so a strict validator, such as the Open XML SDK's, rejects a document with more than one. Give a cell only one if your document has to pass validation.

## Image Revisions

You can mark an `ImageRun` as inserted or deleted by passing an `insertion` or `deletion` property. This wraps the image run in a `<w:ins>` or `<w:del>` element so that Word displays it as a tracked change.

```ts live
import { Document, ImageRun, Paragraph, TextRun } from "docx";
import * as fs from "fs";

const doc = new Document({
    features: {
        trackRevisions: true,
    },
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Inserted image: "),
                        new ImageRun({
                            type: "png",
                            data: fs.readFileSync("./demo/assets/images/dog.png"),
                            transformation: { width: 120, height: 120 },
                            insertion: {
                                id: 30,
                                author: "Firstname Lastname",
                                date: "2020-10-06T09:00:00Z",
                            },
                        }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("Deleted image: "),
                        new ImageRun({
                            type: "png",
                            data: fs.readFileSync("./demo/assets/images/dog.png"),
                            transformation: { width: 120, height: 120 },
                            deletion: {
                                id: 31,
                                author: "Firstname Lastname",
                                date: "2020-10-06T09:00:00Z",
                            },
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

The `insertion` and `deletion` options accept the same properties as text track changes:

| Property | Type     | Notes    | Description                      |
| -------- | -------- | -------- | -------------------------------- |
| id       | `number` | Required | Unique revision ID               |
| author   | `string` | Required | Author of the change             |
| date     | `string` | Required | ISO 8601 timestamp of the change |

?> An `ImageRun` with both `insertion` and `deletion` was inserted and then deleted, such as by another author: its run is in a `<w:del>` inside the `<w:ins>`. If neither is provided, the image renders normally without track change markup.

## Equation Revisions

Put a `Math` or a `MathParagraph` in an `InsertedMath` or a `DeletedMath`, which come from `docx/math`, as [the rest of math](usage/math.md) does:

```ts live
import { Document, Paragraph } from "docx";
import { DeletedMath, InsertedMath, Math, MathRun } from "docx/math";

const change = { author: "Firstname Lastname", date: "2020-10-06T09:00:00Z" };

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new DeletedMath({ id: 1, ...change, children: [new Math({ children: [new MathRun("a-b")] })] }),
                        new InsertedMath({ id: 2, ...change, children: [new Math({ children: [new MathRun("a+b")] })] }),
                    ],
                }),
            ],
        },
    ],
});
```

?> `InsertedMath` and `DeletedMath` need docx 9.23.0.

## Content Control Revisions

Pass `insertion` or `deletion` to a `ContentControl` or a `BlockContentControl` to mark it as inserted or deleted. Word tracks its start and its end as two changes, so give each an id: `id` and `endId`. What is in it is tracked on its own, such as with an `InsertedTextRun`:

```ts live
import { ContentControl, Document, InsertedTextRun, Paragraph, TextRun } from "docx";

const change = { author: "Firstname Lastname", date: "2020-10-06T09:00:00Z" };

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Name: "),
                        new ContentControl({
                            type: "text",
                            insertion: { id: 1, endId: 3, ...change },
                            children: [new InsertedTextRun({ id: 2, text: "Jane Doe", ...change })],
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

With a `TextRun` in it instead, the content control was put around text that was already there.

One in [text that was moved](#moved-text) has a `moveFrom` or a `moveTo` instead.

?> Tracked changes to content controls need docx 9.26.0, which isn't released yet.

## Demo

### Track Revisions (Text)

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/track-changes/track-revisions.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/track-changes/track-revisions.ts_

### Track Change Images

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/track-changes/track-image-revisions.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/track-changes/track-image-revisions.ts_
