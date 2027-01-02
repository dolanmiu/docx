import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { EMPTY_OBJECT, type IXmlableObject } from "@file/xml-components";
import { Document } from "docx";

import { Style } from "./style";

describe("Style", () => {
    describe("#constructor()", () => {
        it("should set the given properties", () => {
            const style = new Style(
                {
                    type: "paragraph",
                    styleId: "myStyleId",
                    default: true,
                },
                {},
            );
            const tree = new Formatter().format(style);
            expect(tree).to.deep.equal({
                "w:style": { _attr: { "w:type": "paragraph", "w:styleId": "myStyleId", "w:default": true } },
            });
        });

        it("should set the name of the style, if given", () => {
            const style = new Style(
                {
                    type: "paragraph",
                    styleId: "myStyleId",
                },
                { name: "Style Name" },
            );
            const tree = new Formatter().format(style);
            expect(tree).to.deep.equal({
                "w:style": [
                    { _attr: { "w:type": "paragraph", "w:styleId": "myStyleId" } },
                    { "w:name": { _attr: { "w:val": "Style Name" } } },
                ],
            });
        });

        it("should write a single alias", () => {
            const aliases = ["h1"] as const;
            const style = new Style({ type: "paragraph", styleId: "Heading1" }, { aliases });
            expect(new Formatter().format(style)).to.deep.equal({
                "w:style": [{ _attr: { "w:type": "paragraph", "w:styleId": "Heading1" } }, { "w:aliases": { _attr: { "w:val": "h1" } } }],
            });
        });

        it("should omit aliases when the list is empty", () => {
            const style = new Style({ type: "paragraph", styleId: "Heading1" }, { aliases: [] });
            expect(new Formatter().format(style)).to.deep.equal({
                "w:style": { _attr: { "w:type": "paragraph", "w:styleId": "Heading1" } },
            });
        });

        it("should write multiple aliases and enable automatic updates in schema order", () => {
            const style = new Style(
                { type: "paragraph", styleId: "Heading1" },
                {
                    name: "Heading 1",
                    aliases: ["h1", "Chapter"],
                    basedOn: "Normal",
                    next: "Body",
                    link: "Heading1Char",
                    autoRedefine: true,
                    uiPriority: 9,
                },
            );
            expect(new Formatter().format(style)).to.deep.equal({
                "w:style": [
                    { _attr: { "w:type": "paragraph", "w:styleId": "Heading1" } },
                    { "w:name": { _attr: { "w:val": "Heading 1" } } },
                    { "w:aliases": { _attr: { "w:val": "h1,Chapter" } } },
                    { "w:basedOn": { _attr: { "w:val": "Normal" } } },
                    { "w:next": { _attr: { "w:val": "Body" } } },
                    { "w:link": { _attr: { "w:val": "Heading1Char" } } },
                    { "w:autoRedefine": EMPTY_OBJECT },
                    { "w:uiPriority": { _attr: { "w:val": 9 } } },
                ],
            });
        });

        it("should explicitly disable automatic updates when given false", () => {
            const style = new Style({ type: "paragraph", styleId: "Heading1" }, { autoRedefine: false });
            expect(new Formatter().format(style)).to.deep.equal({
                "w:style": [
                    { _attr: { "w:type": "paragraph", "w:styleId": "Heading1" } },
                    { "w:autoRedefine": { _attr: { "w:val": false } } },
                ],
            });
        });
    });

    it("should write aliases and autoRedefine for styles configured through Document", () => {
        const doc = new Document({
            styles: {
                default: { heading1: { aliases: ["h1", "Chapter"], autoRedefine: true, run: {} } },
                paragraphStyles: [{ id: "Body", name: "Body Text", aliases: ["bt"], autoRedefine: false }],
                characterStyles: [{ id: "Term", name: "Term", aliases: ["tm"], autoRedefine: false }],
                tableStyles: [{ id: "Data", name: "Data Table", aliases: ["dt"], autoRedefine: false }],
            },
            sections: [],
        });

        const styles: readonly IXmlableObject[] = new Formatter().format(doc.Styles)["w:styles"];
        expect(
            styles.filter((child) =>
                [child["w:style"]].flat().some((part) => ["Heading1", "Body", "Term", "Data"].includes(part?._attr?.["w:styleId"])),
            ),
        ).to.deep.equal([
            {
                "w:style": [
                    { _attr: { "w:type": "paragraph", "w:styleId": "Heading1" } },
                    { "w:name": { _attr: { "w:val": "heading 1" } } },
                    { "w:aliases": { _attr: { "w:val": "h1,Chapter" } } },
                    { "w:basedOn": { _attr: { "w:val": "Normal" } } },
                    { "w:next": { _attr: { "w:val": "Normal" } } },
                    { "w:autoRedefine": EMPTY_OBJECT },
                    { "w:qFormat": EMPTY_OBJECT },
                ],
            },
            {
                "w:style": [
                    { _attr: { "w:type": "paragraph", "w:styleId": "Body" } },
                    { "w:name": { _attr: { "w:val": "Body Text" } } },
                    { "w:aliases": { _attr: { "w:val": "bt" } } },
                    { "w:autoRedefine": { _attr: { "w:val": false } } },
                ],
            },
            {
                "w:style": [
                    { _attr: { "w:type": "character", "w:styleId": "Term" } },
                    { "w:name": { _attr: { "w:val": "Term" } } },
                    { "w:aliases": { _attr: { "w:val": "tm" } } },
                    { "w:autoRedefine": { _attr: { "w:val": false } } },
                    { "w:uiPriority": { _attr: { "w:val": 99 } } },
                    { "w:unhideWhenUsed": EMPTY_OBJECT },
                ],
            },
            {
                "w:style": [
                    { _attr: { "w:type": "table", "w:styleId": "Data" } },
                    { "w:name": { _attr: { "w:val": "Data Table" } } },
                    { "w:aliases": { _attr: { "w:val": "dt" } } },
                    { "w:autoRedefine": { _attr: { "w:val": false } } },
                ],
            },
        ]);
    });
});
