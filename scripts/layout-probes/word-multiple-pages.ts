/**
 * Probes of how Word lays out the pages of a document printed as Word's Page Setup says under Margins > Pages > Multiple
 * pages (`multiplePages`, discussion #1218): with mirrored margins, two pages to a sheet, or folded as a booklet. Each is
 * a document of its own, as the setting is the document's. On A4, in docx's default font, each line a paragraph.
 *
 * word-multiple-pages-mirror.docx: mirrored margins of an inch on the left and 2.5 inches on the right, with a gutter of
 *   half an inch, and 6 pages, P1 to P6, of 12 lines each. The first line of each has a picture 2 inches wide and 1 tall,
 *   with square wrapping: an inch from the page's left edge on P1 and P2, at the left of the margins on P3 and P4, and at
 *   the left of the inside margin on P5 and P6
 * word-multiple-pages-normal.docx: the same, with the margins not mirrored
 * word-multiple-pages-centred.docx: the same margins, mirrored, and 3 pages, P1 to P3, each with a picture an inch square
 *   centred in the margins, with square wrapping on its right only, then a second section on a new page numbered from 1,
 *   of 2 pages, S2 L1 and S2 L2
 * word-multiple-pages-centred-normal.docx: the same, with the margins not mirrored
 * word-multiple-pages-restart1.docx to word-multiple-pages-restart9.docx (RS1 to RS9): two sections of a line on each
 *   page, with margins of an inch, the second numbered afresh:
 *   RS1: mirrored margins, 2 pages, then a section from 1
 *   RS2: mirrored margins, 2 pages, then a section from 2
 *   RS3: different headers on odd and even pages (`evenAndOddHeaderAndFooters`), 3 pages, then a section from 1
 *   RS4: mirrored margins, 2 pages numbered from 2, then a section numbered on
 *   RS5: a book fold, 3 pages, then a section from 1
 *   RS6: 2 pages per sheet, 3 pages, then a section from 1
 *   RS7: mirrored margins, 3 pages, then a continuous section from 1
 *   RS8: mirrored margins, 2 pages numbered from 2, then a section from 1
 *   RS9: mirrored margins, 3 pages, then a section on an odd page from 1
 * word-multiple-pages-margins1.docx to word-multiple-pages-margins6.docx (MG1 to MG6): 3 pages, a line on each, with
 *   margins of an inch at the top, 2 at the bottom, an inch on the left and 2.5 on the right, and a gutter of half an inch:
 *   a book fold (MG1), and on a page turned sideways (MG2), a reverse book fold on a page turned sideways (MG3), 2 pages per
 *   sheet (MG4), and on a page turned sideways (MG5), and mirrored margins (MG6)
 *
 * Opened in Word 16 for Mac on 2026-12-17 and read with `word-multiple-pages.applescript`, which writes each paragraph's
 * page number, where its first character is across and down the page, in points, and its page in the document. Word
 * showed:
 *
 * - P1 to P6: the first line at 216, 216, 252, 324, 144 and 180 points across the page, and 216, 216, 252, 252, 144 and
 *   108 with the margins not mirrored. An even page's text starts after its right margin, 180, and the gutter is on its
 *   right; a picture placed against the page stays where it is; against the margins, it is placed from the end of the
 *   gutter, 108, or of the right margin on a mirrored page, 180, as it is with the margins not mirrored too (P3, P4); the
 *   inside margin of a mirrored even page is the one on its right
 * - P1 to P3 of word-multiple-pages-centred: the first line at 296, 368 and 296, and 296 on each with the margins not
 *   mirrored: the margins a picture is centred in are as wide as the text, from the end of the gutter, or of the right
 *   margin on a mirrored page. S2 L1 on page 5 of 6, numbered 1, after a blank page 4, at 108, so not mirrored, and
 *   S2 L2 at 180; with the margins not mirrored, on page 4 of 5
 * - RS1: the second section on page 3. RS2: on page 4, after a blank page 3. RS3: on page 5, after a blank page 4.
 *   RS4: the first section's pages numbered 2 and 3, and the second's 4 and 5, with no blank page. RS5 and RS6: on page 4,
 *   with no blank page. RS7: on page 3, numbered 3, with the next page numbered 2. RS8: on page 4, after a blank page 3,
 *   as the next page would be numbered 4. RS9: on page 5, after one blank page 4
 * - MG1 to MG6: the first line on each page at 72 points down the page, but on MG4's pages 1 and 3, at 180, and across
 *   it at 72 on each page of MG1, at 216, 72 and 216 on MG2 and MG5, 72, 216 and 72 on MG3, 72 on each of MG4, and 108,
 *   180 and 108 on MG6. Word for Mac lays out each page of a book fold and 2 pages per sheet at the section's whole page
 *   size, moving its margins and gutter about, where Word for Windows lays it out on half of it, so docx/layout leaves
 *   their page numbers blank
 *
 * Usage: npm run run-ts -- scripts/layout-probes/word-multiple-pages.ts [folder]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
    Document,
    HorizontalPositionAlign,
    HorizontalPositionRelativeFrom,
    type IHorizontalPositionOptions,
    type IMultiplePagesOptions,
    ImageRun,
    type ISectionOptions,
    MultiplePagesType,
    Packer,
    PageOrientation,
    Paragraph,
    SectionType,
    TextRun,
    TextWrappingSide,
    TextWrappingType,
    VerticalPositionRelativeFrom,
} from "docx";

const folder = process.argv[2] ?? "build/word-multiple-pages";
mkdirSync(folder, { recursive: true });

const write = async (name: string, doc: Document): Promise<void> => {
    const out = join(folder, `${name}.docx`);
    writeFileSync(out, await Packer.toBuffer(doc));
    console.log(`wrote ${out}`);
};

// A white pixel, drawn as large as each picture is
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const A4 = { width: 11906, height: 16838 };
const MIRROR: IMultiplePagesOptions = { type: MultiplePagesType.MIRROR_MARGINS };
// Margins of an inch on the left and 2.5 inches on the right, with a gutter of half an inch
const UNEVEN = { top: 1440, bottom: 1440, left: 1440, right: 3600, gutter: 720 };

/** A picture of the size given, in pixels, placed across the page as given, at the top of its paragraph */
const picture = (
    width: number,
    height: number,
    horizontalPosition: IHorizontalPositionOptions,
    side: (typeof TextWrappingSide)[keyof typeof TextWrappingSide] = TextWrappingSide.BOTH_SIDES,
): ImageRun =>
    new ImageRun({
        type: "png",
        data: PNG,
        transformation: { width, height },
        floating: {
            horizontalPosition,
            verticalPosition: { relative: VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 },
            wrap: { type: TextWrappingType.SQUARE, side },
        },
    });

// P1 to P6: a picture placed an inch from the page's left edge, at the left of the margins, and at the left of the
// inside margin, two pages each
const PLACES: readonly IHorizontalPositionOptions[] = [
    { relative: HorizontalPositionRelativeFrom.PAGE, offset: 914400 },
    { relative: HorizontalPositionRelativeFrom.PAGE, offset: 914400 },
    { relative: HorizontalPositionRelativeFrom.MARGIN, offset: 0 },
    { relative: HorizontalPositionRelativeFrom.MARGIN, offset: 0 },
    { relative: HorizontalPositionRelativeFrom.INSIDE_MARGIN, offset: 0 },
    { relative: HorizontalPositionRelativeFrom.INSIDE_MARGIN, offset: 0 },
];
const placed = (mirrored: boolean): Document =>
    new Document({
        ...(mirrored ? { multiplePages: MIRROR } : {}),
        sections: [
            {
                properties: { page: { size: A4, margin: UNEVEN } },
                children: PLACES.flatMap((place, page) =>
                    Array.from({ length: 12 }, (_, index) => {
                        const text = new TextRun(`P${page + 1} L${index + 1} ` + "word ".repeat(4));
                        return index > 0
                            ? new Paragraph({ children: [text] })
                            : new Paragraph({ pageBreakBefore: page > 0, children: [picture(192, 96, place), text] });
                    }),
                ),
            },
        ],
    });
await write("word-multiple-pages-mirror", placed(true));
await write("word-multiple-pages-normal", placed(false));

/** A page with a picture an inch square centred in the margins, with text on its right only, and 8 lines after it */
const centred = (name: string, breakBefore: boolean): Paragraph[] => [
    new Paragraph({
        pageBreakBefore: breakBefore,
        children: [
            picture(
                96,
                96,
                { relative: HorizontalPositionRelativeFrom.MARGIN, align: HorizontalPositionAlign.CENTER },
                TextWrappingSide.RIGHT,
            ),
            new TextRun(`${name} L1 word word`),
        ],
    }),
    ...Array.from({ length: 8 }, (_, index) => new Paragraph(`${name} L${index + 2} word word`)),
];
const centredPages = (mirrored: boolean): Document =>
    new Document({
        ...(mirrored ? { multiplePages: MIRROR } : {}),
        sections: [
            {
                properties: { page: { size: A4, margin: UNEVEN } },
                children: [...centred("P1", false), ...centred("P2", true), ...centred("P3", true)],
            },
            {
                properties: { page: { size: A4, margin: UNEVEN, pageNumbers: { start: 1 } }, type: SectionType.NEXT_PAGE },
                children: [new Paragraph("S2 L1 word word"), new Paragraph({ pageBreakBefore: true, text: "S2 L2 word word" })],
            },
        ],
    });
await write("word-multiple-pages-centred", centredPages(true));
await write("word-multiple-pages-centred-normal", centredPages(false));

/** A section of a line on each of its pages, its first numbered from `start`, starting as `type` says */
const section = (
    name: string,
    pages: number,
    {
        start,
        type,
        landscape = false,
        margin = { top: 1440, bottom: 1440, left: 1440, right: 1440 },
    }: {
        readonly start?: number;
        readonly type?: (typeof SectionType)[keyof typeof SectionType];
        readonly landscape?: boolean;
        readonly margin?: object;
    } = {},
): ISectionOptions => ({
    properties: {
        ...(type ? { type } : {}),
        page: {
            size: { ...A4, ...(landscape ? { orientation: PageOrientation.LANDSCAPE } : {}) },
            margin,
            ...(start === undefined ? {} : { pageNumbers: { start } }),
        },
    },
    children: Array.from(
        { length: pages },
        (_, index) => new Paragraph({ pageBreakBefore: index > 0, text: `${name} p${index + 1} word` }),
    ),
});

const BOOK_FOLD: IMultiplePagesOptions = { type: MultiplePagesType.BOOK_FOLD };
const TWO_PAGES_PER_SHEET: IMultiplePagesOptions = { type: MultiplePagesType.TWO_PAGES_PER_SHEET };
const RESTARTS: readonly {
    readonly multiplePages?: IMultiplePagesOptions;
    readonly evenAndOddHeaderAndFooters?: boolean;
    readonly sections: readonly ISectionOptions[];
}[] = [
    { multiplePages: MIRROR, sections: [section("S1", 2), section("S2", 2, { start: 1 })] },
    { multiplePages: MIRROR, sections: [section("S1", 2), section("S2", 2, { start: 2 })] },
    { evenAndOddHeaderAndFooters: true, sections: [section("S1", 3), section("S2", 2, { start: 1 })] },
    { multiplePages: MIRROR, sections: [section("S1", 2, { start: 2 }), section("S2", 2)] },
    { multiplePages: BOOK_FOLD, sections: [section("S1", 3), section("S2", 2, { start: 1 })] },
    { multiplePages: TWO_PAGES_PER_SHEET, sections: [section("S1", 3), section("S2", 2, { start: 1 })] },
    { multiplePages: MIRROR, sections: [section("S1", 3), section("S2", 2, { start: 1, type: SectionType.CONTINUOUS })] },
    { multiplePages: MIRROR, sections: [section("S1", 2, { start: 2 }), section("S2", 2, { start: 1 })] },
    { multiplePages: MIRROR, sections: [section("S1", 3), section("S2", 2, { start: 1, type: SectionType.ODD_PAGE })] },
];
for (const [index, { sections, ...options }] of RESTARTS.entries()) {
    await write(`word-multiple-pages-restart${index + 1}`, new Document({ ...options, sections: [...sections] }));
}

// An inch at the top, 2 at the bottom, an inch on the left and 2.5 on the right, and a gutter of half an inch
const MARGINS = { top: 1440, bottom: 2880, left: 1440, right: 3600, gutter: 720 };
const SHEETS: readonly (readonly [IMultiplePagesOptions, boolean])[] = [
    [BOOK_FOLD, false],
    [BOOK_FOLD, true],
    [{ type: MultiplePagesType.REVERSE_BOOK_FOLD }, true],
    [TWO_PAGES_PER_SHEET, false],
    [TWO_PAGES_PER_SHEET, true],
    [MIRROR, false],
];
for (const [index, [multiplePages, landscape]] of SHEETS.entries()) {
    await write(
        `word-multiple-pages-margins${index + 1}`,
        new Document({ multiplePages, sections: [section("S1", 3, { margin: MARGINS, landscape })] }),
    );
}
