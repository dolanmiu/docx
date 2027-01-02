/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import {
    Bookmark,
    CommentRangeEnd,
    CommentRangeStart,
    CommentReference,
    ExternalHyperlink,
    HeadingLevel,
    ImageRun,
    Paragraph,
    TextRun,
} from "@file/paragraph";

import { EmbeddedFileRun } from "../embedded-files/embedded-file-run";
import { textOf, unzip, zip } from "../tests/zip";
import { type PatchDocumentOptions, PatchType, patchDocument } from "./from-docx";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const COMMENTS_RELATIONSHIP = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments";
const DATE = new Date("2026-12-17T10:00:00.000Z");

// A template with this body, and these comments if it has any, in word/comments.xml as Word saves them or elsewhere in word
const templateWith = ({
    body,
    comments,
    commentsPath = "word/comments.xml",
}: {
    readonly body: string;
    readonly comments?: string;
    readonly commentsPath?: string;
}): Uint8Array =>
    zip({
        "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>`,
        "word/document.xml": `<w:document xmlns:w="${W}"><w:body>${body}</w:body></w:document>`,
        "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${
            comments === undefined
                ? ""
                : `<Relationship Id="rId1" Type="${COMMENTS_RELATIONSHIP}" Target="${commentsPath.slice("word/".length)}"/>`
        }</Relationships>`,
        ...(comments === undefined ? {} : { [commentsPath]: `<w:comments xmlns:w="${W}">${comments}</w:comments>` }),
    });

// Patches a template with no patches but these options, and returns a reader for the patched parts
const patchWith = async (
    template: Uint8Array,
    options: Omit<PatchDocumentOptions, "outputType" | "data" | "patches"> & Partial<Pick<PatchDocumentOptions, "patches">>,
): Promise<(path: string) => string | undefined> => {
    const patched = unzip(await patchDocument({ outputType: "uint8array", data: template, patches: {}, ...options }));
    return (path) => textOf(patched, path);
};

const bodyOf = (read: (path: string) => string | undefined): string => read("word/document.xml")!.match(/<w:body>(.*)<\/w:body>/s)![1];

const start = (id: number): string => `<w:commentRangeStart w:id="${id}"/>`;
const end = (id: number): string => `<w:commentRangeEnd w:id="${id}"/><w:r><w:commentReference w:id="${id}"/></w:r>`;
const text = (value: string): string => `<w:t xml:space="preserve">${value}</w:t>`;

describe("patchDocument's comments", () => {
    it("should write a paragraph patch's comment reference in its own run", async () => {
        const read = await patchWith(
            templateWith({
                body: "<w:p><w:r><w:t>Before {{value}} after</w:t></w:r></w:p>",
                comments: '<w:comment w:id="0"><w:p><w:r><w:t>Note</w:t></w:r></w:p></w:comment>',
            }),
            {
                patches: {
                    value: {
                        type: PatchType.PARAGRAPH,
                        children: [new CommentRangeStart(0), new TextRun("a"), new CommentRangeEnd(0), new CommentReference(0)],
                    },
                },
            },
        );

        expect(bodyOf(read)).to.equal(
            `<w:p><w:r>${text("Before ")}</w:r><w:commentRangeStart w:id="0"/><w:r>${text("a")}</w:r>` +
                `<w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r><w:r>${text(" after")}</w:r></w:p>`,
        );
    });

    it("should put a comment on text in a document without comments, adding a part for them, its relationship and its content type", async () => {
        const read = await patchWith(templateWith({ body: `<w:p><w:r><w:t>Deliver within 30 days of the order.</w:t></w:r></w:p>` }), {
            comments: [
                {
                    text: "30 days",
                    author: "Legal",
                    initials: "L",
                    date: DATE,
                    children: [new Paragraph("Can we make this 60 days?")],
                },
            ],
        });

        expect(bodyOf(read)).to.equal(
            `<w:p><w:r>${text("Deliver within ")}</w:r>${start(0)}<w:r>${text("30 days")}</w:r>${end(0)}<w:r>${text(" of the order.")}</w:r></w:p>`,
        );
        expect(read("word/comments.xml")).to.match(
            /^<\?xml version="1.0" encoding="UTF-8" standalone="yes"\?><w:comments [^>]*xmlns:w="[^"]+"/,
        );
        expect(read("word/comments.xml")).to.contain(
            `<w:comment w:id="0" w:initials="L" w:author="Legal" w:date="2026-12-17T10:00:00.000Z"><w:p><w:r>${text("Can we make this 60 days?")}</w:r></w:p></w:comment></w:comments>`,
        );
        expect(read("word/_rels/document.xml.rels")).to.match(
            /<Relationship Id="rId[^"]+" Type="http:\/\/schemas\.openxmlformats\.org\/officeDocument\/2006\/relationships\/comments" Target="comments\.xml"\/>/,
        );
        expect(read("[Content_Types].xml")).to.contain(
            '<Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml" PartName="/word/comments.xml"/>',
        );
    });

    it("should keep the formatting of text in runs formatted differently, splitting the runs it starts and ends in", async () => {
        const read = await patchWith(
            templateWith({
                body:
                    `<w:p><w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve">Payment is due </w:t></w:r>` +
                    `<w:r><w:rPr><w:b/></w:rPr><w:t>within 30 days</w:t></w:r><w:r><w:t xml:space="preserve"> of the invoice.</w:t></w:r></w:p>`,
            }),
            { comments: [{ text: "due within 30", date: DATE, children: [new Paragraph("Too short?")] }] },
        );

        expect(bodyOf(read)).to.equal(
            `<w:p><w:r><w:rPr><w:i/></w:rPr>${text("Payment is ")}</w:r>${start(0)}<w:r><w:rPr><w:i/></w:rPr>${text("due ")}</w:r>` +
                `<w:r><w:rPr><w:b/></w:rPr>${text("within 30")}</w:r>${end(0)}<w:r><w:rPr><w:b/></w:rPr>${text(" days")}</w:r>` +
                `<w:r><w:t xml:space="preserve"> of the invoice.</w:t></w:r></w:p>`,
        );
    });

    it("should put a comment of its own on each place the body has the text, in a paragraph more than once and in a table", async () => {
        const read = await patchWith(
            templateWith({
                body:
                    `<w:p><w:r><w:t>Net and net.</w:t></w:r></w:p>` +
                    `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>net</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>None here.</w:t></w:r></w:p>`,
            }),
            { comments: [{ text: "net", author: "Reviewer", date: DATE, children: [new Paragraph("Net of what?")] }] },
        );

        // The paragraphs are searched before the tables' paragraphs
        expect(bodyOf(read)).to.equal(
            `<w:p><w:r>${text("Net and ")}</w:r>${start(0)}<w:r>${text("net")}</w:r>${end(0)}<w:r>${text(".")}</w:r></w:p>` +
                `<w:tbl><w:tr><w:tc><w:p>${start(1)}<w:r>${text("net")}</w:r>${end(1)}</w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>None here.</w:t></w:r></w:p>`,
        );
        expect(read("word/comments.xml")!.match(/<w:comment [^>]*>/g)).to.deep.equal([
            '<w:comment w:id="0" w:author="Reviewer" w:date="2026-12-17T10:00:00.000Z">',
            '<w:comment w:id="1" w:author="Reviewer" w:date="2026-12-17T10:00:00.000Z">',
        ]);
    });

    it("should give the comments ids after the template's comments, which it keeps, and those of its ranges", async () => {
        const read = await patchWith(
            templateWith({
                body:
                    `<w:p>${start(0)}<w:r><w:t>Existing clause</w:t></w:r>${end(0)}</w:p>` +
                    `<w:p><w:commentRangeStart w:id="7"/><w:r><w:t>Another clause</w:t></w:r><w:commentRangeEnd w:id="7"/></w:p>`,
                comments: `<w:comment w:id="0" w:author="Template"><w:p><w:r><w:t>Old</w:t></w:r></w:p></w:comment>`,
            }),
            { comments: [{ text: "clause", author: "Reviewer", date: DATE, children: [new Paragraph("New")] }] },
        );

        expect(bodyOf(read)).to.equal(
            `<w:p>${start(0)}<w:r>${text("Existing ")}</w:r>${start(8)}<w:r>${text("clause")}</w:r>${end(8)}${end(0)}</w:p>` +
                `<w:p><w:commentRangeStart w:id="7"/><w:r>${text("Another ")}</w:r>${start(9)}<w:r>${text("clause")}</w:r>${end(9)}<w:commentRangeEnd w:id="7"/></w:p>`,
        );
        expect(read("word/comments.xml")).to.contain(
            `<w:comment w:id="0" w:author="Template"><w:p><w:r><w:t>Old</w:t></w:r></w:p></w:comment>` +
                `<w:comment w:id="8" w:author="Reviewer" w:date="2026-12-17T10:00:00.000Z"><w:p><w:r>${text("New")}</w:r></w:p></w:comment>` +
                `<w:comment w:id="9" w:author="Reviewer" w:date="2026-12-17T10:00:00.000Z"><w:p><w:r>${text("New")}</w:r></w:p></w:comment></w:comments>`,
        );
        // The template's part is used
        expect(read("word/_rels/document.xml.rels")!.split(COMMENTS_RELATIONSHIP)).to.have.length(2);
        expect(read("[Content_Types].xml")).not.to.contain("comments");
    });

    it("should nest the ranges of comments on the same text", async () => {
        const read = await patchWith(templateWith({ body: `<w:p><w:r><w:t>Same text</w:t></w:r></w:p>` }), {
            comments: [
                { text: "Same text", date: DATE, children: [new Paragraph("First")] },
                { text: "Same text", date: DATE, children: [new Paragraph("Second")] },
            ],
        });

        expect(bodyOf(read)).to.equal(`<w:p>${start(0)}${start(1)}<w:r>${text("Same text")}</w:r>${end(1)}${end(0)}</w:p>`);
    });

    it("should put a comment on text in a link in the link", async () => {
        const read = await patchWith(
            templateWith({
                body: `<w:p><w:r><w:t xml:space="preserve">See </w:t></w:r><w:hyperlink r:id="rId5"><w:r><w:t>our terms</w:t></w:r></w:hyperlink></w:p>`,
            }),
            { comments: [{ text: "terms", date: DATE, children: [new Paragraph("Which?")] }] },
        );

        expect(bodyOf(read)).to.equal(
            `<w:p><w:r><w:t xml:space="preserve">See </w:t></w:r><w:hyperlink r:id="rId5"><w:r>${text("our ")}</w:r>${start(0)}<w:r>${text("terms")}</w:r>${end(0)}</w:hyperlink></w:p>`,
        );
    });

    it("should leave out runs of the template's whitespace and properties alone when the text starts or ends with one", async () => {
        const read = await patchWith(
            templateWith({ body: `<w:p>\n  <w:r>\n    <w:rPr><w:b/></w:rPr>\n    <w:t>Whole run</w:t>\n  </w:r>\n</w:p>` }),
            { comments: [{ text: "Whole run", date: DATE, children: [new Paragraph("All of it")] }] },
        );

        expect(bodyOf(read)).to.equal(`<w:p>\n  ${start(0)}<w:r><w:rPr><w:b/></w:rPr>${text("Whole run")}</w:r>${end(0)}\n</w:p>`);
    });

    it("should leave text in text boxes, and their copies for applications that can't read them, without comments, as Word has none there", async () => {
        const textBox = (content: string): string => `<w:txbxContent><w:p><w:r><w:t>${content}</w:t></w:r></w:p></w:txbxContent>`;
        const body =
            `<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>${textBox("In a box")}</w:drawing></mc:Choice>` +
            `<mc:Fallback><w:pict>${textBox("In a box")}</w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>`;
        const read = await patchWith(templateWith({ body: `${body}<w:p><w:r><w:t>Not in a box</w:t></w:r></w:p>` }), {
            comments: [{ text: "box", date: DATE, children: [new Paragraph("Boxed")] }],
        });

        expect(bodyOf(read)).to.equal(`${body}<w:p><w:r>${text("Not in a ")}</w:r>${start(0)}<w:r>${text("box")}</w:r>${end(0)}</w:p>`);
        expect(read("word/comments.xml")!.match(/<w:comment /g)).to.have.length(1);
    });

    it("should put a comment on text in a plain text content control on the whole control, as Word does, and on text in a rich text one in it", async () => {
        const control = (properties: string, content: string): string =>
            `<w:sdt><w:sdtPr>${properties}</w:sdtPr><w:sdtContent><w:r><w:t>${content}</w:t></w:r></w:sdtContent></w:sdt>`;
        const read = await patchWith(
            templateWith({
                body: `<w:p>${control(`<w:text/>`, "Plain 30 days")}</w:p><w:p>${control(`<w:alias w:val="Rich"/>`, "Rich 30 days")}</w:p>`,
            }),
            {
                comments: [
                    { text: "30 days", date: DATE, children: [new Paragraph("Longer?")] },
                    { text: "Plain 30", date: DATE, children: [new Paragraph("Plain")] },
                ],
            },
        );

        expect(bodyOf(read)).to.equal(
            `<w:p>${start(0)}${start(2)}${control(`<w:text/>`, "Plain 30 days")}${end(2)}${end(0)}</w:p>` +
                `<w:p><w:sdt><w:sdtPr><w:alias w:val="Rich"/></w:sdtPr><w:sdtContent><w:r>${text("Rich ")}</w:r>${start(1)}<w:r>${text("30 days")}</w:r>${end(1)}</w:sdtContent></w:sdt></w:p>`,
        );
    });

    it("should leave text in a plain text content control around whole paragraphs without a comment, as Word won't open it with one, and put one on text in a rich text one", async () => {
        const control = (properties: string, content: string): string =>
            `<w:sdt><w:sdtPr>${properties}</w:sdtPr><w:sdtContent><w:p><w:r><w:t>${content}</w:t></w:r></w:p></w:sdtContent></w:sdt>`;
        const plain = control(`<w:text/>`, "Plain 30 days");
        const read = await patchWith(templateWith({ body: `${plain}${control(`<w:alias w:val="Rich"/>`, "Rich 30 days")}` }), {
            comments: [{ text: "30 days", date: DATE, children: [new Paragraph("Longer?")] }],
        });

        expect(bodyOf(read)).to.equal(
            `${plain}<w:sdt><w:sdtPr><w:alias w:val="Rich"/></w:sdtPr><w:sdtContent><w:p><w:r>${text("Rich ")}</w:r>${start(0)}<w:r>${text("30 days")}</w:r>${end(0)}</w:p></w:sdtContent></w:sdt>`,
        );
    });

    it("should leave text that a tab or a line break splits without a comment, as it isn't the text, and find the text after the tab", async () => {
        const split = `<w:p><w:r><w:t>Total</w:t><w:tab/><w:t>100</w:t></w:r></w:p><w:p><w:r><w:t>Total</w:t></w:r><w:r/><w:r><w:br/><w:t>100</w:t></w:r></w:p>`;
        const read = await patchWith(
            templateWith({
                body: `${split}<w:p><w:r><w:t>Total100</w:t></w:r></w:p><w:p><w:r><w:t>1</w:t><w:tab/><w:t>11</w:t></w:r></w:p>`,
            }),
            {
                comments: [
                    { text: "Total100", date: DATE, children: [new Paragraph("Total")] },
                    { text: "11", date: DATE, children: [new Paragraph("Eleven")] },
                ],
            },
        );

        expect(bodyOf(read)).to.equal(
            `${split}<w:p>${start(0)}<w:r>${text("Total100")}</w:r>${end(0)}</w:p>` +
                `<w:p><w:r>${text("1")}<w:tab/>${text("")}</w:r>${start(1)}<w:r>${text("11")}</w:r>${end(1)}</w:p>`,
        );
    });

    it("should go through a paragraph that has the text many thousands of times, and put a comment on text just before a tab", async () => {
        const many = `<w:p><w:r>${"<w:t>ab</w:t><w:tab/>".repeat(20000)}</w:r></w:p>`;
        const read = await patchWith(templateWith({ body: `${many}<w:p><w:r><w:t>x</w:t><w:tab/><w:t>y</w:t></w:r></w:p>` }), {
            comments: [
                { text: "ba", date: DATE, children: [new Paragraph("Split every time")] },
                { text: "x", date: DATE, children: [new Paragraph("Before a tab")] },
            ],
        });

        expect(bodyOf(read)).to.equal(
            `${many}<w:p>${start(0)}<w:r>${text("x")}</w:r>${end(0)}<w:r>${text("")}<w:tab/><w:t>y</w:t></w:r></w:p>`,
        );
    });

    it("should keep a comment's bookmarks only in its first copy, as a bookmark's name is unique in a document", async () => {
        const read = await patchWith(templateWith({ body: `<w:p><w:r><w:t>here and here</w:t></w:r></w:p>` }), {
            comments: [
                {
                    text: "here",
                    date: DATE,
                    children: [new Paragraph({ children: [new Bookmark({ id: "anchor", children: [new TextRun("Marked")] })] })],
                },
            ],
        });

        const [first, second] = read("word/comments.xml")!.match(/<w:comment .*?<\/w:comment>/g)!;
        expect(first).to.contain('<w:bookmarkStart w:name="anchor" w:id="1"/>').and.to.contain('<w:bookmarkEnd w:id="1"/>');
        expect(second).to.equal(
            `<w:comment w:id="1" w:author="" w:date="2026-12-17T10:00:00.000Z"><w:p><w:r>${text("Marked")}</w:r></w:p></w:comment>`,
        );
    });

    it("should leave a document without the text as it is, without adding a part for comments", async () => {
        const template = templateWith({ body: `<w:p><w:r><w:t>Nothing to see.</w:t></w:r></w:p>` });
        const read = await patchWith(template, { comments: [{ text: "missing", children: [new Paragraph("Never written")] }] });

        expect(bodyOf(read)).to.equal(`<w:p><w:r><w:t>Nothing to see.</w:t></w:r></w:p>`);
        expect(read("word/comments.xml")).to.equal(undefined);
        expect(read("word/_rels/document.xml.rels")).not.to.contain(COMMENTS_RELATIONSHIP);
    });

    it("should throw for a comment on empty text, which would be on every place", async () => {
        await expect(
            patchWith(templateWith({ body: `<w:p/>` }), { comments: [{ text: "", children: [new Paragraph("Everywhere")] }] }),
        ).rejects.toThrow("A comment's text, which it is put on, must not be empty");
    });

    it("should put a comment on text a patch inserted, as the patches are applied first", async () => {
        const read = await patchWith(templateWith({ body: `<w:p><w:r><w:t>Dear {{name}},</w:t></w:r></w:p>` }), {
            patches: { name: { type: PatchType.PARAGRAPH, children: [new TextRun("John Doe")] } },
            comments: [{ text: "John Doe", date: DATE, children: [new Paragraph("Check the spelling")] }],
        });

        expect(bodyOf(read)).to.equal(
            `<w:p><w:r><w:t xml:space="preserve">Dear </w:t></w:r>${start(0)}<w:r><w:t xml:space="preserve">John Doe</w:t></w:r>${end(0)}<w:r><w:t xml:space="preserve">,</w:t></w:r></w:p>`,
        );
    });

    it("should write a comment without content as an empty comment", async () => {
        const read = await patchWith(templateWith({ body: `<w:p><w:r><w:t>Empty</w:t></w:r></w:p>` }), {
            comments: [{ text: "Empty", date: DATE, children: [] }],
        });

        expect(read("word/comments.xml")).to.contain(`<w:comment w:id="0" w:author="" w:date="2026-12-17T10:00:00.000Z"/></w:comments>`);
    });

    it("should add the relationships of a comment's links and pictures to the comments' part, and give each copy's drawings ids of their own", async () => {
        const read = await patchWith(templateWith({ body: `<w:p><w:r><w:t>here and here</w:t></w:r></w:p>` }), {
            comments: [
                {
                    text: "here",
                    date: DATE,
                    children: [
                        new Paragraph({
                            children: [
                                new ExternalHyperlink({
                                    link: "https://example.com",
                                    targetFrame: "_blank",
                                    children: [new TextRun("A link")],
                                }),
                                new ImageRun({ type: "png", data: Buffer.from(""), transformation: { width: 10, height: 10 } }),
                            ],
                        }),
                    ],
                },
            ],
        });

        const comments = read("word/comments.xml")!;
        const [, linkId] = comments.match(/<w:hyperlink [^>]*r:id="([^"]+)"/)!;
        expect(comments).to.contain(
            `<w:hyperlink w:history="1" r:id="${linkId}" w:tgtFrame="_blank"><w:r><w:t xml:space="preserve">A link</w:t></w:r></w:hyperlink>`,
        );
        const [, pictureId] = comments.match(/<a:blip r:embed="([^"]+)"/)!;
        const relationships = read("word/_rels/comments.xml.rels")!;
        expect(relationships).to.contain(
            `<Relationship Id="${linkId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.com" TargetMode="External"/>`,
        );
        expect(relationships).to.match(
            new RegExp(
                `<Relationship Id="${pictureId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/[^"]+\\.png"/>`,
            ),
        );
        // One relationship each, however many places the comment is on
        expect(relationships.match(/<Relationship /g)).to.have.length(2);
        expect([...comments.matchAll(/<wp:docPr id="(\d+)"/g)].map(([, id]) => Number(id))).to.deep.equal([1, 2]);
    });

    it("should link a comment's picture to the document's media from comments the template keeps in a folder of their own", async () => {
        const read = await patchWith(
            templateWith({
                body: `<w:p><w:r><w:t>Pictured</w:t></w:r></w:p>`,
                comments: "",
                commentsPath: "word/annotations/comments.xml",
            }),
            {
                comments: [
                    {
                        text: "Pictured",
                        date: DATE,
                        children: [
                            new Paragraph({
                                children: [new ImageRun({ type: "png", data: Buffer.from(""), transformation: { width: 10, height: 10 } })],
                            }),
                        ],
                    },
                ],
            },
        );

        expect(read("word/annotations/comments.xml")).to.contain("<w:comment ");
        expect(read("word/annotations/_rels/comments.xml.rels")).to.match(/Target="\.\.\/media\/[^"]+\.png"/);
    });

    it("should write the VML shape types of a comment's shapes once, in its first copy, as the part can't have two with one id", async () => {
        const read = await patchWith(templateWith({ body: `<w:p><w:r><w:t>here and here</w:t></w:r></w:p>` }), {
            comments: [
                {
                    text: "here",
                    date: DATE,
                    children: [
                        new Paragraph({
                            children: [
                                new EmbeddedFileRun({
                                    fileName: "budget.xlsx",
                                    data: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
                                    preview: { type: "png", data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) },
                                    transformation: { width: 180, height: 100 },
                                }),
                            ],
                        }),
                    ],
                },
            ],
        });

        const [first, second] = read("word/comments.xml")!.match(/<w:comment .*?<\/w:comment>/g)!;
        expect(first).to.contain('<v:shapetype id="_x0000_t75"');
        expect(second).to.not.contain("<v:shapetype");
        expect(second).to.contain('type="#_x0000_t75"');
    });

    it("should give a file embedded in each copy of a comment ids of its own, as Word only opens the first of those that share one", async () => {
        const read = await patchWith(templateWith({ body: `<w:p><w:r><w:t>here, here and here</w:t></w:r></w:p>` }), {
            comments: [
                {
                    text: "here",
                    date: DATE,
                    children: [
                        new Paragraph({
                            children: [
                                new EmbeddedFileRun({
                                    fileName: "budget.xlsx",
                                    data: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
                                    preview: { type: "png", data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) },
                                    transformation: { width: 180, height: 100 },
                                }),
                            ],
                        }),
                    ],
                },
            ],
        });

        const idsOf = (pattern: RegExp): readonly string[] => [...read("word/comments.xml")!.matchAll(pattern)].map(([, id]) => id);
        const shapeIds = idsOf(/<v:shape id="([^"]+)"/g);
        expect(new Set(shapeIds).size).to.equal(3);
        // Each object's data refers to the shape it is drawn as, and all of them to the one file in the package
        expect(idsOf(/ShapeID="([^"]+)"/g)).to.deep.equal(shapeIds);
        expect(new Set(idsOf(/ObjectID="([^"]+)"/g)).size).to.equal(3);
        expect(new Set(idsOf(/ObjectID="[^"]+" r:id="([^"]+)"/g)).size).to.equal(1);
    });

    it("should add to the template's comments when its relationship names their part with other case", async () => {
        const template = zip({
            ...Object.fromEntries(unzip(templateWith({ body: `<w:p><w:r><w:t>Cased</w:t></w:r></w:p>`, comments: "" }))),
            "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${COMMENTS_RELATIONSHIP}" Target="Comments.xml"/></Relationships>`,
        });
        const read = await patchWith(template, { comments: [{ text: "Cased", date: DATE, children: [new Paragraph("Found")] }] });

        expect(read("word/comments.xml")).to.contain('<w:comment w:id="0"');
        expect(read("word/Comments.xml")).to.equal(undefined);
    });

    it("should add the styles a comment's paragraphs use that the template doesn't have", async () => {
        const template = zip({
            ...Object.fromEntries(unzip(templateWith({ body: `<w:p><w:r><w:t>Styled</w:t></w:r></w:p>` }))),
            "word/styles.xml": `<w:styles xmlns:w="${W}"/>`,
        });
        const read = await patchWith(template, {
            comments: [{ text: "Styled", date: DATE, children: [new Paragraph({ text: "A heading", heading: HeadingLevel.HEADING_1 })] }],
        });

        expect(read("word/styles.xml")).to.contain('w:styleId="Heading1"');
    });
});
