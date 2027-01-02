# Styling with JS

## Example

```ts live
import { AlignmentType, Document, HeadingLevel, Paragraph, TextRun } from "docx";

const para = new Paragraph({
    text: "To whom it may concern:",
    heading: HeadingLevel.HEADING_2,
    alignment: AlignmentType.CENTER,
});

const name = new TextRun({
    text: "Name:",
    bold: true,
    font: "Calibri",
    allCaps: true,
});

const doc = new Document({
    sections: [
        {
            children: [para, new Paragraph({ children: [name] })],
        },
    ],
});
```

## Available Options

### Run formatting

- `bold`, `italics`, `smallCaps`, `allCaps`, `strike`, `doubleStrike`, `subScript`, `superScript`: Set the formatting property to true
- `underline({type="single", color=null})`: Set the underline style and color
- `emphasisMark({type="dot"})`: Set the emphasis mark style
- `color(color)`: Set the text color, using 6 hex characters for RRGGBB (no leading `#`)
- `size(halfPts)`: Set the font size, measured in half-points
- `font(name)` or `font({ascii, cs, eastAsia, hAnsi, hint})`: Set the run's font, or `font({ theme: "headings" })` or `font({ theme: "body" })` for one of the fonts of the document's [theme](usage/themes.md)
- `style(name)`: Apply a named run style
- `characterSpacing(value)`: Set the character spacing adjustment (in TWIPs)

### Paragraph formatting

- `heading1`, `heading2`, `heading3`, `heading4`, `heading5`, `title`: apply the appropriate style to the paragraph
- `left`, `center`, `right`, `justified`: set the paragraph's alignment
- `thematicBreak`, `pageBreak`: Insert a thick rule or a page break beneath the paragraph
- `leftTabStop(position)`: Add a left tab stop (measured in TWIPs from the left)
- `maxRightTabStop`: Add a right tab stop at the far right
- `bullet`: Use the default bullet style
- `setNumbering(numbering, indentLevel)`: Use a custom numbering format for the paragraph
- `style(name)`: Apply a named paragraph style
- `indent(start, hanging=0)`: Set the paragraph's indent level (in TWIPs)
- `spacing({before=0, after=0, line=0})`: Set the line and before/after on the paragraph. Before/after is measured in TWIPs, line is measured in 240ths of a line

Paragraph styles have all the run formatting methods, except `style()`, and `left()`, `center()`, `right()`, `justified()`, `thematicBreak()`, `leftTabStop(position)`, `maxRightTabStop()`, `indent(start, hanging=0)`, and `spacing({before=0, after=0, line=0})` methods.

## Detailed guide

There are 4 items in `docx` that can be styled:

- Characters: Attributes that can change within a paragraph. e.g., bold, italics, etc.
- Paragraphs: Attributes like indent, text alignment, line spacing, etc.
- Tables: Border styles, table formats, etc.
- List items: These are the numbers and bullets that are automatically inserted

There are a few different ways of styling this content in `docx`, which somewhat resemble the HTML/CSS approach. In order of greatest to lowest priority:

1.  Direct formatting (inline formatting)
2.  Declarative Styles (similar to external CSS)
3.  Document defaults (similar to a `*` rule in CSS)

Unlike CSS, less specific rules don't _necessarily_ override parent rules. The rules are a bit wonky, but if you're interested, see the [advanced formatting section](#Advanced formatting).

### Direct formatting (inline formatting)

This is the type of formatting that your uncle uses when he types out documents: _N ... a ... m ... e ... :_ Then he grabs the mouse, highlights _Name:_ and moves over to the **B** for bold. This manner of formatting results in markup that is similar to writing `<span style="bold: true">Name:</span>` if you were typing out HTML. `docx` (the format) allows you to specify this for any of the four types of items. `docx` (the library) only supports this type of formatting for paragraphs and characters, using a _fluent_ api. Thus you could do:

```ts live
import { Document, Paragraph, TextRun } from "docx";

const name = new TextRun({
    text: "Name:",
    bold: true,
    font: "Calibri",
    allCaps: true,
});

const doc = new Document({
    sections: [
        {
            children: [new Paragraph({ children: [name, new TextRun(" Clippy")] })],
        },
    ],
});
```

Or for paragraph formatting:

```ts live
import { AlignmentType, Document, HeadingLevel, Paragraph } from "docx";

const para = new Paragraph({
    text: "To whom it may concern:",
    heading: HeadingLevel.HEADING_2,
    alignment: AlignmentType.CENTER,
});

const doc = new Document({
    sections: [
        {
            children: [para],
        },
    ],
});
```

### Declarative Styles (similar to external CSS)

`docx` files contain a styles section separate from the main content, much like how HTML includes CSS files. Unlike CSS, `docx` distinguishes between styles meant for tables (which show up in the table formatting toolbar), styles for lists (which show up under bullets and numbering), and styles for runs and paragraphs, which show up as dropdowns offering standard styles, like "Heading 1", "Caption", or any custom styles defined in that document. <!-- TODO: add pictures of the panes -->. `docx` allows you to define these styles using a fluent interface as well.

To add styles, define your custom styles in the `document`:

```ts live
import { Document, HeadingLevel, Paragraph, UnderlineType } from "docx";

// The first argument is an ID you use to apply the style to paragraphs
// The second argument is a human-friendly name to show in the UI
const doc = new Document({
    creator: "Clippy",
    title: "Sample Document",
    description: "A brief example of using docx",
    styles: {
        paragraphStyles: [
            {
                id: "myWonkyStyle",
                name: "My Wonky Style",
                basedOn: "Normal",
                next: "Normal",
                quickFormat: true,
                run: {
                    italics: true,
                    color: "999999",
                },
                paragraph: {
                    spacing: {
                        line: 276,
                    },
                    indent: {
                        left: 720,
                    },
                },
            },
            {
                id: "Heading2",
                name: "Heading 2",
                basedOn: "Normal",
                next: "Normal",
                quickFormat: true,
                run: {
                    size: 26,
                    bold: true,
                    color: "999999",
                    underline: {
                        type: UnderlineType.DOUBLE,
                        color: "FF0000",
                    },
                },
                paragraph: {
                    spacing: {
                        before: 240,
                        after: 120,
                    },
                },
            },
        ],
    },
    sections: [
        {
            children: [
                new Paragraph({
                    text: "A heading in the Heading 2 style",
                    heading: HeadingLevel.HEADING_2,
                }),
                new Paragraph({
                    text: "A paragraph in My Wonky Style",
                    style: "myWonkyStyle",
                }),
            ],
        },
    ],
});
```

**Note**: If you are using the `.headingX` or `.title` methods of paragraphs, you must make sure to define `HeadingX` or `Title` styles for these. Otherwise they'll show up un-styled :(. If you are using the `.bullet` or `.setNumbering` methods, you need to define a `ListParagraph` style or the numbers may not show up.

### Alternate style names and automatic updates

| Property       | Type                | Notes                                                                                                                                                                    |
| -------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `aliases`      | `readonly string[]` | Alternate names for the style. An alias can't contain a comma. An empty list leaves out the aliases element.                                                             |
| `autoRedefine` | `boolean`           | Word's **Automatically update** setting for paragraph styles. With it enabled, manually formatting a paragraph updates the style and every other paragraph that uses it. |

?> `aliases` and `autoRedefine` need docx 9.26.0, which isn't released yet.

In Word's **Modify Style** dialog, the **Name** field can contain `Heading 1,h1,Chapter`. Type `h1` or `Chapter` in **Apply Styles** (Ctrl+Shift+S) to apply Heading 1. The same dialog has the **Automatically update** checkbox.

```ts
const doc = new Document({
    styles: {
        default: {
            heading1: { name: "Heading 1", aliases: ["h1", "Chapter"], autoRedefine: true },
        },
    },
    sections: [{ children: [new Paragraph({ text: "Introduction", heading: HeadingLevel.HEADING_1 })] }],
});
```

### Document defaults

Setting document defaults acts like a `*` rule in CSS: it applies to every paragraph and run in the document, but at a low priority level. Other styles affecting this property will override these defaults.

### The Normal style

Paragraphs that don't name a style use the default paragraph style, `Normal`, which the headings and other built-in styles are based on. `docx` writes a `Normal` with no formatting of its own, so paragraphs take the document defaults. To format it, give a paragraph style with the id `Normal`. It takes the place of `docx`'s and stays the default:

```ts live
import { Document, Paragraph } from "docx";

const doc = new Document({
    styles: {
        paragraphStyles: [{ id: "Normal", name: "Normal", run: { font: "Calibri", size: 22 } }],
    },
    sections: [
        {
            children: [new Paragraph("A paragraph in the Normal style, in 11 point Calibri")],
        },
    ],
});
```

### Table styles

A table style formats whole tables: their borders, shading and cell margins, and the paragraphs and text in them. Give it in `tableStyles`, and give its id as a table's `style`. Every table in the style can then be changed at once, in `docx` or in Word's Table Design tab, which borders set on each table can't.

?> `tableStyles` needs docx 9.19.0.

```ts live
import { BorderStyle, Document, Paragraph, Table, TableCell, TableRow } from "docx";

const border = { style: BorderStyle.SINGLE, size: 4, color: "auto" };

const row = (...texts: string[]) => new TableRow({ children: texts.map((text) => new TableCell({ children: [new Paragraph(text)] })) });

const doc = new Document({
    styles: {
        tableStyles: [
            {
                // Word's own Table Grid: thin single lines all round and between the cells
                id: "TableGrid",
                name: "Table Grid",
                basedOn: "TableNormal",
                paragraph: { spacing: { after: 0 } },
                table: {
                    borders: { top: border, left: border, bottom: border, right: border, insideHorizontal: border, insideVertical: border },
                },
            },
            {
                // Table Grid's borders, with shading, wider cell margins and blue text
                id: "ShadedGrid",
                name: "Shaded Grid",
                basedOn: "TableGrid",
                run: { color: "1F4E79" },
                table: {
                    shading: { fill: "D9E2F3" },
                    margins: { top: 60, bottom: 60, left: 180, right: 180 },
                },
            },
        ],
    },
    sections: [
        {
            children: [
                new Table({ style: "TableGrid", rows: [row("Fruit", "Price"), row("Apple", "£1.00"), row("Pear", "£1.20")] }),
                new Paragraph(""),
                new Table({ style: "ShadedGrid", rows: [row("Vegetable", "Price"), row("Carrot", "£0.40"), row("Leek", "£0.90")] }),
            ],
        },
    ],
});
```

A table style takes the options of other styles, such as `name`, `basedOn` and `uiPriority`, and:

| Property           | Type                                                                                        | Notes                                                                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| id                 | `string`                                                                                    | Required. The id tables give as their `style`                                                                                                                                                                |
| paragraph          | The options of [paragraph styles](#declarative-styles-similar-to-external-css)' `paragraph` | Optional. The formatting of the paragraphs in the table                                                                                                                                                      |
| run                | The options of paragraph styles' `run`                                                      | Optional. The formatting of the text in the table                                                                                                                                                            |
| table              | `{ alignment, borders, cellSpacing, indent, margins, shading }`                             | Optional. The formatting of the table: the options of a [table](usage/tables.md) with these names, and the shading behind its cells. Word doesn't allow a table's other options, such as `width`, in a style |
| conditionalFormats | `{ firstRow, oddRows, ... }`                                                                | Optional. The formatting of parts of the table. See [Header rows and banded rows](#header-rows-and-banded-rows)                                                                                              |

Base a table style on `TableNormal`, Normal Table, to keep the cell margins Word gives the tables it makes: 0.075 inches on the left and right. A style that isn't based on it gives cells no margins in Word, unless it gives `margins` itself.

A style without `borders`, or with `borders` that give no side, has the borders of the style it is based on, as Shaded Grid has Table Grid's. Once `borders` gives a side, only the sides given are written, and Word takes them in place of all the borders of the style it is based on, so a side that isn't given has none. To change one side, give every side the tables should have, and to take them all away, give `TableBorders.NONE`.

Word keeps the cell margins of its own Normal Table, the style of tables without a `style`, whatever margins a document gives it. To give every table other margins in Word, give them a style of your own.

#### Header rows and banded rows

`conditionalFormats` gives parts of a table their own formatting, such as a dark header row and shading behind every other row, as **Apply formatting to** does in Word's Modify Style dialog. Word keeps it right as rows are added, moved and sorted, which shading set on each cell can't.

```ts live
import { Document, Paragraph, Table, TableCell, TableRow } from "docx";

const row = (...texts: string[]) => new TableRow({ children: texts.map((text) => new TableCell({ children: [new Paragraph(text)] })) });

const doc = new Document({
    styles: {
        tableStyles: [
            {
                id: "Banded",
                name: "Banded",
                basedOn: "TableNormal",
                conditionalFormats: {
                    firstRow: { run: { bold: true, color: "FFFFFF" }, cell: { shading: { fill: "1F4E79" } } },
                    evenRows: { cell: { shading: { fill: "D9E2F3" } } },
                },
            },
        ],
    },
    sections: [
        {
            children: [
                new Table({
                    style: "Banded",
                    tableLook: { firstRow: true },
                    rows: [row("Fruit", "Price"), row("Apple", "£1.00"), row("Pear", "£1.20"), row("Plum", "£0.80")],
                }),
            ],
        },
    ],
});
```

The preview on this page leaves out the formatting of parts, so download the document to see it in Word.

The parts are `firstRow`, `lastRow`, `firstColumn`, `lastColumn`, `oddRows`, `evenRows`, `oddColumns`, `evenColumns`, `topLeftCell`, `topRightCell`, `bottomLeftCell` and `bottomRightCell`. Each takes `paragraph` and `run`, as the style does, and `cell`: `{ borders, margins, shading, verticalAlign }`. Its `borders` are those around the part, and `insideHorizontal` and `insideVertical` are the lines between its cells. Word applies `margins` and `verticalAlign` to whole rows, even those of a column or a corner cell. A header row isn't counted in the odd and even rows.

A table's [`tableLook`](usage/tables.md#table-look-conditional-formatting) says which parts have their formatting: the first and last rows and columns it turns on, and the odd and even rows and columns unless it turns them off. A corner cell has its formatting only when the table turns on both the row and the column it is in, so `topLeftCell` needs `firstRow` and `firstColumn`. In a table without a `tableLook`, Word formats the first row, the first column, and the odd and even rows.

?> `conditionalFormats` needs docx 9.26.0, which isn't released yet.

## Advanced formatting

### Style inheritance

Styles may define a `basedOn` attribute that references another style of the same type. In this case, any unspecified properties are inherited from the parent style.

### Interactions between the 4 items

In addition to the 3-layer hierarchy spelled above, there is some interaction between the 4 items that you can style.
For instance numbering styles may also specify some styling for paragraphs (typically indentation and tab stops); paragraphs may specify character formatting (e.g., heading font sizes); etc.

The elements that each style may affect are summarized in the table below. So, e.g., table styles may specify table formatting, paragraph formatting, and character formatting.

| Style type        | Table | Paragraph | List item | Characters |
| :---------------- | :---: | :-------: | :-------: | :--------: |
| Document defaults |       |     X     |           |     X      |
| Table             |   X   |     X     |           |     X      |
| Paragraph         |       |     X     |     X     |     X      |
| Numbering         |       |     X     |     X     |            |
| Character         |       |           |           |     X      |
| Direct formatting |   X   |     X     |     X     |     X      |

To determine the value of a styling property, you must first identify whether it's a table, paragraph, list item, or character property. E.g., numbering definition is a list item property. Then you need to find the last row in the table for which that property has an "X" and the document has formatting of that type. So if a particular run was in a paragraph whose style specified color as `FF0000`, but it also had a character style specifying color as `00DD00`, then the character style (lower down on the table) would trump, and the character would have color `00DD00`.

### Toggle properties

The following properties are treated in a special manner; they're called toggle properties:

- Bold
- All caps
- Small caps
- Italics
- Single strike-through
- Hidden
- Imprint
- Emboss
- Character outline
- Character shadow

For these properties, the rules state the following conflict resolution in case the property is specified at multiple points for the same item:

- Direct formatting trumps all if specified (either true or false)
- Otherwise, if the property is true in document defaults, the property is set to true
- Otherwise, the property's value is an XOR of its effective table, paragraph, and character values. (So specifying bold `true` on a table style and a paragraph style would result in non-bold text if a paragraph inside the table had that style)

## Examples

### Declarative styles

Importing Images from file system path

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/styles/default-styles.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/styles/default-styles.ts_
