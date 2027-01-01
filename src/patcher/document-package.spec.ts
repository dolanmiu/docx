/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { CheckBox } from "@file/checkbox";
import type { FileChild } from "@file/file-child";
import { ConcreteHyperlink, ExternalHyperlink, ImageRun, Paragraph, TextRun } from "@file/paragraph";
import { stringifyElement } from "@util/xml";
import { relationshipTargetsOf, textOf, unzip, utf16, zip } from "tests/zip";

import { ShapeCanvasRun, ShapeGroupRun, ShapeRun } from "../shapes";
import { openPackage } from "./document-package";
import { DrawingPatch, type TemplateDrawing, type TemplatePackage } from "./drawing-patch";
import { type PatchDocumentOptions, PatchType, patchDocument } from "./from-docx";
import { formatElement } from "./notes";

// cspell:ignore descr

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const WP = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
const MC = "http://schemas.openxmlformats.org/markup-compatibility/2006";
const W14 = "http://schemas.microsoft.com/office/word/2010/wordml";
const RELATIONSHIPS = "http://schemas.openxmlformats.org/package/2006/relationships";
const OFFICE_RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

// XML that docx writes differently, though it says the same: an element with both its tags, a quote as an entity, single
// quotes around an attribute, and a byte order mark
const header = (content: string): string =>
    `\uFEFF<?xml version='1.0' encoding='UTF-8'?>\n<w:hdr xmlns:w='${W}' xmlns:wp='${WP}'><w:p><w:pPr></w:pPr>${content}</w:p></w:hdr>`;
const textRun = (text: string): string => `<w:r><w:t>${text}</w:t></w:r>`;

const files = (headerContent: string): Readonly<Record<string, string>> => ({
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>`,
    "word/document.xml": `<w:document xmlns:w="${W}"><w:body><w:p>${textRun("{{name}}")}</w:p></w:body></w:document>`,
    "word/_rels/document.xml.rels": `<Relationships xmlns="${RELATIONSHIPS}"><Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/header" Target="header1.xml"></Relationship></Relationships>`,
    "word/header1.xml": header(headerContent),
    "word/settings.xml": `<w:settings xmlns:w="${W}"><w:zoom w:percent="100"></w:zoom></w:settings>`,
});

const patch = async (
    template: Readonly<Record<string, string>>,
    options: Pick<PatchDocumentOptions, "patches"> & Partial<PatchDocumentOptions>,
): Promise<ReadonlyMap<string, Uint8Array>> => unzip(await patchDocument({ data: zip(template), ...options, outputType: "uint8array" }));

const pathsChanged = (template: Readonly<Record<string, string>>, output: ReadonlyMap<string, Uint8Array>): readonly string[] => {
    const input = unzip(zip(template));
    return [...output.keys()].filter((path) => Buffer.compare(output.get(path)!, input.get(path) ?? Buffer.alloc(0)) !== 0);
};

describe("patchDocument with template namespaces", () => {
    const rectangle = { type: "rectangle", transformation: { width: 10, height: 10 } } as const;

    it.each([
        ["w14", W14, "checkbox", () => new CheckBox({ checked: true })],
        [
            "wp14",
            "http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing",
            "pctPosHOffset",
            () =>
                new ShapeRun({
                    ...rectangle,
                    floating: { horizontalPosition: { relative: "page", offset: "25%" }, verticalPosition: { offset: 0 } },
                }),
        ],
        ["wps", "http://schemas.microsoft.com/office/word/2010/wordprocessingShape", "wsp", () => new ShapeRun(rectangle)],
        [
            "wpg",
            "http://schemas.microsoft.com/office/word/2010/wordprocessingGroup",
            "wgp",
            () => new ShapeGroupRun({ children: [rectangle] }),
        ],
        [
            "wpc",
            "http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas",
            "wpc",
            () => new ShapeCanvasRun({ children: [rectangle] }),
        ],
    ] as const)("should bind %s when a patch writes it into a document that only declares w", async (prefix, namespace, name, child) => {
        const output = await patch(files(textRun("Title")), {
            patches: { name: { type: PatchType.PARAGRAPH, children: [child()] } },
        });

        const document = new DOMParser().parseFromString(textOf(output, "word/document.xml")!, "text/xml");
        expect(document.querySelector("parsererror")?.textContent).toBeUndefined();
        expect(document.documentElement.lookupNamespaceURI(prefix)).toBe(namespace);
        expect(document.getElementsByTagNameNS(namespace, name)[0]?.prefix).toBe(prefix);
    });

    it("should keep a prefix that the template declares for another namespace, and what it makes ignorable", async () => {
        const template = {
            ...files(textRun("Title")),
            "word/document.xml": `<w:document xmlns:w="${W}" xmlns:mc="${MC}" xmlns:w14="urn:example" mc:Ignorable="w14"><w:body><w:p w14:note="Kept">${textRun("{{name}}")}</w:p></w:body></w:document>`,
        };
        const output = await patch(template, { patches: { name: { type: PatchType.PARAGRAPH, children: [new TextRun("New")] } } });

        const document = new DOMParser().parseFromString(textOf(output, "word/document.xml")!, "text/xml");
        expect(document.querySelector("parsererror")?.textContent).toBeUndefined();
        expect(document.documentElement.lookupNamespaceURI("w14")).toBe("urn:example");
        expect(document.documentElement.getAttributeNS(MC, "Ignorable")).toBe("w14 w15");
    });

    it("should bind w14 in a header that only declares w", async () => {
        const template = {
            ...files(textRun("Title")),
            "word/header1.xml": `<w:hdr xmlns:w="${W}"><w:p>${textRun("{{header}}")}</w:p></w:hdr>`,
        };
        const output = await patch(template, {
            patches: { header: { type: PatchType.PARAGRAPH, children: [new CheckBox({ checked: true })] } },
        });

        expect(pathsChanged(template, output)).toEqual(["word/header1.xml"]);
        const document = new DOMParser().parseFromString(textOf(output, "word/header1.xml")!, "text/xml");
        expect(document.querySelector("parsererror")?.textContent).toBeUndefined();
        expect(document.documentElement.lookupNamespaceURI("w14")).toBe(W14);
        expect(document.getElementsByTagNameNS(W14, "checkbox")).toHaveLength(1);
    });
});

describe("patchDocument with parts that nothing changes", () => {
    it("should keep the bytes of every part when no patch changes anything", async () => {
        const template = files(textRun("&quot;Title&quot;"));

        const output = await patch(template, { patches: { missing: { type: PatchType.PARAGRAPH, children: [new TextRun("New")] } } });

        expect([...output.keys()]).toEqual(Object.keys(template));
        expect(pathsChanged(template, output)).toEqual([]);
    });

    it("should keep the bytes of the other parts, and give only the part it changes the namespaces of docx's content", async () => {
        const template = files(textRun("&quot;Title&quot;"));

        const output = await patch(template, { patches: { name: { type: PatchType.PARAGRAPH, children: [new TextRun("New")] } } });

        expect(pathsChanged(template, output)).toEqual(["word/document.xml"]);
        expect(textOf(output, "word/document.xml")).toContain('mc:Ignorable="w15"');
        expect(textOf(output, "word/document.xml")).toContain(">New<");
    });

    it("should write mc:Ignorable once in a part that has another prefix for its namespace, as Word 2008 for Mac writes", async () => {
        const VE = "http://schemas.openxmlformats.org/markup-compatibility/2006";
        const template = {
            ...files(textRun("Title")),
            "word/document.xml": `<w:document xmlns:mv="urn:schemas-microsoft-com:mac:vml" xmlns:ve="${VE}" xmlns:w="${W}" ve:Ignorable="mv" ve:PreserveAttributes="mv:*"><w:body><w:p>${textRun("{{name}}")}</w:p></w:body></w:document>`,
        };

        const output = await patch(template, { patches: { name: { type: PatchType.PARAGRAPH, children: [new TextRun("New")] } } });

        const document = textOf(output, "word/document.xml")!;
        expect(document.match(/\w+:Ignorable="[^"]*"/g)).toEqual(['ve:Ignorable="mv w15"']);
        expect(document).toContain(">New<");
    });

    it("should only write the document and the comments' parts when a comment is put on its text", async () => {
        const template = files(textRun("Title"));

        const output = await patch(template, {
            patches: {},
            comments: [{ text: "{{name}}", author: "Reviewer", children: [new Paragraph("Who is this?")] }],
        });

        expect(pathsChanged(template, output)).toEqual([
            "[Content_Types].xml",
            "word/document.xml",
            "word/_rels/document.xml.rels",
            "word/comments.xml",
        ]);
    });
});

describe("patchDocument with a document whose body isn't in word/document.xml", () => {
    it("should put comments on its text, and write the page numbers of its body and headers", async () => {
        const field = `<w:fldSimple w:instr="NUMPAGES">${textRun("9")}</w:fldSimple>`;
        const template = Object.fromEntries(
            Object.entries({
                ...files(field),
                "_rels/.rels": `<Relationships xmlns="${RELATIONSHIPS}"><Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/officeDocument" Target="/word/document.xml"/></Relationships>`,
                "word/document.xml": `<w:document xmlns:w="${W}"><w:body><w:p>${textRun("Name")}${field}</w:p></w:body></w:document>`,
            }).map(([path, content]) => [path.replace("document.xml", "document2.xml"), content.replace("document.xml", "document2.xml")]),
        );

        const output = await patch(template, {
            patches: {},
            comments: [{ text: "Name", children: [new Paragraph("Who?")] }],
            pageNumbers: () => ({ bookmarks: new Map(), pageCount: 3 }),
        });

        expect(textOf(output, "word/document2.xml")).toMatch(/<w:commentReference .*>3</);
        expect(textOf(output, "word/header1.xml")).toContain(">3<");
        expect([...relationshipTargetsOf(output, "word/_rels/document2.xml.rels").values()].flat()).toContain("comments.xml");
    });

    it("should write the page numbers of headers whose names differ in case from what refers to them", async () => {
        const template = files(`<w:fldSimple w:instr="NUMPAGES">${textRun("9")}</w:fldSimple>`);
        const { "word/_rels/document.xml.rels": relationships, ...parts } = template;

        const output = await patch(
            { ...parts, "word/_rels/Document.xml.rels": relationships.replace("header1.xml", "Header1.xml") },
            { patches: {}, pageNumbers: () => ({ bookmarks: new Map(), pageCount: 3 }) },
        );

        expect(textOf(output, "word/header1.xml")).toContain(">3<");
    });
});

describe("patchDocument with a part that changes without content being put in it", () => {
    it("should write a part a drawing patch changes in place, which nothing says has changed", async () => {
        class RenameDrawing extends DrawingPatch {
            public patch({ properties }: TemplateDrawing, _: TemplatePackage): void {
                properties.attributes = { ...properties.attributes, descr: "Our logo" };
            }
        }
        const template = files(`<w:r><w:drawing><wp:inline><wp:docPr id="1" name="Logo" descr="{{logo}}"/></wp:inline></w:drawing></w:r>`);

        const output = await patch(template, { patches: { logo: new RenameDrawing() } });

        expect(pathsChanged(template, output)).toEqual(["word/header1.xml"]);
        expect(textOf(output, "word/header1.xml")).toContain('descr="Our logo"');
    });

    it("should write a part whose table loses its rows, as a patch without rows only removes content", async () => {
        const template = {
            ...files(textRun("Title")),
            "word/document.xml": `<w:document xmlns:w="${W}"><w:body><w:tbl><w:tr><w:tc><w:p>${textRun("{{items.name}}")}</w:p></w:tc></w:tr></w:tbl><w:p/></w:body></w:document>`,
        };

        const output = await patch(template, { patches: { items: { type: PatchType.TABLE_ROWS, rows: [] } } });

        expect(pathsChanged(template, output)).toEqual(["word/document.xml"]);
        expect(textOf(output, "word/document.xml")).not.toContain("w:tbl");
    });
});

describe("patchDocument with relationships in UTF-16", () => {
    const relationships = (content: string): string =>
        `<?xml version="1.0" encoding="UTF-16" standalone="yes"?><Relationships xmlns="${RELATIONSHIPS}">${content}</Relationships>`;
    const link = `<Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/hyperlink" Target="https://example.com/old" TargetMode="External"/>`;
    const templateIn = (byteOrder: "little" | "big"): ReadonlyMap<string, Uint8Array> =>
        unzip(
            zip({
                ...files(textRun("{{name}}")),
                "_rels/.rels": utf16(
                    relationships(`<Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/officeDocument" Target="word/document.xml"/>`),
                    byteOrder,
                ),
                "word/_rels/document.xml.rels": utf16(
                    relationships(`<Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/header" Target="header1.xml"/>`),
                    byteOrder,
                ),
                "word/_rels/header1.xml.rels": utf16(relationships(link), byteOrder),
            }),
        );
    const patchFiles = async (
        template: ReadonlyMap<string, Uint8Array>,
        patches: PatchDocumentOptions["patches"],
    ): Promise<ReadonlyMap<string, Uint8Array>> =>
        unzip(await patchDocument({ data: zip(Object.fromEntries(template)), patches, outputType: "uint8array" }));

    it.each(["little", "big"] as const)(
        "should add what content refers to to them, and write them in UTF-8, %s-endian",
        async (byteOrder) => {
            const output = await patchFiles(templateIn(byteOrder), {
                name: {
                    type: PatchType.PARAGRAPH,
                    children: [
                        new ExternalHyperlink({ link: "https://example.com/new", children: [new TextRun("Site")] }),
                        new ImageRun({ type: "png", data: new Uint8Array([1]), transformation: { width: 1, height: 1 } }),
                    ],
                },
            });

            for (const [part, target] of [
                ["document", "header1.xml"],
                ["header1", "https://example.com/old"],
            ]) {
                const xml = textOf(output, `word/${part}.xml`)!;
                const targets = relationshipTargetsOf(output, `word/_rels/${part}.xml.rels`);
                expect(targets.get("rId1")).toEqual([target]);
                expect(targets.get(/<w:hyperlink [^>]*r:id="([^"]+)"/.exec(xml)![1])).toEqual(["https://example.com/new"]);
                expect(targets.get(/<a:blip [^>]*r:embed="([^"]+)"/.exec(xml)![1])).toEqual(["media/image1.png"]);
                expect(textOf(output, `word/_rels/${part}.xml.rels`)).toMatch(/^<\?xml version="1.0" encoding="UTF-8" standalone="yes"\?>/);
            }
        },
    );

    it("should keep the bytes of those that nothing is added to", async () => {
        const template = templateIn("little");

        const output = await patchFiles(template, { name: { type: PatchType.PARAGRAPH, children: [new TextRun("New")] } });

        for (const path of ["_rels/.rels", "word/_rels/document.xml.rels", "word/_rels/header1.xml.rels"]) {
            expect(output.get(path)).toEqual(template.get(path));
        }
    });
});

describe("openPackage", () => {
    it("should put content in a document without placeholders, and write what the content refers to", () => {
        const template = files(textRun("Title"));
        const { parts, helpers, prepareContentFor, addRelationship, writeReferences, toZip } = openPackage(unzip(zip(template)));
        const path = "word/document.xml";
        const context = helpers.createContext(path);
        const content: readonly FileChild[] = [
            new Paragraph({ children: [new ConcreteHyperlink([new TextRun("Terms")], "terms")] }),
            new Paragraph({ text: "First", bullet: { level: 0 } }),
        ];

        const body = parts.get(path)!.elements![0].elements![0];
        // eslint-disable-next-line functional/immutable-data
        body.elements!.push(...prepareContentFor(path)(content.map((child) => formatElement(child, context))));
        addRelationship({
            path,
            id: "terms",
            type: `${OFFICE_RELATIONSHIPS}/hyperlink` as Parameters<typeof addRelationship>[0]["type"],
            target: "https://example.com/terms",
            targetMode: "External",
        });
        writeReferences();
        const output = unzip(toZip());

        expect(pathsChanged(template, output)).toEqual([
            "[Content_Types].xml",
            "word/document.xml",
            "word/_rels/document.xml.rels",
            "word/numbering.xml",
        ]);
        expect(textOf(output, path)).toBe(stringifyElement(parts.get(path)!));
        expect(textOf(output, path)).toMatch(/\{\{name\}\}.*r:id="rIdterms".*Terms.*<w:numId w:val="1"\/>.*First/);
        const targets = relationshipTargetsOf(output, "word/_rels/document.xml.rels");
        expect(targets.get("rIdterms")).toEqual(["https://example.com/terms"]);
        expect([...targets.values()]).toContainEqual(["numbering.xml"]);
    });
});
