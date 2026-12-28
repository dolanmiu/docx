import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { SimpleField, SimpleMailMergeField } from "./simple-field";

describe("SimpleField", () => {
    describe("#constructor()", () => {
        it("uses the instruction given", () => {
            const tree = new Formatter().format(new SimpleField("FILENAME"));
            expect(tree).to.deep.equal({ "w:fldSimple": { _attr: { "w:instr": "FILENAME" } } });
        });

        it("accepts a cached value", () => {
            const tree = new Formatter().format(new SimpleField("FILENAME", "ExampleDoc.docx"));
            expect(tree).to.deep.equal({
                "w:fldSimple": [
                    { _attr: { "w:instr": "FILENAME" } },
                    { "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "ExampleDoc.docx"] }] },
                ],
            });
        });

        it("accepts a cached value with the formatting of its run", () => {
            const tree = new Formatter().format(new SimpleField("NOTEREF _Ref1 \\h", { text: "1", style: "FootnoteReference" }));
            expect(tree).to.deep.equal({
                "w:fldSimple": [
                    { _attr: { "w:instr": "NOTEREF _Ref1 \\h" } },
                    {
                        "w:r": [
                            { "w:rPr": [{ "w:rStyle": { _attr: { "w:val": "FootnoteReference" } } }] },
                            { "w:t": [{ _attr: { "xml:space": "preserve" } }, "1"] },
                        ],
                    },
                ],
            });
        });

        it("writes fldLock when locked", () => {
            const tree = new Formatter().format(new SimpleField("DATE", "2024-01-01", { locked: true }));
            expect(tree).to.deep.equal({
                "w:fldSimple": [
                    { _attr: { "w:instr": "DATE", "w:fldLock": true } },
                    { "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "2024-01-01"] }] },
                ],
            });
        });

        it("omits fldLock when locked is false or not set", () => {
            const unset = new Formatter().format(new SimpleField("DATE", undefined, {}));
            const unlocked = new Formatter().format(new SimpleField("DATE", undefined, { locked: false }));
            expect(unset).to.deep.equal({ "w:fldSimple": { _attr: { "w:instr": "DATE" } } });
            expect(unlocked).to.deep.equal({ "w:fldSimple": { _attr: { "w:instr": "DATE" } } });
        });

        it("writes an index entry as a complex field in a run, because Word moves the text around a w:fldSimple one", () => {
            const tree = new Formatter().format(new SimpleField('XE "test"'));
            expect(tree).to.deep.equal({
                "w:r": [
                    { "w:fldChar": { _attr: { "w:fldCharType": "begin" } } },
                    { "w:instrText": [{ _attr: { "xml:space": "preserve" } }, 'XE "test"'] },
                    { "w:fldChar": { _attr: { "w:fldCharType": "end" } } },
                ],
            });
        });

        it.each([
            ["a table of contents entry", 'TC "Apples" \\l 2'],
            ["a table of authorities entry", 'TA \\l "Smith v. Jones"'],
            ["a referenced document", 'RD "chapter-2.docx"'],
            ["private data", "PRIVATE data"],
            ["an index entry in lower case with spaces around it", ' xe "test" '],
        ])("writes %s as a complex field, as it has no result either", (_, instruction) => {
            const tree = new Formatter().format(new SimpleField(instruction));
            expect(tree).to.deep.equal({
                "w:r": [
                    { "w:fldChar": { _attr: { "w:fldCharType": "begin" } } },
                    { "w:instrText": [{ _attr: { "xml:space": "preserve" } }, instruction] },
                    { "w:fldChar": { _attr: { "w:fldCharType": "end" } } },
                ],
            });
        });

        it("doesn't write a cached value for a field with no result, and locks it on its beginning", () => {
            const tree = new Formatter().format(new SimpleField('XE "test"', "ignored", { locked: true }));
            expect(tree).to.deep.equal({
                "w:r": [
                    { "w:fldChar": { _attr: { "w:fldCharType": "begin", "w:fldLock": true } } },
                    { "w:instrText": [{ _attr: { "xml:space": "preserve" } }, 'XE "test"'] },
                    { "w:fldChar": { _attr: { "w:fldCharType": "end" } } },
                ],
            });
        });

        it.each(["TOC \\o", "TIME", "RDX", "SET bookmark text", "ADVANCE \\r 10"])(
            "keeps %s as a w:fldSimple, as only the fields with no result are misread",
            (instruction) => {
                const tree = new Formatter().format(new SimpleField(instruction));
                expect(tree).to.deep.equal({ "w:fldSimple": { _attr: { "w:instr": instruction } } });
            },
        );
    });
});

describe("SimpleMailMergeField", () => {
    describe("#constructor()", () => {
        it("creates a simple field", () => {
            const tree = new Formatter().format(new SimpleMailMergeField("Name"));
            expect(tree).to.deep.equal({
                "w:fldSimple": [
                    { _attr: { "w:instr": " MERGEFIELD Name " } },
                    { "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "«Name»"] }] },
                ],
            });
        });

        it("puts a name with spaces in quotes, as only its first word is read otherwise", () => {
            const tree = new Formatter().format(new SimpleMailMergeField("First Name"));
            expect(tree).to.deep.equal({
                "w:fldSimple": [
                    { _attr: { "w:instr": ' MERGEFIELD "First Name" ' } },
                    { "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "«First Name»"] }] },
                ],
            });
        });

        it("keeps the spaces around a name out of its quotes", () => {
            const tree = new Formatter().format(new SimpleMailMergeField(" First Name "));
            expect(tree["w:fldSimple"][0]).to.deep.equal({ _attr: { "w:instr": ' MERGEFIELD "First Name" ' } });
        });

        it("doesn't put a name in quotes for the spaces around it", () => {
            const tree = new Formatter().format(new SimpleMailMergeField(" Name "));
            expect(tree["w:fldSimple"][0]).to.deep.equal({ _attr: { "w:instr": " MERGEFIELD  Name  " } });
        });

        it.each(['"First Name"', "Name \\* Upper", 'Name \\b "Dear "'])(
            "writes %s as it is, as it has its own quotes or switches",
            (name) => {
                const tree = new Formatter().format(new SimpleMailMergeField(name));
                expect(tree).to.deep.equal({
                    "w:fldSimple": [
                        { _attr: { "w:instr": ` MERGEFIELD ${name} ` } },
                        { "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, `«${name}»`] }] },
                    ],
                });
            },
        );
    });
});
