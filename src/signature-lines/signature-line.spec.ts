import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { File } from "@file/file";
import { Document, FootnoteReferenceRun, Header, Packer, Paragraph, PatchType, Run, patchDocument } from "docx";
import { relationshipTargetsOf, textOf, unzip } from "tests/zip";

import { EmbeddedFileRun } from "../embedded-files";
import { SignatureLine } from "./signature-line";
import { createSignatureLinePicture } from "./signature-line-picture";

const format = (run: SignatureLine): Record<string, unknown> => {
    const file = new File({ sections: [] });
    return new Formatter().format(run, { file, viewWrapper: file.Document, stack: [] }) as Record<string, unknown>;
};

type Element = Record<string, readonly unknown[]>;

// The attributes of the line's setup (`o:signatureline`)
const setupOf = (run: SignatureLine): Record<string, unknown> => {
    const [pict] = format(run)["w:r"] as readonly Element[];
    const [shape] = pict["w:pict"] as readonly Element[];
    const setup = (shape["v:shape"] as readonly Record<string, unknown>[]).find((child) => "o:signatureline" in child)!;
    return (setup["o:signatureline"] as { readonly _attr: Record<string, unknown> })._attr;
};

const pack = async (doc: Document): Promise<ReadonlyMap<string, Uint8Array>> => unzip(await Packer.toBuffer(doc));

const read = (files: ReadonlyMap<string, Uint8Array>, path: string): string => textOf(files, path) ?? "";

const documentWith = (...runs: readonly Run[]): Document =>
    new Document({ sections: [{ children: [new Paragraph({ children: [...runs] })] }] });

const GUID = /^\{[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}\}$/;

describe("SignatureLine", () => {
    it("should be a run from docx", () => {
        expect(new SignatureLine()).toBeInstanceOf(Run);
    });

    describe("#constructor()", () => {
        it("should write the line as Word does: its picture, its locks and its setup", () => {
            const tree = format(
                new SignatureLine({ signer: "Jane Doe", signerTitle: "Chief Executive Officer", signerEmail: "jane@example.com" }),
            );

            expect(tree).toStrictEqual({
                "w:r": [
                    {
                        "w:pict": [
                            {
                                "v:shape": [
                                    {
                                        _attr: {
                                            id: expect.stringMatching(/^SignatureLine[0-9a-z_-]+$/),
                                            type: "#_x0000_t75",
                                            alt: "Microsoft Office Signature Line...",
                                            style: "width:192pt;height:96pt",
                                            filled: "f",
                                            stroked: "f",
                                        },
                                    },
                                    { "v:imagedata": { _attr: { "r:id": expect.stringMatching(/^rId/), "o:title": "" } } },
                                    {
                                        "o:lock": {
                                            _attr: {
                                                "v:ext": "edit",
                                                ungrouping: "t",
                                                rotation: "t",
                                                cropping: "t",
                                                verticies: "t",
                                                text: "t",
                                                grouping: "t",
                                            },
                                        },
                                    },
                                    {
                                        "o:signatureline": {
                                            _attr: {
                                                "v:ext": "edit",
                                                id: expect.stringMatching(GUID),
                                                provid: "{00000000-0000-0000-0000-000000000000}",
                                                "o:suggestedsigner": "Jane Doe",
                                                "o:suggestedsigner2": "Chief Executive Officer",
                                                "o:suggestedsigneremail": "jane@example.com",
                                                issignatureline: "t",
                                            },
                                        },
                                    },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should leave out the signer, their title and their email when they aren't given", () => {
            expect(setupOf(new SignatureLine())).toStrictEqual({
                "v:ext": "edit",
                id: expect.stringMatching(GUID),
                provid: "{00000000-0000-0000-0000-000000000000}",
                issignatureline: "t",
            });
        });

        it("should show the sign date and not allow comments by default, as Word does, without writing either", () => {
            const setup = setupOf(new SignatureLine({ showSignDate: true, allowComments: false }));

            expect(setup).not.toHaveProperty("showsigndate");
            expect(setup).not.toHaveProperty("allowcomments");
        });

        it("should hide the sign date with showSignDate false, and allow comments with allowComments", () => {
            expect(setupOf(new SignatureLine({ showSignDate: false, allowComments: true }))).toMatchObject({
                showsigndate: "f",
                allowcomments: "t",
            });
        });

        it("should write the options it was made with, as its picture shows them, when the object they came in changes", async () => {
            const options = { signer: "Alice", signerTitle: "Director" };
            const line = new SignatureLine(options);
            // eslint-disable-next-line functional/immutable-data
            Object.assign(options, { signer: "Bob", signerTitle: "Manager" });
            const files = await pack(documentWith(line));

            expect(read(files, "word/document.xml")).toContain('o:suggestedsigner="Alice" o:suggestedsigner2="Director"');
            expect(files.get("word/media/image1.emf")).toEqual(createSignatureLinePicture({ signer: "Alice", signerTitle: "Director" }));
        });

        it("should give each line its own shape id and its own setup id, a GUID in braces in capitals", () => {
            const [first, second] = [new SignatureLine(), new SignatureLine()].map(setupOf);

            expect(first.id).not.toBe(second.id);
            expect(first.id).toMatch(GUID);
        });
    });

    describe("when packed", () => {
        it("should add the line's picture as an EMF, with its content type and the relationship to it", async () => {
            const files = await pack(documentWith(new SignatureLine({ signer: "Jane Doe", signerTitle: "Chief Executive Officer" })));
            const document = read(files, "word/document.xml");
            const [, pictureId] = /<v:imagedata r:id="([^"]+)"/.exec(document)!;

            expect(files.get("word/media/image1.emf")).toEqual(
                createSignatureLinePicture({ signer: "Jane Doe", signerTitle: "Chief Executive Officer" }),
            );
            expect(read(files, "word/_rels/document.xml.rels")).toContain(
                `<Relationship Id="${pictureId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.emf"/>`,
            );
            expect(read(files, "[Content_Types].xml")).toContain('<Override ContentType="image/x-emf" PartName="/word/media/image1.emf"/>');
        });

        it("should use Office's picture frame without defining it, so a part with an embedded file defines it once", async () => {
            const embeddedFile = new EmbeddedFileRun({
                fileName: "budget.xlsx",
                data: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
                preview: { type: "png", data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) },
                transformation: { width: 100, height: 50 },
            });
            const files = await pack(documentWith(new SignatureLine(), embeddedFile, new SignatureLine()));
            const document = read(files, "word/document.xml");

            expect(document.split('<v:shapetype id="_x0000_t75"').length - 1).toBe(1);
            expect(document.split('<v:shape id="SignatureLine').length - 1).toBe(2);
        });

        it("should give each line a picture of its own, and a line used twice one", async () => {
            const line = new SignatureLine({ signer: "Jane Doe" });
            const files = await pack(documentWith(line, line, new SignatureLine({ signer: "John Smith" })));

            expect([...files.keys()].filter((path) => path.startsWith("word/media/")).sort()).toEqual([
                "word/media/image1.emf",
                "word/media/image2.emf",
            ]);
        });

        it("should give a line used twice a shape id and a setup id of its own each time, as Word tells lines apart by them", async () => {
            const line = new SignatureLine({ signer: "Jane Doe" });
            const document = read(await pack(documentWith(line, line)), "word/document.xml");
            const shapeIds = [...document.matchAll(/<v:shape id="([^"]+)"/g)].map(([, id]) => id);
            const setupIds = [...document.matchAll(/<o:signatureline v:ext="edit" id="([^"]+)"/g)].map(([, id]) => id);
            const pictureIds = [...document.matchAll(/<v:imagedata r:id="([^"]+)"/g)].map(([, id]) => id);

            expect(new Set(shapeIds).size).toBe(2);
            expect(new Set(setupIds).size).toBe(2);
            expect(pictureIds).toHaveLength(2);
            expect(new Set(pictureIds).size).toBe(1);
        });

        it("should put a line in a header or a footnote, with the relationship to its picture from its part", async () => {
            const files = await pack(
                new Document({
                    footnotes: { 1: { children: [new Paragraph({ children: [new SignatureLine({ signer: "In a note" })] })] } },
                    sections: [
                        {
                            headers: { default: new Header({ children: [new Paragraph({ children: [new SignatureLine()] })] }) },
                            children: [new Paragraph({ children: [new FootnoteReferenceRun(1)] })],
                        },
                    ],
                }),
            );

            for (const part of ["header1", "footnotes"]) {
                expect(read(files, `word/${part}.xml`), part).toContain('issignatureline="t"');
                expect(read(files, `word/_rels/${part}.xml.rels`), part).toMatch(/Target="media\/image\d\.emf"/);
            }
        });

        it("should put a line in a document patchDocument fills in", async () => {
            const template = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph("Signed: {{signature}}")] }] }));
            const files = unzip(
                await patchDocument({
                    outputType: "uint8array",
                    data: template,
                    patches: { signature: { type: PatchType.PARAGRAPH, children: [new SignatureLine({ signer: "Jane Doe" })] } },
                }),
            );

            expect(read(files, "word/document.xml")).toContain('o:suggestedsigner="Jane Doe"');
            expect(read(files, "word/_rels/document.xml.rels")).toMatch(/Target="media\/image1\.emf"/);
            expect(read(files, "[Content_Types].xml")).toContain('<Override ContentType="image/x-emf" PartName="/word/media/image1.emf"/>');
        });

        it("should give the picture a relationship id of its own when the same line fills in a document patchDocument filled in before", async () => {
            const template = await Packer.toBuffer(
                new Document({ sections: [{ children: [new Paragraph("{{a}}"), new Paragraph("{{b}}")] }] }),
            );
            const line = new SignatureLine({ signer: "Jane Doe" });
            const first = await patchDocument({
                outputType: "uint8array",
                data: template,
                patches: { a: { type: PatchType.PARAGRAPH, children: [line] } },
            });
            const files = unzip(
                await patchDocument({
                    outputType: "uint8array",
                    data: first,
                    patches: { b: { type: PatchType.PARAGRAPH, children: [line] } },
                }),
            );
            const targets = relationshipTargetsOf(files, "word/_rels/document.xml.rels");
            const ids = [...read(files, "word/document.xml").matchAll(/<v:imagedata [^>]*?r:id="([^"]+)"/g)].map(([, id]) => id);

            expect(ids.map((id) => targets.get(id))).toEqual([["media/image1.emf"], ["media/image2.emf"]]);
            expect([...targets.values()].filter((list) => list.length > 1)).toEqual([]);
        });
    });
});
