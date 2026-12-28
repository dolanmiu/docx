/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { FootnoteReferenceRun } from "@file/footnotes";
import { Bookmark, BookmarkEnd, BookmarkStart, ExternalHyperlink, Paragraph, type ParagraphChild, TextRun } from "@file/paragraph";
import {
    DeletedTextRun,
    InsertedTextRun,
    MoveFromRangeEnd,
    MoveFromRangeStart,
    MoveToRangeEnd,
    MoveToRangeStart,
    MovedFromTextRun,
    MovedToTextRun,
} from "@file/track-revision";
import type { XmlElement as Element } from "@util/xml";

import { textOf, unzip, zip } from "../tests/zip";
import { type IPatch, type PatchDocumentOptions, PatchType, patchDocument } from "./from-docx";
import { findTrackedChanges, trackedChangeIdsAvoiding } from "./tracked-change-ids";
import { toJson } from "./util";

const elementsOf = (xml: string): readonly Element[] => toJson(`<root>${xml}</root>`).elements![0].elements ?? [];

// The name of each tracked change, without its prefix, its id and, for the start of a tracked move, its name
const changesIn = (elements: readonly Element[]): readonly string[] =>
    elements
        .flatMap(findTrackedChanges)
        .map(({ name, attributes }) => [name!.slice("w:".length), attributes!["w:id"], attributes!["w:name"]].filter(Boolean).join(" "));

const renumbered = (document: string, ...inserted: readonly string[]): readonly string[] => {
    const { renumber } = trackedChangeIdsAvoiding(elementsOf(document).flatMap(findTrackedChanges));
    return inserted.flatMap((xml) => changesIn(renumber(elementsOf(xml))));
};

const MOVE_FROM = '<w:moveFromRangeStart w:id="1" w:name="move"/><w:moveFrom w:id="2"/><w:moveFromRangeEnd w:id="1"/>';
const MOVE_TO = '<w:moveToRangeStart w:id="3" w:name="move"/><w:moveTo w:id="4"/><w:moveToRangeEnd w:id="3"/>';

describe("tracked-change-ids", () => {
    describe("findTrackedChanges", () => {
        it("should find tracked changes at any depth, and not other elements with an id, such as bookmarks and comments", () => {
            const document = elementsOf(
                '<w:p><w:pPr><w:rPr><w:del w:id="1"/></w:rPr><w:pPrChange w:id="2"/></w:pPr><w:bookmarkStart w:id="3" w:name="a"/>' +
                    '<w:commentRangeStart w:id="4"/><w:ins w:id="5"><w:r><w:rPr><w:rPrChange w:id="6"/></w:rPr></w:r></w:ins></w:p>',
            );

            expect(changesIn(document)).to.deep.equal(["del 1", "pPrChange 2", "ins 5", "rPrChange 6"]);
        });

        it("should leave out a tracked change whose id is missing or isn't a number", () => {
            expect(changesIn(elementsOf('<w:ins/><w:ins w:id="first"/><w:ins w:id="1"/>'))).to.deep.equal(["ins 1"]);
        });
    });

    describe("trackedChangeIdsAvoiding", () => {
        it("should keep an id that nothing in the document has", () => {
            expect(renumbered('<w:ins w:id="1"/>', '<w:ins w:id="7"/><w:del w:id="3"/>')).to.deep.equal(["ins 7", "del 3"]);
        });

        it("should replace an id that the document, or content inserted before, has", () => {
            expect(renumbered('<w:ins w:id="4"/>', '<w:ins w:id="4"/><w:del w:id="4"/>', '<w:del w:id="5"/>')).to.deep.equal([
                "ins 5",
                "del 6",
                "del 7",
            ]);
        });

        it("should give each copy of a tracked move ids and a name of its own, which its sides still share", () => {
            expect(renumbered("", MOVE_FROM + MOVE_TO, MOVE_FROM + MOVE_TO)).to.deep.equal([
                "moveFromRangeStart 1 move",
                "moveFrom 2",
                "moveFromRangeEnd 1",
                "moveToRangeStart 3 move",
                "moveTo 4",
                "moveToRangeEnd 3",
                "moveFromRangeStart 5 move_2",
                "moveFrom 6",
                "moveFromRangeEnd 5",
                "moveToRangeStart 7 move_2",
                "moveTo 8",
                "moveToRangeEnd 7",
            ]);
        });

        it("should keep each start with its own end in the copies of nested ranges, whatever ids the copies are given", () => {
            // The first copy's outer range is given the id 2, which is the one the inner range has
            const { renumber, pairInOrder } = trackedChangeIdsAvoiding(elementsOf('<w:ins w:id="1"/>'));
            const nested =
                '<w:customXmlInsRangeStart w:id="1"/><w:customXmlInsRangeStart w:id="2"/>' +
                '<w:customXmlInsRangeEnd w:id="2"/><w:customXmlInsRangeEnd w:id="1"/>';
            const copies = [nested, nested, nested].map((xml) => ({ name: "w:p", elements: [...renumber(elementsOf(xml))] }));

            pairInOrder({ elements: copies });

            const ids = copies.map(({ elements }) => elements.map(({ attributes }) => attributes!["w:id"]));
            expect(ids).to.deep.equal([
                ["2", "3", "3", "2"],
                ["4", "5", "5", "4"],
                ["6", "7", "7", "6"],
            ]);
        });

        it("should give an end that is left over an id that no other range has", () => {
            const { renumber, pairInOrder } = trackedChangeIdsAvoiding([]);
            const [start, firstEnd, secondEnd] = ["Start", "End", "End"].map((side) =>
                renumber(elementsOf(`<w:moveFromRange${side} w:id="1"/>`)),
            );
            // The end that was inserted last comes first in the document, so the start goes with that one
            const content = [...start, ...secondEnd, ...firstEnd];

            pairInOrder({ elements: content });

            const [startId, pairedId, leftOverId] = changesIn(content).map((side) => side.split(" ")[1]);
            expect(pairedId).to.equal(startId);
            expect(leftOverId).to.match(/^\d+$/).and.to.not.equal(startId);
        });

        it("should not pair a copy of a side that is in the document with new sides that have the same id", () => {
            const start = '<w:moveToRangeStart w:id="1"/>';
            const { renumber, renumberCopy, pairInOrder } = trackedChangeIdsAvoiding(elementsOf(start));
            // A repeated row has the start of a range that ends after the table, and a patch has its start and end apart
            const copy = renumberCopy(elementsOf(start));
            const end = renumber(elementsOf('<w:moveToRangeEnd w:id="1"/>'));
            const content = [...copy, ...renumber(elementsOf(start)), ...end];

            pairInOrder({ elements: content });

            expect(changesIn(content)).to.deep.equal(["moveToRangeStart 2", "moveToRangeStart 3", "moveToRangeEnd 3"]);
        });

        it("should pair a start and end whose ids are the same number, written in different ways", () => {
            expect(renumbered("", '<w:moveToRangeStart w:id="01"/><w:moveToRangeEnd w:id="1"/>')).to.deep.equal([
                "moveToRangeStart 1",
                "moveToRangeEnd 1",
            ]);
        });

        it("should pair the sides of a tracked move that are inserted apart, such as in two patches used twice", () => {
            const names = renumbered("", MOVE_FROM, MOVE_FROM, MOVE_TO, MOVE_TO).filter((change) => change.includes("Start"));

            expect(names).to.deep.equal([
                "moveFromRangeStart 1 move",
                "moveFromRangeStart 3 move_2",
                "moveToRangeStart 5 move",
                "moveToRangeStart 7 move_2",
            ]);
        });

        it("should pair the start and end of tracked custom XML, apart from a move with the same id", () => {
            const inserted = '<w:customXmlInsRangeStart w:id="1"/><w:customXmlInsRangeEnd w:id="1"/>';

            expect(renumbered("", inserted, inserted, '<w:moveToRangeStart w:id="1"/><w:moveToRangeEnd w:id="1"/>')).to.deep.equal([
                "customXmlInsRangeStart 1",
                "customXmlInsRangeEnd 1",
                "customXmlInsRangeStart 2",
                "customXmlInsRangeEnd 2",
                "moveToRangeStart 3",
                "moveToRangeEnd 3",
            ]);
        });

        it("should give a tracked move a name that no move in the document has", () => {
            const document = '<w:moveFromRangeStart w:id="8" w:name="move"/><w:moveToRangeStart w:id="9" w:name="move_2"/>';

            expect(renumbered(document, MOVE_FROM + MOVE_TO).filter((change) => change.includes("Start"))).to.deep.equal([
                "moveFromRangeStart 1 move_3",
                "moveToRangeStart 3 move_3",
            ]);
        });

        it("should keep the other attributes, and leave alone a move without a name and other elements", () => {
            const { renumber } = trackedChangeIdsAvoiding(elementsOf('<w:ins w:id="1"/>'));
            const elements = elementsOf('<w:ins w:id="1" w:author="A"/><w:moveToRangeStart w:id="1"/><w:bookmarkStart w:id="1"/><w:p/>');

            expect(renumber(elements).map(({ attributes }) => attributes)).to.deep.equal([
                { "w:id": "2", "w:author": "A" },
                { "w:id": "3" },
                { "w:id": "1" },
                undefined,
            ]);
            expect(elements[0].attributes).to.deep.equal({ "w:id": "1", "w:author": "A" });
        });
    });

    describe("patchDocument", () => {
        const change = { author: "Author", date: "2024-05-01T00:00:00Z" };
        const paragraph = (content: string): string => `<w:p>${content}</w:p>`;
        const placeholder = (key: string): string => `<w:r><w:t>{{${key}}}</w:t></w:r>`;

        const patchBody = async (
            body: string,
            patches: PatchDocumentOptions["patches"],
            options: Pick<PatchDocumentOptions, "footnotes" | "comments"> = {},
        ): Promise<ReadonlyMap<string, Uint8Array>> => {
            const template = zip({
                "[Content_Types].xml": "<Types/>",
                "word/document.xml": `<w:document><w:body>${body}</w:body></w:document>`,
            });
            return unzip(await patchDocument({ outputType: "uint8array", data: template, patches, ...options }));
        };
        const changesOf = (files: ReadonlyMap<string, Uint8Array>, path = "word/document.xml"): readonly string[] =>
            changesIn(toJson(textOf(files, path)!).elements!);

        it("should give the bookmarks and tracked changes of a patch ids of their own at each placeholder", async () => {
            const files = await patchBody(paragraph(placeholder("x")) + paragraph(placeholder("x")) + paragraph('<w:ins w:id="1"/>'), {
                x: {
                    type: PatchType.PARAGRAPH,
                    children: [
                        new InsertedTextRun({ id: 1, text: "new", ...change }),
                        new Bookmark({ id: "mark", children: [new TextRun("marked")] }),
                    ],
                },
            });

            expect([...changesOf(files)].sort()).to.deep.equal(["ins 1", "ins 2", "ins 3"]);
            const bookmarks = [...textOf(files, "word/document.xml")!.matchAll(/<w:bookmark(Start|End)[^>]* w:id="(\d+)"/g)];
            // The patch is put in place of the last placeholder first
            expect(bookmarks.map(([, side, id]) => `${side} ${id}`)).to.deep.equal(["Start 2", "End 2", "Start 1", "End 1"]);
        });

        it("should pair each copy of a tracked move on its own", async () => {
            const files = await patchBody(paragraph(placeholder("x")) + paragraph(placeholder("x")), {
                x: {
                    type: PatchType.DOCUMENT,
                    children: [
                        new Paragraph({
                            children: [
                                new MoveFromRangeStart({ id: 1, name: "move", ...change }),
                                new MovedFromTextRun({ id: 2, text: "moved", ...change }),
                                new MoveFromRangeEnd(1),
                            ],
                        }),
                        new Paragraph({
                            children: [
                                new MoveToRangeStart({ id: 3, name: "move", ...change }),
                                new MovedToTextRun({ id: 4, text: "moved", ...change }),
                                new MoveToRangeEnd(3),
                            ],
                        }),
                    ],
                },
            });

            expect(changesOf(files).filter((name) => name.includes("Start"))).to.deep.equal([
                "moveFromRangeStart 5 move_2",
                "moveToRangeStart 7 move_2",
                "moveFromRangeStart 1 move",
                "moveToRangeStart 3 move",
            ]);
        });

        // Placeholders are patched from the last paragraph to the first, those in tables before those outside, and each
        // key after the other, so the sides aren't inserted in the order they have in the document
        it.each([
            ["the paragraphs have different numbers of them", ["{{start}} A", "{{end}} {{start}} B {{end}}"]],
            ["one is in a table", ["{{start}} A", ["{{end}}"], "{{start}} B", "{{end}}"]],
            ["a start has no end", ["{{start}} A {{end}}", "{{start}} B {{end}}", "{{start}}"]],
        ])("should pair the starts and ends of a bookmark and of a move by their order in the document when %s", async (_, content) => {
            const paragraphOf = (text: string): string => paragraph(`<w:r><w:t>${text}</w:t></w:r>`);
            const body = content
                .map((item) =>
                    typeof item === "string"
                        ? paragraphOf(item)
                        : `<w:tbl><w:tr><w:tc>${item.map(paragraphOf).join("")}</w:tc></w:tr></w:tbl>`,
                )
                .join("");
            const files = await patchBody(body, {
                start: {
                    type: PatchType.PARAGRAPH,
                    children: [
                        new BookmarkStart("mark", 1) as unknown as ParagraphChild,
                        new MoveFromRangeStart({ id: 1, name: "move", ...change }),
                    ],
                },
                end: { type: PatchType.PARAGRAPH, children: [new BookmarkEnd(1) as unknown as ParagraphChild, new MoveFromRangeEnd(1)] },
            });

            const document = textOf(files, "word/document.xml")!;
            for (const kind of ["bookmark", "moveFromRange"]) {
                const idsOf = (side: string): readonly string[] =>
                    [...document.matchAll(new RegExp(`<w:${kind}${side}[^>]* w:id="(\\d+)"`, "g"))].map(([, id]) => id);
                const starts = idsOf("Start");
                expect(starts).to.have.length(document.split(`<w:${kind}Start`).length - 1);
                expect(new Set(starts).size).to.be.at.least(2).and.to.equal(starts.length);
                expect(idsOf("End")).to.deep.equal(starts.slice(0, 2));
            }
        });

        it("should keep each start with its own end in the copies of nested bookmarks", async () => {
            // The inner bookmark is created first, so an id given to a copy of the outer one is the one the inner one had
            const children = [new BookmarkStart("outer", 2), new BookmarkStart("inner", 1), new BookmarkEnd(1), new BookmarkEnd(2)];
            const files = await patchBody(paragraph(placeholder("x")) + paragraph(placeholder("x")), {
                x: { type: PatchType.PARAGRAPH, children: children as unknown as readonly ParagraphChild[] },
            });

            const sides = [...textOf(files, "word/document.xml")!.matchAll(/<w:bookmark(Start|End)[^>]* w:id="(\d+)"/g)];
            expect(sides.map(([, side, id]) => `${side} ${id}`)).to.deep.equal([
                ...["Start 3", "Start 4", "End 4", "End 3"],
                ...["Start 1", "Start 2", "End 2", "End 1"],
            ]);
        });

        it("should pair the two places of a tracked move by their order in the document when they are in patches of their own", async () => {
            const files = await patchBody(
                paragraph(placeholder("from")) + paragraph(placeholder("to") + placeholder("from") + placeholder("to")),
                {
                    from: {
                        type: PatchType.PARAGRAPH,
                        children: [new MoveFromRangeStart({ id: 1, name: "move", ...change }), new MoveFromRangeEnd(1)],
                    },
                    to: {
                        type: PatchType.PARAGRAPH,
                        children: [new MoveToRangeStart({ id: 2, name: "move", ...change }), new MoveToRangeEnd(2)],
                    },
                },
            );

            const starts = changesOf(files).filter((name) => name.includes("Start"));
            const namesOf = (side: string): readonly string[] =>
                starts.filter((start) => start.startsWith(side)).map((start) => start.split(" ")[2]);
            expect(namesOf("moveFrom")).to.deep.equal(["move_2", "move"]);
            expect(namesOf("moveTo")).to.deep.equal(["move_2", "move"]);
        });

        describe("when the template has one side of a move, or of a range, and the patch has the other", () => {
            const source = paragraph(MOVE_FROM);
            const halfMove = (): readonly ParagraphChild[] => [
                new MoveToRangeStart({ id: 3, name: "move", ...change }),
                new MoveToRangeEnd(3),
            ];
            const destination = {
                x: { type: PatchType.DOCUMENT, children: [new Paragraph({ children: halfMove() })] },
            } satisfies PatchDocumentOptions["patches"];
            const startsOf = (files: ReadonlyMap<string, Uint8Array>): readonly string[] =>
                changesOf(files).filter((side) => side.includes("Start"));

            it("should keep the name of the move, also when the patch replaces the paragraph that had its destination", async () => {
                const replaced = await patchBody(source + paragraph(MOVE_TO + placeholder("x")), destination);
                const added = await patchBody(source + paragraph(placeholder("x")), destination);

                expect(startsOf(replaced)).to.deep.equal(["moveFromRangeStart 1 move", "moveToRangeStart 5 move"]);
                expect(startsOf(added)).to.deep.equal(["moveFromRangeStart 1 move", "moveToRangeStart 3 move"]);
            });

            it("should give the name of the move to the first copy only", async () => {
                const files = await patchBody(source + paragraph(placeholder("x")) + paragraph(placeholder("x")), destination);

                expect(startsOf(files)).to.deep.equal([
                    "moveFromRangeStart 1 move",
                    "moveToRangeStart 4 move",
                    "moveToRangeStart 3 move_2",
                ]);
            });

            it("should leave a move that has both of its sides in the template as it is", async () => {
                const files = await patchBody(source + paragraph(MOVE_TO) + paragraph(placeholder("x")), destination);

                expect(startsOf(files)).to.deep.equal([
                    "moveFromRangeStart 1 move",
                    "moveToRangeStart 3 move",
                    "moveToRangeStart 5 move_2",
                ]);
            });

            it("should not pair two starts", async () => {
                const start = {
                    type: PatchType.PARAGRAPH,
                    children: [new MoveFromRangeStart({ id: 1, name: "move", ...change })],
                } as const;
                const files = await patchBody(`<w:moveFromRangeStart w:id="1"/>${paragraph(placeholder("x"))}`, { x: start });

                expect(startsOf(files)).to.deep.equal(["moveFromRangeStart 1", "moveFromRangeStart 2 move"]);
            });

            it("should keep the move in each copy of a row together", async () => {
                const cells = paragraph(MOVE_FROM + placeholder("rows.name")) + paragraph(MOVE_TO + placeholder("rows.x"));
                const files = await patchBody(`<w:tbl><w:tr><w:tc>${cells}</w:tc></w:tr></w:tbl>`, {
                    rows: {
                        type: PatchType.TABLE_ROWS,
                        rows: ["A", "B", "C"].map((name) => ({
                            name: { type: PatchType.PARAGRAPH, children: [new TextRun(name)] },
                            x: destination.x,
                        })),
                    },
                });

                const names = startsOf(files).map((side) => side.split(" ")[2]);
                expect(names).to.have.length(6);
                expect(names.filter((_, index) => index % 2 === 1)).to.deep.equal(names.filter((_, index) => index % 2 === 0));
                expect(new Set(names).size).to.equal(3);
            });

            it("should not make one move of what is left of those in two copies of a row", async () => {
                const cells = paragraph(MOVE_FROM + placeholder("rows.from")) + paragraph(MOVE_TO + placeholder("rows.to"));
                const text = (value: string): IPatch => ({ type: PatchType.PARAGRAPH, children: [new TextRun(value)] });
                const nothing: IPatch = { type: PatchType.DOCUMENT, children: [] };
                const namesWith = async (rows: readonly Readonly<Record<string, IPatch>>[]): Promise<readonly string[]> => {
                    const files = await patchBody(`<w:tbl><w:tr><w:tc>${cells}</w:tc></w:tr></w:tbl>`, {
                        rows: { type: PatchType.TABLE_ROWS, rows },
                    });
                    return startsOf(files).map((side) => side.replace(/ \d+ /, " "));
                };

                expect(
                    await namesWith([
                        { from: nothing, to: destination.x },
                        { from: text("B"), to: nothing },
                    ]),
                ).to.deep.equal(["moveToRangeStart move", "moveFromRangeStart move_2"]);
                expect(
                    await namesWith([
                        { from: text("A"), to: nothing },
                        { from: text("B"), to: destination.x },
                    ]),
                ).to.deep.equal(["moveFromRangeStart move", "moveFromRangeStart move_2", "moveToRangeStart move_2"]);
            });

            it("should not pair them in a repeated row, as it isn't known which copy of it is meant", async () => {
                const files = await patchBody(`<w:tbl><w:tr><w:tc>${paragraph(MOVE_FROM + placeholder("rows.x"))}</w:tc></w:tr></w:tbl>`, {
                    rows: { type: PatchType.TABLE_ROWS, rows: [{}, { x: { type: PatchType.PARAGRAPH, children: [...halfMove()] } }] },
                });

                const names = startsOf(files).map((side) => side.split(" ")[2]);
                expect(names).to.have.length(3);
                expect(new Set(names).size).to.equal(3);
            });

            it("should keep a move of an earlier patch together when a later one replaces its destination", async () => {
                const files = await patchBody(paragraph(placeholder("move")) + paragraph(placeholder("move")), {
                    move: {
                        type: PatchType.DOCUMENT,
                        children: [
                            new Paragraph({
                                children: [new MoveFromRangeStart({ id: 1, name: "move", ...change }), new MoveFromRangeEnd(1)],
                            }),
                            new Paragraph({ children: [...halfMove(), new TextRun("{{x}}")] }),
                        ],
                    },
                    ...destination,
                });

                const names = startsOf(files).map((side) => side.split(" ")[2]);
                expect(names).to.have.length(4);
                expect([names[1], names[3]]).to.deep.equal([names[0], names[2]]);
                expect(names[2]).to.not.equal(names[0]);
            });

            it("should only let one side take the place of the one in a paragraph that sections replace", async () => {
                const files = await patchBody(source + paragraph(MOVE_TO + placeholder("x")), {
                    x: {
                        type: PatchType.SECTIONS,
                        sections: [1, 2].map(() => ({ children: [new Paragraph({ children: [...halfMove()] })] })),
                    },
                });

                expect(startsOf(files).map((side) => side.replace(/ \d+ /, " "))).to.deep.equal([
                    "moveFromRangeStart move",
                    "moveToRangeStart move",
                    "moveToRangeStart move_2",
                ]);
            });

            it("should not pair an end with the start of a range that another patch inserted", async () => {
                const files = await patchBody(`<w:ins w:id="1"/>${paragraph(placeholder("x"))}`, {
                    x: {
                        type: PatchType.DOCUMENT,
                        children: [
                            new Paragraph({ children: [new MoveFromRangeStart({ id: 1, name: "move", ...change })] }),
                            new Paragraph({ children: [new MoveFromRangeEnd(1), new TextRun("{{end}}")] }),
                        ],
                    },
                    // It replaces the end of the range above, whose id is now 2
                    end: { type: PatchType.DOCUMENT, children: [new Paragraph({ children: [new MoveFromRangeEnd(2)] })] },
                });

                expect(changesOf(files)).to.deep.equal(["ins 1", "moveFromRangeStart 2 move", "moveFromRangeEnd 3"]);
            });

            it("should give the end of a range the id of its start", async () => {
                const files = await patchBody(`<w:moveFromRangeStart w:id="1" w:name="move"/>${paragraph(placeholder("x"))}`, {
                    x: { type: PatchType.PARAGRAPH, children: [new MoveFromRangeEnd(1)] },
                });

                expect(changesOf(files)).to.deep.equal(["moveFromRangeStart 1 move", "moveFromRangeEnd 1"]);
            });
        });

        it("should not give a tracked change of a later patch the id that one split around a link got", async () => {
            const files = await patchBody(
                paragraph(`<w:ins w:id="1"><w:r><w:t>See {{link}} here</w:t></w:r></w:ins>`) + paragraph(placeholder("x")),
                {
                    link: {
                        type: PatchType.PARAGRAPH,
                        children: [new ExternalHyperlink({ link: "https://example.com", children: [new TextRun("this")] })],
                    },
                    x: { type: PatchType.PARAGRAPH, children: [new DeletedTextRun({ id: 1, text: "old", ...change })] },
                },
            );

            expect(changesOf(files)).to.deep.equal(["ins 1", "ins 2", "del 3"]);
        });

        it("should give each copy of a footnote and of a comment ids of their own", async () => {
            const children = [
                new Paragraph({
                    children: [
                        new InsertedTextRun({ id: 1, text: "new", ...change }),
                        new Bookmark({ id: "mark", children: [new TextRun("marked")] }),
                    ],
                }),
            ];
            const files = await patchBody(
                paragraph(placeholder("x")) + paragraph(placeholder("x")),
                { x: { type: PatchType.PARAGRAPH, children: [new TextRun("text"), new FootnoteReferenceRun(1)] } },
                { footnotes: { 1: { children } }, comments: [{ text: "text", children, author: "Author" }] },
            );

            expect([...changesOf(files, "word/footnotes.xml"), ...changesOf(files, "word/comments.xml")].sort()).to.deep.equal([
                "ins 1",
                "ins 2",
                "ins 3",
                "ins 4",
            ]);
            const ids = [...textOf(files, "word/footnotes.xml")!.matchAll(/<w:bookmarkStart[^>]* w:id="(\d+)"/g)].map(([, id]) => id);
            expect(new Set(ids).size).to.equal(2);
        });

        it("should pair the starts and ends of ranges in the copies of a row that had them in patches of their own", async () => {
            const rowsOf = (content: string): string => `<w:tbl><w:tr><w:tc>${content}</w:tc></w:tr></w:tbl>`;
            const text = (value: string): string => paragraph(`<w:r><w:t>${value}</w:t></w:r>`);
            const files = await patchBody(
                rowsOf(
                    rowsOf(text("{{a.b.name}}{{a.start}} A") + text("{{a.end}} {{a.start}} B {{a.end}}") + text("{{a.whole}}")) + text(""),
                ),
                {
                    a: {
                        type: PatchType.TABLE_ROWS,
                        rows: [
                            {
                                start: {
                                    type: PatchType.PARAGRAPH,
                                    children: [new MoveFromRangeStart({ id: 2, name: "move", ...change })],
                                },
                                end: { type: PatchType.PARAGRAPH, children: [new MoveFromRangeEnd(2)] },
                                // Its id is one that a copy of the other range is given
                                whole: {
                                    type: PatchType.PARAGRAPH,
                                    children: [new MoveFromRangeStart({ id: 3, name: "whole", ...change }), new MoveFromRangeEnd(3)],
                                },
                                b: {
                                    type: PatchType.TABLE_ROWS,
                                    rows: ["A", "B"].map((name) => ({
                                        name: { type: PatchType.PARAGRAPH, children: [new TextRun(name)] },
                                    })),
                                },
                            },
                        ],
                    },
                },
            );

            const sides = changesOf(files).map((side) => side.split(" ").slice(0, 2));
            expect(sides).to.have.length(12);
            const starts = sides.filter((_, index) => index % 2 === 0);
            const ends = sides.filter((_, index) => index % 2 === 1);
            expect(starts.every(([name]) => name === "moveFromRangeStart")).to.equal(true);
            expect(ends).to.deep.equal(starts.map(([, id]) => ["moveFromRangeEnd", id]));
            expect(new Set(starts.map(([, id]) => id)).size).to.equal(6);
        });

        it("should keep a move together whose sides are given to different copies of a row", async () => {
            const nothing: IPatch = { type: PatchType.PARAGRAPH, children: [] };
            const from: IPatch = {
                type: PatchType.PARAGRAPH,
                children: [new MoveFromRangeStart({ id: 1, name: "move", ...change }), new MoveFromRangeEnd(1)],
            };
            const to: IPatch = {
                type: PatchType.PARAGRAPH,
                children: [new MoveToRangeStart({ id: 2, name: "move", ...change }), new MoveToRangeEnd(2)],
            };
            const row = `<w:tr><w:tc>${paragraph(placeholder("rows.from") + placeholder("rows.to"))}</w:tc></w:tr>`;
            const files = await patchBody(`<w:tbl>${row}</w:tbl>`, {
                rows: {
                    type: PatchType.TABLE_ROWS,
                    rows: [
                        { from, to: nothing },
                        { from: nothing, to },
                    ],
                },
            });

            expect(changesOf(files)).to.deep.equal([
                "moveFromRangeStart 1 move",
                "moveFromRangeEnd 1",
                "moveToRangeStart 2 move",
                "moveToRangeEnd 2",
            ]);
        });

        it("should give the tracked changes in the copies of a row ids of their own", async () => {
            const files = await patchBody(
                `<w:tbl><w:tr><w:tc>${paragraph(`<w:ins w:id="1"><w:r><w:t>{{items.name}}</w:t></w:r></w:ins>`)}</w:tc></w:tr></w:tbl>`,
                {
                    items: {
                        type: PatchType.TABLE_ROWS,
                        rows: ["A", "B", "C"].map((name) => ({ name: { type: PatchType.PARAGRAPH, children: [new TextRun(name)] } })),
                    },
                },
            );

            expect(changesOf(files)).to.deep.equal(["ins 1", "ins 2", "ins 3"]);
        });
    });
});
