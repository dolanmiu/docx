/**
 * Writes blocks as docx's paragraphs and tables, with their lists numbered, each page or column break in the block
 * after it, a hidden paragraph between two tables, the space above and below a table in the paragraphs next to it, and
 * their notes' references as footnotes' and endnotes' references.
 *
 * @module
 */
import { ColumnBreak, EndnoteReferenceRun, FootnoteReferenceRun, LineRuleType, Paragraph, Table, TableCell, TableRow } from "docx";

import type { Block, Inline, ParagraphBlock, ParagraphFormat, WrittenInline } from "./content";
import { numberLists } from "./lists";
import { writeInline } from "./write-inline";

/** A cell's content with the break before its table or row, as Word moves them with it. An empty cell gets a paragraph for it */
export const withBreakBefore = (content: readonly Block[], kind: "page" | "column"): readonly Block[] => [
    { type: "block-break", kind },
    ...content,
    ...(content.some((block) => block.type !== "block-break") ? [] : [{ type: "paragraph", format: {}, content: [] } as const]),
];

/**
 * A paragraph that keeps two tables apart, as Word joins tables that are next to each other into one. Its mark is hidden,
 * as in the one Word puts there, so it takes no space. With space between the tables it is shown, as a line a point high
 * under the rest of that space, and with none after it, as it would have that of the document's styles.
 *
 * @param space - The space between the tables, in twips
 */
const createTableSeparator = (space: number): Paragraph =>
    space > 0
        ? new Paragraph({ spacing: { before: Math.max(space - 20, 0), after: 0, line: 20, lineRule: LineRuleType.EXACT } })
        : new Paragraph({ run: { vanish: true } });

/**
 * The space that a table adds to that of the block next to it on a side: its own there, less the smaller of the two
 * blocks' margins, which join, so only the larger is shown. A block that isn't a table adds none.
 *
 * @param margin - The margin of the block next to it, in twips
 */
const tableSpaceOf = (block: Block | undefined, side: "before" | "after", margin = 0): number =>
    block?.type === "table" ? (block.spacing?.[side] ?? 0) - Math.min(block.margin?.[side] ?? 0, margin) : 0;

/**
 * The space that the paragraph above a paragraph adds to the space before it. Word shows the larger of the space after
 * the first and the space before the second, which is right for their margins, as they join. What either has on top of
 * its margin, such as padding, is between the two margins in a browser, so when both have more space than the smaller
 * margin, the first's is added to the second's, less that margin. None is added after a block that floats or is
 * positioned, as the paragraph isn't below it in a browser.
 */
const paragraphSpaceOf = (above: Block | undefined, block: ParagraphBlock): number => {
    if (above?.type !== "paragraph" || above.isOutOfFlow) {
        return 0;
    }
    const after = above.format.spacing?.after ?? 0;
    const joined = Math.min(above.margin?.after ?? 0, block.margin?.before ?? 0);
    return Math.min(after, block.format.spacing?.before ?? 0) > joined ? after - joined : 0;
};

/** A paragraph's format with more space on a side, when there is any to add */
const spaced = (format: ParagraphFormat, side: "before" | "after", space: number): ParagraphFormat =>
    space > 0 ? { ...format, spacing: { ...format.spacing, [side]: (format.spacing?.[side] ?? 0) + space } } : format;

/**
 * Writes blocks. A break that ends the blocks is left out, as it would start a page or column with nothing on it.
 *
 * @param blocks - The blocks, in order
 * @param idOf - Gives each tracked change an id no other in the document has
 */
export const writeBlocks = (blocks: readonly Block[], idOf: () => number): readonly (Paragraph | Table)[] => {
    const numbering = numberLists(blocks);
    const written: (Paragraph | Table)[] = [];
    let pending: "page" | "column" | undefined;
    for (const [index, block] of blocks.entries()) {
        if (block.type === "block-break") {
            pending = pending === "page" ? pending : block.kind;
            continue;
        }
        if (block.type === "paragraph") {
            const list = numbering.get(block);
            const children = writeInline(withNotes(block.content, idOf), idOf);
            // Word has no space above or below a table, so the paragraphs next to one have it
            const before = tableSpaceOf(blocks[index - 1], "after", block.margin?.before) + paragraphSpaceOf(blocks[index - 1], block);
            const after = tableSpaceOf(blocks[index + 1], "before", block.margin?.after);
            // eslint-disable-next-line functional/immutable-data
            written.push(
                new Paragraph({
                    ...spaced(spaced(block.format, "before", before), "after", after),
                    ...(pending === "page" ? { pageBreakBefore: true } : {}),
                    ...(list ? { numbering: { reference: list.reference, level: list.level } } : {}),
                    children: pending === "column" ? [new ColumnBreak(), ...children] : children,
                }),
            );
        } else {
            const breakBefore = pending;
            if (written[written.length - 1] instanceof Table) {
                const above = blocks[index - 1];
                // A break between the two leaves no space there, as the second table starts a page or a column
                const space =
                    above.type === "table" ? tableSpaceOf(above, "after", block.margin?.before) + (block.spacing?.before ?? 0) : 0;
                // eslint-disable-next-line functional/immutable-data
                written.push(createTableSeparator(space));
            }
            // eslint-disable-next-line functional/immutable-data
            written.push(
                new Table({
                    ...block.options,
                    rows: block.rows.map(
                        (row, rowIndex) =>
                            new TableRow({
                                ...row.options,
                                children: row.cells.map(
                                    (cell, cellIndex) =>
                                        new TableCell({
                                            ...cell.options,
                                            children: writeBlocks(
                                                rowIndex === 0 && cellIndex === 0 && breakBefore
                                                    ? withBreakBefore(cell.content, breakBefore)
                                                    : cell.content,
                                                idOf,
                                            ),
                                        }),
                                ),
                            }),
                    ),
                }),
            );
        }
        pending = undefined;
    }
    return written;
};

/**
 * A paragraph's content, with each note's reference written as a footnote's or endnote's reference with the note's
 * paragraphs, which each reference has a copy of, as Word's notes have one reference each. The reference to a note that
 * isn't read, such as a hidden one, is written as it is in the HTML.
 *
 * @param content - The paragraph's content
 * @param idOf - Gives each tracked change an id no other in the document has
 */
export const withNotes = (content: readonly Inline[], idOf: () => number): readonly WrittenInline[] =>
    content.flatMap((item): readonly WrittenInline[] => {
        if (item.type !== "note") {
            return [item];
        }
        const { note } = item;
        if (note.content === undefined) {
            return withNotes(item.fallback, idOf);
        }
        const children = writeBlocks(note.content, idOf);
        return [
            {
                type: "atom",
                child: note.kind === "endnote" ? new EndnoteReferenceRun({ children }) : new FootnoteReferenceRun({ children }),
            },
        ];
    });
