import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Document, Packer, Paragraph } from "docx";
import { textOf, unzip } from "tests/zip";

import { CustomProperties } from "./custom-properties";

// The id, name and value of each property the properties are written with, in order
const writtenProperties = (
    properties: CustomProperties,
): readonly { readonly pid: string; readonly name: string; readonly value: string }[] =>
    (new Formatter().format(properties).Properties as readonly Record<string, unknown>[]).slice(1).map((element) => {
        const [attributes, value] = element.property as readonly Record<string, unknown>[];
        const { pid, name } = attributes._attr as { readonly pid: string; readonly name: string };
        return { pid, name, value: (value["vt:lpwstr"] as readonly string[])[0] };
    });

describe("CustomProperties", () => {
    describe("#constructor()", () => {
        it("sets the appropriate attributes on the top-level", () => {
            const properties = new CustomProperties([]);
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                Properties: {
                    _attr: {
                        xmlns: "http://schemas.openxmlformats.org/officeDocument/2006/custom-properties",
                        "xmlns:vt": "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes",
                    },
                },
            });
        });

        it("should create custom properties with all the attributes given", () => {
            const properties = new CustomProperties([
                { name: "Address", value: "123" },
                { name: "Author", value: "456" },
            ]);
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                Properties: [
                    {
                        _attr: {
                            xmlns: "http://schemas.openxmlformats.org/officeDocument/2006/custom-properties",
                            "xmlns:vt": "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes",
                        },
                    },
                    {
                        property: [
                            {
                                _attr: {
                                    fmtid: "{D5CDD505-2E9C-101B-9397-08002B2CF9AE}",
                                    pid: "2",
                                    name: "Address",
                                },
                            },
                            {
                                "vt:lpwstr": ["123"],
                            },
                        ],
                    },
                    {
                        property: [
                            {
                                _attr: {
                                    fmtid: "{D5CDD505-2E9C-101B-9397-08002B2CF9AE}",
                                    pid: "3",
                                    name: "Author",
                                },
                            },
                            {
                                "vt:lpwstr": ["456"],
                            },
                        ],
                    },
                ],
            });
        });

        it("should write each property once when written again", () => {
            const properties = new CustomProperties([{ name: "Address", value: "123" }]);

            const first = new Formatter().format(properties);
            const second = new Formatter().format(properties);

            expect(second).to.deep.equal(first);
            expect(second.Properties).to.have.length(2);
        });

        it("should keep the last of the properties whose names differ only in case, in the first one's place, with its id", () => {
            // Word compares the names without regard to case, and can't open a document with two properties of one name
            const properties = new CustomProperties([
                { name: "Department", value: "Sales" },
                { name: "Project", value: "Alpha" },
                { name: "department", value: "Marketing" },
                { name: "DEPARTMENT", value: "Support" },
                { name: "Version", value: "2" },
            ]);

            expect(writtenProperties(properties)).to.deep.equal([
                { pid: "2", name: "DEPARTMENT", value: "Support" },
                { pid: "3", name: "Project", value: "Alpha" },
                { pid: "4", name: "Version", value: "2" },
            ]);
        });
    });

    describe("when packed", () => {
        it("should write one property for names that differ only in case, so Word can open the document", async () => {
            const doc = new Document({
                customProperties: [
                    { name: "Department", value: "Sales" },
                    { name: "department", value: "Marketing" },
                ],
                sections: [{ children: [new Paragraph("Hello")] }],
            });
            const custom = textOf(unzip(await Packer.toBuffer(doc)), "docProps/custom.xml")!;

            expect(custom.match(/<property [^>]*>/g)).toEqual([
                '<property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="department">',
            ]);
            expect(custom).toContain("<vt:lpwstr>Marketing</vt:lpwstr>");
        });
    });

    describe("#addCustomProperty()", () => {
        it("should add a property after the others, with the next id", () => {
            const properties = new CustomProperties([{ name: "Department", value: "Sales" }]);
            properties.addCustomProperty({ name: "Project", value: "Alpha" });

            expect(writtenProperties(properties)).to.deep.equal([
                { pid: "2", name: "Department", value: "Sales" },
                { pid: "3", name: "Project", value: "Alpha" },
            ]);
        });

        it("should replace a property of the same name, compared without regard to case", () => {
            const properties = new CustomProperties([
                { name: "Department", value: "Sales" },
                { name: "Project", value: "Alpha" },
            ]);
            properties.addCustomProperty({ name: "department", value: "Marketing" });
            properties.addCustomProperty({ name: "Project", value: "Beta" });

            expect(writtenProperties(properties)).to.deep.equal([
                { pid: "2", name: "department", value: "Marketing" },
                { pid: "3", name: "Project", value: "Beta" },
            ]);
        });
    });
});
