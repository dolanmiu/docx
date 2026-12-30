/**
 * Helpers for tests that read or edit an existing Word document, given as the XML of its body.
 *
 * @module
 * @internal
 */
/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { textOf, unzip, zip } from "./zip";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const OFFICE_RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

/** A Word document with the XML given in its body, and in its styles */
export const wordDocument = (body: string, styles = ""): Uint8Array =>
    zip({
        "[Content_Types].xml": `<Types xmlns="${PACKAGE}/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`,
        "_rels/.rels": `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/officeDocument" Target="word/document.xml"/></Relationships>`,
        "word/document.xml": `<w:document xmlns:w="${W}"><w:body>${body}</w:body></w:document>`,
        "word/_rels/document.xml.rels": `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/styles" Target="styles.xml"/></Relationships>`,
        "word/styles.xml": `<w:styles xmlns:w="${W}">${styles}</w:styles>`,
    });

/** The XML in the body of a Word document */
export const bodyOf = (data: Uint8Array): string => /<w:body>(.*)<\/w:body>/s.exec(textOf(unzip(data), "word/document.xml")!)![1];

/** An element, written as docx writes one, with one tag if it has nothing in it */
const element = (name: string, content: string): string => (content === "" ? `<${name}/>` : `<${name}>${content}</${name}>`);

const optional = (name: string, content: string): string => (content === "" ? "" : element(name, content));

/** A run of text */
export const run = (text: string, properties = ""): string =>
    element("w:r", `${optional("w:rPr", properties)}<w:t xml:space="preserve">${text}</w:t>`);

/** A paragraph of text, or of the XML given */
export const paragraph = (content: string, properties = ""): string =>
    element("w:p", optional("w:pPr", properties) + (content === "" || content.startsWith("<") ? content : run(content)));

/** A cell of a table */
export const cell = (content: string, properties = ""): string => element("w:tc", optional("w:tcPr", properties) + content);

/** A row of a table */
export const row = (...cells: readonly string[]): string => element("w:tr", cells.join(""));

/** A table */
export const table = (...rows: readonly string[]): string => element("w:tbl", `<w:tblPr/><w:tblGrid/>${rows.join("")}`);

/** A content control */
export const control = (content: string, properties = ""): string =>
    element("w:sdt", element("w:sdtPr", properties) + element("w:sdtContent", content));

/** The start, separator or end of a field */
export const fieldMark = (type: "begin" | "separate" | "end"): string => `<w:r><w:fldChar w:fldCharType="${type}"/></w:r>`;

/** A field, with its instruction and its result */
export const field = (instruction: string, result: string): string =>
    `${fieldMark("begin")}${instruction.startsWith("<") ? instruction : `<w:r><w:instrText>${instruction}</w:instrText></w:r>`}${fieldMark("separate")}${result}${fieldMark("end")}`;

/** A run of text with a phonetic guide over it */
export const ruby = (text: string, guide: string, properties = ""): string =>
    element(
        "w:r",
        `${optional("w:rPr", properties)}<w:ruby><w:rubyPr/>${element("w:rt", run(guide))}${element("w:rubyBase", run(text, properties))}</w:ruby>`,
    );

/** A run with an emoji, as Word can write one: by its code, with the emoji as text for older versions */
export const emoji = (character: string): string =>
    element(
        "w:r",
        `<mc:AlternateContent><mc:Choice Requires="w16se"><w16se:symEx w16se:font="Segoe UI Emoji" w16se:char="${character
            .codePointAt(0)!
            .toString(16)
            .toUpperCase()}"/></mc:Choice><mc:Fallback><w:t>${character}</w:t></mc:Fallback></mc:AlternateContent>`,
    );
