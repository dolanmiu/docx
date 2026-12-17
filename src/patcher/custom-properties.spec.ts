/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { Packer } from "@export/packer/packer";
import type { ICustomPropertyOptions } from "@file/custom-properties";
import { File } from "@file/file";
import { Paragraph } from "@file/paragraph";
import { textOf, unzip, zip } from "tests/zip";

import { patchDocument } from "./from-docx";

const CONTENT_TYPES = `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>`;
const DOCUMENT = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>`;
const CUSTOM_PROPERTIES_RELATIONSHIP_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties";
const CUSTOM_PROPERTIES_NAMESPACE = "http://schemas.openxmlformats.org/officeDocument/2006/custom-properties";
const VARIANT_TYPES_NAMESPACE = "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes";
const FORMAT_ID = "{D5CDD505-2E9C-101B-9397-08002B2CF9AE}";

const patch = async (data: Uint8Array, customProperties?: readonly ICustomPropertyOptions[]): Promise<ReadonlyMap<string, Uint8Array>> =>
    unzip(await patchDocument({ outputType: "nodebuffer", data, patches: {}, customProperties }));

// A template whose package relationships name its custom properties part, docProps/custom.xml
const templateWithCustomProperties = (custom: string): Uint8Array =>
    zip({
        "[Content_Types].xml": CONTENT_TYPES,
        "word/document.xml": DOCUMENT,
        "_rels/.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${CUSTOM_PROPERTIES_RELATIONSHIP_TYPE}" Target="docProps/custom.xml"/></Relationships>`,
        "docProps/custom.xml": custom,
    });

// Text in UTF-16, little-endian, with its byte order mark
const utf16LittleEndian = (text: string): Uint8Array => {
    const bytes = new Uint8Array(2 + text.length * 2);
    const view = new DataView(bytes.buffer);
    view.setUint16(0, 0xfeff, true);
    for (let i = 0; i < text.length; i++) {
        view.setUint16(2 + i * 2, text.charCodeAt(i), true);
    }
    return bytes;
};

const property = (pid: number, name: string, value: string): string =>
    `<property fmtid="${FORMAT_ID}" pid="${pid}" name="${name}"><vt:lpwstr>${value}</vt:lpwstr></property>`;

const customPropertiesOf = (files: ReadonlyMap<string, Uint8Array>): string => textOf(files, "docProps/custom.xml") ?? "";

describe("patchDocument's customProperties", () => {
    it("should add custom properties to a template without them, as a Document writes them, with their relationship and content type", async () => {
        const customProperties = [
            { name: "Client", value: "Acme Corporation" },
            { name: "Invoice Number", value: "INV-2024-001" },
        ];
        const template = zip({
            "[Content_Types].xml": CONTENT_TYPES,
            "word/document.xml": DOCUMENT,
            "_rels/.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
        });
        const output = await patch(template, customProperties);
        const document = unzip(await Packer.toBuffer(new File({ customProperties, sections: [] })));

        expect(customPropertiesOf(output)).to.equal(customPropertiesOf(document));
        expect(customPropertiesOf(output)).to.contain(property(2, "Client", "Acme Corporation"));
        expect(customPropertiesOf(output)).to.contain(property(3, "Invoice Number", "INV-2024-001"));
        expect(textOf(output, "_rels/.rels")).to.contain(
            `<Relationship Id="rId2" Type="${CUSTOM_PROPERTIES_RELATIONSHIP_TYPE}" Target="docProps/custom.xml"/>`,
        );
        expect(textOf(output, "[Content_Types].xml")).to.contain(
            `<Override ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml" PartName="/docProps/custom.xml"/>`,
        );
    });

    it("should replace the template's custom properties with the given ones of the same name, in their place with their ids, and keep the others", async () => {
        const template = await Packer.toBuffer(
            new File({
                customProperties: [
                    { name: "Department", value: "Sales" },
                    { name: "Client", value: "Old client" },
                    { name: "Status", value: "Draft" },
                ],
                sections: [{ children: [new Paragraph("Hello")] }],
            }),
        );
        const custom = customPropertiesOf(
            await patch(template, [
                { name: "Client", value: "Acme" },
                { name: "Project", value: "Alpha" },
            ]),
        );

        expect(custom).to.contain(
            property(2, "Department", "Sales") +
                property(3, "Client", "Acme") +
                property(4, "Status", "Draft") +
                property(5, "Project", "Alpha"),
        );
        expect(custom).not.to.contain("Old client");
    });

    it("should replace a custom property whose name differs only in case, as Word compares their names without regard to case", async () => {
        const output = await patch(
            templateWithCustomProperties(
                `<Properties xmlns="${CUSTOM_PROPERTIES_NAMESPACE}" xmlns:vt="${VARIANT_TYPES_NAMESPACE}">${property(2, "Department", "Sales")}</Properties>`,
            ),
            [{ name: "department", value: "Engineering" }],
        );

        expect(customPropertiesOf(output)).to.contain(
            `<Properties xmlns="${CUSTOM_PROPERTIES_NAMESPACE}" xmlns:vt="${VARIANT_TYPES_NAMESPACE}">${property(2, "department", "Engineering")}</Properties>`,
        );
    });

    it("should give each new custom property an id after the template's highest, as an xsd:int may be written", async () => {
        const output = await patch(
            templateWithCustomProperties(
                `<Properties xmlns="${CUSTOM_PROPERTIES_NAMESPACE}" xmlns:vt="${VARIANT_TYPES_NAMESPACE}">\n  ${property(7, "Client", "Acme")}\n  <property fmtid="${FORMAT_ID}" pid=" +9 " name="Status"><vt:lpwstr>Draft</vt:lpwstr></property>\n</Properties>`,
            ),
            [
                { name: "Project", value: "Alpha" },
                { name: "Owner", value: "Ada" },
            ],
        );

        expect(customPropertiesOf(output)).to.contain(property(10, "Project", "Alpha") + property(11, "Owner", "Ada"));
    });

    it("should give a replaced custom property a new id if its own isn't one a custom property can have", async () => {
        const output = await patch(
            templateWithCustomProperties(
                `<Properties xmlns="${CUSTOM_PROPERTIES_NAMESPACE}" xmlns:vt="${VARIANT_TYPES_NAMESPACE}">${property(1, "Client", "Old client")}<property fmtid="${FORMAT_ID}" name="Status"><vt:lpwstr>Draft</vt:lpwstr></property>${property(2, "Owner", "Ada")}<property fmtid="${FORMAT_ID}" pid="2.5" name="Stage"><vt:lpwstr>Review</vt:lpwstr></property><property fmtid="${FORMAT_ID}" pid="0x2" name="Team"><vt:lpwstr>Blue</vt:lpwstr></property></Properties>`,
            ),
            [
                { name: "Client", value: "Acme" },
                { name: "Status", value: "Final" },
                { name: "Stage", value: "Done" },
                { name: "Team", value: "Red" },
            ],
        );

        expect(customPropertiesOf(output)).to.contain(
            property(3, "Client", "Acme") +
                property(4, "Status", "Final") +
                property(2, "Owner", "Ada") +
                property(5, "Stage", "Done") +
                property(6, "Team", "Red"),
        );
    });

    it("should replace a custom property of another type, such as a number, with text", async () => {
        const output = await patch(
            templateWithCustomProperties(
                `<Properties xmlns="${CUSTOM_PROPERTIES_NAMESPACE}" xmlns:vt="${VARIANT_TYPES_NAMESPACE}"><property fmtid="${FORMAT_ID}" pid="2" name="Version" linkTarget="version"><vt:i4>2</vt:i4></property></Properties>`,
            ),
            [{ name: "Version", value: "2.5" }],
        );

        expect(customPropertiesOf(output)).to.contain(property(2, "Version", "2.5"));
        expect(customPropertiesOf(output)).not.to.contain("vt:i4");
    });

    it("should use the prefixes the template gives the namespaces", async () => {
        const output = await patch(
            templateWithCustomProperties(
                `<op:Properties xmlns:op="${CUSTOM_PROPERTIES_NAMESPACE}" xmlns:variant="${VARIANT_TYPES_NAMESPACE}"><op:property fmtid="${FORMAT_ID}" pid="2" name="Client"><variant:lpwstr>Old client</variant:lpwstr></op:property></op:Properties>`,
            ),
            [
                { name: "Client", value: "Acme" },
                { name: "Project", value: "Alpha" },
            ],
        );

        expect(customPropertiesOf(output)).to.contain(
            `<op:property fmtid="${FORMAT_ID}" pid="2" name="Client"><variant:lpwstr>Acme</variant:lpwstr></op:property>` +
                `<op:property fmtid="${FORMAT_ID}" pid="3" name="Project"><variant:lpwstr>Alpha</variant:lpwstr></op:property>`,
        );
    });

    it("should declare the variant types' namespace if the template's custom properties don't", async () => {
        const output = await patch(templateWithCustomProperties(`<Properties xmlns="${CUSTOM_PROPERTIES_NAMESPACE}"/>`), [
            { name: "Client", value: "Acme" },
        ]);

        expect(customPropertiesOf(output)).to.contain(
            `<Properties xmlns="${CUSTOM_PROPERTIES_NAMESPACE}" xmlns:vt="${VARIANT_TYPES_NAMESPACE}">${property(2, "Client", "Acme")}</Properties>`,
        );
    });

    it("should declare the variant types' namespace with another prefix if the template gives its usual one to another namespace", async () => {
        const output = await patch(templateWithCustomProperties(`<vt:Properties xmlns:vt="${CUSTOM_PROPERTIES_NAMESPACE}"/>`), [
            { name: "Client", value: "Acme" },
        ]);

        expect(customPropertiesOf(output)).to.contain(
            `<vt:Properties xmlns:vt="${CUSTOM_PROPERTIES_NAMESPACE}" xmlns:vt1="${VARIANT_TYPES_NAMESPACE}">` +
                `<vt:property fmtid="${FORMAT_ID}" pid="2" name="Client"><vt1:lpwstr>Acme</vt1:lpwstr></vt:property></vt:Properties>`,
        );
    });

    it("should add the relationship to the custom properties to package relationships in UTF-16, and write them in UTF-8", async () => {
        const relationships = `<?xml version="1.0" encoding="UTF-16" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
        const template = zip({
            "[Content_Types].xml": CONTENT_TYPES,
            "word/document.xml": DOCUMENT,
            "_rels/.rels": utf16LittleEndian(relationships),
        });
        const output = await patch(template, [{ name: "Client", value: "Acme" }]);

        expect(textOf(output, "_rels/.rels")).to.equal(
            `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${CUSTOM_PROPERTIES_RELATIONSHIP_TYPE}" Target="docProps/custom.xml"/></Relationships>`,
        );
        expect(customPropertiesOf(output)).to.contain(property(2, "Client", "Acme"));
    });

    it("should add the content type of the custom properties to content types in UTF-16, and write them in UTF-8", async () => {
        const template = zip({
            "[Content_Types].xml": utf16LittleEndian(`<?xml version="1.0" encoding="UTF-16" standalone="yes"?>${CONTENT_TYPES}`),
            "word/document.xml": DOCUMENT,
        });
        const output = await patch(template, [{ name: "Client", value: "Acme" }]);

        expect(textOf(output, "[Content_Types].xml")).to.equal(
            `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml" PartName="/docProps/custom.xml"/></Types>`,
        );
    });

    it("should escape the names and values", async () => {
        const template = await Packer.toBuffer(new File({ sections: [{ children: [] }] }));
        const custom = customPropertiesOf(await patch(template, [{ name: "R&D", value: "<draft>" }]));

        expect(custom).to.contain(property(2, "R&amp;D", "&lt;draft&gt;"));
    });

    it("should throw if the template's custom properties part has no custom properties", async () => {
        await expect(patch(templateWithCustomProperties(""), [{ name: "Client", value: "Acme" }])).rejects.toThrow(
            "Could not find the custom properties in docProps/custom.xml",
        );
    });

    it("should leave the template as it is without custom properties to set", async () => {
        const template = zip({ "[Content_Types].xml": CONTENT_TYPES, "word/document.xml": DOCUMENT });

        for (const output of [await patch(template), await patch(template, [])]) {
            expect(output.has("docProps/custom.xml")).to.equal(false);
            expect(output.has("_rels/.rels")).to.equal(false);
        }
    });
});
