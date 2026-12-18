/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { FootnoteReferenceRun } from "@file/footnotes";
import { ExternalHyperlink, ImageRun, Paragraph, TextRun } from "@file/paragraph";
import { textOf, unzip, zip } from "tests/zip";

import { type PatchDocumentOptions, PatchType, patchDocument } from "./from-docx";
import { ImagePatch } from "./image-patch";

// Templates that name their parts and the roots of the package's own parts as the Open Packaging Conventions allow, but
// as Word, LibreOffice and docx don't: roots with a prefix, and part names in other case than the relationships to them

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const CONTENT_TYPES_NAMESPACE = "http://schemas.openxmlformats.org/package/2006/content-types";
const RELATIONSHIPS_NAMESPACE = "http://schemas.openxmlformats.org/package/2006/relationships";
const RELATIONSHIP_TYPES = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const CONTENT_TYPES = `<Types xmlns="${CONTENT_TYPES_NAMESPACE}"/>`;
const relationships = (children: string): string => `<Relationships xmlns="${RELATIONSHIPS_NAMESPACE}">${children}</Relationships>`;
const document = (body: string): string => `<w:document xmlns:w="${W}" xmlns:r="${R}"><w:body>${body}</w:body></w:document>`;
const placeholder = (key: string): string => `<w:p><w:r><w:t>{{${key}}}</w:t></w:r></w:p>`;

// cspell:ignore descr

// A picture shown from the image a relationship with the id gives, with the alt text
const picture = (id: string, altText: string): string =>
    `<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">` +
    `<wp:extent cx="952500" cy="952500"/><wp:docPr id="1" name="Picture 1" descr="${altText}"/>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="Picture 1"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="952500" cy="952500"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;

const image = (): ImageRun => new ImageRun({ type: "png", data: Buffer.from(""), transformation: { width: 10, height: 10 } });
const link = (): ExternalHyperlink => new ExternalHyperlink({ link: "https://example.com", children: [new TextRun("Link")] });

const patch = async (
    template: Uint8Array,
    options: Omit<PatchDocumentOptions, "outputType" | "data" | "patches"> & Partial<Pick<PatchDocumentOptions, "patches">>,
): Promise<ReadonlyMap<string, Uint8Array>> =>
    unzip(await patchDocument({ outputType: "uint8array", data: template, patches: {}, ...options }));

const read = (files: ReadonlyMap<string, Uint8Array>, path: string): string => textOf(files, path) ?? "";

// The id of the relationship each picture in a part is shown from, with the target of the relationship with that id
const picturesIn = (files: ReadonlyMap<string, Uint8Array>, path: string, relationshipsPath: string): readonly string[] =>
    [...read(files, path).matchAll(/r:embed="([^"]+)"/g)].map(([, id]) => {
        const relationship = read(files, relationshipsPath).match(new RegExp(`<(?:\\w+:)?Relationship Id="${id}"[^>]*Target="([^"]+)"`));
        return relationship === null ? `${id}: none` : relationship[1];
    });

describe("patchDocument with a template whose content types and relationships roots have a prefix", () => {
    const template = zip({
        "[Content_Types].xml": `<ct:Types xmlns:ct="${CONTENT_TYPES_NAMESPACE}"><ct:Default Extension="xml" ContentType="application/xml"/></ct:Types>`,
        "_rels/.rels": `<pr:Relationships xmlns:pr="${RELATIONSHIPS_NAMESPACE}"><pr:Relationship Id="rId1" Type="${RELATIONSHIP_TYPES}/officeDocument" Target="word/document.xml"/></pr:Relationships>`,
        "word/document.xml": document(placeholder("picture") + placeholder("link")),
        "word/_rels/document.xml.rels": `<pr:Relationships xmlns:pr="${RELATIONSHIPS_NAMESPACE}"><pr:Relationship Id="rId7" Type="${RELATIONSHIP_TYPES}/settings" Target="settings.xml"/></pr:Relationships>`,
    });

    it("should add the content types of the parts and pictures patches add, in the root's namespace", async () => {
        const files = await patch(template, {
            patches: { picture: { type: PatchType.PARAGRAPH, children: [image()] } },
            properties: { title: "Report" },
        });
        const contentTypes = read(files, "[Content_Types].xml");

        expect(contentTypes).to.contain('<ct:Default ContentType="image/png" Extension="png"/>');
        expect(contentTypes).to.contain(
            '<ct:Override ContentType="application/vnd.openxmlformats-package.core-properties+xml" PartName="/docProps/core.xml"/>',
        );
        expect(contentTypes).not.to.match(/<(Default|Override) /);
    });

    it("should add relationships in the root's namespace, after the ids the template's relationships have", async () => {
        const files = await patch(template, {
            patches: {
                picture: { type: PatchType.PARAGRAPH, children: [image()] },
                link: { type: PatchType.PARAGRAPH, children: [link()] },
            },
            properties: { title: "Report" },
        });
        const documentRelationships = read(files, "word/_rels/document.xml.rels");

        expect(read(files, "_rels/.rels")).to.contain(
            `<pr:Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>`,
        );
        expect(picturesIn(files, "word/document.xml", "word/_rels/document.xml.rels")).to.satisfy(
            (targets: readonly string[]) => targets.length === 1 && /^media\/image\d+\.png$/.test(targets[0]),
        );
        expect(read(files, "word/document.xml")).to.contain('r:embed="rId8"');
        expect(documentRelationships).to.match(
            /<pr:Relationship Id="rId[^"]+" Type="http:\/\/schemas\.openxmlformats\.org\/officeDocument\/2006\/relationships\/hyperlink" Target="https:\/\/example\.com" TargetMode="External"\/>/,
        );
        expect(documentRelationships).not.to.match(/<Relationship /);
    });
});

describe("patchDocument with a template whose relationships name parts in other case than the package does", () => {
    it("should set the properties in the parts the package's relationships name, rather than adding others", async () => {
        const template = zip({
            "[Content_Types].xml": CONTENT_TYPES,
            "_rels/.rels": relationships(
                `<Relationship Id="rId1" Type="${RELATIONSHIP_TYPES}/officeDocument" Target="word/document.xml"/>` +
                    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="DocProps/Core.xml"/>` +
                    `<Relationship Id="rId3" Type="${RELATIONSHIP_TYPES}/custom-properties" Target="DocProps/custom.xml"/>`,
            ),
            "word/document.xml": document(""),
            "docProps/core.xml": `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>Ada</dc:creator></cp:coreProperties>`,
            "docProps/custom.xml": `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="Client"><vt:lpwstr>Contoso</vt:lpwstr></property></Properties>`,
        });
        const files = await patch(template, {
            properties: { title: "Report" },
            customProperties: [{ name: "Department", value: "Sales" }],
        });

        expect([...files.keys()].filter((path) => path.toLowerCase().startsWith("docprops/"))).to.deep.equal([
            "docProps/core.xml",
            "docProps/custom.xml",
        ]);
        expect(read(files, "docProps/core.xml")).to.contain("<dc:creator>Ada</dc:creator>");
        expect(read(files, "docProps/core.xml")).to.contain("<dc:title>Report</dc:title>");
        expect(read(files, "docProps/custom.xml")).to.contain('name="Client"');
        expect(read(files, "docProps/custom.xml")).to.contain('name="Department"');
        // The parts were there, so they have their content types already
        expect(read(files, "[Content_Types].xml")).not.to.contain("Override");
    });

    it("should add lists to the numbering the document's relationship names, rather than adding another numbering part", async () => {
        const template = zip({
            "[Content_Types].xml": CONTENT_TYPES,
            "word/document.xml": document(placeholder("list")),
            "word/_rels/document.xml.rels": relationships(
                `<Relationship Id="rId1" Type="${RELATIONSHIP_TYPES}/numbering" Target="Numbering.xml"/>`,
            ),
            "word/numbering.xml": `<w:numbering xmlns:w="${W}"/>`,
        });
        const files = await patch(template, {
            patches: { list: { type: PatchType.DOCUMENT, children: [new Paragraph({ text: "Item", bullet: { level: 0 } })] } },
        });

        expect([...files.keys()].filter((path) => path.toLowerCase() === "word/numbering.xml")).to.deep.equal(["word/numbering.xml"]);
        expect(read(files, "word/numbering.xml")).to.match(/<w:abstractNum [^>]*>.*<w:num w:numId="\d+">/s);
        expect(read(files, "word/_rels/document.xml.rels").match(/\/numbering"/g)).to.have.length(1);
    });

    it("should add relationships to a part's relationships part, which the package names in other case than the part", async () => {
        const template = zip({
            "[Content_Types].xml": CONTENT_TYPES,
            "word/document.xml": document(""),
            "word/_rels/document.xml.rels": relationships(
                `<Relationship Id="rId1" Type="${RELATIONSHIP_TYPES}/header" Target="Header1.xml"/>`,
            ),
            "word/Header1.xml": `<w:hdr xmlns:w="${W}" xmlns:r="${R}">${placeholder("picture")}${placeholder("link")}</w:hdr>`,
            "word/_rels/header1.xml.rels": relationships(
                `<Relationship Id="rId1" Type="${RELATIONSHIP_TYPES}/image" Target="media/logo.png"/>`,
            ),
            "word/media/logo.png": new Uint8Array([1]),
        });
        const files = await patch(template, {
            patches: {
                picture: { type: PatchType.PARAGRAPH, children: [image()] },
                link: { type: PatchType.PARAGRAPH, children: [link()] },
            },
        });
        const headerRelationships = read(files, "word/_rels/header1.xml.rels");

        expect([...files.keys()].filter((path) => path.toLowerCase() === "word/_rels/header1.xml.rels")).to.deep.equal([
            "word/_rels/header1.xml.rels",
        ]);
        expect(headerRelationships).to.contain('Target="media/logo.png"');
        expect(picturesIn(files, "word/Header1.xml", "word/_rels/header1.xml.rels")).to.satisfy(
            (targets: readonly string[]) => targets.length === 1 && /^media\/image\d+\.png$/.test(targets[0]),
        );
        expect(read(files, "word/Header1.xml")).to.contain('r:embed="rId2"');
        expect(headerRelationships).to.contain('Target="https://example.com" TargetMode="External"');
    });

    it("should add relationships to a relationships part named with its extension in upper case, rather than adding another", async () => {
        const template = zip({
            "[Content_Types].xml": CONTENT_TYPES,
            "word/document.xml": document(placeholder("picture") + placeholder("link")),
            "word/_rels/document.xml.RELS": relationships(
                `<Relationship Id="rId7" Type="${RELATIONSHIP_TYPES}/settings" Target="settings.xml"/>`,
            ),
        });
        const files = await patch(template, {
            patches: {
                picture: { type: PatchType.PARAGRAPH, children: [image()] },
                link: { type: PatchType.PARAGRAPH, children: [link()] },
            },
        });
        const documentRelationships = read(files, "word/_rels/document.xml.RELS");

        expect([...files.keys()].filter((path) => path.toLowerCase() === "word/_rels/document.xml.rels")).to.deep.equal([
            "word/_rels/document.xml.RELS",
        ]);
        expect(documentRelationships).to.contain('<Relationship Id="rId7"');
        expect(picturesIn(files, "word/document.xml", "word/_rels/document.xml.RELS")).to.satisfy(
            (targets: readonly string[]) => targets.length === 1 && /^media\/image\d+\.png$/.test(targets[0]),
        );
        expect(documentRelationships).to.contain('Target="https://example.com" TargetMode="External"');
    });

    it.each([
        ["a _RELS folder", "word/_RELS/document.xml.rels", "word/_RELS/header1.xml.rels"],
        ["the extension .RELS", "word/_rels/document.xml.rels", "word/_rels/header1.xml.RELS"],
    ])(
        "should keep the image of a picture an image patch replaces while a header still shows it, with its relationships parts named with %s",
        async (_, documentRelationshipsPath, headerRelationshipsPath) => {
            const template = zip({
                "[Content_Types].xml": CONTENT_TYPES,
                "word/document.xml": document(picture("rId5", "{{logo}}")),
                [documentRelationshipsPath]: relationships(
                    `<Relationship Id="rId1" Type="${RELATIONSHIP_TYPES}/header" Target="header1.xml"/>` +
                        `<Relationship Id="rId5" Type="${RELATIONSHIP_TYPES}/image" Target="media/image1.png"/>`,
                ),
                "word/header1.xml": `<w:hdr xmlns:w="${W}" xmlns:r="${R}">${picture("rId3", "Logo")}</w:hdr>`,
                [headerRelationshipsPath]: relationships(
                    `<Relationship Id="rId3" Type="${RELATIONSHIP_TYPES}/image" Target="media/image1.png"/>`,
                ),
                "word/media/image1.png": new Uint8Array([1]),
            });
            const files = await patch(template, {
                patches: { logo: new ImagePatch({ type: "jpg", data: new Uint8Array([0xff, 0xd8, 0xff, 2]) }) },
            });

            expect(picturesIn(files, "word/document.xml", documentRelationshipsPath)).to.deep.equal(["media/image1.jpg"]);
            expect(picturesIn(files, "word/header1.xml", headerRelationshipsPath)).to.deep.equal(["media/image1.png"]);
            expect(files.get("word/media/image1.png")).to.deep.equal(new Uint8Array([1]));
        },
    );
});

describe("patchDocument with a template that keeps its comments and notes outside word/", () => {
    it("should relate the pictures in comments and footnotes to the document's media, from the folders the parts are in", async () => {
        const template = zip({
            "[Content_Types].xml": CONTENT_TYPES,
            "word/document.xml": document(`<w:p><w:r><w:t>Pictured</w:t></w:r></w:p>${placeholder("note")}`),
            "word/_rels/document.xml.rels": relationships(
                `<Relationship Id="rId1" Type="${RELATIONSHIP_TYPES}/comments" Target="../annotations/comments.xml"/>` +
                    `<Relationship Id="rId2" Type="${RELATIONSHIP_TYPES}/footnotes" Target="/notes/footnotes.xml"/>`,
            ),
            "annotations/comments.xml": `<w:comments xmlns:w="${W}"/>`,
            "notes/footnotes.xml": `<w:footnotes xmlns:w="${W}"><w:footnote w:type="separator" w:id="-1"><w:p/></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p/></w:footnote></w:footnotes>`,
        });
        const files = await patch(template, {
            patches: { note: { type: PatchType.PARAGRAPH, children: [new FootnoteReferenceRun(1)] } },
            footnotes: { 1: { children: [new Paragraph({ children: [image()] })] } },
            comments: [{ text: "Pictured", children: [new Paragraph({ children: [image()] })] }],
        });

        expect(picturesIn(files, "annotations/comments.xml", "annotations/_rels/comments.xml.rels")).to.have.length(1);
        expect(picturesIn(files, "annotations/comments.xml", "annotations/_rels/comments.xml.rels")[0]).to.match(
            /^\.\.\/word\/media\/image\d+\.png$/,
        );
        expect(picturesIn(files, "notes/footnotes.xml", "notes/_rels/footnotes.xml.rels")).to.have.length(1);
        expect(picturesIn(files, "notes/footnotes.xml", "notes/_rels/footnotes.xml.rels")[0]).to.match(
            /^\.\.\/word\/media\/image\d+\.png$/,
        );
    });
});
