import { describe, expect, it } from "vitest";

import {
    Document,
    ExternalHyperlink,
    FootnoteReferenceRun,
    ImageRun,
    LevelFormat,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
} from "docx";
import { bodyOf, cell, control, emoji, field, fieldMark, paragraph, row, ruby, run, table, wordDocument } from "tests/word-document";
import { textOf, unzip } from "tests/zip";

import { EmbeddedFileRun } from "../embedded-files/embedded-file-run";
import { type DocumentEdit, editDocument } from "./edit-document";
import { readDocument } from "./read-document";

const edit = (body: string, ...edits: readonly DocumentEdit[]): Promise<Uint8Array> =>
    editDocument({ outputType: "uint8array", data: wordDocument(body), edits });

const edited = async (body: string, ...edits: readonly DocumentEdit[]): Promise<string> => bodyOf(await edit(body, ...edits));

const BOLD = "<w:b/>";
const SECTION = `<w:sectPr><w:pgSz w:w="100" w:h="200"/></w:sectPr>`;

const replace = (find: string | undefined, replacement: string, at: string | undefined = "p1"): DocumentEdit => ({
    type: "replaceText",
    at,
    find,
    replacement,
});
const comment = (find: string | undefined, at: string | undefined = "p1"): DocumentEdit => ({
    type: "comment",
    at,
    find,
    author: "Legal",
    children: [new Paragraph("Why?")],
});
const remove = (at: string): DocumentEdit => ({ type: "remove", at });
const insert = (type: "insertBefore" | "insertAfter", at: string, ...texts: readonly string[]): DocumentEdit => ({
    type,
    at,
    children: texts.map((text) => new Paragraph(text)),
});
const inserted = paragraph;

const START = `<w:commentRangeStart w:id="0"/>`;
const END = `<w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r>`;

describe("editDocument", () => {
    describe("replaceText", () => {
        it("should replace text within a run, and keep the run's formatting", async () => {
            expect(await edited(paragraph(run("Due in 30 days.", BOLD)), replace("30 days", "one month"))).toBe(
                paragraph(run("Due in ", BOLD) + run("one month", BOLD) + run(".", BOLD)),
            );
        });

        it("should replace text across runs with text formatted as the run it starts in", async () => {
            expect(await edited(paragraph(run("Due in 3") + run("0 da", BOLD) + run("ys.")), replace("30 days", "a month"))).toBe(
                paragraph(run("Due in ") + run("a month") + run(".")),
            );
        });

        it("should only change the words that differ, so the others keep their formatting", async () => {
            const body = paragraph(run("The ") + run("Supplier", BOLD) + run(" shall pay."));

            expect(await edited(body, replace("The Supplier shall pay", "The Supplier must pay"))).toBe(
                paragraph(run("The ") + run("Supplier", BOLD) + run(" ") + run("must") + run(" pay.")),
            );
        });

        it("should add words after the words before them, or before those after them", async () => {
            const body = paragraph(run("30 ") + run("days", BOLD));

            expect(await edited(body, replace("30 days", "30 calendar days"))).toBe(
                paragraph(run("30 ") + run("calendar ") + run("days", BOLD)),
            );
            expect(await edited(body, replace("days", "calendar days"))).toBe(
                paragraph(run("30 ") + run("calendar ", BOLD) + run("days", BOLD)),
            );
        });

        it("should change nothing when the replacement is the text", async () => {
            const body = paragraph(run("30 days"));

            expect(await edited(body, replace("30 days", "30 days"))).toBe(body);
        });

        it("should replace each place a paragraph has the text, without finding it in what replaces it", async () => {
            expect(await edited(paragraph("a, a and a"), replace("a", "aa"))).toBe(
                paragraph(run("aa") + run(", ") + run("aa") + run(" ") + run("aa") + run("nd ") + run("aa")),
            );
        });

        it("should replace text all through the body without an address, and in a table, row or cell with its address", async () => {
            const body = paragraph("Fee") + table(row(cell(paragraph("Fee")), cell(paragraph("Fee"))), row(cell(paragraph("Fee"))));
            const textsWith = async (at: string | undefined): Promise<readonly string[]> =>
                (await edited(body, { type: "replaceText", at, find: "Fee", replacement: "X" })).match(/Fee|X/g)!;

            expect(await textsWith(undefined)).toEqual(["X", "X", "X", "X"]);
            expect(await textsWith("t1")).toEqual(["Fee", "X", "X", "X"]);
            expect(await textsWith("t1.r1")).toEqual(["Fee", "X", "X", "Fee"]);
            expect(await textsWith("t1.r1.c2")).toEqual(["Fee", "Fee", "X", "Fee"]);
        });

        it("should not take t1.r10 to be in t1.r1", async () => {
            const body = table(...Array.from({ length: 10 }, () => row(cell(paragraph("Fee")))));

            expect((await edited(body, replace("Fee", "X", "t1.r1"))).match(/Fee|X/g)).toEqual([
                "X",
                ...Array.from({ length: 9 }, () => "Fee"),
            ]);
        });

        it("should make edits in order, so an edit finds the text the ones before it put in the paragraph", async () => {
            expect(await edited(paragraph("one"), replace("one", "two"), replace("two", "three"))).toBe(paragraph("three"));
        });

        it("should find the text that edits of any kind before it left in each paragraph, without an address", async () => {
            const everywhere = (find: string, replacement: string): DocumentEdit => ({ type: "replaceText", find, replacement });
            const body = paragraph("one") + paragraph("one two") + table(row(cell(paragraph("two"))));

            expect(
                await edited(
                    body,
                    everywhere("one", "three"),
                    replace(undefined, "one", "t1.r1.c1.p1"),
                    everywhere("three", "four"),
                    everywhere("one", "five"),
                ),
            ).toBe(paragraph("four") + paragraph(run("four") + run(" two")) + table(row(cell(paragraph("five")))));
            await expect(edit(body, everywhere("one", "three"), everywhere("one", "four"))).rejects.toThrow(
                'no paragraph has the text "one"',
            );
            const commented = await edited(body, comment("one", undefined), everywhere("one", "three"));
            expect(commented.split("three")).toHaveLength(3);
        });

        it("should find and write tabs and line breaks", async () => {
            const body = paragraph(`<w:r><w:t>1.</w:t><w:tab/><w:t>Fees</w:t></w:r>`);

            expect(await edited(body, replace("1.\tFees", "2.\tCosts\nand\r\nfees"))).toBe(
                paragraph(
                    `<w:r><w:t xml:space="preserve">2.</w:t><w:tab/><w:t xml:space="preserve">Costs</w:t><w:br/><w:t xml:space="preserve">and</w:t><w:br/><w:t xml:space="preserve">fees</w:t></w:r>`,
                ),
            );
        });

        it("should write a line break for each kind of line ending, as a TextRun does", async () => {
            for (const lineEnding of ["\n", "\r\n", "\r", "\v"]) {
                const address = `<w:t xml:space="preserve">Address</w:t>`;

                expect(await edited(paragraph("Details"), replace("Details", `Name${lineEnding}Address`))).toBe(
                    paragraph(`<w:r><w:t xml:space="preserve">Name</w:t><w:br/>${address}</w:r>`),
                );
                expect(await edited(paragraph("Name"), replace("Name", `Name${lineEnding}Address`))).toBe(
                    paragraph(`${run("Name")}<w:r><w:br/>${address}</w:r>`),
                );
            }
        });

        it("should remove text replaced with nothing, and the runs and links that leaves empty", async () => {
            const link = `<w:hyperlink w:anchor="a">${run("terms")}</w:hyperlink>`;

            expect(await edited(paragraph(run("See the ") + link + run(".")), replace(" the terms", ""))).toBe(
                paragraph(run("See") + run(".")),
            );
            expect(await edited(paragraph("Gone"), replace("Gone", ""))).toBe("<w:p/>");
        });

        it("should keep what isn't text among the text it replaces, such as a picture, a note and a bookmark", async () => {
            const picture = `<w:r><w:drawing/></w:r>`;
            const note = `<w:r><w:footnoteReference w:id="1"/></w:r>`;
            const bookmark = `<w:bookmarkStart w:id="1" w:name="b"/>`;

            expect(await edited(paragraph(run("on") + picture + bookmark + note + run("e")), replace("one", "two"))).toBe(
                paragraph(run("two") + picture + bookmark + note),
            );
        });

        it("should remove a field that is all in the text it replaces, and only change the result of one that isn't", async () => {
            const page = field("PAGE", run("4"));

            expect(await edited(paragraph(run("Page ") + page + run(" here")), replace("Page 4 here", "There"))).toBe(paragraph("There"));
            expect(await edited(paragraph(run("Page ") + page), replace("4", "5"))).toBe(paragraph(run("Page ") + field("PAGE", run("5"))));
            // The end of a field that starts in another paragraph
            expect(await edited(paragraph(run("a") + fieldMark("end") + run("b")), replace("ab", "c"))).toBe(
                paragraph(run("c") + fieldMark("end")),
            );
        });

        it("should replace text under a phonetic guide with its guide, and keep the guides of the text around it", async () => {
            const station = ruby("駅", "えき");
            const body = paragraph(station + ruby("東京", "とうきょう", BOLD) + run("です"));

            expect(await edited(body, replace("東京", "大阪"))).toBe(paragraph(station + run("大阪", BOLD) + run("です")));
            expect(await edited(body, replace("東京です", ""))).toBe(paragraph(station));
            expect(await edited(body, replace(undefined, "New"))).toBe(paragraph("New"));
        });

        it("should take a phonetic guide off text that only part of is replaced, as it says how to read all of it", async () => {
            const body = paragraph(ruby("東京都", "とうきょうと", BOLD));

            expect(await edited(body, replace("東京", "京都"))).toBe(paragraph(run("京都", BOLD) + run("都", BOLD)));
        });

        const under = (base: string): string =>
            `<w:r><w:ruby><w:rubyPr/><w:rt>${run("とう")}</w:rt><w:rubyBase>${base}</w:rubyBase></w:ruby></w:r>`;

        // Probes from review of the change that added the phonetic guide: a break in the text under a guide, a footnote in
        // it, and runs under it that are formatted differently
        it("should keep the breaks, tabs, footnote references and formatting of the runs under a guide that part of is replaced", async () => {
            const broken = under(`<w:r><w:t>東</w:t><w:br/><w:t>京</w:t></w:r>`);
            const tabbed = under(`<w:r><w:t>東</w:t><w:tab/><w:t>京</w:t></w:r>`);
            const footnote = `<w:r><w:footnoteReference w:id="2"/></w:r>`;
            const formatted = under(run("東京", BOLD) + run("都", "<w:i/>"));

            expect(await edited(paragraph(broken), replace("東", "西"))).toBe(paragraph(`${run("西")}<w:r><w:br/><w:t>京</w:t></w:r>`));
            expect(await edited(paragraph(tabbed), replace("東", "西"))).toBe(paragraph(`${run("西")}<w:r><w:tab/><w:t>京</w:t></w:r>`));
            expect(await edited(paragraph(under(run("東京") + footnote)), replace("東京", "西"))).toBe(paragraph(run("西") + footnote));
            expect(await edited(paragraph(formatted), replace("東京", "西"))).toBe(paragraph(run("西", BOLD) + run("都", "<w:i/>")));
        });

        it("should find only the result of a field under a guide, as it does in other runs", async () => {
            const nested = field(`<w:r><w:instrText>IF </w:instrText></w:r>${field("MERGEFIELD", run("yes"))}`, run("東京"));

            // The text of the field that is in the instruction of another one isn't text, so there is no "yes" to find
            await expect(edit(paragraph(under(nested)), replace("yes", "no"))).rejects.toThrow();
            expect(await edited(paragraph(under(nested)), replace("東京", "西"))).toBe(
                await edited(paragraph(nested), replace("東京", "西")),
            );
        });

        // From review of the change: a run can have text and several guides in it, which are all taken off from one reading
        it("should keep the text around the guides in a run that has several, in order, when text under them is replaced", async () => {
            const several = `<w:r><w:rPr>${BOLD}</w:rPr><w:t>は</w:t><w:ruby><w:rubyPr/><w:rt>${run("とう")}</w:rt><w:rubyBase>${run("東京")}</w:rubyBase></w:ruby><w:t>の</w:t><w:ruby><w:rubyPr/><w:rt>${run("えき")}</w:rt><w:rubyBase>${run("駅")}</w:rubyBase></w:ruby><w:t>前</w:t></w:r>`;

            expect(await edited(paragraph(several), replace("京の駅", "X"))).toBe(
                paragraph(
                    `<w:r><w:rPr>${BOLD}</w:rPr><w:t>は</w:t></w:r>${run("東", BOLD)}${run("X", BOLD)}<w:r><w:rPr>${BOLD}</w:rPr><w:t>前</w:t></w:r>`,
                ),
            );
        });

        // From review of the change: words added inside the text under a guide, whose guide then says how to read less of it
        it("should take a phonetic guide off text that words are added in the middle of", async () => {
            expect(await edited(paragraph(ruby("東京", "とうきょう")), replace("東", "東 X"))).toBe(
                paragraph(run("東") + run(" X") + run("京")),
            );
        });

        // From review of the change: a field that starts under a guide and ends after it, with a field in its instruction
        it("should replace only the text it found when a field starts under a guide and ends after it", async () => {
            const starting = `<w:r><w:ruby><w:rubyPr/><w:rt>${run("とう")}</w:rt><w:rubyBase>${run("東") + fieldMark("begin")}</w:rubyBase></w:ruby></w:r>`;
            const body = paragraph(starting + field("IF", run("yes")) + fieldMark("separate") + run("TAIL") + fieldMark("end"));

            // The result of the field in the instruction isn't text, whether the guide is there or not
            await expect(edit(body, replace("東yes", "西"))).rejects.toThrow();
            expect(await edited(body, replace("東", "西"))).toBe(
                paragraph(
                    run("西") + fieldMark("begin") + field("IF", run("yes")) + fieldMark("separate") + run("TAIL") + fieldMark("end"),
                ),
            );
            // The field in the instruction goes with the text, as it isn't shown, and its result is the field's own
            expect(await edited(body, replace("東TAIL", "西"))).toBe(
                paragraph(run("西") + fieldMark("begin") + fieldMark("separate") + fieldMark("end")),
            );
        });

        it("should find, replace and remove emoji that Word writes by their code, with their text for older versions", async () => {
            const body = paragraph(run("Fine ") + emoji("👍") + emoji("😀"));

            expect(await edited(body, replace("👍", "👌"))).toBe(paragraph(run("Fine ") + run("👌") + emoji("😀")));
            expect(await edited(body, replace("Fine 👍", ""))).toBe(paragraph(emoji("😀")));
            expect(await edited(body, replace(undefined, "New"))).toBe(paragraph("New"));
        });

        it("should replace text in a link and in a tracked insertion where it is", async () => {
            const link = (text: string): string => `<w:hyperlink w:anchor="a">${run(text)}</w:hyperlink>`;
            const insertion = (text: string): string => `<w:ins w:id="1" w:author="A">${run(text)}</w:ins>`;

            expect(await edited(paragraph(link("here")), replace("here", "there"))).toBe(paragraph(link("there")));
            expect(await edited(paragraph(insertion("here")), replace("here", "there"))).toBe(paragraph(insertion("there")));
        });

        describe("without find", () => {
            it("should replace all of a paragraph's text", async () => {
                expect(await edited(paragraph(run("All ", BOLD) + run("of it")), replace(undefined, "New"))).toBe(
                    paragraph(run("New", BOLD)),
                );
            });

            it("should put text in a paragraph without any, formatted as its mark is, which a tracked change can have changed", async () => {
                const mark = `<w:rPr><w:ins w:id="1" w:author="A"/>${BOLD}<w:rPrChange w:id="2" w:author="A"><w:rPr/></w:rPrChange></w:rPr>`;

                expect(await edited(table(row(cell("<w:p/>"))), replace(undefined, "Jane", "t1.r1.c1.p1"))).toBe(
                    table(row(cell(paragraph("Jane")))),
                );
                expect(await edited(paragraph("", mark), replace(undefined, "Jane"))).toBe(paragraph(run("Jane", BOLD), mark));
            });

            it("should throw without the address of a paragraph", async () => {
                const error = "edits[0] (replaceText): without find, at has to be the address of a paragraph, whose text is all replaced";

                await expect(edit(table(row(cell(paragraph("A")))), replace(undefined, "B", "t1"))).rejects.toThrow(error);
                await expect(edit(paragraph("A"), { type: "replaceText", replacement: "B" })).rejects.toThrow(error);
            });
        });

        describe("in content controls", () => {
            const placeholder = `<w:rPr>${BOLD}</w:rPr><w:showingPlcHdr/><w:dataBinding w:xpath="x"/><w15:dataBinding w:xpath="x"/><w:text/>`;

            it("should take the place of a control's placeholder, formatted as the control says", async () => {
                const body = paragraph(run("Name: ") + control(run("Click here", `<w:rStyle w:val="PlaceholderText"/>`), placeholder));

                expect(await edited(body, replace("Click here", "Jane"))).toBe(
                    paragraph(run("Name: ") + control(run("Jane", BOLD), `<w:rPr>${BOLD}</w:rPr><w:text/>`)),
                );
            });

            it("should format each of several places in a control's placeholder as the control says", async () => {
                const body = paragraph(control(run("Name, Name", `<w:rStyle w:val="PlaceholderText"/>`), placeholder));

                expect((await edited(body, replace("Name", "Jane"))).split(run("Jane", BOLD))).toHaveLength(3);
                expect((await edited(body, replace("Name", "Name Jane"))).split(run(" Jane", BOLD))).toHaveLength(3);
            });

            it("should do so in a control around paragraphs, or that the text added is next to", async () => {
                expect(await edited(control(paragraph("Title"), placeholder), replace("Title", "Contract"))).toBe(
                    control(paragraph(run("Contract", BOLD)), `<w:rPr>${BOLD}</w:rPr><w:text/>`),
                );
                expect(await edited(control("<w:p/>", placeholder), replace(undefined, "Contract"))).toBe(
                    control(paragraph(run("Contract", BOLD)), `<w:rPr>${BOLD}</w:rPr><w:text/>`),
                );
                expect(await edited(paragraph(control(run("Jane"), `<w:showingPlcHdr/>`)), replace("Jane", "Jane Doe"))).toBe(
                    paragraph(control(run("Jane") + run(" Doe"))),
                );
            });

            it("should keep a control whose text is cleared, but not one that is only part of the text replaced", async () => {
                const body = paragraph(run("Name: ") + control(run("Jane")));

                expect(await edited(body, replace("Jane", ""))).toBe(paragraph(run("Name: ") + control("<w:r/>")));
                expect(await edited(body, replace("Name: Jane", "None"))).toBe(paragraph("None"));
            });

            it("should leave a control without properties as it is", async () => {
                const bare = (text: string): string => `<w:sdt><w:sdtContent>${run(text)}</w:sdtContent></w:sdt>`;

                expect(await edited(paragraph(bare("Jane")), replace("Jane", "Joe"))).toBe(paragraph(bare("Joe")));
            });
        });

        it("should throw, with the paragraph's text, when it doesn't have the text", async () => {
            await expect(edit(paragraph("It’s due"), replace("It's due", "It was due"))).rejects.toThrow(
                `edits[0] (replaceText): p1 doesn't have the text "It's due". Its text is "It’s due"`,
            );
            await expect(edit(paragraph("a".repeat(300)), replace("b", "c"))).rejects.toThrow(`Its text is "${"a".repeat(200)}…"`);
        });

        it("should throw when a table, or the document, doesn't have the text", async () => {
            const body = table(row(cell(paragraph("A")), cell(paragraph("B"))));

            await expect(edit(body, replace("C", "D", "t1"))).rejects.toThrow(/t1 doesn't have the text "C"$/);
            await expect(edit(body, { type: "replaceText", find: "C", replacement: "D" })).rejects.toThrow(
                /no paragraph has the text "C"$/,
            );
        });

        it("should throw for empty text", async () => {
            await expect(edit(paragraph("A"), replace("", "B"))).rejects.toThrow("find is empty");
        });
    });

    describe("insertBefore and insertAfter", () => {
        it("should insert paragraphs and tables before and after blocks, at the addresses they had when they were read", async () => {
            const body = paragraph("One") + paragraph("Two") + table(row(cell(paragraph("A")))) + SECTION;

            const result = await edited(
                body,
                insert("insertAfter", "p1", "1", "2"),
                insert("insertAfter", "p1", "3"),
                insert("insertBefore", "p2", "4"),
                insert("insertBefore", "p2", "5"),
                insert("insertAfter", "t1", "6"),
            );

            expect(result).toBe(
                paragraph("One") +
                    ["1", "2", "3", "4", "5"].map((text) => inserted(text)).join("") +
                    paragraph("Two") +
                    table(row(cell(paragraph("A")))) +
                    inserted("6") +
                    SECTION,
            );
        });

        it("should insert a table's rows next to its rows", async () => {
            const newRow = new TableRow({ children: [new TableCell({ children: [new Paragraph("New")] })] });

            const data = await edit(table(row(cell(paragraph("A"))), row(cell(paragraph("B")))), {
                type: "insertAfter",
                at: "t1.r1",
                children: [newRow],
            });

            expect(bodyOf(data).match(/<w:tr>|A|New|B/g)).toEqual(["<w:tr>", "A", "<w:tr>", "New", "<w:tr>", "B"]);
        });

        it("should merge the cells of the rows it inserts that go down several rows, as a table does", async () => {
            const newCell = (text: string, rowSpan?: number): TableCell => new TableCell({ rowSpan, children: [new Paragraph(text)] });
            const children = [
                new TableRow({ children: [newCell("Both", 2), newCell("First")] }),
                new TableRow({ children: [newCell("Second")] }),
            ];

            const xml = await edited(table(row(cell(paragraph("A")), cell(paragraph("B")))), {
                type: "insertAfter",
                at: "t1.r1",
                children,
            });

            expect(xml.match(/<w:tr>|<w:tc>|<w:vMerge w:val="\w+"\/>|Both|First|Second/g)).toEqual([
                ...["<w:tr>", "<w:tc>", "<w:tc>"],
                ...["<w:tr>", "<w:tc>", `<w:vMerge w:val="restart"/>`, "Both", "<w:tc>", "First"],
                ...["<w:tr>", "<w:tc>", `<w:vMerge w:val="continue"/>`, "<w:tc>", "Second"],
            ]);
        });

        it("should insert the same rows in several places, with the same cells", async () => {
            const newCell = (text: string, rowSpan?: number): TableCell => new TableCell({ rowSpan, children: [new Paragraph(text)] });
            const children = [new TableRow({ children: [newCell("Both", 2), newCell("1")] }), new TableRow({ children: [newCell("2")] })];
            const body = table(row(cell(paragraph("A")), cell(paragraph("B"))));
            const editsWith = (rows: readonly TableRow[]): readonly DocumentEdit[] =>
                ["t1.r1", "t2.r1"].map((at) => ({ type: "insertAfter", at, children: rows }));

            const xml = await edited(body + body, ...editsWith(children));

            const [first, second] = [`<w:vMerge w:val="restart"/>`, `<w:vMerge w:val="continue"/>`];
            expect(xml.match(/<w:tr>|<w:tc>|<w:vMerge w:val="\w+"\/>/g)).toEqual(
                ["t1", "t2"].flatMap(() => [
                    ...["<w:tr>", "<w:tc>", "<w:tc>"],
                    ...["<w:tr>", "<w:tc>", first, "<w:tc>"],
                    ...["<w:tr>", "<w:tc>", second, "<w:tc>"],
                ]),
            );
            // In another document too
            expect(await edited(body + body, ...editsWith(children))).toBe(xml);
        });

        it("should leave the rows it is given as they are, to be used again however they are", async () => {
            const newCell = (text: string, rowSpan?: number): TableCell => new TableCell({ rowSpan, children: [new Paragraph(text)] });
            const newRowOf = (...cells: readonly TableCell[]): TableRow => new TableRow({ children: [...cells] });
            const [first, one, another] = [newRowOf(newCell("Both", 2), newCell("1")), newRowOf(newCell("2")), newRowOf(newCell("3"))];
            const rowOfTwo = row(cell(paragraph("A")), cell(paragraph("B")));
            const cellsOf = async (...rows: readonly TableRow[]): Promise<readonly number[]> => {
                const xml = await edited(table(rowOfTwo), { type: "insertAfter", at: "t1.r1", children: rows });
                return xml
                    .split("<w:tr>")
                    .slice(2)
                    .map((newRow) => newRow.split("<w:tc>").length - 1);
            };

            // An edit that is refused
            const merged = (merge: string): string => row(cell("<w:p/>", `<w:vMerge w:val="${merge}"/>`), cell(paragraph("C")));
            await expect(
                edit(table(merged("restart"), merged("continue")), { type: "insertAfter", at: "t1.r1", children: [first, one] }),
            ).rejects.toThrow("is merged down past here");
            // Different rows after the same one, and the same rows twice
            expect(await cellsOf(first, one)).toEqual([2, 2]);
            expect(await cellsOf(first, another)).toEqual([2, 2]);
            expect(await cellsOf(first, one, first, one)).toEqual([2, 2, 2, 2]);
            expect(await cellsOf(one)).toEqual([1]);
            expect([first, one, another].map(({ cells }) => cells.length)).toEqual([2, 1, 1]);
            // A cell that is added since
            one.addCellToIndex(newCell("4", 2), 1);
            expect(await cellsOf(first, one, another)).toEqual([2, 3, 2]);
        });

        it("should throw for a row that would cut a merged cell in two, but not for one with a cell that goes on from it", async () => {
            const merged = (merge: string, text: string): string => cell(text ? paragraph(text) : "<w:p/>", `<w:vMerge w:val="${merge}"/>`);
            const body = table(
                row(cell(paragraph("A")), cell(paragraph("B"))),
                row(merged("restart", "Both"), cell(paragraph("C"))),
                row(merged("continue", ""), cell(paragraph("D"))),
                row(cell(paragraph("E")), cell(paragraph("F"))),
            );
            const newRow = (verticalMerge?: "continue"): TableRow =>
                new TableRow({
                    children: [
                        new TableCell({ verticalMerge, children: [new Paragraph("")] }),
                        new TableCell({ children: [new Paragraph("New")] }),
                    ],
                });
            const insertRow = (type: "insertBefore" | "insertAfter", at: string, verticalMerge?: "continue"): DocumentEdit => ({
                type,
                at,
                children: [newRow(verticalMerge)],
            });
            const mergesIn = (xml: string): readonly string[] | null => xml.match(/<w:tr>|(?<=<w:vMerge w:val=")\w+/g);
            const error =
                "t1.r2.c1 is merged down past here, so each row needs a cell with verticalMerge: VerticalMergeType.CONTINUE and columnSpan: 1 in its column";

            await expect(edit(body, insertRow("insertAfter", "t1.r2"))).rejects.toThrow(`edits[0] (insertAfter): ${error}`);
            await expect(edit(body, insertRow("insertBefore", "t1.r3"))).rejects.toThrow(`edits[0] (insertBefore): ${error}`);
            expect(mergesIn(await edited(body, insertRow("insertAfter", "t1.r2", "continue")))).toEqual([
                "<w:tr>",
                "<w:tr>",
                "restart",
                "<w:tr>",
                "continue",
                "<w:tr>",
                "continue",
                "<w:tr>",
            ]);
            // One that goes on from a cell that isn't merged, or from none, as Word shows it
            const continued = row(merged("continue", ""), cell(paragraph("D")));
            for (const rows of [
                [continued, continued],
                [row(cell(paragraph("A")), cell(paragraph("B"))), continued, continued],
            ]) {
                await expect(edit(table(...rows), insertRow("insertBefore", `t1.r${rows.length}`))).rejects.toThrow(
                    `t1.r${rows.length - 1}.c1 is merged down past here`,
                );
            }
            // One across two columns, which a cell across fewer or more doesn't go on from
            const wide = (merge: string): string => cell("<w:p/>", `<w:gridSpan w:val="2"/><w:vMerge w:val="${merge}"/>`);
            const across = table(row(wide("restart"), cell(paragraph("A"))), row(wide("continue"), cell(paragraph("B"))));
            const insertAcross = (columnSpan?: number): DocumentEdit => ({
                type: "insertAfter",
                at: "t1.r1",
                children: [
                    new TableRow({
                        children: [new TableCell({ columnSpan, verticalMerge: "continue", children: [new Paragraph("")] })],
                    }),
                ],
            });
            for (const columnSpan of [undefined, 3]) {
                await expect(edit(across, insertAcross(columnSpan))).rejects.toThrow(
                    "t1.r1.c1 is merged down past here, so each row needs a cell with verticalMerge: VerticalMergeType.CONTINUE and columnSpan: 2",
                );
            }
            expect(mergesIn(await edited(across, insertAcross(2)))).toEqual([
                "<w:tr>",
                "restart",
                "<w:tr>",
                "continue",
                "<w:tr>",
                "continue",
            ]);
            // One of more rows than the call stack is deep
            const long = table(row(merged("restart", "Both")), ...Array.from({ length: 12000 }, () => row(merged("continue", ""))));
            await expect(edit(long, insertRow("insertBefore", "t1.r12001"))).rejects.toThrow("t1.r1.c1 is merged down past here");
            // Above and below the merged cell, and where one of its rows is removed, there is nothing to cut
            for (const [edits, rows] of [
                [[insertRow("insertBefore", "t1.r1")], 5],
                [[insertRow("insertAfter", "t1.r1")], 5],
                [[insertRow("insertAfter", "t1.r3")], 5],
                [[insertRow("insertAfter", "t1.r2"), remove("t1.r2")], 4],
                [[insertRow("insertAfter", "t1.r2"), remove("t1.r3")], 4],
            ] as const) {
                expect((await edited(body, ...edits)).split("<w:tr>")).toHaveLength(rows + 1);
            }
        });

        it("should throw for a row without cells, which can't be in a table, but insert nothing when given nothing", async () => {
            const body = paragraph("One") + table(row(cell(paragraph("A"))));
            const children = [new TableRow({ children: [] })];

            await expect(edit(body, { type: "insertAfter", at: "t1.r1", children })).rejects.toThrow(
                "edits[0] (insertAfter): a row without cells can't be in a table",
            );
            await expect(edit(body, { type: "insertAfter", at: "p1", children })).rejects.toThrow(
                "edits[0] (insertAfter): only paragraphs and tables can go next to p1",
            );
            expect(
                await edited(body, { type: "insertAfter", at: "t1.r1", children: [] }, { type: "insertAfter", at: "p1", children: [] }),
            ).toBe(body);
        });

        it("should end a cell with a paragraph when a table is inserted at its end", async () => {
            const newTable = new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("New")] })] })] });

            const data = await edit(table(row(cell(paragraph("A", `<w:jc w:val="center"/>`)))), {
                type: "insertAfter",
                at: "t1.r1.c1.p1",
                children: [newTable],
            });

            expect(bodyOf(data)).toContain(`</w:tbl>${paragraph("", `<w:jc w:val="center"/>`)}</w:tc>`);
        });

        it("should insert in the content control that the block is in, which no longer shows a placeholder", async () => {
            expect(await edited(control(paragraph("One"), "<w:showingPlcHdr/>"), insert("insertAfter", "p1", "Two"))).toBe(
                control(paragraph("One") + inserted("Two")),
            );
        });

        it("should leave the content control that the block is in as it is when nothing is inserted", async () => {
            const body = control("<w:p/>", `<w:showingPlcHdr/><w:dataBinding w:xpath="x"/>`);

            expect(await edited(body, { type: "insertAfter", at: "p1", children: [] }, replace(undefined, ""))).toBe(body);
        });

        it("should add the lists, links, pictures, notes and styles that the content uses to the document", async () => {
            const data = await editDocument({
                outputType: "uint8array",
                data: wordDocument(paragraph("One")),
                numbering: { config: [{ reference: "steps", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1." }] }] },
                edits: [
                    {
                        type: "insertAfter",
                        at: "p1",
                        children: [
                            new Paragraph({ text: "Heading", heading: "Heading1" }),
                            new Paragraph({ text: "Step", numbering: { reference: "steps", level: 0 } }),
                            new Paragraph({
                                children: [
                                    new ExternalHyperlink({ link: "https://example.com/", children: [new TextRun("Link")] }),
                                    new ImageRun({ type: "png", data: new Uint8Array([1]), transformation: { width: 1, height: 1 } }),
                                    new FootnoteReferenceRun({ children: [new Paragraph("Note")] }),
                                ],
                            }),
                        ],
                    },
                ],
            });

            const files = unzip(data);
            expect(textOf(files, "word/_rels/document.xml.rels")).toMatch(
                /Target="https:\/\/example.com\/".*Target="media\/image1.png"|Target="media\/image1.png".*Target="https:\/\/example.com\/"/s,
            );
            expect(textOf(files, "word/numbering.xml")).toContain(`<w:lvlText w:val="%1."/>`);
            expect(textOf(files, "word/footnotes.xml")).toContain("Note");
            expect(textOf(files, "word/styles.xml")).toContain(`w:styleId="Heading1"`);
            expect(files.get("word/media/image1.png")).toEqual(new Uint8Array([1]));
        });

        it("should throw for a list that isn't in the numbering given", async () => {
            const children = [new Paragraph({ text: "Step", numbering: { reference: "steps", level: 0 } })];

            await expect(edit(paragraph("One"), { type: "insertAfter", at: "p1", children })).rejects.toThrow(
                `edits[0] (insertAfter): A paragraph uses the numbering "steps", which isn't in the numbering option`,
            );
        });

        it("should throw for a cell, rows next to a paragraph, and paragraphs next to a row", async () => {
            const body = paragraph("One") + table(row(cell(paragraph("A"))));
            const newRow = new TableRow({ children: [new TableCell({ children: [new Paragraph("New")] })] });

            await expect(edit(body, insert("insertAfter", "t1.r1.c1", "New"))).rejects.toThrow(
                "edits[0] (insertAfter): t1.r1.c1 is a cell. Give the address of one of the paragraphs or tables in it, such as t1.r1.c1.p1",
            );
            await expect(edit(body, insert("insertAfter", "t1.r1", "New"))).rejects.toThrow("only rows can go next to a row, t1.r1");
            await expect(edit(body, { type: "insertAfter", at: "p1", children: [newRow] })).rejects.toThrow(
                "only paragraphs and tables can go next to p1",
            );
        });
    });

    describe("remove", () => {
        it("should remove paragraphs, tables and rows, at the addresses they had when they were read", async () => {
            const body =
                paragraph("One") +
                paragraph("Two") +
                table(row(cell(paragraph("A")))) +
                paragraph("Three") +
                table(row(cell(paragraph("B"))), row(cell(paragraph("C"))));

            expect(await edited(body, remove("p1"), remove("t1"), remove("p3"), remove("t2.r1"))).toBe(
                paragraph("Two") + table(row(cell(paragraph("C")))),
            );
        });

        it("should replace a block when others are inserted at its address", async () => {
            expect(await edited(paragraph("One") + paragraph("Two"), remove("p1"), insert("insertAfter", "p1", "New"))).toBe(
                inserted("New") + paragraph("Two"),
            );
        });

        it("should leave an empty paragraph, formatted as it was, in a cell that has nothing else", async () => {
            const centered = `<w:jc w:val="center"/>`;

            expect(
                await edited(table(row(cell(paragraph("A") + paragraph("B", centered)))), remove("t1.r1.c1.p1"), remove("t1.r1.c1.p2")),
            ).toBe(table(row(cell(paragraph("", centered)))));
            expect(await edited(table(row(cell(control(paragraph("A"))))), remove("t1.r1.c1.p1"))).toBe(table(row(cell("<w:p/>"))));
        });

        it("should end a cell with a paragraph when the last of those in a content control is removed", async () => {
            const nested = table(row(cell(paragraph("B"))));

            expect(await edited(table(row(cell(control(nested + paragraph("A"))))), remove("t1.r1.c1.p1"))).toBe(
                table(row(cell(`${control(nested)}<w:p/>`))),
            );
            expect(await edited(table(row(cell(paragraph("A") + control(paragraph("B"))))), remove("t1.r1.c1.p1"))).toBe(
                table(row(cell(control(paragraph("B"))))),
            );
        });

        it("should remove a table with no rows left, and content controls with nothing left", async () => {
            const body =
                paragraph("One") +
                table(row(cell(paragraph("A"))), control(row(cell(paragraph("B"))))) +
                control(control(paragraph("Two")));

            expect(await edited(body, remove("t1.r1"), remove("t1.r2"), remove("p2"))).toBe(paragraph("One"));
        });

        it("should keep the end of a section, so the pages before it keep their size", async () => {
            const body = paragraph("One") + paragraph("Two", BOLD + SECTION) + paragraph("Three");

            expect(await edited(body, remove("p2"))).toBe(paragraph("One") + paragraph("", SECTION) + paragraph("Three"));
            await expect(edit(paragraph("", SECTION), remove("p1"))).rejects.toThrow("p1 has nothing in it but the end of a section");
        });

        it("should keep the ends of bookmarks and other ranges that start or end elsewhere, but not those of whole ones", async () => {
            const start = (id: number): string => `<w:bookmarkStart w:id="${id}" w:name="b${id}"/>`;
            const end = (id: number): string => `<w:bookmarkEnd w:id="${id}"/>`;
            const body =
                paragraph(start(1) + run("One")) +
                paragraph(end(1) + start(2) + run("Two") + end(2) + start(3) + start(4)) +
                table(row(cell(paragraph(end(4) + run("A"))))) +
                paragraph(run("Three") + end(3));

            expect(await edited(body, remove("p2"), remove("t1.r1"))).toBe(
                paragraph(start(1) + run("One")) + end(1) + start(3) + paragraph(run("Three") + end(3)),
            );
        });

        it("should keep a comment that ends in a paragraph that is removed, on what is left of what it is on", async () => {
            const body = paragraph(START + run("One")) + paragraph(run("Two") + END);

            expect(await edited(body, remove("p2"))).toBe(paragraph(START + run("One") + END));
            // One that ends in the paragraph that ends a section stays in it, as a bookmark does
            const bookmarkEnd = `<w:bookmarkEnd w:id="9"/>`;
            expect(await edited(paragraph(START + run("One")) + paragraph(run("Two") + bookmarkEnd + END, SECTION), remove("p2"))).toBe(
                paragraph(START + run("One")) + paragraph(bookmarkEnd + END, SECTION),
            );
        });

        it("should keep a comment's reference without the text of the run it is in", async () => {
            const properties = `<w:rPr>${BOLD}</w:rPr>`;
            const [end, reference] = [`<w:commentRangeEnd w:id="0"/>`, `<w:commentReference w:id="0"/>`];
            const body = paragraph(START + run("One")) + paragraph(`${end}<w:r>${properties}<w:t>Two</w:t>${reference}</w:r>`);

            expect(await edited(body, remove("p2"))).toBe(paragraph(`${START}${run("One")}${end}<w:r>${properties}${reference}</w:r>`));
        });

        it("should keep a comment that ends in a content control, on the paragraph before the control", async () => {
            const [start, end] = [paragraph(START + run("One")), paragraph(run("Two") + END)];
            const kept = paragraph(START + run("One") + END);

            expect(await edited(start + control(end + paragraph("Three")), remove("p2"))).toBe(kept + control(paragraph("Three")));
            expect(await edited(start + control(control(end)), remove("p2"))).toBe(kept);
            expect(await edited(`${start}<w:customXml>${end}${paragraph("Three")}</w:customXml>`, remove("p2"))).toBe(
                `${kept}<w:customXml>${paragraph("Three")}</w:customXml>`,
            );
        });

        it("should keep a comment that starts in a content control in it, but not end one in a plain text control", async () => {
            const [start, end] = [paragraph(START + run("One")), paragraph(run("Two") + END)];
            const plainText = control(paragraph("Title"), "<w:text/>");

            expect(await edited(paragraph("Zero") + control(start) + end, remove("p3"))).toBe(
                paragraph("Zero") + control(paragraph(START + run("One") + END)),
            );
            expect(await edited(start + plainText + end, remove("p3"))).toBe(paragraph(START + run("One") + END) + plainText);
        });

        it("should keep a comment that ends after a table, or in its first row, on the paragraph before", async () => {
            const start = paragraph(START + run("One"));
            const end = paragraph(run("Two") + END);

            // The table's last paragraph, in its last cell
            expect(await edited(start + table(row(cell(paragraph("A")))) + end, remove("p2"))).toBe(
                start + table(row(cell(paragraph(run("A") + END)))),
            );
            expect(await edited(start + table(row(cell(end)), row(cell(paragraph("B")))), remove("t1.r1"))).toBe(
                paragraph(START + run("One") + END) + table(row(cell(paragraph("B")))),
            );
            // In the first cell of a row, and in the next
            expect(await edited(start + table(row(cell(end + paragraph("B")))), remove("t1.r1.c1.p1"))).toBe(
                paragraph(START + run("One") + END) + table(row(cell(paragraph("B")))),
            );
            expect(await edited(table(row(cell(start), cell(end + paragraph("B")))), remove("t1.r1.c2.p1"))).toBe(
                table(row(cell(paragraph(START + run("One") + END)), cell(paragraph("B")))),
            );
        });

        it("should keep the end of a comment's range, without its reference, when no paragraph comes before it", async () => {
            const start = `<w:commentRangeStart w:id="0"/>`;

            expect(await edited(start + paragraph(run("One") + END) + paragraph("Two"), remove("p1"))).toBe(
                `${start}<w:commentRangeEnd w:id="0"/>${paragraph("Two")}`,
            );
            // Nor when one does, but it is before the start of the comment too
            expect(await edited(paragraph("Zero") + start + paragraph(run("One") + END) + paragraph("Two"), remove("p2"))).toBe(
                `${paragraph("Zero")}${start}<w:commentRangeEnd w:id="0"/>${paragraph("Two")}`,
            );
            const inCell = (content: string): string => paragraph("Zero") + table(row(cell(start + content + paragraph("Two"))));
            expect(await edited(inCell(paragraph(run("One") + END)), remove("t1.r1.c1.p1"))).toBe(inCell(`<w:commentRangeEnd w:id="0"/>`));
            // A range whose comment has no reference in it, and a comment that is all in the paragraph
            expect(await edited(paragraph(START) + paragraph(`${run("Two")}<w:commentRangeEnd w:id="0"/>`), remove("p2"))).toBe(
                `${paragraph(START)}<w:commentRangeEnd w:id="0"/>`,
            );
            expect(await edited(paragraph(START + run("One") + END) + paragraph("Two"), remove("p1"))).toBe(paragraph("Two"));
        });

        it("should keep a range on what is left between its ends when what they are in is removed", async () => {
            const [start, end] = [`<w:bookmarkStart w:id="9" w:name="here"/>`, `<w:bookmarkEnd w:id="9"/>`];
            const body = paragraph(START + start + run("One")) + paragraph("Two") + paragraph(run("Three") + end + END);

            expect(await edited(body, remove("p1"), remove("p3"))).toBe(
                `<w:commentRangeStart w:id="0"/>${start}${paragraph(run("Two") + END)}${end}`,
            );
            expect(await edited(body + paragraph("Four"), remove("p1"), remove("p2"), remove("p3"))).toBe(paragraph("Four"));
        });

        it("should put the end of a comment in an empty paragraph before it", async () => {
            const body = `<w:commentRangeStart w:id="0"/><w:p/>${paragraph(run("Two") + END)}`;

            expect(await edited(body, remove("p2"))).toBe(`<w:commentRangeStart w:id="0"/><w:p>${END}</w:p>`);
        });

        it("should start cells merged down several rows in the first row left of them", async () => {
            const restart = `<w:vMerge w:val="restart"/>`;
            const wide = `<w:gridSpan w:val="2"/>`;
            const body = table(
                row(cell(paragraph("A"), wide), cell(paragraph("B"), restart), cell(paragraph("C"), restart)),
                row(cell(paragraph("D")), cell(paragraph("E")), cell(paragraph(""), "<w:vMerge/>"), cell(paragraph("F"))),
                row(cell(paragraph("G"), wide), cell(paragraph(""), "<w:vMerge/>"), cell(paragraph(""), "<w:vMerge/>")),
                row(cell(paragraph("H"), wide), cell(paragraph(""), "<w:vMerge/>")),
            );

            expect(await edited(body, remove("t1.r1"), remove("t1.r2"))).toBe(
                table(
                    row(cell(paragraph("G"), wide), cell(paragraph(""), restart), cell(paragraph(""), "<w:vMerge/>")),
                    row(cell(paragraph("H"), wide), cell(paragraph(""), "<w:vMerge/>")),
                ),
            );
        });

        it("should count the columns a row starts after when it finds the cells below a merged cell", async () => {
            const body = table(
                row(cell(paragraph("A")), cell(paragraph("B"), `<w:vMerge w:val="restart"/>`)),
                `<w:tr><w:trPr><w:gridBefore w:val="1"/></w:trPr>${cell(paragraph(""), "<w:vMerge/>")}</w:tr>`,
            );

            expect(await edited(body, remove("t1.r1"))).toContain(`<w:vMerge w:val="restart"/>`);
        });

        it("should throw for part of a field that goes on over several paragraphs, and remove all of it", async () => {
            const body =
                paragraph(fieldMark("begin") + run("One")) +
                paragraph("Two") +
                paragraph(run("Three") + fieldMark("end")) +
                paragraph("Four");
            const error = "a field, such as a table of contents, starts in p1 and ends in p3, so they can only be removed together";

            await expect(edit(body, remove("p1"))).rejects.toThrow(`edits[0] (remove): ${error}`);
            await expect(edit(body, remove("p2"), remove("p3"))).rejects.toThrow(`edits[1] (remove): ${error}`);
            expect(await edited(body, remove("p1"), remove("p2"), remove("p3"))).toBe(paragraph("Four"));
            // What is between them is only some of its result, such as an entry of a table of contents
            expect(await edited(body, remove("p2"))).toBe(body.replace(paragraph("Two"), ""));
            // The end of a field that never starts is no field's
            expect(await edited(paragraph(fieldMark("end")) + paragraph("Two"), remove("p1"))).toBe(paragraph("Two"));
        });

        it("should throw for the paragraph that a field's result starts in, without which the result is instructions", async () => {
            const body = paragraph(fieldMark("begin")) + paragraph(fieldMark("separate") + run("One")) + paragraph(fieldMark("end"));

            await expect(edit(body, remove("p2"))).rejects.toThrow(
                "a field, such as a table of contents, starts in p1, has its result from p2 and ends in p3, so they can only be removed together",
            );
            expect(await edited(body + paragraph("Two"), remove("p1"), remove("p2"), remove("p3"))).toBe(paragraph("Two"));
        });

        it("should throw for a cell", async () => {
            await expect(edit(table(row(cell(paragraph("A")))), remove("t1.r1.c1"))).rejects.toThrow(
                "t1.r1.c1 is a cell, which its row can't be without",
            );
        });
    });

    describe("comment", () => {
        const commentsIn = (data: Uint8Array): string => textOf(unzip(data), "word/comments.xml")!;

        it("should put a comment on text, and write it to the document's comments", async () => {
            const data = await edit(paragraph("The fee is due"), comment("fee"));

            expect(bodyOf(data)).toBe(paragraph(run("The ") + START + run("fee") + END + run(" is due")));
            expect(commentsIn(data)).toMatch(/<w:comment w:id="0" w:author="Legal"[^>]*><w:p>.*Why\?/);
            expect(textOf(unzip(data), "word/_rels/document.xml.rels")).toContain("relationships/comments");
        });

        it("should put a comment on each place that has the text, with ids in their order", async () => {
            const data = await edit(paragraph("fee, fee"), comment("fee"));

            expect(bodyOf(data).match(/w:commentRangeStart w:id="\d"/g)).toEqual([0, 1].map((id) => `w:commentRangeStart w:id="${id}"`));
            expect(commentsIn(data).match(/<w:comment w:id="\d"/g)).toEqual([0, 1].map((id) => `<w:comment w:id="${id}"`));
        });

        it("should give a file embedded in a comment ids of its own in each place the comment is put", async () => {
            const file = new EmbeddedFileRun({
                fileName: "fees.xlsx",
                data: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
                preview: { type: "png", data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) },
                transformation: { width: 180, height: 100 },
            });
            const data = await edit(paragraph("fee, fee"), {
                type: "comment",
                find: "fee",
                children: [new Paragraph({ children: [file] })],
            });

            const comments = textOf(unzip(data), "word/comments.xml")!;
            const shapeIds = [...comments.matchAll(/<v:shape id="([^"]+)"/g)].map(([, id]) => id);
            expect(new Set(shapeIds).size).toBe(2);
            expect([...comments.matchAll(/ShapeID="([^"]+)"/g)].map(([, id]) => id)).toEqual(shapeIds);
        });

        it("should put a comment on all of a paragraph, after its properties, and on a whole table", async () => {
            const centered = `<w:jc w:val="center"/>`;

            expect(await edited(paragraph("Fee", centered), comment(undefined))).toBe(paragraph(START + run("Fee") + END, centered));
            expect(await edited("<w:p/>", comment(undefined))).toBe(`<w:p>${START}${END}</w:p>`);
            expect(await edited(table(row(cell(paragraph("A")), cell("<w:p/>"))), comment(undefined, "t1"))).toBe(
                table(row(cell(paragraph(START + run("A"))), cell(`<w:p>${END}</w:p>`))),
            );
        });

        it("should put a comment on text that an edit before it put in", async () => {
            expect(await edited(paragraph("30 days"), replace("30", "60"), comment("60 days"))).toBe(
                paragraph(START + run("60") + run(" days") + END),
            );
        });

        it("should give comments ids the document's don't have", async () => {
            const body = paragraph(
                `<w:commentRangeStart w:id="7"/>${run("Fee")}<w:commentRangeEnd w:id="7"/><w:r><w:commentReference w:id="7"/></w:r>`,
            );

            expect(await edited(body, comment("Fee"))).toContain(`<w:commentRangeStart w:id="8"/>`);
        });

        it("should put a comment on text in a plain text content control on the whole control", async () => {
            const plain = control(run("Jane Doe"), "<w:text/>");

            expect(await edited(paragraph(run("Name: ") + plain), comment("Jane"))).toBe(
                // The text is in a run of its own in the control
                paragraph(run("Name: ") + START + control(run("Jane") + run(" Doe"), "<w:text/>") + END),
            );
        });

        it("should put a comment on part of the text under a phonetic guide on all of it, which keeps the guide", async () => {
            const tokyo = ruby("東京", "とうきょう");

            expect(await edited(paragraph(run("駅は") + tokyo + run("です")), comment("京"))).toBe(
                paragraph(run("駅は") + START + tokyo + END + run("です")),
            );
            expect(await edited(paragraph(run("駅は") + tokyo + run("です")), comment("は東"))).toBe(
                paragraph(run("駅") + START + run("は") + tokyo + END + run("です")),
            );
        });

        it("should throw for a plain text content control around whole paragraphs, which Word can't open with a comment", async () => {
            const body = control(paragraph("Title"), "<w:text/>");

            await expect(edit(body, comment("Title"))).rejects.toThrow("the text is in a plain text content control");
            await expect(edit(body, comment(undefined))).rejects.toThrow("p1 is in a plain text content control");
            // Rather than leave it out, when there is a comment on the text somewhere else
            await expect(edit(paragraph("Title") + body, { ...comment("Title"), at: undefined } as DocumentEdit)).rejects.toThrow(
                "edits[0] (comment): the text is in a plain text content control at p2",
            );
        });

        it("should throw without an address or text", async () => {
            await expect(edit(paragraph("A"), { type: "comment", children: [] })).rejects.toThrow(
                "edits[0] (comment): a comment needs at or find",
            );
        });
    });

    describe("addresses", () => {
        it("should throw for one the document doesn't have", async () => {
            for (const change of [replace("A", "B", "p9"), insert("insertAfter", "p9", "New"), remove("p9"), comment(undefined, "p9")]) {
                await expect(edit(paragraph("A"), change)).rejects.toThrow(
                    `edits[0] (${change.type}): the document has nothing at "p9". Its addresses change when it is edited, so read it again`,
                );
            }
        });

        it("should throw for an edit in what another edit removes, whichever is first", async () => {
            const body = paragraph("One") + table(row(cell(paragraph("A"))), row(cell(paragraph("B"))));

            await expect(edit(body, replace("A", "B", "t1.r1.c1.p1"), remove("t1"))).rejects.toThrow(
                "edits[0] (replaceText): edits[1] removes t1.r1.c1.p1",
            );
            await expect(edit(body, remove("t1.r1"), insert("insertAfter", "t1.r1.c1.p1", "New"))).rejects.toThrow(
                "edits[1] (insertAfter): edits[0] removes what t1.r1.c1.p1 is in",
            );
            await expect(edit(body, remove("t1.r1"), remove("t1.r2"), comment(undefined, "t1"))).rejects.toThrow(
                "the other edits remove all of t1",
            );
            await expect(edit(paragraph("One"), remove("p1"), { type: "replaceText", find: "One", replacement: "" })).rejects.toThrow(
                "the other edits remove all of the document's paragraphs",
            );
        });

        it("should not change text in what another edit removes", async () => {
            const body = paragraph("Fee") + paragraph("Fee");

            expect(await edited(body, remove("p1"), { type: "replaceText", find: "Fee", replacement: "Cost" })).toBe(paragraph("Cost"));
            await expect(
                edit(paragraph("Fee") + paragraph("One"), remove("p1"), { type: "replaceText", find: "Fee", replacement: "" }),
            ).rejects.toThrow(`no paragraph has the text "Fee"`);
        });
    });

    it("should throw for a type of edit there isn't", async () => {
        await expect(edit(paragraph("A"), { type: "delete", at: "p1" } as unknown as DocumentEdit)).rejects.toThrow(
            "edits[0] (delete): there is no such type of edit",
        );
    });

    it("should keep the bytes of the parts it doesn't change, and give the output type asked for", async () => {
        const data = await Packer.toBuffer(new Document({ creator: "Jane", sections: [{ children: [new Paragraph("Fee")] }] }));

        const result = await editDocument({ outputType: "nodebuffer", data, edits: [replace("Fee", "Cost")] });

        const [before, after] = [unzip(data), unzip(result)];
        expect([...after.keys()]).toEqual([...before.keys()]);
        expect([...before.keys()].filter((path) => Buffer.compare(before.get(path)!, after.get(path)!) !== 0)).toEqual([
            "word/document.xml",
        ]);
        expect(Buffer.isBuffer(result)).toBe(true);
        expect((await readDocument(result)).blocks).toEqual([{ type: "paragraph", at: "p1", text: "Cost" }]);
    });

    it("should keep the bytes of every part when nothing is inserted", async () => {
        const data = wordDocument(paragraph("A") + table(row(cell(paragraph("B")))));

        const result = await editDocument({
            outputType: "uint8array",
            data,
            edits: [insert("insertAfter", "p1"), insert("insertAfter", "t1.r1")],
        });

        expect([...unzip(result)]).toEqual([...unzip(data)]);
    });
});
