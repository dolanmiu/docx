import { describe, expect, it } from "vitest";

import {
    AlignmentType,
    BorderStyle,
    ColumnBreak,
    HeightRule,
    type IBorderOptions,
    LineRuleType,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableLayoutType,
    TableRow,
    TextRun,
    VerticalAlignTable,
    WidthType,
} from "docx";
import { formatted } from "tests/html";

import { htmlToContent } from "./html-to-content";

const html = (source: string): string => formatted(htmlToContent(source));
const text = (value: string, options: Omit<ConstructorParameters<typeof TextRun>[0] & object, "children" | "text"> = {}): TextRun =>
    new TextRun({ ...options, children: [value] });
const cell = (value: string, options: Omit<ConstructorParameters<typeof TableCell>[0], "children"> = {}): TableCell =>
    new TableCell({ ...options, children: value === "" ? [] : [new Paragraph({ children: [text(value)] })] });
const row = (...cells: readonly TableCell[]): TableRow => new TableRow({ children: cells });
/** The hidden paragraph between two tables */
const separator = (): Paragraph => new Paragraph({ run: { vanish: true } });
const NONE = { style: BorderStyle.NONE, size: 0, color: "auto" } as const;
const SINGLE = { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 0 } as const;

/** The text of each cell of each row of the first table, as Word reads them, with merged cells' continuations as "^" */
const grid = (source: string): readonly (readonly string[])[] => {
    const written = html(source);
    return [...written.matchAll(/<w:tr>(.*?)<\/w:tr>/g)].map(([, cells]) =>
        [...cells.matchAll(/<w:tc>(.*?)<\/w:tc>/g)].map(([, content]) => {
            const span = /<w:gridSpan w:val="(\d+)"\/>/.exec(content)?.[1];
            const continued = content.includes('<w:vMerge w:val="continue"/>');
            const value = [...content.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map(([, part]) => part).join("");
            return `${continued ? "^" : value}${span ? `*${span}` : ""}`;
        }),
    );
};

describe("htmlToContent: tables", () => {
    it("writes a table with its rows and cells, with Word's borders when the HTML gives it none", () => {
        expect(html("<table><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></table>")).toBe(
            formatted([new Table({ rows: [row(cell("a"), cell("b")), row(cell("c"), cell("d"))] })]),
        );
    });

    describe("next to each other, which Word joins into one", () => {
        const table = (value: string): Table => new Table({ rows: [row(cell(value))] });

        it("writes a hidden paragraph between them, and none before or after them", () => {
            expect(
                html("<table><tr><td>a</td></tr></table>\n<div><table><tr><td>b</td></tr></table></div><table><tr><td>c</td></tr></table>"),
            ).toBe(formatted([table("a"), separator(), table("b"), separator(), table("c")]));
        });

        it("writes one when what is between them isn't shown, as in Word's own HTML", () => {
            expect(
                html(
                    "<table><tr><td>a</td></tr></table><p class=MsoNormal style='display:none;mso-hide:all'><o:p>&nbsp;</o:p></p><table><tr><td>b</td></tr></table>",
                ),
            ).toBe(formatted([table("a"), separator(), table("b")]));
        });

        it("writes one between tables in a cell", () => {
            expect(html("<table><tr><td><table><tr><td>a</td></tr></table><table><tr><td>b</td></tr></table></td></tr></table>")).toBe(
                formatted([new Table({ rows: [row(new TableCell({ children: [table("a"), separator(), table("b")] }))] })]),
            );
        });

        it("writes one before a table that starts a page, with the break still in the table", () => {
            expect(html('<table><tr><td>a</td></tr></table><table style="page-break-before: always"><tr><td>b</td></tr></table>')).toBe(
                formatted([
                    table("a"),
                    separator(),
                    new Table({
                        rows: [row(new TableCell({ children: [new Paragraph({ pageBreakBefore: true, children: [text("b")] })] }))],
                    }),
                ]),
            );
        });

        it("writes none when a paragraph is between them, such as a caption or an empty one", () => {
            expect(html("<table><tr><td>a</td></tr></table><p></p><table><tr><td>b</td></tr></table>")).toBe(
                formatted([table("a"), new Paragraph({}), table("b")]),
            );
            expect(html("<table><tr><td>a</td></tr></table><table><caption>c</caption><tr><td>b</td></tr></table>")).not.toContain(
                "w:vanish",
            );
        });
    });

    describe("the margins above and below it, which Word's tables have no space for", () => {
        const table = (): Table => new Table({ rows: [row(cell("c"))] });
        const paragraph = (value: string, options: ConstructorParameters<typeof Paragraph>[0] & object = {}): Paragraph =>
            new Paragraph({ ...options, children: [text(value)] });
        const source = (style: string, caption = ""): string => `<table style="${style}">${caption}<tr><td>c</td></tr></table>`;

        it.each([
            ["both", "margin: 20pt 0 10pt", { spacing: { after: 400 } }, { spacing: { before: 200 } }],
            ["one above it", "margin-top: 20pt", { spacing: { after: 400 } }, {}],
            ["one below it", "margin-bottom: 10pt", {}, { spacing: { before: 200 } }],
            ["margins of 0", "margin: 0", {}, {}],
            ["negative margins", "margin: -20pt 0", {}, {}],
        ])("writes them as the space after the paragraph before it and before the one after it: %s", (_, style, above, below) => {
            expect(html(`<p>a</p>${source(style)}<p>b</p>`)).toBe(formatted([paragraph("a", above), table(), paragraph("b", below)]));
        });

        it("joins them with the margins of those paragraphs, so the larger of the two is written", () => {
            const between = (margin: string): string =>
                html(`<p style="margin-bottom: ${margin}">a</p>${source("margin: 20pt 0")}<p style="margin-top: ${margin}">b</p>`);
            const written = (space: number): string =>
                formatted([paragraph("a", { spacing: { after: space } }), table(), paragraph("b", { spacing: { before: space } })]);
            expect(between("30pt")).toBe(written(600));
            expect(between("5pt")).toBe(written(400));
        });

        it("joins them with the margins of the block it is the first or last in, and adds that block's padding", () => {
            const between = (block: string): string => html(`<p>a</p><div style="${block}">${source("margin: 20pt 0")}</div><p>b</p>`);
            const written = (space: number): string =>
                formatted([paragraph("a", { spacing: { after: space } }), table(), paragraph("b", { spacing: { before: space } })]);
            expect(between("margin: 30pt 0")).toBe(written(600));
            expect(between("margin: 10pt 0")).toBe(written(400));
            expect(between("margin: 10pt 0; padding: 5pt 0")).toBe(written(700));
            // Padding keeps a paragraph's margin and the table apart, so both are written
            expect(html(`<p style="margin-bottom: 12pt">a</p><div style="padding-top: 24pt">${source("")}</div>`)).toBe(
                formatted([paragraph("a", { spacing: { after: 720 } }), table()]),
            );
        });

        it("writes them around the table and its caption", () => {
            const caption = (options: ConstructorParameters<typeof Paragraph>[0] & object): Paragraph =>
                paragraph("d", { alignment: AlignmentType.CENTER, ...options });
            expect(html(`<p>a</p>${source("margin: 20pt 0 10pt", "<caption>d</caption>")}<p>b</p>`)).toBe(
                formatted([
                    paragraph("a"),
                    caption({ keepNext: true, spacing: { before: 400 } }),
                    table(),
                    paragraph("b", { spacing: { before: 200 } }),
                ]),
            );
            expect(html(`<p>a</p>${source("margin: 20pt 0 10pt; caption-side: bottom", "<caption>d</caption>")}<p>b</p>`)).toBe(
                formatted([paragraph("a", { spacing: { after: 400 } }), table(), caption({ spacing: { after: 200 } }), paragraph("b")]),
            );
        });

        it("adds a caption's own margins to those of the paragraphs next to it, as they are inside the table's", () => {
            const caption = (options: ConstructorParameters<typeof Paragraph>[0] & object): Paragraph =>
                paragraph("d", { alignment: AlignmentType.CENTER, ...options });
            expect(html(`<p style="margin-bottom: 12pt">a</p>${source("", '<caption style="margin-top: 12pt">d</caption>')}`)).toBe(
                formatted([paragraph("a", { spacing: { after: 240 } }), caption({ keepNext: true, spacing: { before: 480 } }), table()]),
            );
            const below = source("caption-side: bottom", '<caption style="margin-bottom: 24pt">d</caption>');
            expect(html(`${below}<p style="margin-top: 12pt">b</p>`)).toBe(
                formatted([table(), caption({ spacing: { after: 480 } }), paragraph("b", { spacing: { before: 720 } })]),
            );
            // The table's own margin still joins the paragraph's
            const above = source("margin-top: 20pt", '<caption style="margin-top: 5pt">d</caption>');
            expect(html(`<p style="margin-bottom: 12pt">a</p>${above}`)).toBe(
                formatted([paragraph("a", { spacing: { after: 240 } }), caption({ keepNext: true, spacing: { before: 500 } }), table()]),
            );
        });

        it("adds nothing after the caption below a table that is positioned", () => {
            const caption = paragraph("d", { alignment: AlignmentType.CENTER, spacing: { after: 200 } });
            const positioned = source("caption-side: bottom; position: absolute", '<caption style="margin-bottom: 10pt">d</caption>');
            expect(html(`${positioned}<p style="margin-top: 10pt">b</p>`)).toBe(
                formatted([table(), caption, paragraph("b", { spacing: { before: 200 } })]),
            );
        });

        it("writes those between two tables in the paragraph that keeps them apart, shown as a line a point high", () => {
            const apart = (space: number): string =>
                formatted([
                    table(),
                    // With no space after it, which it would have from the document's styles
                    new Paragraph({ spacing: { before: space - 20, after: 0, line: 20, lineRule: LineRuleType.EXACT } }),
                    table(),
                ]);
            expect(html(source("margin-bottom: 20pt") + source("margin-top: 10pt"))).toBe(apart(400));
            expect(html(source("") + source("margin-top: 10pt"))).toBe(apart(200));
            expect(html(`<div style="padding-bottom: 5pt">${source("margin-bottom: 20pt")}</div>${source("margin-top: 10pt")}`)).toBe(
                apart(700),
            );
        });

        it.each([
            ["a list item", "<ul><li>", "</li></ul>"],
            ["a blockquote", "<blockquote>", "</blockquote>"],
            ["a table cell", "<table><tr><td>", "</td></tr></table>"],
        ])("writes them in %s", (_, open, close) => {
            const spacings = html(`${open}<p>a</p>${source("margin: 20pt 0 10pt")}<p>b</p>${close}`).match(/<w:spacing [^>]*>/g);
            expect(spacings).toEqual(['<w:spacing w:after="400"/>', '<w:spacing w:before="200"/>']);
        });

        it("joins them with the margins in the same inline block, and not with those outside it", () => {
            const block = `${source("margin: 20pt 0")}<p style="margin: 30pt 0">a</p>${source("margin: 20pt 0")}`;
            expect(html(`<div style="margin: 40pt 0"><span style="display: inline-block">${block}</span></div><p>b</p>`)).toBe(
                formatted([
                    table(),
                    paragraph("a", { spacing: { before: 600, after: 600 } }),
                    table(),
                    paragraph("b", { spacing: { before: 1200 } }),
                ]),
            );
        });

        it("leaves out those with no paragraph to go in: at the start, at the end and at a page break", () => {
            expect(html(source("margin: 20pt 0"))).toBe(formatted([table()]));
            const broken = (margin: string): string =>
                html(`<p>a</p>${source(`${margin}break-before: page; break-after: page`)}<p>b</p>${source(`${margin}break-before: page`)}`);
            expect(broken("margin: 20pt 0; ")).toBe(broken(""));
            const tables = (margin: string): string => html(source(margin) + source(`${margin}break-before: page`));
            expect(tables("margin: 20pt 0; ")).toBe(tables(""));
        });
    });

    it("writes <th> bold and centred, as a browser does", () => {
        expect(html("<table><tr><th>a</th></tr></table>")).toBe(
            formatted([
                new Table({
                    rows: [
                        new TableRow({
                            tableHeader: true,
                            children: [
                                new TableCell({
                                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [text("a", { bold: true })] })],
                                }),
                            ],
                        }),
                    ],
                }),
            ]),
        );
    });

    describe("a <th>'s alignment", () => {
        /** The alignment of the paragraph with the text */
        const alignmentOf = (source: string, value = "a"): string | undefined =>
            new RegExp(`<w:p>(?:<w:pPr>(?:(?!</w:pPr>).)*?<w:jc w:val="(\\w+)"/></w:pPr>)?<w:r>(?:(?!<w:p>).)*>${value}</w:t>`).exec(
                html(source),
            )?.[1];

        it.each([
            ["the table", 'style="text-align: right"', "", ""],
            ["the row group", "", 'align="right"', ""],
            ["the row", "", "", 'align="right"'],
            ["the row, in CSS", "", "", 'style="text-align: right"'],
        ])("is that of %s when it has one", (_, table, group, tableRow) => {
            for (const name of ["thead", "tbody"]) {
                expect(alignmentOf(`<table ${table}><${name} ${group}><tr ${tableRow}><th>a</th></tr></${name}></table>`)).toBe("right");
            }
        });

        it("is that of the text around the table, which the table inherits, but not of a <center> or align around it", () => {
            const table = "<table><tr><th>a</th></tr></table>";
            expect(alignmentOf(`<div style="text-align: left">${table}</div>`)).toBe("left");
            expect(alignmentOf(`<div style="text-align: justify">${table}</div>`)).toBe("both");
            expect(alignmentOf(`<div align="right">${table}</div>`)).toBe("center");
            expect(alignmentOf(`<div align="left">${table}</div>`)).toBe("center");
        });

        it.each(["start", "initial", "inherit", "unset"])("is the center when its table's is %s, as with none", (align) => {
            expect(alignmentOf(`<table style="text-align: ${align}"><tr><th>a</th></tr></table>`)).toBe("center");
        });

        it.each([
            ['align="left"', "left"],
            ['style="text-align: center"', "center"],
            ['style="text-align: start"', "start"],
            // Bootstrap's
            ['style="text-align: inherit; text-align: -webkit-match-parent"', "right"],
        ])("is its own with %s", (attributes, alignment) => {
            expect(alignmentOf(`<table><tr align="right"><th ${attributes}>a</th></tr></table>`)).toBe(alignment);
        });

        it("is that of its row in a right-to-left table, on the side of the page it says", () => {
            // Word reads the left of a right-to-left paragraph as its start, on the right
            expect(alignmentOf('<table dir="rtl"><tr align="right"><th>a</th></tr></table>')).toBe("left");
            expect(alignmentOf('<table dir="rtl"><tr><th>a</th></tr></table>')).toBe("center");
        });

        it("places the tables in it when it is from align, but not when it is the center for want of another", () => {
            const inHeader = (attributes: string): string =>
                html(`<table><tr ${attributes}><th><table><tr><td>a</td></tr></table></th></tr></table>`);
            expect(inHeader('align="right"')).toMatch(/<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc w:val="right"\/>/);
            expect(inHeader('style="text-align: right"')).not.toMatch(/<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc/);
            expect(inHeader("")).not.toMatch(/<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc/);
        });
    });

    it("places cells as HTML does, each in the first column cells above don't span", () => {
        expect(
            grid(
                '<table><tr><td rowspan="2">a</td><td colspan="2">b</td></tr><tr><td>c</td><td>d</td></tr><tr><td>e</td><td>f</td><td>g</td></tr></table>',
            ),
        ).toEqual([
            ["a", "b*2"],
            ["^", "c", "d"],
            ["e", "f", "g"],
        ]);
    });

    it("merges cells across rows and columns at once", () => {
        expect(grid('<table><tr><td rowspan="2" colspan="2">a</td><td>b</td></tr><tr><td>c</td></tr></table>')).toEqual([
            ["a*2", "b"],
            ["^*2", "c"],
        ]);
    });

    it("gives rows with fewer cells empty cells at their end, so each has as many columns as the table", () => {
        expect(
            grid("<table><tr><th>a</th><th>b</th><th>c</th></tr><tr><td>d</td><td>e</td></tr><tr></tr><tr><td>f</td></tr></table>"),
        ).toEqual([
            ["a", "b", "c"],
            ["d", "e", ""],
            ["", "", ""],
            ["f", "", ""],
        ]);
    });

    it("gives a row the cells it needs around those that cells above span", () => {
        expect(grid('<table><tr><td>a</td><td>b</td><td rowspan="2">c</td></tr><tr><td>d</td></tr></table>')).toEqual([
            ["a", "b", "c"],
            ["d", "", "^"],
        ]);
    });

    it("spans the rest of the rows' group with rowspan=0, and no further than the group with a bigger rowspan", () => {
        expect(
            grid(
                '<table><tbody><tr><td rowspan="0">a</td><td>b</td></tr><tr><td>c</td></tr></tbody><tbody><tr><td rowspan="9">d</td><td>e</td></tr></tbody></table>',
            ),
        ).toEqual([
            ["a", "b"],
            ["^", "c"],
            ["d", "e"],
        ]);
    });

    it("reads a colspan or rowspan that isn't a number, or is negative, as 1, and a colspan of more than a thousand as a thousand", () => {
        expect(grid('<table><tr><td colspan="x">a</td><td rowspan="-2">b</td><td colspan="0">c</td></tr></table>')).toEqual([
            ["a", "b", "c"],
        ]);
        // The cell after it keeps all of the columns that it spans, with no <col>, which has a limit of its own
        expect(grid('<table><tr><td colspan="5000">a</td><td>b</td></tr></table>')).toEqual([["a*1000", "b"]]);
    });

    it("leaves out the columns after the last that a cell starts in, as Word opens no file with more than 63 cells in a row", () => {
        const rows = "<tr><td>a</td><td>b</td></tr><tr><td>c</td></tr>";
        for (const colspan of ["100%", "1000", "3", "2"]) {
            expect(grid(`<table>${rows}<tr><td colspan="${colspan}">d</td></tr></table>`)).toEqual([["a", "b"], ["c", ""], ["d*2"]]);
        }
        expect(grid(`<table><tr><td>a</td><td rowspan="2" colspan="100%">b</td></tr><tr><td>c</td></tr></table>`)).toEqual([
            ["a", "b"],
            ["c", "^"],
        ]);
        expect(grid('<table><tr><td colspan="100%">a</td></tr></table>')).toEqual([["a"]]);
    });

    it("keeps the columns that every row reaches, though no cell starts in the last of them", () => {
        expect(grid('<table><tr><td>a</td><td colspan="2">b</td></tr><tr><td>c</td><td colspan="2">d</td></tr></table>')).toEqual([
            ["a", "b*2"],
            ["c", "d*2"],
        ]);
        expect(grid('<table><tr><td colspan="2">a</td><td colspan="3">b</td></tr></table>')).toEqual([["a*2", "b*3"]]);
        // A row that ends before the others leaves out the columns after it
        expect(grid('<table><tr><td>a</td><td colspan="3">b</td></tr><tr><td>c</td><td colspan="2">d</td></tr></table>')).toEqual([
            ["a", "b*2"],
            ["c", "d*2"],
        ]);
        // A cell that spans rows is in each of them, and a row with no cells has no end
        expect(
            grid('<table><tr><td rowspan="2">a</td><td colspan="2">b</td></tr><tr><td colspan="2">c</td></tr><tr></tr></table>').slice(
                0,
                2,
            ),
        ).toEqual([
            ["a", "b*2"],
            ["^", "c*2"],
        ]);
    });

    it("keeps the columns that a <col> gives a width, though no cell starts in them", () => {
        const cells = '<tr><td>a</td></tr><tr><td colspan="100%">b</td></tr>';
        expect(grid(`<table><col><col width="50"><col>${cells}</table>`)).toEqual([["a", ""], ["b*2"]]);
        expect(grid(`<table><col><col><col>${cells}</table>`)).toEqual([["a"], ["b"]]);
    });

    it("writes rows in order: the head first, then the bodies, then the foot, wherever they are in the HTML", () => {
        expect(
            grid(
                "<table><tfoot><tr><td>foot</td></tr></tfoot><tbody><tr><td>body</td></tr></tbody><thead><tr><td>head</td></tr></thead></table>",
            ),
        ).toEqual([["head"], ["body"], ["foot"]]);
    });

    it("repeats the head's rows at the top of each page", () => {
        expect(html("<table><thead><tr><td>a</td></tr></thead><tbody><tr><td>b</td></tr></tbody></table>")).toBe(
            formatted([new Table({ rows: [new TableRow({ tableHeader: true, children: [cell("a")] }), row(cell("b"))] })]),
        );
    });

    it("repeats rows of only <th> at the top of a table with no head, as Markdown's tables have them", () => {
        const written = html("<table><tr><th>a</th></tr><tr><th>b</th></tr><tr><td>c</td></tr><tr><th>d</th></tr></table>");
        expect(written.match(/<w:tblHeader\/>/g)).toHaveLength(2);
    });

    it("writes the background and vertical alignment of a row group on its cells, under those of its rows and cells", () => {
        const shaded = (fill: string): Pick<ConstructorParameters<typeof TableCell>[0], "shading"> => ({
            shading: { type: ShadingType.CLEAR, fill, color: "auto" },
        });
        expect(
            html(
                '<table style="background: #ddd"><tbody style="background: #eee; vertical-align: bottom"><tr><td>a</td><td style="background: #fff; vertical-align: top">b</td></tr><tr style="background: #ccc"><td>c</td><td>d</td></tr></tbody><tfoot><tr><td>e</td><td>f</td></tr></tfoot></table>',
            ),
        ).toBe(
            formatted([
                new Table({
                    rows: [
                        row(
                            cell("a", { ...shaded("EEEEEE"), verticalAlign: VerticalAlignTable.BOTTOM }),
                            cell("b", { ...shaded("FFFFFF"), verticalAlign: VerticalAlignTable.TOP }),
                        ),
                        row(
                            cell("c", { ...shaded("CCCCCC"), verticalAlign: VerticalAlignTable.BOTTOM }),
                            cell("d", { ...shaded("CCCCCC"), verticalAlign: VerticalAlignTable.BOTTOM }),
                        ),
                        row(cell("e", shaded("DDDDDD")), cell("f", shaded("DDDDDD"))),
                    ],
                }),
            ]),
        );
    });

    it("writes the bgcolor and valign attributes of a <thead> on its cells", () => {
        expect(html('<table><thead bgcolor="#eeeeee" valign="middle"><tr><td>a</td></tr></thead></table>')).toMatch(
            /<w:tcPr>.*<w:shd w:fill="EEEEEE" w:color="auto" w:val="clear"\/>.*<w:vAlign w:val="center"\/><\/w:tcPr>/,
        );
    });

    it("writes nothing for a table with no cells, and its caption", () => {
        expect(html("<table></table>")).toBe("");
        expect(html("<table><tr></tr></table>")).toBe("");
        expect(html("<table><caption>a</caption></table>")).toBe(
            formatted([new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, children: [text("a")] })]),
        );
    });

    it("writes a page break after a caption, before the table", () => {
        expect(html('<table><caption style="break-after: page">a</caption><tr><td>b</td></tr></table>')).toMatch(
            /<w:t xml:space="preserve">a<\/w:t>.*<w:tbl>.*<w:pageBreakBefore\/>.*<w:t xml:space="preserve">b<\/w:t>/,
        );
    });

    it("gives a table the Word style of its selector in styleMap", () => {
        expect(formatted(htmlToContent("<table><tr><td>a</td></tr></table>", { styleMap: { table: "GridTable4" } }))).toContain(
            '<w:tblStyle w:val="GridTable4"/>',
        );
    });

    it("writes a caption as a centred paragraph before the table, kept with it", () => {
        expect(html("<table><caption>Results</caption><tr><td>a</td></tr></table>")).toBe(
            formatted([
                new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, children: [text("Results")] }),
                new Table({ rows: [row(cell("a"))] }),
            ]),
        );
    });

    it("writes a caption after the table when its caption-side, or its table's, is bottom", () => {
        const below = formatted([
            new Table({ rows: [row(cell("a"))] }),
            new Paragraph({ alignment: AlignmentType.CENTER, children: [text("Results")] }),
        ]);
        expect(html('<table style="caption-side: bottom"><caption>Results</caption><tr><td>a</td></tr></table>')).toBe(below);
        expect(html('<table><caption style="caption-side: bottom">Results</caption><tr><td>a</td></tr></table>')).toBe(below);
        expect(
            html('<table style="caption-side: bottom"><caption style="caption-side: top">Results</caption><tr><td>a</td></tr></table>'),
        ).toBe(html("<table><caption>Results</caption><tr><td>a</td></tr></table>"));
    });

    it("writes each cell with at least one paragraph, as Word needs, however empty it is", () => {
        expect(html("<table><tr><td></td><td> </td></tr></table>")).toBe(formatted([new Table({ rows: [row(cell(""), cell(""))] })]));
    });

    it("writes a cell's blocks, lists and tables", () => {
        const written = html("<table><tr><td><p>a</p><p>b</p><ul><li>c</li></ul><table><tr><td>d</td></tr></table></td></tr></table>");
        expect(written.match(/<w:tbl>/g)).toHaveLength(2);
        expect(written).toMatch(
            /<w:t xml:space="preserve">a<\/w:t>.*<w:t xml:space="preserve">b<\/w:t>.*<w:numPr>.*<w:t xml:space="preserve">c<\/w:t>.*<w:tbl>.*d.*<\/w:tbl><w:p\/><\/w:tc>/,
        );
    });

    it("leaves out rows, cells and row groups that CSS hides", () => {
        expect(
            grid(
                '<table><thead style="display:none"><tr><td>h</td></tr></thead><tr><td>a</td><td style="display: none">b</td></tr><tr style="display: none"><td>c</td></tr></table>',
            ),
        ).toEqual([["a"]]);
    });

    describe("borders", () => {
        it("writes no borders for border=0 and border: none", () => {
            const none = formatted([
                new Table({
                    borders: { top: NONE, right: NONE, bottom: NONE, left: NONE, insideHorizontal: NONE, insideVertical: NONE },
                    rows: [row(cell("a"))],
                }),
            ]);
            expect(html('<table border="0"><tr><td>a</td></tr></table>')).toBe(none);
            expect(html('<table style="border: none"><tr><td style="border: none">a</td></tr></table>')).toBe(
                formatted([
                    new Table({
                        borders: { top: NONE, right: NONE, bottom: NONE, left: NONE, insideHorizontal: NONE, insideVertical: NONE },
                        rows: [row(cell("a"))],
                    }),
                ]),
            );
        });

        it("writes Word's borders when the only border styles of a table and its cells aren't valid", () => {
            const plain = html("<table><tr><td>a</td></tr></table>");
            // A border as wide as CSS's `medium`, on the cell only
            const solid = { style: BorderStyle.SINGLE, size: 18, color: "000000", space: 0 };
            const withCell = (tableCell: TableCell): string =>
                formatted([
                    new Table({
                        borders: { top: NONE, right: NONE, bottom: NONE, left: NONE, insideHorizontal: NONE, insideVertical: NONE },
                        rows: [row(tableCell)],
                    }),
                ]);
            for (const [property, right] of [
                ["border-left-style", NONE],
                ["border-inline-start-style", NONE],
                ["border-inline-style", solid],
            ] as const) {
                for (const value of ["bogus", "var(--missing,)"]) {
                    expect(html(`<table><tr><td style="${property}: ${value}">a</td></tr></table>`)).toBe(plain);
                    expect(html(`<table style="${property}: ${value}"><tr><td>a</td></tr></table>`)).toBe(plain);
                }
                expect(html(`<table><tr><td style="${property}: inherit">a</td></tr></table>`)).toBe(withCell(cell("a")));
                expect(html(`<table><tr><td style="${property}: solid; ${property}: bogus">a</td></tr></table>`)).toBe(
                    withCell(cell("a", { borders: { top: NONE, right, bottom: NONE, left: solid } })),
                );
            }
        });

        it("writes a table's border attribute around it and its cells", () => {
            const outer = { style: BorderStyle.SINGLE, size: 12, color: "000000", space: 0 };
            expect(html('<table border="2"><tr><td>a</td><td>b</td></tr></table>')).toBe(
                formatted([
                    new Table({
                        borders: { top: outer, right: outer, bottom: outer, left: outer, insideHorizontal: NONE, insideVertical: NONE },
                        rows: [
                            row(
                                cell("a", { borders: { top: outer, right: SINGLE, bottom: outer, left: outer } }),
                                cell("b", { borders: { top: outer, right: outer, bottom: outer, left: SINGLE } }),
                            ),
                        ],
                    }),
                ]),
            );
        });

        it.each([
            ["its bordercolor attribute", '<table border="1" bordercolor="#ff0000"><tr><td>a</td></tr></table>'],
            ["its border-color", '<table border="1" style="border-color: red"><tr><td>a</td></tr></table>'],
            ["its border", '<table border="1" style="border: 1px solid red"><tr><td>a</td></tr></table>'],
        ])("writes the borders a table's border attribute gives its cells in the colour of %s", (_, source) => {
            const red = { ...SINGLE, color: "FF0000" };
            const sides = { top: red, right: red, bottom: red, left: red };
            expect(html(source)).toBe(
                formatted([
                    new Table({
                        borders: { ...sides, insideHorizontal: NONE, insideVertical: NONE },
                        rows: [row(cell("a", { borders: sides }))],
                    }),
                ]),
            );
        });

        it("writes cells' borders in a colour of their own, or their row's, rather than their table's", () => {
            const colors = (rows: string): readonly string[] =>
                [
                    ...html(`<table border="1" style="border-color: red">${rows}</table>`).matchAll(
                        /<w:tcBorders><w:top [^>]*w:color="(\w+)"/g,
                    ),
                ].map(([, color]) => color);
            expect(colors('<tr><td style="border-color: blue">a</td><td style="border: 1px solid">b</td></tr>')).toEqual([
                "0000FF",
                "000000",
            ]);
            expect(colors('<tr style="border-color: lime"><td>a</td></tr><tr><td>b</td></tr>')).toEqual(["00FF00", "FF0000"]);
        });

        it("gives cells with borders of their own CSS none of their table's colour, as a browser does", () => {
            expect(html('<table style="border-color: red"><tr><td style="border-bottom: 1px solid">a</td></tr></table>')).toContain(
                '<w:bottom w:val="single" w:color="000000" w:sz="6" w:space="0"/>',
            );
        });

        it("writes a border attribute with no number as a border of one pixel", () => {
            const side = { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 0 };
            expect(html("<table border><tr><td>a</td></tr></table>")).toContain(
                '<w:top w:val="single" w:color="000000" w:sz="6" w:space="0"/>',
            );
            expect(side.size).toBe(6);
        });

        it("writes cells' CSS borders on the cells, with no borders inside the table but theirs", () => {
            const red = { style: BorderStyle.DASHED, size: 12, color: "FF0000", space: 0 };
            expect(html("<style>td { border: 2px dashed red }</style><table><tr><td>a</td></tr></table>")).toBe(
                formatted([
                    new Table({
                        borders: { top: NONE, right: NONE, bottom: NONE, left: NONE, insideHorizontal: NONE, insideVertical: NONE },
                        rows: [row(cell("a", { borders: { top: red, right: red, bottom: red, left: red } }))],
                    }),
                ]),
            );
        });

        it("writes a cell's border on one side, and none on the others", () => {
            expect(html('<table><tr><td style="border-bottom: 1px solid #000">a</td></tr></table>')).toBe(
                formatted([
                    new Table({
                        borders: { top: NONE, right: NONE, bottom: NONE, left: NONE, insideHorizontal: NONE, insideVertical: NONE },
                        rows: [row(cell("a", { borders: { top: NONE, right: NONE, bottom: SINGLE, left: NONE } }))],
                    }),
                ]),
            );
        });

        it("writes the rule under the head of a table from Word, whose HTML gives it to the cells in windowtext", () => {
            const rule = { ...SINGLE, size: 8 };
            expect(
                html(
                    `<table class=MsoNormalTable border=0><tr><td style='border:none;border-bottom:solid windowtext 1.0pt'>a</td></tr></table>`,
                ),
            ).toBe(
                formatted([
                    new Table({
                        borders: { top: NONE, right: NONE, bottom: NONE, left: NONE, insideHorizontal: NONE, insideVertical: NONE },
                        rows: [row(cell("a", { borders: { top: NONE, right: NONE, bottom: rule, left: NONE } }))],
                    }),
                ]),
            );
        });

        it("writes the borders of rows and row groups on their cells when the table's borders are collapsed", () => {
            const line = (color: string, size = 6): IBorderOptions => ({ style: BorderStyle.SINGLE, size, color, space: 0 });
            const borders = { top: NONE, right: NONE, bottom: NONE, left: NONE };
            const inner = { top: NONE, right: NONE, bottom: NONE, left: NONE, insideHorizontal: NONE, insideVertical: NONE };
            expect(
                html(
                    '<table style="border-collapse: collapse"><tbody style="border-top: 2px solid #f00"><tr style="border-bottom: 1px solid #00f"><td>a</td><td>b</td></tr><tr style="border-left: 1px solid #0f0; border-right: 1px solid #0f0"><td>c</td><td style="border-right: 2px solid #000">d</td></tr></tbody></table>',
                ),
            ).toBe(
                formatted([
                    new Table({
                        borders: inner,
                        rows: [
                            row(
                                cell("a", { borders: { ...borders, top: line("FF0000", 12), bottom: line("0000FF") } }),
                                cell("b", { borders: { ...borders, top: line("FF0000", 12), bottom: line("0000FF") } }),
                            ),
                            row(
                                cell("c", { borders: { ...borders, left: line("00FF00") } }),
                                cell("d", { borders: { ...borders, right: line("000000", 12) } }),
                            ),
                        ],
                    }),
                ]),
            );
        });

        it("writes the wider of a cell's and its row's borders, and a border below a merged cell from the last row it spans", () => {
            const written = html(
                '<table style="border-collapse: collapse"><tr style="border-bottom: 3px solid #f00"><td style="border-bottom: 1px solid #000">a</td><td rowspan="2">b</td></tr><tr style="border-bottom: 1px solid #00f"><td>c</td></tr></table>',
            );
            const bottoms = [...written.matchAll(/<w:tcBorders>.*?<w:bottom ([^>]*)\/>/g)].map(([, bottom]) =>
                ["color", "sz"].map((name) => new RegExp(`w:${name}="(\\w+)"`).exec(bottom)![1]).join(" "),
            );
            expect(bottoms).toEqual(["FF0000 18", "0000FF 6", "0000FF 6", "0000FF 6"]);
        });

        it("writes the borders of a row on the empty cells it is given", () => {
            const table = (cells: string): string =>
                html(
                    `<table style="border-collapse: collapse"><tr style="border: 1px solid red">${cells}</tr><tr><td>b</td><td>c</td></tr></table>`,
                );
            expect(table("<td>a</td>")).toBe(table("<td>a</td><td></td>"));
        });

        // At the edge of a table, Word draws a cell's borders in place of the table's, even when the cell has none there
        describe("at the table's edge", () => {
            const red = { ...SINGLE, size: 12, color: "FF0000" };
            const around = { top: red, right: red, bottom: red, left: red, insideHorizontal: NONE, insideVertical: NONE };

            it.each(["collapse", "separate"])("writes the table's on the cells that have others, with border-collapse: %s", (collapse) => {
                expect(
                    html(
                        `<table style="border: 2px solid red; border-collapse: ${collapse}"><tr><td style="border-bottom: 1px solid">a</td><td>b</td></tr><tr><td>c</td><td style="border-left: 1px solid">d</td></tr></table>`,
                    ),
                ).toBe(
                    formatted([
                        new Table({
                            borders: around,
                            rows: [
                                row(cell("a", { borders: { top: red, right: NONE, bottom: SINGLE, left: red } }), cell("b")),
                                row(cell("c"), cell("d", { borders: { top: NONE, right: red, bottom: red, left: SINGLE } })),
                            ],
                        }),
                    ]),
                );
            });

            it.each(["collapse", "separate"])("writes the wider of the cell's and the table's, with border-collapse: %s", (collapse) => {
                const blue = { ...SINGLE, size: 18, color: "0000FF" };
                expect(
                    html(
                        `<table style="border: 2px solid red; border-collapse: ${collapse}"><tr><td style="border: 1px solid">a</td><td style="border: 3px solid blue">b</td></tr></table>`,
                    ),
                ).toBe(
                    formatted([
                        new Table({
                            borders: around,
                            rows: [
                                row(
                                    cell("a", { borders: { top: red, right: SINGLE, bottom: red, left: red } }),
                                    cell("b", { borders: { top: blue, right: blue, bottom: blue, left: blue } }),
                                ),
                            ],
                        }),
                    ]),
                );
            });

            it("writes the table's around the rows that have borders, and the cells they span or are given", () => {
                expect(
                    html(
                        '<table style="border: 2px solid red; border-collapse: collapse"><tr style="border-bottom: 1px solid"><td>a</td></tr><tr><td colspan="2" rowspan="2" style="border-top: 1px solid">b</td><td>c</td></tr><tr><td>d</td></tr></table>',
                    ),
                ).toBe(
                    formatted([
                        new Table({
                            borders: around,
                            rows: [
                                row(
                                    cell("a", { borders: { top: red, right: NONE, bottom: SINGLE, left: red } }),
                                    cell("", { borders: { top: red, right: NONE, bottom: SINGLE, left: NONE } }),
                                    cell("", { borders: { top: red, right: red, bottom: SINGLE, left: NONE } }),
                                ),
                                row(
                                    cell("b", {
                                        columnSpan: 2,
                                        rowSpan: 2,
                                        borders: { top: SINGLE, right: NONE, bottom: red, left: red },
                                    }),
                                    cell("c"),
                                ),
                                row(cell("d")),
                            ],
                        }),
                    ]),
                );
            });

            it("writes those of a right-to-left table on the sides of the page they are on", () => {
                // Word reads the left border of a right-to-left table, and of its cells, as its start, on the right of the page
                const written = html(
                    '<table dir="rtl" style="border-right: 2px solid red; border-collapse: collapse"><tr><td style="border-bottom: 1px solid">a</td><td style="border-bottom: 1px solid">b</td></tr></table>',
                );
                const sides = (side: string): readonly string[] =>
                    [...written.matchAll(new RegExp(`<w:tcBorders>.*?<w:${side} w:val="(\\w+)"`, "g"))].map(([, style]) => style);
                expect(sides("left")).toEqual(["single", "none"]);
                expect(sides("right")).toEqual(["none", "none"]);
            });

            it("writes the one whose style CSS puts before the other's when they are as wide, and the cell's when they have the same", () => {
                const table = (tableStyle: string, cellStyle: string): string =>
                    `<table style="border: 3px ${tableStyle} red; border-collapse: collapse"><tr><td style="border: 3px ${cellStyle} blue">a</td></tr></table>`;
                const colorOf = (source: string): string | undefined =>
                    /^.*<w:top w:val="\w+" w:color="(\w+)"/.exec(
                        html(source).replace(/<w:tblPr>.*<\/w:tblPr>(?=.*<w:tcBorders>)/, ""),
                    )?.[1];
                const styles = ["double", "solid", "dashed", "dotted", "ridge", "outset", "groove", "inset"];
                for (const [index, style] of styles.entries()) {
                    expect(colorOf(table(style, style))).toBe("0000FF");
                    for (const weaker of styles.slice(index + 1)) {
                        expect(colorOf(table(weaker, style))).toBe("0000FF");
                        expect(colorOf(table(style, weaker))).toBe("FF0000");
                    }
                }
            });

            it.each([
                ["the table's", '<table style="border-style: hidden; border-collapse: collapse">'],
                [
                    "the one it inherits",
                    '<div style="border-style: hidden"><table style="border-style: inherit; border-collapse: collapse">',
                ],
                ["its row group's", '<table style="border: 2px solid red; border-collapse: collapse"><tbody style="border-style: hidden">'],
            ])("writes none where %s is hidden, which leaves only the borders inside the table", (_, start) => {
                const source = (cellStart: string): string =>
                    `${start}<tr>${cellStart}a</td>${cellStart}b</td></tr><tr>${cellStart}c</td>${cellStart}d</td></tr></table>`;
                const written = html(source('<td style="border: 1px solid">'));
                const sides = [...written.matchAll(/<w:tcBorders>(.*?)<\/w:tcBorders>/g)].map(([, borders]) =>
                    [...borders.matchAll(/<w:(\w+) w:val="single"/g)].map(([, side]) => side).join(" "),
                );
                expect(sides).toEqual(["bottom right", "left bottom", "top right", "top left"]);
            });

            it("writes the cell's where the table's is hidden and the borders are separate, as a browser does", () => {
                const table = (css: string): string => html(`<table style="${css}"><tr><td style="border: 1px solid">a</td></tr></table>`);
                expect(table("border-style: hidden")).toBe(table(""));
            });
        });

        it("writes the borders at the start and end of a right-to-left row, or its group, on the cells there", () => {
            const table = (groupCss: string, rowCss: string, firstCss: string, lastCss: string): string =>
                html(
                    `<table dir="rtl" style="border-collapse: collapse"><tbody style="${groupCss}"><tr style="${rowCss}"><td style="${firstCss}">a</td><td style="${lastCss}">b</td></tr></tbody></table>`,
                );
            const [start, end] = ["border-inline-start: 1px solid red", "border-inline-end: 2px solid blue"];
            const expected = table("", "", start, end);
            expect(table("", `${start}; ${end}`, "", "")).toBe(expected);
            expect(table(`${start}; ${end}`, "", "", "")).toBe(expected);
        });

        // Word reads the left border of a right-to-left table, and of its cells, as its start, which is on the right of the page
        it.each([
            ["a cell's", (css: string) => `<table dir="rtl"><tr><td style="${css}">a</td><td>b</td></tr></table>`],
            [
                "a row's",
                (css: string) => `<table dir="rtl" style="border-collapse: collapse"><tr style="${css}"><td>a</td><td>b</td></tr></table>`,
            ],
            [
                "a row group's",
                (css: string) =>
                    `<table dir="rtl" style="border-collapse: collapse"><tbody style="${css}"><tr><td>a</td><td>b</td></tr></tbody></table>`,
            ],
            ["a table's", (css: string) => `<table dir="rtl" style="${css}"><tr><td>a</td><td>b</td></tr></table>`],
        ])("writes %s left and right borders on those sides of the page when the table is right-to-left", (_, table) => {
            const [start, end] = [table("border-inline-start: 1px solid red"), table("border-inline-end: 1px solid red")].map(html);
            expect(start).toMatch(/<w:left w:val="single" w:color="FF0000"/);
            expect(start).not.toMatch(/<w:right w:val="single"/);
            expect(end).toMatch(/<w:right w:val="single" w:color="FF0000"/);
            expect(end).not.toMatch(/<w:left w:val="single"/);
            expect(html(table("border-right: 1px solid red"))).toBe(start);
            expect(html(table("border-left: 1px solid red"))).toBe(end);
        });

        it("writes the borders at the start and end of a cell whose direction isn't its table's on the sides of the page they are on", () => {
            const table = (tableDirection: string, cellDirection: string, css: string): string =>
                html(`<table dir="${tableDirection}"><tr><td dir="${cellDirection}" style="${css}">a</td></tr></table>`);
            for (const tableDirection of ["ltr", "rtl"]) {
                expect(table(tableDirection, "rtl", "border-inline-start: 1px solid red")).toBe(
                    table(tableDirection, "rtl", "border-right: 1px solid red"),
                );
                expect(table(tableDirection, "ltr", "border-inline-start: 1px solid red")).toBe(
                    table(tableDirection, "ltr", "border-left: 1px solid red"),
                );
            }
        });

        it("leaves out the borders of rows when the table's borders are separate, as a browser does", () => {
            expect(html('<table><tr style="border-bottom: 1px solid red"><td>a</td></tr></table>')).toBe(
                html("<table><tr><td>a</td></tr></table>"),
            );
        });

        it("keeps a merged cell's borders on the rows it spans", () => {
            const written = html('<table border="1"><tr><td rowspan="2">a</td><td>b</td></tr><tr><td>c</td></tr></table>');
            const continuation = /<w:tc><w:tcPr><w:vMerge w:val="continue"\/><w:tcBorders><w:top w:val="single"/.exec(written);
            expect(continuation).not.toBeNull();
        });
    });

    describe("cells' formatting", () => {
        it("writes a cell's background, or its row's, or its table's", () => {
            const shading = (fill: string) => ({ type: ShadingType.CLEAR, fill, color: "auto" }) as const;
            expect(
                html(
                    '<table style="background: #eee"><tr style="background-color: #ddd"><td style="background-color: #ccc">a</td><td>b</td></tr><tr><td bgcolor="#bbbbbb">c</td><td>d</td></tr></table>',
                ),
            ).toBe(
                formatted([
                    new Table({
                        rows: [
                            row(cell("a", { shading: shading("CCCCCC") }), cell("b", { shading: shading("DDDDDD") })),
                            row(cell("c", { shading: shading("BBBBBB") }), cell("d", { shading: shading("EEEEEE") })),
                        ],
                    }),
                ]),
            );
        });

        it("writes a cell's vertical alignment, or its row's", () => {
            expect(
                html(
                    '<table><tr valign="bottom"><td style="vertical-align: middle">a</td><td>b</td><td valign="top">c</td><td style="vertical-align: baseline">d</td></tr></table>',
                ),
            ).toBe(
                formatted([
                    new Table({
                        rows: [
                            row(
                                cell("a", { verticalAlign: VerticalAlignTable.CENTER }),
                                cell("b", { verticalAlign: VerticalAlignTable.BOTTOM }),
                                cell("c", { verticalAlign: VerticalAlignTable.TOP }),
                                cell("d", { verticalAlign: VerticalAlignTable.BOTTOM }),
                            ),
                        ],
                    }),
                ]),
            );
        });

        it("writes a cell's padding as its margins, and its table's cellpadding", () => {
            expect(html('<table cellpadding="5"><tr><td>a</td><td style="padding: 2pt 4pt">b</td></tr></table>')).toBe(
                formatted([
                    new Table({
                        rows: [
                            row(
                                cell("a", { margins: { top: 75, right: 75, bottom: 75, left: 75 } }),
                                cell("b", { margins: { top: 40, right: 80, bottom: 40, left: 80 } }),
                            ),
                        ],
                    }),
                ]),
            );
        });

        it.each([
            ["cellpadding", '<table cellpadding="0"><tr><td>a</td></tr></table>'],
            ["padding", '<table><tr><td style="padding: 0">a</td></tr></table>'],
            ["padding-left", '<table><tr><td style="padding-left: 0">a</td></tr></table>'],
            ["padding-inline", '<table dir="ltr"><tr><td style="padding-inline: 0px">a</td></tr></table>'],
            ["a style sheet's reset", "<style>* { margin: 0; padding: 0 }</style><table><tr><td>a</td></tr></table>"],
        ])("writes no margins for a padding of 0 from %s, rather than leaving the cell Word's own", (_, source) => {
            expect(html(source)).toBe(
                formatted([new Table({ rows: [row(cell("a", { margins: { top: 0, right: 0, bottom: 0, left: 0 } }))] })]),
            );
        });

        it.each(["", "padding: -1px", "padding: x", "padding-top: 0", "padding-bottom: 0"])(
            "leaves a cell Word's margins when its left and right padding aren't given: %j",
            (css) => {
                expect(html(`<table><tr><td style="${css}">a</td></tr></table>`)).toBe(formatted([new Table({ rows: [row(cell("a"))] })]));
            },
        );

        // Word keeps the left margin of a cell on the left of the page in a right-to-left table, where it swaps its borders
        it("writes the left and right padding of a right-to-left table's cells on those sides of the page", () => {
            const table = (css: string): string => html(`<table dir="rtl"><tr><td style="${css}">a</td></tr></table>`);
            const written = table("padding: 0 40px 0 20px");
            expect(written).toContain('<w:left w:type="dxa" w:w="300"/>');
            expect(written).toContain('<w:right w:type="dxa" w:w="600"/>');
            expect(table("padding-inline: 40px 20px")).toBe(written);
        });

        it("writes cells' widths in twips and percentages", () => {
            expect(html('<table><tr><td width="100">a</td><td style="width: 50%">b</td><td style="width: 1in">c</td></tr></table>')).toBe(
                formatted([
                    new Table({
                        rows: [
                            row(
                                cell("a", { width: { size: 1500, type: WidthType.DXA } }),
                                cell("b", { width: { size: "50%", type: WidthType.PERCENTAGE } }),
                                cell("c", { width: { size: 1440, type: WidthType.DXA } }),
                            ),
                        ],
                    }),
                ]),
            );
        });

        it("writes a cell's text-align on its paragraphs, and its row's", () => {
            expect(html('<table><tr align="right"><td>a</td><td style="text-align: center">b</td></tr></table>')).toBe(
                formatted([
                    new Table({
                        rows: [
                            row(
                                new TableCell({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [text("a")] })] }),
                                new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [text("b")] })] }),
                            ),
                        ],
                    }),
                ]),
            );
        });

        it("writes a row's height, or its cells' greatest, as its least height", () => {
            expect(
                html(
                    '<table><tr style="height: 20pt"><td>a</td></tr><tr><td height="40">b</td><td style="height: 10pt">c</td></tr></table>',
                ),
            ).toBe(
                formatted([
                    new Table({
                        rows: [
                            new TableRow({ height: { value: 400, rule: HeightRule.ATLEAST }, children: [cell("a"), cell("")] }),
                            new TableRow({ height: { value: 600, rule: HeightRule.ATLEAST }, children: [cell("b"), cell("c")] }),
                        ],
                    }),
                ]),
            );
        });

        it("leaves a cell with nowrap unwrapped", () => {
            expect(html("<table><tr><td nowrap>a b</td></tr></table>")).toContain('<w:t xml:space="preserve">a b</w:t>');
        });

        it("keeps a row on one page with break-inside: avoid", () => {
            expect(html('<table><tr style="break-inside: avoid"><td>a</td></tr></table>')).toBe(
                formatted([new Table({ rows: [new TableRow({ cantSplit: true, children: [cell("a")] })] })]),
            );
        });

        it("doesn't indent a cell's paragraphs by its padding, which is its margins", () => {
            expect(html('<table><tr><td style="padding-left: 20pt"><p>a</p></td></tr></table>')).toBe(
                formatted([new Table({ rows: [row(cell("a", { margins: { top: 0, right: 0, bottom: 0, left: 400 } }))] })]),
            );
        });
    });

    describe("table formatting", () => {
        it("writes a table's width in twips or a percentage", () => {
            expect(html('<table width="100%"><tr><td>a</td></tr></table><table style="width: 300px"><tr><td>b</td></tr></table>')).toBe(
                formatted([
                    new Table({ width: { size: "100%", type: WidthType.PERCENTAGE }, rows: [row(cell("a"))] }),
                    separator(),
                    new Table({ width: { size: 4500, type: WidthType.DXA }, rows: [row(cell("b"))] }),
                ]),
            );
        });

        it("centres a table with margin: auto or align=center, and puts it on the right with align=right", () => {
            expect(
                html(
                    '<table style="margin: 0 auto"><tr><td>a</td></tr></table><table align="center"><tr><td>b</td></tr></table><table align="right"><tr><td>c</td></tr></table>',
                ),
            ).toBe(
                formatted([
                    new Table({ alignment: AlignmentType.CENTER, rows: [row(cell("a"))] }),
                    separator(),
                    new Table({ alignment: AlignmentType.CENTER, rows: [row(cell("b"))] }),
                    separator(),
                    new Table({ alignment: AlignmentType.RIGHT, rows: [row(cell("c"))] }),
                ]),
            );
        });

        it("aligns a table in a block with align=center or align=right, or in a <center>, but not in CSS's text-align", () => {
            const table = "<table><tr><td>a</td></tr></table>";
            const alignmentOf = (source: string): string | undefined =>
                /<w:tblPr>.*?<w:jc w:val="(\w+)"\/>.*?<\/w:tblPr>/.exec(html(source))?.[1];
            expect(alignmentOf(`<div align="center">${table}</div>`)).toBe("center");
            expect(alignmentOf(`<div align="middle">${table}</div>`)).toBe("center");
            expect(alignmentOf(`<div align="right"><section>${table}</section></div>`)).toBe("right");
            expect(alignmentOf(`<center>${table}</center>`)).toBe("center");
            // A cell of a table used for layout, as in emails
            expect(
                html(`<table><tr><td align="center">${table}</td></tr></table>`).match(
                    /<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc w:val="center"\/>/g,
                ),
            ).toHaveLength(1);
            expect(alignmentOf(`<div style="text-align: center">${table}</div>`)).toBeUndefined();
            expect(alignmentOf(`<div align="center"><div style="text-align: left">${table}</div></div>`)).toBeUndefined();
            expect(alignmentOf(`<div align="left">${table}</div>`)).toBeUndefined();
            expect(alignmentOf(`<div align="center"><div style="text-align: match-parent">${table}</div></div>`)).toBe("center");
            expect(alignmentOf(`<div style="text-align: match-parent">${table}</div>`)).toBeUndefined();
            // Values that aren't valid are left out
            expect(alignmentOf(`<div align="center" style="text-align: sideways">${table}</div>`)).toBe("center");
            expect(alignmentOf(`<div style="text-align: -webkit-right-side">${table}</div>`)).toBeUndefined();
        });

        describe("in a block with align, or in a <center>, which aligns the table but not what is in its cells", () => {
            const table = "<table><tr><td>a</td></tr></table>";

            it.each([
                ["<center>", `<center>${table}</center>`, AlignmentType.CENTER],
                ['<div align="center">', `<div align="center">${table}</div>`, AlignmentType.CENTER],
                ['<div align="right">', `<div align="right">${table}</div>`, AlignmentType.RIGHT],
                ['<div align="left">', `<div align="left">${table}</div>`, undefined],
                ["text-align: -webkit-center", `<div style="text-align: -webkit-center">${table}</div>`, AlignmentType.CENTER],
                // The table's alignment isn't what its cells inherit even when it says to inherit it
                [
                    "<center>, and text-align: inherit",
                    `<center><table style="text-align: inherit"><tr><td>a</td></tr></table></center>`,
                    AlignmentType.CENTER,
                ],
            ])("writes a cell's text at its start with %s", (_, source, alignment) => {
                expect(html(source)).toBe(formatted([new Table({ ...(alignment ? { alignment } : {}), rows: [row(cell("a"))] })]));
            });

            it("writes the text of a table in a centred cell at its start, and the cell's own text in its middle", () => {
                const written = html(`<table><tr><td align="center">b${table}</td></tr></table>`);
                expect(written).toContain('<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t xml:space="preserve">b</w:t></w:r></w:p>');
                expect(written).toContain('<w:p><w:r><w:t xml:space="preserve">a</w:t></w:r></w:p>');
            });

            it("puts the tables and block images in its cells at their start", () => {
                const image = '<img style="display: block" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">';
                const inCell = `<table><tr><td>${table}${image}</td></tr></table>`;
                // Only the outer table is in the middle
                expect(html(`<center>${inCell}</center>`).match(/<w:jc [^>]*>/g)).toEqual(['<w:jc w:val="center"/>']);
                expect(html(inCell)).not.toContain("<w:jc");
            });

            it("writes a right-to-left cell's text at its start, on the right", () => {
                expect(html(`<div dir="rtl" align="left">${table}</div>`)).toContain("<w:p><w:pPr><w:bidi/></w:pPr>");
            });

            it.each([
                ["row group", '<table><tbody align="right"><tr><td>a</td></tr></tbody></table>'],
                ["row", '<table><tr align="right"><td>a</td></tr></table>'],
                ["cell", '<table><tr><td align="right">a</td></tr></table>'],
                ["table", '<table style="text-align: right"><tr><td>a</td></tr></table>'],
            ])("keeps the alignment that a %s gives the text", (_, source) => {
                expect(html(`<center>${source}</center>`)).toBe(
                    formatted([
                        new Table({
                            alignment: AlignmentType.CENTER,
                            rows: [
                                row(
                                    new TableCell({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [text("a")] })] }),
                                ),
                            ],
                        }),
                    ]),
                );
            });

            it("keeps a caption and a <th> in their middle", () => {
                const written = html("<center><table><caption>b</caption><tr><th>c</th></tr></table></center>");
                // The caption's, the table's and the header cell's
                expect(written.match(/<w:jc [^>]*>/g)).toEqual(Array.from({ length: 3 }, () => '<w:jc w:val="center"/>'));
            });

            it("still gives cells CSS's own text-align, which they inherit", () => {
                expect(html(`<div style="text-align: center">${table}</div>`)).toBe(
                    formatted([
                        new Table({
                            rows: [
                                row(
                                    new TableCell({
                                        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [text("a")] })],
                                    }),
                                ),
                            ],
                        }),
                    ]),
                );
            });
        });

        it("aligns a right-to-left table in a block with align on the side of the page it says", () => {
            const alignmentOf = (align: string): string | undefined =>
                /<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc w:val="(\w+)"\/>/.exec(
                    html(`<div dir="rtl" align="${align}"><table><tr><td>a</td></tr></table></div>`),
                )?.[1];
            // Word reads right as the table's end, which is on the left. With no alignment, it is at its start, on the right
            expect(alignmentOf("right")).toBeUndefined();
            expect(alignmentOf("left")).toBe("right");
            expect(alignmentOf("center")).toBe("center");
        });

        it.each([
            ['align="right"', undefined],
            ['align="left"', "right"],
            ['align="center"', "center"],
            ['style="margin-left: auto"', undefined],
            ['style="margin-right: auto"', "right"],
            ['style="margin-inline-start: auto"', "right"],
            ['style="margin-inline-end: auto"', undefined],
            ['style="margin: 0 auto"', "center"],
        ])("puts a right-to-left table with %s on the side of the page a browser does", (attributes, alignment) => {
            const alignmentOf = (source: string): string | undefined =>
                /<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc w:val="(\w+)"\/>/.exec(html(source))?.[1];
            const table = `<table dir="rtl" ${attributes}><tr><td>a</td></tr></table>`;
            expect(alignmentOf(table)).toBe(alignment);
            // Its own alignment, not that of the block it is in
            expect(alignmentOf(`<div dir="rtl" align="left">${table}</div>`)).toBe(alignment);
        });

        it("keeps a table's own alignment in a block with align=center", () => {
            const inCenter = (attributes: string): string =>
                html(`<div align="center"><table ${attributes}><tr><td>a</td></tr></table></div>`);
            expect(inCenter('align="right"')).toMatch(/<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc w:val="right"\/>/);
            expect(inCenter('style="margin-left: auto"')).toMatch(/<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc w:val="right"\/>/);
            expect(inCenter('align="left"')).not.toMatch(/<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc/);
        });

        describe("on the side of the page it is on in a browser", () => {
            const alignmentOf = (source: string): string | undefined =>
                /<w:tblPr>(?:(?!<\/w:tblPr>).)*<w:jc w:val="(\w+)"\/>/.exec(html(source))?.[1];

            it.each([
                // As TinyMCE 5 writes it
                ['style="float: right"', "right", undefined],
                ['style="float: left"', undefined, "right"],
                ['style="float: inline-end"', "right", "right"],
                ['style="float: none"', undefined, undefined],
                // As Word writes it, and emails: `align` floats it, whatever its margins
                ['align="right" style="margin-left: 6.75pt; margin-right: 6.75pt"', "right", undefined],
                ['align="right" style="margin: 0"', "right", undefined],
                ['align="left" style="margin: 0 auto"', undefined, "right"],
                ['align="center" style="margin: 0"', undefined, undefined],
            ])("writes a table with %s", (attributes, leftToRight, rightToLeft) => {
                const table = `<table ${attributes}><tr><td>a</td></tr></table>`;
                expect(alignmentOf(table)).toBe(leftToRight);
                // Word reads right as the end of a right-to-left table, which is on the left of the page
                expect(alignmentOf(`<div dir="rtl">${table}</div>`)).toBe(rightToLeft);
            });

            it.each([
                // Its alignments, in its styles and in its classes, and the one it has with neither
                ['class="table"', "center", "center"],
                ['class="table" style="float:left;margin-right:var(--ck-content-table-style-spacing, 1.5em);"', undefined, "right"],
                ['class="table" style="float:right;margin-left:var(--ck-content-table-style-spacing, 1.5em);"', "right", undefined],
                ['class="table" style="margin-left:auto;margin-right:auto;"', "center", "center"],
                ['class="table" style="margin-left:0;margin-right:auto;"', undefined, "right"],
                ['class="table" style="margin-left:auto;margin-right:0;"', "right", undefined],
                ['class="table table-style-align-left"', undefined, "right"],
                ['class="table table-style-align-right"', "right", undefined],
                ['class="table table-style-align-center"', "center", "center"],
                ['class="table table-style-block-align-left"', undefined, "right"],
                ['class="table table-style-block-align-right"', "right", undefined],
                // Its layout tables are only centred when they say so
                ['class="table layout-table"', undefined, undefined],
                ['class="table layout-table table-style-align-center"', "center", "center"],
                ['class="table layout-table" style="float:right"', "right", undefined],
            ])("writes the table in CKEditor 5's <figure %s>", (attributes, leftToRight, rightToLeft) => {
                const figure = `<figure ${attributes}><table><tbody><tr><td>a</td></tr></tbody></table></figure>`;
                expect(alignmentOf(figure)).toBe(leftToRight);
                expect(alignmentOf(`<div dir="rtl">${figure}</div>`)).toBe(rightToLeft);
            });

            it("writes a table in a CKEditor 5 figure with its own alignment, and those in its cells with theirs", () => {
                const figure = (table: string): string => `<figure class="table" style="float: right">${table}</figure>`;
                expect(alignmentOf(figure('<table style="margin: 0 auto"><tr><td>a</td></tr></table>'))).toBe("center");
                expect(
                    html(figure("<table><tr><td>a<table><tr><td>b</td></tr></table></td></tr></table>")).match(/<w:jc w:val="right"\/>/g),
                ).toHaveLength(1);
            });

            it("aligns a table in a <p> with align, which a table can be in when the HTML has no doctype, but not in a heading", () => {
                const table = "<table><tr><td>a</td></tr></table>";
                for (const align of ["center", "right"]) {
                    expect(alignmentOf(`<p align="${align}">${table}</p>`)).toBe(align);
                    expect(alignmentOf(`<h1 align="${align}">${table}</h1>`)).toBeUndefined();
                }
                expect(alignmentOf(`<p style="text-align: center">${table}</p>`)).toBeUndefined();
            });

            it("doesn't move a table for another block around it, which the table may be narrower than", () => {
                const table = "<table><tr><td>a</td></tr></table>";
                expect(alignmentOf(`<figure style="margin: 0 auto">${table}</figure>`)).toBeUndefined();
                expect(alignmentOf(`<div class="table" style="margin: 0 auto">${table}</div>`)).toBeUndefined();
                expect(alignmentOf(`<figure class="tables" style="margin: 0 auto">${table}</figure>`)).toBeUndefined();
            });
        });

        it("writes the width of CKEditor 5's tables, which is on the <figure> around them", () => {
            const widthOf = (figure: string, table = ""): string | undefined =>
                /<w:tblW [^>]*>/.exec(html(`<figure class="table" ${figure}><table ${table}><tr><td>a</td></tr></table></figure>`))?.[0];
            expect(widthOf('style="width:50%;"')).toBe('<w:tblW w:type="pct" w:w="50%"/>');
            expect(widthOf('style="width:300px;"')).toBe('<w:tblW w:type="dxa" w:w="4500"/>');
            expect(widthOf('style="width:50%;"', 'style="width:300px"')).toBe('<w:tblW w:type="dxa" w:w="4500"/>');
            expect(widthOf("")).toBe('<w:tblW w:type="auto" w:w="100"/>');
        });

        it("indents a table by its margin and the blocks it is in", () => {
            expect(html('<blockquote><table style="margin-left: 10pt"><tr><td>a</td></tr></table></blockquote>')).toBe(
                formatted([new Table({ indent: { size: 920, type: WidthType.DXA }, rows: [row(cell("a"))] })]),
            );
        });

        it("indents a right-to-left table from its start, on the right, by the blocks it is in", () => {
            const table = '<table style="margin-inline-start: 10pt"><tr><td>a</td></tr></table>';
            const written = html(`<div dir="rtl" style="padding: 0 40px 0 20px">${table}</div>`);
            expect(written).toContain("<w:tblPr><w:bidiVisual/>");
            expect(written).toContain('<w:tblInd w:type="dxa" w:w="800"/>');
        });

        it("indents a right-to-left table by its right margin, and not by its left", () => {
            const table = (css: string): string => html(`<table dir="rtl" style="${css}"><tr><td>a</td></tr></table>`);
            expect(table("margin-right: 10pt")).toContain('<w:tblInd w:type="dxa" w:w="200"/>');
            expect(table("margin-right: 10pt")).toBe(table("margin-inline-start: 10pt"));
            expect(table("margin-left: 10pt")).toBe(table(""));
        });

        it("writes table-layout: fixed, a right-to-left table, and the column widths of its <col>s", () => {
            expect(
                html(
                    '<table style="table-layout: fixed" dir="rtl"><colgroup><col width="100"><col style="width: 200px"></colgroup><tr><td>a</td><td>b</td></tr></table>',
                ),
            ).toBe(
                formatted([
                    new Table({
                        layout: TableLayoutType.FIXED,
                        visuallyRightToLeft: true,
                        columnWidths: [1500, 3000],
                        rows: [
                            row(
                                new TableCell({
                                    children: [new Paragraph({ bidirectional: true, children: [text("a", { rightToLeft: true })] })],
                                }),
                                new TableCell({
                                    children: [new Paragraph({ bidirectional: true, children: [text("b", { rightToLeft: true })] })],
                                }),
                            ),
                        ],
                    }),
                ]),
            );
        });

        it("writes the widths of <col>s that span columns", () => {
            expect(html('<table><col span="2" width="50"><tr><td>a</td><td>b</td></tr></table>')).toContain(
                '<w:gridCol w:w="750"/><w:gridCol w:w="750"/>',
            );
            expect(html('<table><col span="x" width="50"><col width="60"><tr><td>a</td><td>b</td></tr></table>')).toContain(
                '<w:gridCol w:w="750"/><w:gridCol w:w="900"/>',
            );
            expect(html('<table><colgroup span="2" width="60"></colgroup><tr><td>a</td><td>b</td></tr></table>')).toContain(
                '<w:gridCol w:w="900"/><w:gridCol w:w="900"/>',
            );
        });

        describe("the widths of <col>s that aren't all lengths", () => {
            /** The widths of a table's cells, and of the columns of its grid */
            const widthsOf = (cols: string, rows = "<tr><td>a</td><td>b</td><td>c</td></tr>", attributes = 'style="width: 100%"') => {
                const table = html(`<table ${attributes}>${cols}${rows}</table>`);
                const cells = table.split("<w:tc>").slice(1);
                return {
                    cells: cells.map((tableCell) => {
                        const [, type, width] = /<w:tcW w:type="(\w+)" w:w="([\d.]+%?)"\/>/.exec(tableCell) ?? [];
                        return type === "dxa" ? Number(width) : width;
                    }),
                    grid: [...table.matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map(([, width]) => Number(width)),
                };
            };

            it.each([
                ["CKEditor 5", '<colgroup><col style="width:20%;"><col style="width:50%;"><col style="width:30%;"></colgroup>'],
                ["TinyMCE", '<colgroup><col style="width: 20%;"><col style="width: 50%;"><col style="width: 30%;"></colgroup>'],
                ["pandoc", '<colgroup>\n<col style="width: 20%" />\n<col style="width: 50%" />\n<col style="width: 30%" />\n</colgroup>'],
                ["attributes", '<col width="20%"><col width="50%"><col width="30%">'],
            ])("writes percentages on the cells: %s", (_, cols) => {
                expect(widthsOf(cols)).toEqual({ cells: ["20%", "50%", "30%"], grid: [1805, 4513, 2708] });
            });

            it("adds up the widths of the columns that a cell spans", () => {
                const rows = "<tr><td colspan='2'>a</td><td>b</td></tr><tr><td>a</td><td>b</td><td>c</td></tr>";
                expect(widthsOf('<col width="20%"><col width="50%"><col width="30%">', rows)).toEqual({
                    cells: ["70%", "30%", "20%", "50%", "30%"],
                    grid: [1805, 4513, 2708],
                });
                expect(widthsOf('<col width="50"><col width="100"><col>', rows).cells).toEqual([2250, undefined, 750, 1500, undefined]);
                expect(widthsOf('<col width="50"><col width="50%"><col>', rows).cells).toEqual([
                    undefined,
                    undefined,
                    750,
                    "50%",
                    undefined,
                ]);
                expect(widthsOf('<col width="50%"><col width="50"><col>', rows).cells).toEqual([
                    undefined,
                    undefined,
                    "50%",
                    750,
                    undefined,
                ]);
                expect(widthsOf('<col width="50%">', rows).cells).toEqual([undefined, undefined, "50%", undefined, undefined]);
            });

            it("keeps the widths of columns that no cell has alone", () => {
                const cols = '<col width="10%"><col width="10%"><col width="40%"><col width="20%"><col width="20%">';
                const rows = "<tr><td colspan='2'>a</td><td colspan='3'>b</td></tr><tr><td colspan='3'>a</td><td colspan='2'>b</td></tr>";
                expect(widthsOf(cols, rows, 'style="width: 400px"')).toEqual({
                    cells: ["20%", "80%", "60%", "40%"],
                    grid: [600, 600, 2400, 1200, 1200],
                });
            });

            it("leaves out the <col>s after the last column", () => {
                const rows = "<tr><td>a</td><td>b</td></tr>";
                expect(widthsOf('<col width="100"><col width="300"><col width="50%">', rows)).toEqual({
                    cells: [2257, 6770],
                    grid: [1500, 4500],
                });
                expect(widthsOf('<col width="25%"><col width="75%"><col width="50">', rows).cells).toEqual(["25%", "75%"]);
            });

            it("leaves the rest of the table to the columns without a width", () => {
                expect(widthsOf('<col width="50%"><col><col>')).toEqual({ cells: ["50%", undefined, undefined], grid: [4513, 2257, 2257] });
                expect(widthsOf('<col width="50">')).toEqual({ cells: [750, undefined, undefined], grid: [750, 4138, 4138] });
            });

            it("leaves the rest of a table with a width to the columns in pixels, when the others are percentages", () => {
                const cols = '<col width="20%"><col width="50"><col width="30%">';
                expect(widthsOf(cols)).toEqual({ cells: ["20%", undefined, "30%"], grid: [1805, 4513, 2708] });
                expect(widthsOf(cols, undefined, "").cells).toEqual(["20%", 750, "30%"]);
                expect(widthsOf('<col width="20%"><col width="50">').cells).toEqual(["20%", 750, undefined]);
            });

            it("keeps the width of a cell that has one", () => {
                const rows = '<tr><td style="width: 100px">a</td><td>b</td><td width="10%">c</td></tr>';
                expect(widthsOf('<col width="20%"><col width="50%"><col width="30%">', rows).cells).toEqual([1500, "50%", "10%"]);
            });
        });

        it("writes the widths of <col>s in any of CSS's absolute or font-relative units, from their style or a style sheet", () => {
            const columns = (cols: string, css = ""): string =>
                html(`<style>${css}</style><table>${cols}<tr><td>a</td><td>b</td></tr></table>`);
            expect(columns('<col style="width: 72pt"><col style="width: 2in">')).toContain(
                '<w:gridCol w:w="1440"/><w:gridCol w:w="2880"/>',
            );
            expect(columns('<col style="width: 2.54cm"><col style="width: 5em">')).toContain(
                '<w:gridCol w:w="1440"/><w:gridCol w:w="1200"/>',
            );
            expect(columns('<col class="a"><col class="b">', ".a { width: 100px } .b { width: 200px }")).toContain(
                '<w:gridCol w:w="1500"/><w:gridCol w:w="3000"/>',
            );
            expect(columns('<colgroup style="font-size: 20pt"><col style="width: 5em"><col style="width: 5em"></colgroup>')).toContain(
                '<w:gridCol w:w="2000"/><w:gridCol w:w="2000"/>',
            );
            // As in Excel's HTML, whose style is more important than its attribute
            expect(
                columns('<col width="64" style="mso-width-source: userset; width: 48pt"><col width="10" style="width: 96pt">'),
            ).toContain('<w:gridCol w:w="960"/><w:gridCol w:w="1920"/>');
        });

        it("puts a page break before a table in its first cell, and one after it in the next paragraph", () => {
            expect(
                html('<p>a</p><table style="page-break-before: always; page-break-after: always"><tr><td>b</td></tr></table><p>c</p>'),
            ).toBe(
                formatted([
                    new Paragraph({ children: [text("a")] }),
                    new Table({
                        rows: [row(new TableCell({ children: [new Paragraph({ pageBreakBefore: true, children: [text("b")] })] }))],
                    }),
                    new Paragraph({ pageBreakBefore: true, children: [text("c")] }),
                ]),
            );
        });

        it("puts a page break before a row in its first cell, from it, the row before it or their row groups", () => {
            const broken = new TableCell({ children: [new Paragraph({ pageBreakBefore: true, children: [text("b")] })] });
            const expected = formatted([new Table({ rows: [row(cell("a")), row(broken)] })]);
            const [before, after] = ['style="page-break-before: always"', 'style="break-after: page"'];
            expect(html(`<table><tr><td>a</td></tr><tr ${before}><td>b</td></tr></table>`)).toBe(expected);
            expect(html(`<table><tr ${after}><td>a</td></tr><tr><td>b</td></tr></table>`)).toBe(expected);
            expect(html(`<table><tbody><tr><td>a</td></tr></tbody><tbody ${before}><tr><td>b</td></tr></tbody></table>`)).toBe(expected);
            expect(html(`<table><tbody ${after}><tr><td>a</td></tr></tbody><tbody><tr><td>b</td></tr></tbody></table>`)).toBe(expected);
        });

        it("puts a page break before a row whose first cell is empty, or is one that a cell above spans", () => {
            const emptyBroken = new TableCell({ children: [new Paragraph({ pageBreakBefore: true })] });
            expect(html('<table><tr><td>a</td><td>b</td></tr><tr style="break-before: page"><td></td><td>c</td></tr></table>')).toBe(
                formatted([new Table({ rows: [row(cell("a"), cell("b")), row(emptyBroken, cell("c"))] })]),
            );
            expect(
                html('<table><tr><td rowspan="2">a</td><td>b</td></tr><tr style="break-before: page"><td>c</td></tr></table>'),
            ).toContain('<w:vMerge w:val="continue"/></w:tcPr><w:p/></w:tc><w:tc><w:p><w:pPr><w:pageBreakBefore/></w:pPr>');
        });

        it("puts a page break before a row with no cells in the empty one it is given", () => {
            expect(html('<table><tr><td>a</td></tr><tr style="break-before: page"></tr></table>')).toContain(
                "<w:tc><w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p></w:tc>",
            );
        });

        it("puts the page break before a row with only the cells that span down to it before what comes next", () => {
            const spanned = '<table><tr><td rowspan="2">a</td></tr><tr style="break-before: page"></tr>';
            expect(html(`${spanned}<tr><td>b</td></tr></table>`)).toBe(
                html('<table><tr><td rowspan="2">a</td></tr><tr></tr><tr style="break-before: page"><td>b</td></tr></table>'),
            );
            expect(html(`${spanned}</table><p>b</p>`)).toBe(
                html('<table style="break-after: page"><tr><td rowspan="2">a</td></tr><tr></tr></table><p>b</p>'),
            );
            expect(html(`${spanned}</table>`)).not.toContain("w:pageBreakBefore");
        });

        it("writes breaks before the first row, and after the last, as the table's", () => {
            expect(html('<p>a</p><table><tr style="break-before: page; break-after: page"><td>b</td></tr></table><p>c</p>')).toBe(
                html('<p>a</p><table style="break-before: page; break-after: page"><tr><td>b</td></tr></table><p>c</p>'),
            );
            expect(html('<p>a</p><table style="break-before: column"><tr style="break-before: page"><td>b</td></tr></table>')).toBe(
                html('<p>a</p><table style="break-before: page"><tr><td>b</td></tr></table>'),
            );
        });

        it("keeps a page or column break before a table when its first cell is empty", () => {
            const page = html('<p>a</p><div style="break-before: page"><table><tr><td></td><td>b</td></tr></table></div>');
            expect(page).toBe(
                formatted([
                    new Paragraph({ children: [text("a")] }),
                    new Table({
                        rows: [row(new TableCell({ children: [new Paragraph({ pageBreakBefore: true })] }), cell("b"))],
                    }),
                ]),
            );
            expect(page).toContain("<w:tc><w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p></w:tc>");

            const column = html('<p>a</p><div style="break-before: column"><table><tr><td></td><td>b</td></tr></table></div>');
            expect(column).toBe(
                formatted([
                    new Paragraph({ children: [text("a")] }),
                    new Table({
                        rows: [row(new TableCell({ children: [new Paragraph({ children: [new ColumnBreak()] })] }), cell("b"))],
                    }),
                ]),
            );
            expect(column).toContain('<w:tc><w:p><w:r><w:br w:type="column"/></w:r></w:p></w:tc>');

            const plain = html("<table><tr><td></td><td>b</td></tr></table>");
            expect(plain).toBe(formatted([new Table({ rows: [row(cell(""), cell("b"))] })]));
            expect(plain).toContain("<w:tc><w:p/></w:tc>");
        });

        it("keeps a page break before a table whose first cell holds a table with an empty first cell", () => {
            const written = html(
                '<p>a</p><div style="break-before: page"><table><tr><td><table><tr><td></td><td>b</td></tr></table></td></tr></table></div>',
            );
            const inner = new Table({
                rows: [row(new TableCell({ children: [new Paragraph({ pageBreakBefore: true })] }), cell("b"))],
            });
            expect(written).toBe(
                formatted([
                    new Paragraph({ children: [text("a")] }),
                    new Table({
                        rows: [row(new TableCell({ children: [inner] }))],
                    }),
                ]),
            );
            expect(written).toContain("<w:tc><w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p></w:tc>");
        });

        it("writes one page break before a table whose first cell has only an empty breaking block", () => {
            const written = html(
                '<p>a</p><div style="break-before: page"><table><tr><td><div style="break-after: page"></div></td><td>b</td></tr></table></div>',
            );
            expect(written).toBe(
                formatted([
                    new Paragraph({ children: [text("a")] }),
                    new Table({
                        rows: [row(new TableCell({ children: [new Paragraph({ pageBreakBefore: true })] }), cell("b"))],
                    }),
                ]),
            );
            expect(written).toContain("<w:tc><w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p></w:tc>");
            expect(written.match(/<w:pageBreakBefore\/>/g)).toHaveLength(1);
            // A page break in the cell is written rather than the column break before the table, as in a cell with text
            for (const content of ["", "<p>x</p>"]) {
                const mixed = html(
                    `<div style="break-before: column"><table><tr><td><div style="break-before: page"></div>${content}</td></tr></table></div>`,
                );
                expect(mixed).toContain("<w:tc><w:p><w:pPr><w:pageBreakBefore/></w:pPr>");
                expect(mixed).not.toContain("<w:br");
            }
        });

        it("writes text the HTML has in a table but not in a cell before the table, as HTML parses it", () => {
            expect(grid("<table>stray<tr><td>a</td></tr></table>")).toEqual([["a"]]);
            expect(html("<table>stray<tr><td>a</td></tr></table>")).toMatch(
                /^<w:p><w:r><w:t xml:space="preserve">stray<\/w:t><\/w:r><\/w:p><w:tbl>/,
            );
        });
    });
});
