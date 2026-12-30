/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { Paragraph, TextRun } from "@file/paragraph";

import { textOf, unzip, zip } from "../tests/zip";
import { type IPatch, type PatchDocumentOptions, PatchType, patchDocument } from "./from-docx";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const COMMENTS_EXTENDED = "http://schemas.microsoft.com/office/2011/relationships/commentsExtended";

const start = (id: number): string => `<w:commentRangeStart w:id="${id}"/>`;
const end = (id: number): string => `<w:commentRangeEnd w:id="${id}"/><w:r><w:commentReference w:id="${id}"/></w:r>`;
const run = (value: string): string => `<w:r><w:t>${value}</w:t></w:r>`;
const row = (content: string): string => `<w:tr><w:tc><w:p>${content}</w:p></w:tc></w:tr>`;
const comment = (id: number, content: string): string => `<w:comment w:id="${id}" w:author="Ann">${content}</w:comment>`;

// A template with a table of these rows, and these comments, with their threads if they have any
const templateWith = ({
    rows,
    comments,
    threads,
    footnotes,
}: {
    readonly rows: string;
    readonly comments?: string;
    readonly threads?: string;
    readonly footnotes?: string;
}): Uint8Array =>
    zip({
        "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>`,
        "word/document.xml": `<w:document xmlns:w="${W}"><w:body><w:tbl><w:tblPr/><w:tblGrid/>${rows}</w:tbl><w:p/></w:body></w:document>`,
        "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${[
            comments === undefined ? "" : `<Relationship Id="rId1" Type="${OFFICE}/comments" Target="comments.xml"/>`,
            threads === undefined ? "" : `<Relationship Id="rId2" Type="${COMMENTS_EXTENDED}" Target="commentsExtended.xml"/>`,
            footnotes === undefined ? "" : `<Relationship Id="rId3" Type="${OFFICE}/footnotes" Target="footnotes.xml"/>`,
        ].join("")}</Relationships>`,
        ...(comments === undefined ? {} : { "word/comments.xml": `<w:comments xmlns:w="${W}">${comments}</w:comments>` }),
        ...(threads === undefined ? {} : { "word/commentsExtended.xml": `<w15:commentsEx>${threads}</w15:commentsEx>` }),
        ...(footnotes === undefined ? {} : { "word/footnotes.xml": `<w:footnotes xmlns:w="${W}">${footnotes}</w:footnotes>` }),
    });

const text = (value: string): IPatch => ({ type: PatchType.PARAGRAPH, children: [new TextRun(value)] });

const patchWith = async (
    template: Uint8Array,
    options: Pick<PatchDocumentOptions, "patches" | "comments">,
): Promise<(path: string) => string> => {
    const patched = unzip(await patchDocument({ outputType: "uint8array", data: template, ...options }));
    return (path) => textOf(patched, path)!;
};

const TWO_ITEMS: PatchDocumentOptions["patches"] = {
    items: { type: PatchType.TABLE_ROWS, rows: [{ name: text("Apples") }, { name: text("Pears") }] },
};

// The marks of comments in each row, without the rest of it
const marksIn = (xml: string): readonly (readonly string[])[] =>
    [...xml.matchAll(/<w:tr>.*?<\/w:tr>/gs)].map(([found]) =>
        [...found.matchAll(/<w:comment(RangeStart|RangeEnd|Reference) w:id="(\d+)"/g)].map(([, mark, id]) => `${mark} ${id}`),
    );

const commentsIn = (xml: string): readonly string[] => xml.match(/<w:comment ([^>]*\/>|[^>]*[^/>]>.*?<\/w:comment>)/gs) ?? [];

describe("copyComments", () => {
    it("should give each copy of a repeated row its own copy of the comments on it, with their replies and whether they are resolved", async () => {
        const read = await patchWith(
            templateWith({
                rows: row(`${start(0)}${start(4)}${run("{{items.name}}")}${end(0)}${end(4)}`),
                comments:
                    comment(0, `<w:p w14:paraId="0000000A">${run("Is this")}</w:p><w:p w14:paraId="00000001">${run("in stock?")}</w:p>`) +
                    comment(4, `<w:p w14:paraId="00000002">${run("Yes")}</w:p>`),
                threads:
                    `<w15:commentEx w15:paraId="00000001" w15:done="1"/>` +
                    `<w15:commentEx w15:paraId="00000002" w15:paraIdParent="00000001" w15:done="0"/>`,
            }),
            { patches: TWO_ITEMS },
        );

        expect(marksIn(read("word/document.xml"))).to.deep.equal([
            ["RangeStart 0", "RangeStart 4", "RangeEnd 0", "Reference 0", "RangeEnd 4", "Reference 4"],
            ["RangeStart 5", "RangeStart 6", "RangeEnd 5", "Reference 5", "RangeEnd 6", "Reference 6"],
        ]);
        expect(commentsIn(read("word/comments.xml")).slice(2)).to.deep.equal([
            // Word knows a comment's replies by the id of its last paragraph
            comment(5, `<w:p>${run("Is this")}</w:p><w:p w14:paraId="00000003">${run("in stock?")}</w:p>`),
            comment(6, `<w:p w14:paraId="00000004">${run("Yes")}</w:p>`),
        ]);
        expect(
            read("word/commentsExtended.xml")
                .match(/<w15:commentEx .*?\/>/g)
                ?.slice(2),
        ).to.deep.equal([
            `<w15:commentEx w15:paraId="00000003" w15:done="1"/>`,
            `<w15:commentEx w15:paraId="00000004" w15:paraIdParent="00000003" w15:done="0"/>`,
        ]);
    });

    it("should keep a copied reply a reply to a comment that isn't on the row", async () => {
        const read = await patchWith(
            templateWith({
                rows: row(`${start(1)}${run("{{items.name}}")}${end(1)}`),
                comments: comment(0, `<w:p w14:paraId="00000001"/>`) + comment(1, `<w:p w14:paraId="00000002"/>`),
                threads: `<w15:commentEx w15:paraId="00000001"/><w15:commentEx w15:paraId="00000002" w15:paraIdParent="00000001"/>`,
            }),
            { patches: TWO_ITEMS },
        );

        expect(read("word/commentsExtended.xml")).to.contain(`<w15:commentEx w15:paraId="00000003" w15:paraIdParent="00000001"/>`);
    });

    it("should copy the thread of comments whose paragraph ids differ only in case from those in the thread", async () => {
        const read = await patchWith(
            templateWith({
                rows: row(`${run("{{items.name}}")}${end(0)}${end(1)}`),
                comments: comment(0, `<w:p w14:paraId="0000000A"/>`) + comment(1, `<w:p w14:paraId="0000000b"/>`),
                threads:
                    `<w15:commentEx w15:paraId="0000000a" w15:done="1"/>` +
                    `<w15:commentEx w15:paraId="0000000B" w15:paraIdParent="0000000a" w15:done="1"/>`,
            }),
            { patches: TWO_ITEMS },
        );

        expect(commentsIn(read("word/comments.xml")).slice(2)).to.deep.equal([
            comment(2, `<w:p w14:paraId="00000001"/>`),
            comment(3, `<w:p w14:paraId="00000002"/>`),
        ]);
        expect(
            read("word/commentsExtended.xml")
                .match(/<w15:commentEx .*?\/>/g)
                ?.slice(2),
        ).to.deep.equal([
            `<w15:commentEx w15:paraId="00000001" w15:done="1"/>`,
            `<w15:commentEx w15:paraId="00000002" w15:paraIdParent="00000001" w15:done="1"/>`,
        ]);
    });

    it("should give a file embedded in each copy of a comment ids of its own, and write its shape type once in the part", async () => {
        const object = `<w:p><w:r><w:object><v:shapetype id="_x0000_t75"/><v:shape id="file" type="#_x0000_t75"/><o:OLEObject ShapeID="file" ObjectID="_5"/></w:object></w:r></w:p>`;
        const read = await patchWith(templateWith({ rows: row(`${run("{{items.name}}")}${end(0)}`), comments: comment(0, object) }), {
            patches: TWO_ITEMS,
        });

        const [first, second] = commentsIn(read("word/comments.xml"));
        expect(first).to.equal(comment(0, object));
        expect(second).not.to.contain("<v:shapetype");
        const [, shapeId] = /<v:shape id="([^"]+)"/.exec(second)!;
        expect(shapeId).not.to.equal("file");
        expect(second).to.contain(`<o:OLEObject ShapeID="${shapeId}" ObjectID="_1"/>`);
    });

    it("should copy a comment without what must be unique in the document, and one that is empty", async () => {
        const drawing = (id: number): string => `<w:r><w:drawing><wp:inline><wp:docPr id="${id}"/></wp:inline></w:drawing></w:r>`;
        const read = await patchWith(
            templateWith({
                rows: row(`${run("{{items.name}}")}${end(0)}${end(1)}`),
                comments: `${comment(
                    0,
                    `<w:p w14:paraId="00000001"><w:bookmarkStart w:id="1" w:name="stock"/>${drawing(7)}<w:bookmarkEnd w:id="1"/></w:p>`,
                )}<w:comment w:id="1"/>`,
            }),
            { patches: TWO_ITEMS },
        );

        expect(commentsIn(read("word/comments.xml")).slice(2)).to.deep.equal([
            comment(2, `<w:p>${drawing(8)}</w:p>`),
            `<w:comment w:id="3"/>`,
        ]);
    });

    it("should keep the start of a comment that goes on after the repeated rows in the first copy only", async () => {
        const read = await patchWith(
            templateWith({
                rows: row(`${start(0)}${run("{{items.name}}")}`) + row(`${run("Total")}${end(0)}`),
                comments: comment(0, "<w:p/>"),
            }),
            { patches: TWO_ITEMS },
        );

        expect(marksIn(read("word/document.xml"))).to.deep.equal([["RangeStart 0"], [], ["RangeEnd 0", "Reference 0"]]);
        expect(commentsIn(read("word/comments.xml"))).to.have.length(1);
    });

    it("should copy a comment that starts before the repeated rows, on the end of its text", async () => {
        const read = await patchWith(
            templateWith({
                rows: row(`${start(0)}${run("Fruit")}`) + row(`${run("{{items.name}}")}${end(0)}`),
                comments: comment(0, "<w:p/>"),
            }),
            { patches: TWO_ITEMS },
        );

        expect(marksIn(read("word/document.xml"))).to.deep.equal([
            ["RangeStart 0"],
            ["RangeEnd 0", "Reference 0"],
            ["RangeEnd 1", "Reference 1"],
        ]);
        expect(commentsIn(read("word/comments.xml"))).to.have.length(2);
    });

    it("should copy the comments on a row that is repeated in a repeated row once for each copy", async () => {
        const items = (...names: readonly string[]): PatchDocumentOptions["patches"][string] => ({
            type: PatchType.TABLE_ROWS,
            rows: names.map((name) => ({ name: text(name) })),
        });
        const read = await patchWith(
            templateWith({
                rows: row(`${start(0)}${run("{{orders.customer}} {{orders.items.name}}")}${end(0)}`),
                comments: comment(0, `<w:p>${run("Checked")}</w:p>`),
            }),
            {
                patches: {
                    orders: {
                        type: PatchType.TABLE_ROWS,
                        rows: [
                            { customer: text("Ada"), items: items("Apples", "Pears") as IPatch },
                            { customer: text("Grace"), items: items("Figs", "Plums") as IPatch },
                        ],
                    },
                },
            },
        );

        const ids = marksIn(read("word/document.xml")).map(([, , reference]) => Number(reference.replace("Reference ", "")));
        expect(new Set(ids)).to.deep.equal(new Set([0, 1, 2, 3]));
        const comments = commentsIn(read("word/comments.xml"));
        expect([...comments].sort()).to.deep.equal([0, 1, 2, 3].map((id) => comment(id, `<w:p>${run("Checked")}</w:p>`)));
    });

    it("should copy the comments on a footnote that is copied", async () => {
        const footnote = (id: number, commentId: number): string =>
            `<w:footnote w:id="${id}"><w:p>${start(commentId)}${run("Excluding VAT")}${end(commentId)}</w:p></w:footnote>`;
        const read = await patchWith(
            templateWith({
                rows: row(`${run("{{items.name}}")}<w:r><w:footnoteReference w:id="1"/></w:r>`),
                footnotes: footnote(1, 0),
                comments: comment(0, "<w:p/>"),
            }),
            { patches: TWO_ITEMS },
        );

        expect(read("word/footnotes.xml")).to.contain(footnote(1, 0) + footnote(2, 1));
        expect(commentsIn(read("word/comments.xml"))).to.deep.equal([comment(0, "<w:p/>"), comment(1, "<w:p/>")]);
    });

    it("should give comments put on text ids that the copies don't have", async () => {
        const read = await patchWith(
            templateWith({ rows: row(`${start(0)}${run("{{items.name}}")}${end(0)}`), comments: comment(0, "<w:p/>") }),
            { patches: TWO_ITEMS, comments: [{ text: "Pears", author: "Bob", children: [new Paragraph("Ripe?")] }] },
        );

        expect(commentsIn(read("word/comments.xml")).map((found) => /w:id="(\d+)"/.exec(found)![1])).to.have.members(["0", "1", "2"]);
    });

    it("should leave the comments as they are when the document doesn't have the one a row refers to", async () => {
        const rows = row(`${run("{{items.name}}")}${end(9)}`);

        const read = await patchWith(templateWith({ rows, comments: comment(0, "<w:p/>") }), { patches: TWO_ITEMS });
        expect(commentsIn(read("word/comments.xml"))).to.deep.equal([comment(0, "<w:p/>")]);

        const readWithout = await patchWith(templateWith({ rows }), { patches: TWO_ITEMS });
        expect(readWithout("word/document.xml")).to.contain("Pears");
    });
});
