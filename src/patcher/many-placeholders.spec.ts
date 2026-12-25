/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { afterEach, describe, expect, it, vi } from "vitest";

import { Paragraph, TextRun } from "@file/paragraph";
import { WpsShapeRun } from "@file/paragraph/run/wps-shape-run";
import { Table, TableCell, TableRow } from "@file/table";

import { textOf, unzip, zip } from "../tests/zip";
import { type IPatch, type PatchDocumentOptions, PatchType, patchDocument } from "./from-docx";
import { renderParagraphNode } from "./run-renderer";
import { traverse } from "./traverser";
import { toJson } from "./util";

// Counts the paragraphs that are rendered, which is most of the work of finding placeholders
vi.mock("./run-renderer", { spy: true });

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

const paragraph = (value: string): string => `<w:p><w:r><w:t>${value}</w:t></w:r></w:p>`;
const table = (...cells: readonly string[]): string =>
    `<w:tbl><w:tblPr/><w:tblGrid/><w:tr>${cells.map((cell) => `<w:tc>${cell}</w:tc>`).join("")}</w:tr></w:tbl>`;

const inline = (...children: readonly (TextRun | WpsShapeRun)[]): IPatch => ({ type: PatchType.PARAGRAPH, children });
const text = (value: string): IPatch => inline(new TextRun(value));

const templateWith = (body: string): Uint8Array =>
    zip({
        "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>`,
        "word/document.xml": `<w:document xmlns:w="${W}"><w:body>${body}</w:body></w:document>`,
    });

const patchBody = async (body: string, patches: PatchDocumentOptions["patches"]): Promise<string> =>
    textOf(unzip(await patchDocument({ outputType: "uint8array", data: templateWith(body), patches })), "word/document.xml")!;

// The text of the paragraphs that have any, the shallowest first
const textsOf = (xml: string): readonly string[] =>
    traverse(toJson(xml))
        .map((p) => p.text)
        .filter((t) => t !== "");

describe("patchDocument with many placeholders or comments", () => {
    afterEach(() => {
        vi.mocked(renderParagraphNode).mockClear();
    });

    it("should render a paragraph without a placeholder once, however many placeholders are patched", async () => {
        const keys = Array.from({ length: 20 }, (_, i) => `key${i}`);
        const placeholders = keys.map((key) => paragraph(`{{${key}}}`)).join("");
        const rendersWith = async (otherParagraphs: number): Promise<number> => {
            vi.mocked(renderParagraphNode).mockClear();
            await patchBody(
                placeholders + paragraph("Other").repeat(otherParagraphs),
                Object.fromEntries([...keys, "notInTheDocument"].map((key) => [key, text(key)])),
            );
            return vi.mocked(renderParagraphNode).mock.calls.length;
        };

        expect((await rendersWith(100)) - (await rendersWith(0))).to.equal(100);
    });

    it("should render a paragraph without the text of a comment once, however many comments there are", async () => {
        const texts = Array.from({ length: 20 }, (_, i) => `text ${i};`);
        const rendersWith = async (otherParagraphs: number): Promise<number> => {
            vi.mocked(renderParagraphNode).mockClear();
            const patched = await patchDocument({
                outputType: "uint8array",
                data: templateWith(texts.map(paragraph).join("") + paragraph("Other").repeat(otherParagraphs)),
                patches: {},
                comments: texts.map((value) => ({ text: value, children: [new Paragraph(`About ${value}`)] })),
            });
            const { length } = vi.mocked(renderParagraphNode).mock.calls;
            const parts = unzip(patched);
            const xml = textOf(parts, "word/document.xml")!;
            const comments = textOf(parts, "word/comments.xml")!;
            for (const [id, value] of texts.entries()) {
                expect(xml).to.contain(
                    `<w:commentRangeStart w:id="${id}"/><w:r><w:t xml:space="preserve">${value}</w:t></w:r><w:commentRangeEnd w:id="${id}"/><w:r><w:commentReference w:id="${id}"/></w:r>`,
                );
                expect(comments).to.match(
                    new RegExp(`<w:comment w:id="${id}"[^>]*><w:p><w:r><w:t [^>]*>About ${value}</w:t></w:r></w:p></w:comment>`),
                );
            }
            return length;
        };

        expect((await rendersWith(100)) - (await rendersWith(0))).to.equal(100);
    });

    it("should patch the placeholders of later patches in what earlier patches insert", async () => {
        const xml = await patchBody(table(paragraph("{{first}}"), paragraph("{{second}}")) + paragraph("{{third}}"), {
            first: text("1 {{last}}"),
            second: {
                type: PatchType.DOCUMENT,
                children: [
                    new Paragraph("2 {{last}}"),
                    new Table({
                        rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("in a table {{last}}")] })] })],
                    }),
                ],
            },
            third: inline(
                new WpsShapeRun({
                    type: "wps",
                    children: [new Paragraph("in a text box {{last}}")],
                    transformation: { width: 10, height: 10 },
                }),
            ),
            last: text("done"),
        });

        expect([...textsOf(xml)].sort()).to.deep.equal(["1 done", "2 done", "in a table done", "in a text box done"]);
    });

    it("should patch a row's later fields in the rows of a table in it that an earlier field repeats", async () => {
        const xml = await patchBody(table(paragraph("{{items.name}}"), `${table(paragraph("{{items.parts.name}}"))}<w:p/>`), {
            items: {
                type: PatchType.TABLE_ROWS,
                rows: [
                    {
                        name: text("Bicycle"),
                        parts: { type: PatchType.TABLE_ROWS, rows: [{ name: text("Wheel {{items.size}}") }] },
                        size: text("26"),
                    },
                ],
            },
        });

        expect(textsOf(xml)).to.deep.equal(["Bicycle", "Wheel 26"]);
    });
});
