/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { EndnoteReferenceRun } from "@file/endnotes";
import { FootnoteReferenceRun } from "@file/footnotes";
import { Paragraph } from "@file/paragraph";
import { bodyOf, paragraph, wordDocument } from "tests/word-document";
import { relationshipTargetsOf, textOf, unzip, zip } from "tests/zip";

import { openDocumentPackage } from "./open-document-package";

describe("openDocumentPackage", () => {
    it("should give the document's body and styles, and save the body as it is changed", async () => {
        const { body, styles, save } = await openDocumentPackage(wordDocument(paragraph("One") + paragraph("Two"), "<w:docDefaults/>"));
        // eslint-disable-next-line functional/immutable-data
        body.elements = body.elements!.slice(0, 1);

        expect(styles?.elements).toEqual([{ type: "element", name: "w:docDefaults" }]);
        expect(bodyOf(await save("uint8array"))).toBe(paragraph("One"));
    });

    it("should keep the bytes of every part when nothing is changed", async () => {
        const data = wordDocument("<w:p></w:p>");

        const saved = await (await openDocumentPackage(data)).save("uint8array");

        expect(unzip(saved)).toEqual(unzip(data));
    });

    it("should format content for the body, and add the styles and lists it uses when the document is saved", async () => {
        const { body, format, save } = await openDocumentPackage(wordDocument(paragraph("One")), {
            numbering: { config: [{ reference: "steps", levels: [{ level: 0, text: "%1)" }] }] },
        });
        // eslint-disable-next-line functional/immutable-data
        body.elements = [
            ...body.elements!,
            ...format([new Paragraph({ text: "Two", heading: "Heading1" })]),
            ...format([new Paragraph({ text: "Three", numbering: { reference: "steps", level: 0 } })]),
        ];

        const files = unzip(await save("uint8array"));

        expect(textOf(files, "word/document.xml")).toMatch(/One.*Two.*Three/);
        expect(textOf(files, "word/styles.xml")).toContain(`w:styleId="Heading1"`);
        expect(textOf(files, "word/numbering.xml")).toContain(`w:val="%1)"`);
    });

    it("should write the comments added, with ids the document's don't have", async () => {
        const { addComment, save } = await openDocumentPackage(wordDocument(`<w:commentRangeStart w:id="4"/>${paragraph("One")}`));
        const ids = ["First", "Second"].map((text) => addComment({ author: "Jane", children: [new Paragraph(text)] }));

        expect(ids).toEqual([5, 6]);
        expect(textOf(unzip(await save("uint8array")), "word/comments.xml")).toMatch(
            /<w:comment w:id="5" w:author="Jane".*First.*<w:comment w:id="6" w:author="Jane".*Second/,
        );
    });

    it("should find the body and styles by their relationships, as Word for the web names the body word/document2.xml", async () => {
        const files = unzip(wordDocument(paragraph("One"), `<w:style w:type="paragraph" w:styleId="Own"/>`));
        const data = zip(
            Object.fromEntries(
                [...files].map(([path, bytes]) => [
                    path.replace(/(document|styles)\.xml/, "$12.xml"),
                    path.endsWith(".rels") ? textOf(files, path)!.replace(/(document|styles)\.xml/, "$12.xml") : bytes,
                ]),
            ),
        );
        const { body, styles, format, addComment, save } = await openDocumentPackage(data, {
            numbering: { config: [{ reference: "steps", levels: [{ level: 0, text: "%1)" }] }] },
        });
        const note = new FootnoteReferenceRun({ children: [new Paragraph("Note")] });
        // eslint-disable-next-line functional/immutable-data
        body.elements = [
            ...body.elements!,
            ...format([new Paragraph({ children: [note], heading: "Heading1", numbering: { reference: "steps", level: 0 } })]),
        ];
        addComment({ children: [new Paragraph("Comment")] });

        const saved = unzip(await save("uint8array"));

        expect(styles?.elements?.[0].attributes).toMatchObject({ "w:styleId": "Own" });
        expect(textOf(saved, "word/document2.xml")).toMatch(/One.*<w:footnoteReference /);
        expect(textOf(saved, "word/styles2.xml")).toMatch(/"Own".*"Heading1"/);
        expect(new Set([...relationshipTargetsOf(saved, "word/_rels/document2.xml.rels").values()].flat())).toEqual(
            new Set(["styles2.xml", "footnotes.xml", "numbering.xml", "comments.xml"]),
        );
        expect([...saved.keys()].filter((path) => /(document|styles)\.xml/.test(path))).toEqual([]);
    });

    it("should give a note the mark of its reference run", async () => {
        const { body, format, save } = await openDocumentPackage(wordDocument(paragraph("One")));
        // eslint-disable-next-line functional/immutable-data
        body.elements = [
            ...body.elements!,
            ...format([
                new Paragraph({
                    children: [
                        new FootnoteReferenceRun({ customMark: "*", children: [new Paragraph("Foot")] }),
                        new EndnoteReferenceRun({ customMark: "†", children: [new Paragraph("End")] }),
                    ],
                }),
            ]),
        ];

        const saved = unzip(await save("uint8array"));

        const text = (value: string): string => `<w:t xml:space="preserve">${value}</w:t>`;
        const run = (style: string, mark: string): string => `<w:r><w:rPr><w:rStyle w:val="${style}"/></w:rPr>${text(mark)}</w:r>`;
        expect(textOf(saved, "word/document.xml")).toMatch(/customMarkFollows="true".*>\*<.*customMarkFollows="true".*>†</);
        expect(textOf(saved, "word/footnotes.xml")).toContain(
            `<w:footnote w:id="1"><w:p>${run("FootnoteReference", "*")}<w:r>${text("Foot")}</w:r></w:p></w:footnote>`,
        );
        expect(textOf(saved, "word/endnotes.xml")).toContain(
            `<w:endnote w:id="1"><w:p>${run("EndnoteReference", "†")}<w:r>${text("End")}</w:r></w:p></w:endnote>`,
        );
    });

    it("should only be saved once, as what the content refers to would be added again", async () => {
        const { save } = await openDocumentPackage(wordDocument(paragraph("One")));
        await save("uint8array");

        await expect(save("uint8array")).rejects.toThrow("The document has already been saved");
    });

    it("should throw for a file without a Word document's body", async () => {
        await expect(openDocumentPackage(zip({ "ppt/presentation.xml": "<presentation/>" }))).rejects.toThrow(
            "The file isn't a Word document",
        );
    });
});
