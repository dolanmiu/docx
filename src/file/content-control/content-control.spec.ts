import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Bookmark, CommentReference, ExternalHyperlink, Paragraph, TextRun } from "@file/paragraph";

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
