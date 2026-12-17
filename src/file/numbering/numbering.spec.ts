import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Packer } from "@export/packer/packer";
import { File } from "@file/file";
import { HeadingLevel, Paragraph } from "@file/paragraph";
import { Table, TableCell, TableRow } from "@file/table";
import { textOf, unzip } from "tests/zip";

import { LevelFormat } from "./level";
import { Numbering } from "./numbering";

describe("Numbering", () => {
    describe("#constructor", () => {
        it("creates a default numbering with one abstract and one concrete instance", () => {
            const numbering = new Numbering({
                config: [],
            });

            const tree = new Formatter().format(numbering);
            expect(Object.keys(tree)).to.deep.equal(["w:numbering"]);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const abstractNums: readonly any[] = tree["w:numbering"].filter((el: any) => el["w:abstractNum"]);
            expect(abstractNums).to.have.lengthOf(1);
            expect(abstractNums[0]["w:abstractNum"]).to.deep.include.members([
                { _attr: { "w:abstractNumId": 1, "w15:restartNumberingAfterBreak": 0 } },
                { "w:multiLevelType": { _attr: { "w:val": "hybridMultilevel" } } },
            ]);

            abstractNums
                .filter((el) => el["w:lvl"])
                .forEach((el, ix) => {
                    expect(Object.keys(el)).to.have.lengthOf(1);
                    expect(Object.keys(el["w:lvl"])).to.deep.equal(["_attr", "w:start", "w:lvlJc", "w:numFmt", "w:pPr", "w:rPr"]);
                    expect(el["w:lvl"]).to.have.deep.members([
                        { _attr: { "w:ilvl": ix, "w:tentative": 1 } },
                        { "w:start": [{ _attr: { "w:val": 1 } }] },
                        { "w:lvlJc": [{ _attr: { "w:val": "left" } }] },
                        { "w:numFmt": [{ _attr: { "w:val": "bullet" } }] },
                    ]);
                    // TODO
                    // Once chai 4.0.0 lands and #644 is resolved, we can add the following to the test:
                    // {"w:lvlText": {"_attr": {"w:val": "•"}}},
                    // {"w:rPr": [{"w:rFonts": {"_attr": {"w:ascii": "Symbol", "w:cs": "Symbol", "w:eastAsia": "Symbol", "w:hAnsi": "Symbol", "w:hint": "default"}}}]},
                    // {"w:pPr": [
                    //            {"w:ind": [{"_attr": {"w:left": 720, "w:hanging": 360}}]}]},
                });
        });

        describe("#createConcreteNumberingInstance", () => {
            it("should create a concrete numbering instance", () => {
                const numbering = new Numbering({
                    config: [
                        {
                            reference: "test-reference",
                            levels: [
                                {
                                    level: 0,
                                },
                            ],
                        },
                    ],
                });
                expect(numbering.ConcreteNumbering).to.have.length(1);

                numbering.createConcreteNumberingInstance("test-reference", 0);

                expect(numbering.ConcreteNumbering).to.have.length(2);
            });

            it("should not create a concrete numbering instance if reference is invalid", () => {
                const numbering = new Numbering({
                    config: [
                        {
                            reference: "test-reference",
                            levels: [
                                {
                                    level: 0,
                                },
                            ],
                        },
                    ],
                });
                expect(numbering.ConcreteNumbering).to.have.length(1);

                numbering.createConcreteNumberingInstance("invalid-reference", 0);

                expect(numbering.ConcreteNumbering).to.have.length(1);
            });

            it("should not create a concrete numbering instance if one already exists", () => {
                const numbering = new Numbering({
                    config: [
                        {
                            reference: "test-reference",
                            levels: [
                                {
                                    level: 0,
                                },
                            ],
                        },
                    ],
                });

                expect(numbering.ConcreteNumbering).to.have.length(1);

                numbering.createConcreteNumberingInstance("test-reference", 0);
                numbering.createConcreteNumberingInstance("test-reference", 0);

                expect(numbering.ConcreteNumbering).to.have.length(2);
            });

            it("should add a list's own definition, and number the list from its first level's start", () => {
                const numbering = new Numbering({ config: [] });

                numbering.createConcreteNumberingInstance("own-list", 0, {
                    reference: "own-list",
                    levels: [{ level: 0, format: LevelFormat.UPPER_ROMAN, text: "%1)", start: 4 }],
                });

                expect(numbering.ConcreteNumbering.map(({ reference }) => reference)).to.deep.equal([
                    "default-bullet-numbering",
                    "own-list",
                ]);
                expect(numbering.ReferenceConfig).to.deep.equal([[{ level: 0, format: LevelFormat.UPPER_ROMAN, text: "%1)", start: 4 }]]);
                const written = JSON.stringify(new Formatter().format(numbering));
                expect(written).to.include('{"w:numFmt":{"_attr":{"w:val":"upperRoman"}}}');
                expect(written).to.include('{"w:lvlText":{"_attr":{"w:val":"%1)"}}}');
                expect(written).to.include('{"w:startOverride":{"_attr":{"w:val":4}}}');
            });

            it("should restart every configured level in a new instance, each from its own start", () => {
                const numbering = new Numbering({
                    config: [
                        {
                            reference: "nested",
                            // Out of order, so each override is of the level its `level` names, not of its place in the list
                            levels: [
                                { level: 0, format: LevelFormat.DECIMAL, text: "%1." },
                                { level: 2, format: LevelFormat.DECIMAL, text: "%3." },
                                { level: 1, format: LevelFormat.DECIMAL, text: "%2.", start: 3 },
                            ],
                        },
                    ],
                });

                numbering.createConcreteNumberingInstance("nested", 1);

                expect(new Formatter().format(numbering.ConcreteNumbering[1])).to.deep.equal({
                    "w:num": [
                        { _attr: { "w:numId": 2 } },
                        { "w:abstractNumId": { _attr: { "w:val": 2 } } },
                        { "w:lvlOverride": [{ _attr: { "w:ilvl": 0 } }, { "w:startOverride": { _attr: { "w:val": 1 } } }] },
                        { "w:lvlOverride": [{ _attr: { "w:ilvl": 2 } }, { "w:startOverride": { _attr: { "w:val": 1 } } }] },
                        { "w:lvlOverride": [{ _attr: { "w:ilvl": 1 } }, { "w:startOverride": { _attr: { "w:val": 3 } } }] },
                    ],
                });
            });

            it("should restart a level of a new instance at the number its level is written with, when its start isn't an integer", () => {
                const numbering = new Numbering({
                    config: [{ reference: "fraction", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", start: 2.5 }] }],
                });

                numbering.createConcreteNumberingInstance("fraction", 1);

                expect(JSON.stringify(new Formatter().format(numbering))).to.include('{"w:start":{"_attr":{"w:val":2}}}');
                expect(new Formatter().format(numbering.ConcreteNumbering[1])).to.deep.equal({
                    "w:num": [
                        { _attr: { "w:numId": 2 } },
                        { "w:abstractNumId": { _attr: { "w:val": 2 } } },
                        { "w:lvlOverride": [{ _attr: { "w:ilvl": 0 } }, { "w:startOverride": { _attr: { "w:val": 2 } } }] },
                    ],
                });
            });

            it("should restart only the first level of a new instance of the default bullet list, which has no configuration", () => {
                const numbering = new Numbering({ config: [] });

                numbering.createConcreteNumberingInstance("default-bullet-numbering", 1);

                expect(new Formatter().format(numbering.ConcreteNumbering[1])).to.deep.equal({
                    "w:num": [
                        { _attr: { "w:numId": 2 } },
                        { "w:abstractNumId": { _attr: { "w:val": 1 } } },
                        { "w:lvlOverride": [{ _attr: { "w:ilvl": 0 } }, { "w:startOverride": { _attr: { "w:val": 1 } } }] },
                    ],
                });
            });

            it("should add a list's own definition once, however many paragraphs and instances give it", () => {
                const numbering = new Numbering({ config: [] });
                const definition = { reference: "own-list", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1." }] };

                numbering.createConcreteNumberingInstance("own-list", 0, definition);
                numbering.createConcreteNumberingInstance("own-list", 0, definition);
                numbering.createConcreteNumberingInstance("own-list", 1, definition);

                expect(numbering.ConcreteNumbering.map(({ instance }) => instance)).to.deep.equal([0, 0, 1]);
                expect(numbering.ReferenceConfig).to.have.length(1);
                expect(JSON.stringify(new Formatter().format(numbering)).split('"w:abstractNum"').length - 1).to.equal(2);
            });

            it("should keep the document's own definition of a reference, rather than one a paragraph gives", () => {
                const numbering = new Numbering({
                    config: [{ reference: "steps", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", start: 7 }] }],
                });

                numbering.createConcreteNumberingInstance("steps", 0, {
                    reference: "steps",
                    levels: [{ level: 0, format: LevelFormat.LOWER_LETTER, text: "%1)" }],
                });

                const written = JSON.stringify(new Formatter().format(numbering));
                expect(written).to.include('{"w:numFmt":{"_attr":{"w:val":"decimal"}}}');
                expect(written).not.to.include("lowerLetter");
                expect(written).to.include('{"w:startOverride":{"_attr":{"w:val":7}}}');
            });

            it("should keep the first definition a paragraph gives of a reference", () => {
                const numbering = new Numbering({ config: [] });

                numbering.createConcreteNumberingInstance("own-list", 0, {
                    reference: "own-list",
                    levels: [{ level: 0, format: LevelFormat.LOWER_ROMAN, text: "%1." }],
                });
                numbering.createConcreteNumberingInstance("own-list", 1, {
                    reference: "own-list",
                    levels: [{ level: 0, format: LevelFormat.UPPER_LETTER, text: "%1." }],
                });

                const written = JSON.stringify(new Formatter().format(numbering));
                expect(written).to.include("lowerRoman");
                expect(written).not.to.include("upperLetter");
            });
        });
        describe("#referenceConfigMap", () => {
            it("should store level configs into referenceConfigMap", () => {
                const numbering = new Numbering({
                    config: [
                        {
                            reference: "test-reference",
                            levels: [
                                {
                                    level: 0,
                                    start: 10,
                                },
                            ],
                        },
                    ],
                });
                numbering.createConcreteNumberingInstance("test-reference", 0);
                const referenceConfig = numbering.ReferenceConfig[0];
                const zeroLevelConfig = referenceConfig[0];
                expect(zeroLevelConfig.start).to.be.equal(10);
            });
        });
    });

    describe("#prepForXml", () => {
        it("should write each definition once, in order, when written again", () => {
            const numbering = new Numbering({ config: [{ reference: "test-reference", levels: [{ level: 0 }] }] });

            numbering.createConcreteNumberingInstance("test-reference", 0);
            new Formatter().format(numbering);
            // Such as a list first used in a header, which is written after the document
            numbering.createConcreteNumberingInstance("test-reference", 1);
            const tree = new Formatter().format(numbering);

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const names = tree["w:numbering"].map((element: any) => Object.keys(element)[0]);
            expect(names).to.deep.equal(["_attr", "w:abstractNum", "w:abstractNum", "w:num", "w:num", "w:num"]);
        });
    });

    describe("lists that paragraphs give the definitions of", () => {
        it("should write each list once, in a document with no numbering option, with the paragraphs' list ids", async () => {
            const roman = { reference: "roman", levels: [{ level: 0, format: LevelFormat.UPPER_ROMAN, text: "%1." }] };
            const letters = { reference: "letters", levels: [{ level: 0, format: LevelFormat.LOWER_LETTER, text: "%1)", start: 3 }] };
            const file = new File({
                sections: [
                    {
                        children: [
                            new Paragraph({ text: "One", numbering: { reference: roman, level: 0 } }),
                            new Paragraph({ text: "Two", numbering: { reference: roman, level: 0 } }),
                            new Table({
                                rows: [
                                    new TableRow({
                                        children: [
                                            new TableCell({
                                                children: [new Paragraph({ text: "Cell", numbering: { reference: letters, level: 0 } })],
                                            }),
                                        ],
                                    }),
                                ],
                            }),
                        ],
                    },
                ],
            });

            const files = unzip(await Packer.toBuffer(file));
            const document = textOf(files, "word/document.xml")!;
            const numbering = textOf(files, "word/numbering.xml")!;

            expect([...document.matchAll(/<w:numId w:val="([^"]*)"\/>/g)].map(([, id]) => id)).to.deep.equal(["2", "2", "3"]);
            expect(numbering.split("<w:abstractNum ").length - 1).to.equal(3);
            expect(numbering).to.match(/<w:num w:numId="2"><w:abstractNumId w:val="\d+"\/>/);
            expect(numbering).to.contain('<w:numFmt w:val="upperRoman"/>');
            expect(numbering).to.contain('<w:lvlText w:val="%1)"/>');
            expect(numbering).to.contain('<w:startOverride w:val="3"/>');
        });

        it("should write the lists again when the document is packed again", async () => {
            const roman = { reference: "roman", levels: [{ level: 0, format: LevelFormat.UPPER_ROMAN, text: "%1." }] };
            const file = new File({
                sections: [{ children: [new Paragraph({ text: "One", numbering: { reference: roman, level: 0 } })] }],
            });

            const first = textOf(unzip(await Packer.toBuffer(file)), "word/numbering.xml")!;
            const second = textOf(unzip(await Packer.toBuffer(file)), "word/numbering.xml")!;

            expect(second).to.equal(first);
            expect(second.split("<w:abstractNum ").length - 1).to.equal(2);
        });
    });

    describe("external numbering", () => {
        // A numbering part as Word writes one: its definitions' ids start at 0, its lists' at 1, and it declares
        // namespaces docx's numbering part doesn't, which it makes ignorable
        const externalNumbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" xmlns:w16se="http://schemas.microsoft.com/office/word/2015/wordml/symex" mc:Ignorable="w15 w16se">
    <w:numPicBullet w:numPicBulletId="0"><w:pict/></w:numPicBullet>
    <w:abstractNum w:abstractNumId="0" w15:restartNumberingAfterBreak="0">
        <w:multiLevelType w:val="multilevel"/>
        <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:pStyle w:val="Heading1"/><w:lvlText w:val="%1"/></w:lvl>
    </w:abstractNum>
    <w:abstractNum w:abstractNumId="3">
        <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="upperRoman"/><w:lvlText w:val="%1."/></w:lvl>
    </w:abstractNum>
    <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
    <w:num w:numId="4"><w:abstractNumId w:val="3"/></w:num>
    <w:numIdMacAtCleanup w:val="2"/>
</w:numbering>`;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const childrenOf = (numbering: Numbering): readonly any[] => new Formatter().format(numbering)["w:numbering"];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const idsOf = (children: readonly any[], name: string, attribute: string): readonly (string | number)[] =>
            children.filter((child) => name in child).map((child) => child[name][0]._attr[attribute]);

        it("should write its definitions and lists with their own ids, before docx's own, which take the ids after theirs", () => {
            const numbering = new Numbering(
                { config: [{ reference: "my-list", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1." }] }] },
                externalNumbering,
            );
            numbering.createConcreteNumberingInstance("my-list", 0);
            numbering.createConcreteNumberingInstance("my-list", 1);

            const children = childrenOf(numbering);
            // The definitions, then the lists, as CT_Numbering has them. Its picture bullets and numIdMacAtCleanup are left out
            expect(children.slice(1).map((child) => Object.keys(child)[0])).to.deep.equal([
                "w:abstractNum",
                "w:abstractNum",
                "w:abstractNum",
                "w:abstractNum",
                "w:num",
                "w:num",
                "w:num",
                "w:num",
                "w:num",
            ]);
            // The bullet list's definition, then my-list's
            expect(idsOf(children, "w:abstractNum", "w:abstractNumId")).to.deep.equal(["0", "3", 4, 5]);
            // The bullet list, then my-list's two instances
            expect(idsOf(children, "w:num", "w:numId")).to.deep.equal(["1", "4", 5, 6, 7]);
            expect(numbering.ConcreteNumbering.map(({ reference, numId }) => [reference, numId])).to.deep.equal([
                ["default-bullet-numbering", 5],
                ["my-list", 6],
                ["my-list", 7],
            ]);
            // Its lists keep their definitions
            expect(children[6]).to.deep.equal({
                "w:num": [{ _attr: { "w:numId": "4" } }, { "w:abstractNumId": { _attr: { "w:val": "3" } } }],
            });
        });

        it("should declare its namespaces, and those of docx's definitions it doesn't, with both ignorable", () => {
            const [{ _attr: attributes }] = childrenOf(new Numbering({ config: [] }, externalNumbering));

            expect(attributes).to.include({
                "xmlns:w16se": "http://schemas.microsoft.com/office/word/2015/wordml/symex",
                "xmlns:w14": "http://schemas.microsoft.com/office/word/2010/wordml",
                "xmlns:wp14": "http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing",
                "mc:Ignorable": "w15 w16se w14 wp14",
            });
        });

        it("should write docx's lists with their usual ids and namespaces when it has no lists or attributes", () => {
            const children = childrenOf(new Numbering({ config: [] }, "<w:numbering/>"));

            expect(children[0]._attr).to.include({
                "xmlns:w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
                "mc:Ignorable": "w14 w15 wp14",
            });
            expect(idsOf(children, "w:abstractNum", "w:abstractNumId")).to.deep.equal([1]);
            expect(idsOf(children, "w:num", "w:numId")).to.deep.equal([1]);
        });

        it("should keep the lists that external styles number their paragraphs in, and give bullets and docx's lists others", async () => {
            const file = new File({
                externalStyles: `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:style w:type="paragraph" w:styleId="Heading1">
        <w:name w:val="heading 1"/>
        <w:pPr><w:numPr><w:numId w:val="1"/></w:numPr><w:outlineLvl w:val="0"/></w:pPr>
    </w:style>
</w:styles>`,
                externalNumbering,
                numbering: { config: [{ reference: "my-list", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1." }] }] },
                sections: [
                    {
                        children: [
                            new Paragraph({ text: "Numbered by its style", heading: HeadingLevel.HEADING_1 }),
                            new Paragraph({ text: "A bullet", bullet: { level: 0 } }),
                            new Paragraph({ text: "In my-list", numbering: { reference: "my-list", level: 0 } }),
                        ],
                    },
                ],
            });

            const files = unzip(await Packer.toBuffer(file));
            const document = textOf(files, "word/document.xml")!;
            const numbering = textOf(files, "word/numbering.xml")!;

            expect(textOf(files, "word/styles.xml")).to.contain('<w:numPr><w:numId w:val="1"/></w:numPr>');
            expect(numbering).to.contain('<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>');
            // The bullet list and my-list, after the external numbering's lists
            expect([...document.matchAll(/<w:numId w:val="([^"]*)"\/>/g)].map(([, id]) => id)).to.deep.equal(["5", "6"]);
            expect(numbering).to.match(/<w:num w:numId="5"><w:abstractNumId w:val="4"\/>/);
            expect(numbering).to.match(/<w:num w:numId="6"><w:abstractNumId w:val="5"\/>/);
        });

        it("should leave out picture bullets and the references to them, which Word can't open the document with", () => {
            const pictured = `<w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="\uF0B7"/><w:lvlPicBulletId w:val="0"/></w:lvl>`;
            const children = childrenOf(
                new Numbering(
                    { config: [] },
                    `<w:numbering xmlns:w="main"><w:numPicBullet w:numPicBulletId="0"><w:pict/></w:numPicBullet><w:abstractNum w:abstractNumId="0">${pictured}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/><w:lvlOverride w:ilvl="0">${pictured}</w:lvlOverride></w:num></w:numbering>`,
                ),
            );
            const written = JSON.stringify(children);

            expect(written).not.to.contain("w:numPicBullet");
            expect(written).not.to.contain("w:lvlPicBulletId");
            // The levels keep the bullet Word gives them for applications without pictures
            expect(written.split('"w:lvlText":{"_attr":{"w:val":"\uF0B7"}}').length - 1).to.equal(2);
        });

        it("should say what to give it when it isn't a numbering part", () => {
            expect(() => new Numbering({ config: [] }, "")).to.throw("externalNumbering has no numbering element (w:numbering)");
            expect(() => new Numbering({ config: [] }, "<w:styles/>")).to.throw("Give it the contents of a numbering.xml");
        });
    });
});
