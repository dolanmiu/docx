import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Bookmark, CommentReference, ExternalHyperlink, Paragraph, TextRun } from "@file/paragraph";
import { InsertedTextRun } from "@file/track-revision";

import { BlockContentControl, ContentControl } from "./content-control";
import { ContentControlLock, type ContentControlTypeOptions } from "./content-control-properties";

const typeOf = (type: ContentControlTypeOptions): unknown =>
    new Formatter().format(new ContentControl({ children: [], ...type }))["w:sdt"][0]["w:sdtPr"][0];

describe("ContentControl", () => {
    it("should hold any content by default", () => {
        const tree = new Formatter().format(new ContentControl({ children: [new TextRun("Text")] }));

        expect(tree).to.deep.equal({
            "w:sdt": [
                { "w:sdtPr": [{ "w:richText": {} }] },
                { "w:sdtContent": [{ "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "Text"] }] }] },
            ],
        });
    });

    it("should hold a bookmark and a comment reference as a paragraph does", () => {
        const tree = new Formatter().format(
            new ContentControl({ children: [new Bookmark({ id: "place", children: [new TextRun("Text")] }), new CommentReference(0)] }),
        );

        expect(tree["w:sdt"][1]["w:sdtContent"].map((child: object) => Object.keys(child)[0])).to.deep.equal([
            "w:bookmarkStart",
            "w:r",
            "w:bookmarkEnd",
            "w:r",
        ]);
    });

    it("should not take an external link in a bookmark", () => {
        const link = new ExternalHyperlink({ link: "https://example.com", children: [new TextRun("Text")] });

        expect(() => new ContentControl({ children: [new Bookmark({ id: "place", children: [link] })] })).to.throw("ExternalHyperlink");
    });

    it("should write the properties in the order of the schema", () => {
        const tree = new Formatter().format(
            new ContentControl({
                children: [],
                type: "text",
                showingPlaceholder: true,
                temporary: true,
                lock: ContentControlLock.CONTROL,
                tag: "name",
                alias: "Name",
            }),
        );

        expect(tree["w:sdt"][0]).to.deep.equal({
            "w:sdtPr": [
                { "w:alias": { _attr: { "w:val": "Name" } } },
                { "w:tag": { _attr: { "w:val": "name" } } },
                { "w:lock": { _attr: { "w:val": "sdtLocked" } } },
                { "w:temporary": {} },
                { "w:showingPlcHdr": {} },
                { "w:text": { _attr: {} } },
            ],
        });
    });

    it("should write each type", () => {
        expect(typeOf({ type: "text", multiLine: true })).to.deep.equal({ "w:text": { _attr: { "w:multiLine": true } } });
        expect(typeOf({ type: "date" })).to.deep.equal({ "w:date": { _attr: {} } });
        expect(typeOf({ type: "date", date: new Date("2024-01-15"), dateFormat: "yyyy-MM-dd", language: "en-US" })).to.deep.equal({
            "w:date": [
                { _attr: { "w:fullDate": "2024-01-15T00:00:00.000Z" } },
                { "w:dateFormat": { _attr: { "w:val": "yyyy-MM-dd" } } },
                { "w:lid": { _attr: { "w:val": "en-US" } } },
            ],
        });
        for (const type of ["comboBox", "dropDownList"] as const) {
            expect(typeOf({ type, items: [{ text: "Yes", value: "1" }, { text: "No" }] })).to.deep.equal({
                [`w:${type}`]: [
                    { "w:listItem": { _attr: { "w:displayText": "Yes", "w:value": "1" } } },
                    { "w:listItem": { _attr: { "w:displayText": "No", "w:value": "No" } } },
                ],
            });
        }
    });
});

describe("BlockContentControl", () => {
    it("should be around paragraphs", () => {
        const tree = new Formatter().format(new BlockContentControl({ tag: "terms", children: [new Paragraph("Text")] }));

        expect(tree["w:sdt"][0]).to.deep.equal({ "w:sdtPr": [{ "w:tag": { _attr: { "w:val": "terms" } } }, { "w:richText": {} }] });
        expect(Object.keys(tree["w:sdt"][1]["w:sdtContent"][0])).to.deep.equal(["w:p"]);
    });
});

describe("tracked changes to content controls", () => {
    const by = { author: "Author", date: "2024-01-15T10:30:00Z" };
    const attributes = (id: number): object => ({ _attr: { "w:id": id, "w:author": "Author", "w:date": "2024-01-15T10:30:00Z" } });
    const namesOf = (tree: readonly object[]): readonly string[] => tree.map((child) => Object.keys(child)[0]);

    it("should mark the start and the end of one, apart from what is in it", () => {
        const control = new ContentControl({
            insertion: { id: 1, endId: 3, ...by },
            children: [new InsertedTextRun({ id: 2, text: "Text", ...by })],
        });
        const [before, { "w:sdt": written }, after] = new Formatter().format(new Paragraph({ children: [control] }))["w:p"];
        const content = written[1]["w:sdtContent"];

        expect(before).to.deep.equal({ "w:customXmlInsRangeStart": attributes(1) });
        expect(content[0]).to.deep.equal({ "w:customXmlInsRangeEnd": { _attr: { "w:id": 1 } } });
        expect(content[1]["w:ins"][0]).to.deep.equal(attributes(2));
        expect(content[2]).to.deep.equal({ "w:customXmlInsRangeStart": attributes(3) });
        expect(after).to.deep.equal({ "w:customXmlInsRangeEnd": { _attr: { "w:id": 3 } } });
    });

    it("should mark one around paragraphs, with each change to it", () => {
        const control = new BlockContentControl({
            insertion: { id: 1, endId: 2, ...by },
            moveFrom: { id: 3, endId: 4, ...by },
            moveTo: { id: 5, endId: 6, ...by },
            deletion: { id: 7, endId: 8, ...by },
            children: [new Paragraph("Text")],
        });
        const written = new Formatter().format(new BlockContentControl({ children: [control] }))["w:sdt"][1]["w:sdtContent"];

        expect(namesOf(written)).to.deep.equal([
            "w:customXmlInsRangeStart",
            "w:customXmlMoveFromRangeStart",
            "w:customXmlMoveToRangeStart",
            "w:customXmlDelRangeStart",
            "w:sdt",
            "w:customXmlInsRangeEnd",
            "w:customXmlMoveFromRangeEnd",
            "w:customXmlMoveToRangeEnd",
            "w:customXmlDelRangeEnd",
        ]);
    });
});
