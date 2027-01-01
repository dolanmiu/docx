# Text Runs

!> TextRuns requires an understanding of [Paragraphs](usage/paragraph.md).

You can add multiple `text runs` in `Paragraphs`. This is the most verbose way of writing a `Paragraph` but it is also the most flexible:

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [new TextRun("My awesome text here for my university dissertation"), new TextRun("Foo Bar")],
                }),
            ],
        },
    ],
});
```

Text objects have methods inside which changes the way the text is displayed.

## Typographical Emphasis

More info [here](https://english.stackexchange.com/questions/97081/what-is-the-typography-term-which-refers-to-the-usage-of-bold-italics-and-unde)

### Bold

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "Foo Bar",
                            bold: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Italics

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "Foo Bar",
                            italics: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Underline

Underline has a few options

#### Options

| Property | Type                   | Notes    | Possible Values                                                                                                                                                           |
| -------- | ---------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| type     | `UnderlineType`        | Optional | SINGLE, WORD, DOUBLE, THICK, DOTTED, DOTTEDHEAV, DASH, DASHEDHEAV, DASHLONG, DASHLONGHEAV, DOTDASH, DASHDOTHEAVY, DOTDOTDAS, DASHDOTDOTHEAVY, WAVE, WAVYHEAVY, WAVYDOUBLE |
| color    | `string \| ThemeColor` | Optional | Color Hex values, or a color of the document's theme such as `{ theme: "accent1" }` (see [Themes](usage/themes.md#text-tables-and-borders-in-the-themes-colors))          |

**Example:**

```ts live
import { Document, Paragraph, TextRun, UnderlineType } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "and then underlined ",
                            underline: {
                                type: UnderlineType.DOUBLE,
                                color: "990011",
                            },
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

To do a simple vanilla underline:

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "and then underlined ",
                            underline: {},
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Emphasis Mark

`emphasisMark` puts a mark at each character of the text, as Chinese, Japanese and Korean do for emphasis. `emphasisMark: {}` adds a dot. For another mark, set its `type`:

| `type`                       | Mark                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------- |
| `EmphasisMarkType.DOT`       | A dot, over or under the text depending on its language. The default              |
| `EmphasisMarkType.COMMA`     | A comma (、) over the text. Word draws a circle in Korean and Traditional Chinese |
| `EmphasisMarkType.CIRCLE`    | A circle over the text                                                            |
| `EmphasisMarkType.UNDER_DOT` | A dot under the text                                                              |
| `EmphasisMarkType.NONE`      | No mark, for text whose style gives it one                                        |

```ts live
import { Document, EmphasisMarkType, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "and then emphasis mark",
                            emphasisMark: {},
                        }),
                        new TextRun({
                            text: "傍点",
                            emphasisMark: { type: EmphasisMarkType.COMMA },
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

?> `NONE`, `COMMA`, `CIRCLE` and `UNDER_DOT` need docx 9.25.0, which isn't released yet.

### Phonetic Guide (Ruby)

`RubyRun` writes a phonetic guide over text, such as furigana over kanji or pinyin over Chinese characters, as Word's **Phonetic Guide** does:

```ts live
import { Document, Paragraph, RubyRun, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new RubyRun({ text: "東京", ruby: "とうきょう", size: 24 }),
                        new TextRun({ text: "に", size: 24 }),
                        new RubyRun({ text: "行", ruby: "い", size: 24 }),
                        new TextRun({ text: "く", size: 24 }),
                    ],
                }),
            ],
        },
    ],
});
```

It takes the options of a `TextRun`. The guide is half the text's `size`, and is raised to be over text of that size, so the `size` is required, also where the text's style gives it.

?> `RubyRun` needs docx 9.23.0.

### Two Lines in One

`eastAsianLayout` gives a run Word's East Asian typography (`w:eastAsianLayout`). `twoLinesInOne` sets the run's text in two lines within one line, each at half the text's size, as Word's Two Lines in One does, and `brackets` draws `"round"`, `"square"`, `"angle"` or `"curly"` brackets around it. Runs next to each other with the same `group` are set together, so the two lines can be formatted differently.

```ts live
import { Document, Paragraph, TextRun, TwoLinesInOneBrackets } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({ text: "财政部", size: 32 }),
                        new TextRun({ text: "国家税务总局", size: 32, eastAsianLayout: { twoLinesInOne: true } }),
                        new TextRun({ text: "文件", size: 32 }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun({ text: "Meeting ", size: 32 }),
                        new TextRun({
                            text: "October 2026",
                            size: 32,
                            eastAsianLayout: { twoLinesInOne: true, brackets: TwoLinesInOneBrackets.ROUND },
                        }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun({ text: "One group: ", size: 32 }),
                        new TextRun({ text: "bold ", size: 32, bold: true, eastAsianLayout: { twoLinesInOne: true, group: 1 } }),
                        new TextRun({ text: "and italic", size: 32, italics: true, eastAsianLayout: { twoLinesInOne: true, group: 1 } }),
                    ],
                }),
            ],
        },
    ],
});
```

In text that runs down the page, `horizontalInVertical` sets the run's text across the line, as Word's Horizontal in Vertical does. Word ignores it on a run that is also `twoLinesInOne`. `fitToLine` (`w:vertCompress`) asks for that text to be squeezed into the line's width, but Word ignores it ([MS-OI29500](https://learn.microsoft.com/en-us/openspecs/office_standards/ms-oi29500/efbc3ed1-1349-4572-93a0-a4e0f71e2a8b)), so keep text set across the line to a character or two:

```ts live
import { Document, PageTextDirectionType, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            properties: {
                page: { textDirection: PageTextDirectionType.TOP_TO_BOTTOM_RIGHT_TO_LEFT },
            },
            children: [
                new Paragraph({
                    children: [
                        new TextRun("令和"),
                        new TextRun({ text: "8", eastAsianLayout: { horizontalInVertical: true } }),
                        new TextRun("年"),
                        new TextRun({ text: "10", eastAsianLayout: { horizontalInVertical: true } }),
                        new TextRun("月"),
                    ],
                }),
            ],
        },
    ],
});
```

### Fit Text

`fitText` squeezes or spreads a run's text so that it takes up the `width` given, in twips (1440 is an inch) or as a measure such as `"1in"`, as Word's Fit Text does (`w:fitText`). Labels fitted to one width line up what comes after them. Runs next to each other with the same `group` are fitted together, as one piece of text, to the first one's width, so it can be formatted differently. A run without a `group` is fitted on its own.

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({ children: [new TextRun({ text: "Name", fitText: { width: 1440 } }), new TextRun(": Jane Smith")] }),
                new Paragraph({ children: [new TextRun({ text: "Address", fitText: { width: 1440 } }), new TextRun(": 1 Harbour Road")] }),
                new Paragraph({
                    children: [new TextRun({ text: "Telephone number", fitText: { width: 1440 } }), new TextRun(": 01234 567890")],
                }),
                new Paragraph({
                    children: [
                        new TextRun({ text: "Date of ", fitText: { width: 1440, group: 1 } }),
                        new TextRun({ text: "birth", bold: true, fitText: { width: 1440, group: 1 } }),
                        new TextRun(": 1 April 1990"),
                    ],
                }),
            ],
        },
    ],
});
```

Word fits the text as it lays the page out. LibreOffice ignores `fitText`, and shows the text at its own width.

### Shading and Highlighting

```ts live
import { Document, Paragraph, ShadingType, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "shading",
                            shading: {
                                type: ShadingType.REVERSE_DIAGONAL_STRIPE,
                                color: "00FFFF",
                                fill: "FF0000",
                            },
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "highlighting",
                            highlight: "yellow",
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

See [demo/text/highlighting-text.ts](https://github.com/dolanmiu/docx/blob/master/demo/text/highlighting-text.ts) for highlighting examples, and [demo/text/shading-text.ts](https://github.com/dolanmiu/docx/blob/master/demo/text/shading-text.ts) for shading examples.

### Strike through

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "strike",
                            strike: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Double strike through

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "doubleStrike",
                            doubleStrike: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Superscript

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Normal text and "),
                        new TextRun({
                            text: "superScript",
                            superScript: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Subscript

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Normal text and "),
                        new TextRun({
                            text: "subScript",
                            subScript: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### All Capitals

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "allCaps",
                            allCaps: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Small Capitals

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "smallCaps",
                            smallCaps: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Vanish and SpecVanish

You may want to hide your text in your document.

`Vanish` should affect the normal display of text, but an application may have settings to force hidden text to be displayed.

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("This text is shown. "),
                        new TextRun({
                            text: "This text will be hidden",
                            vanish: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

Set `vanish: false` to show text that its style hides.

`SpecVanish` is for a paragraph's mark, together with `vanish`, which you set with the paragraph's `run` option. Hiding a paragraph's mark runs the paragraph on into the next one, and `specVanish` keeps them joined even when hidden text is shown. This is Word's style separator: a heading can share a line with the text after it, and the Table of Contents still lists only the heading. On its own, `specVanish` doesn't hide anything.

```ts live
import { Document, HeadingLevel, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    heading: HeadingLevel.HEADING_1,
                    run: { vanish: true, specVanish: true },
                    children: [new TextRun("Introduction.")],
                }),
                new Paragraph({
                    children: [new TextRun(" This text is on the same line as the heading.")],
                }),
            ],
        },
    ],
});
```

## Break

Sometimes you would want to put text underneath another line of text but inside the same paragraph.

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Text before the break"),
                        new TextRun({
                            text: "break",
                            break: 1,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

Adding two breaks:

```ts live
import { Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Text before the break"),
                        new TextRun({
                            text: "break",
                            break: 2,
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

### Line breaks in a string

A line ending in a run's text starts a new line in the same paragraph, as `break` does. A line feed (`\n`), a Windows line ending (`\r\n`), a carriage return (`\r`) and a vertical tab (`\v`, the character Word uses for a manual line break) each write one break. Empty lines and the spaces a line starts with are kept, so text such as indented JSON keeps its shape.

?> Line breaks from line endings need docx 9.19.0. Earlier versions write the line endings in the text, where Word shows each as a space, and drop a `\v`.

```ts live
import { Document, Paragraph, TextRun } from "docx";

const text = "Packing list\r\n  Paper\r\n  Ink\r\n\r\nReady to ship";

const doc = new Document({
    sections: [{ children: [new Paragraph({ children: [new TextRun(text)] })] }],
});
```

A line ending at the end of the text writes a break there too, so the paragraph ends with an empty line. Trim the text first if you don't want one.

## Hyphens

`NoBreakHyphen` is a hyphen that a line never breaks at, the character Word inserts for Ctrl+Shift+-. It keeps a negative number or a hyphenated name on one line. `SoftHyphen` is an optional hyphen: it's hidden unless Word breaks the line there.

```ts live
import { Document, NoBreakHyphen, Paragraph, SoftHyphen, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [new TextRun({ children: ["The balance is ", new NoBreakHyphen(), "1,234.56"] })],
                }),
                new Paragraph({
                    children: [new TextRun({ children: ["Extra", new SoftHyphen(), "ordinary"] })],
                }),
            ],
        },
    ],
});
```
