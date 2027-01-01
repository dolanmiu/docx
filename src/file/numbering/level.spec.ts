import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { AlignmentType } from "..";
import { Level, LevelFormat, LevelSuffix } from "./level";

describe("Level", () => {
    describe("#constructor", () => {
        it("should throw an error if level exceeds 8, as Word can't open a tenth level", () => {
            expect(
                () =>
                    new Level({
                        level: 9,
                        format: LevelFormat.BULLET,
                        text: "test",
                        alignment: AlignmentType.BOTH,
                        start: 3,
                        style: { run: {}, paragraph: {} },
                        suffix: LevelSuffix.SPACE,
                    }),
            ).to.throw("Level cannot be greater than 8");
        });

        it("should write level 8, the last of Word's nine levels", () => {
            const tree = new Formatter().format(new Level({ level: 8 }));

            expect(tree["w:lvl"]).to.deep.include({ _attr: { "w:ilvl": 8, "w:tentative": 1 } });
        });
    });

    it("writes its children in the schema's order", () => {
        const tree = new Formatter().format(
            new Level({
                level: 0,
                format: LevelFormat.DECIMAL,
                text: "%1.",
                suffix: LevelSuffix.SPACE,
                isLegalNumberingStyle: true,
                style: { style: "ListHeading", paragraph: { indent: { left: 720 } }, run: { bold: true } },
            }),
        );

        expect(tree["w:lvl"].map((child: object) => Object.keys(child)[0])).to.deep.equal([
            "w:start",
            "w:numFmt",
            "w:pStyle",
            "w:isLgl",
            "w:suff",
            "w:lvlText",
            "w:lvlJc",
            "w:pPr",
            "w:rPr",
            "_attr",
        ]);
    });

    it("should turn off the space between East Asian text and the Latin letters and numbers beside it in a level", () => {
        const tree = new Formatter().format(
            new Level({
                level: 0,
                style: { paragraph: { autoSpaceLatinAndEastAsianText: false, autoSpaceEastAsianText: false } },
            }),
        );

        expect(tree["w:lvl"].find((child: object) => "w:pPr" in child)).to.deep.equal({
            "w:pPr": [{ "w:autoSpaceDE": { _attr: { "w:val": false } } }, { "w:autoSpaceDN": { _attr: { "w:val": false } } }],
        });
    });

    it("leaves highlight, math and revision out of its run properties, since Office doesn't allow them for a number", () => {
        const tree = new Formatter().format(
            new Level({
                level: 0,
                style: {
                    run: {
                        bold: true,
                        highlight: "yellow",
                        math: true,
                        revision: { id: 1, author: "Firstname Lastname", date: "123", bold: false },
                    },
                },
            }),
        );

        expect(tree["w:lvl"].find((child: object) => "w:rPr" in child)).to.deep.equal({ "w:rPr": [{ "w:b": {} }, { "w:bCs": {} }] });
    });

    it("writes the custom format of LevelFormat.CUSTOM", () => {
        const level = new Level({ level: 0, format: LevelFormat.CUSTOM, customFormat: "0001, 0002, 0003, ...", text: "[%1]" });
        expect(new Formatter().format(level)["w:lvl"]).toContainEqual({
            "w:numFmt": { _attr: { "w:val": "custom", "w:format": "0001, 0002, 0003, ..." } },
        });
    });

    describe("alignment", () => {
        const levelAlignment = (alignment: (typeof AlignmentType)[keyof typeof AlignmentType]): unknown =>
            new Formatter().format(new Level({ level: 0, alignment }))["w:lvl"].find((child: object) => "w:lvlJc" in child);

        it("writes left, center and right as they are, since they're the only values Office allows for a level", () => {
            expect(levelAlignment(AlignmentType.LEFT)).to.deep.equal({ "w:lvlJc": { _attr: { "w:val": "left" } } });
            expect(levelAlignment(AlignmentType.CENTER)).to.deep.equal({ "w:lvlJc": { _attr: { "w:val": "center" } } });
            expect(levelAlignment(AlignmentType.RIGHT)).to.deep.equal({ "w:lvlJc": { _attr: { "w:val": "right" } } });
        });

        it("writes start as left and end as right", () => {
            expect(levelAlignment(AlignmentType.START)).to.deep.equal({ "w:lvlJc": { _attr: { "w:val": "left" } } });
            expect(levelAlignment(AlignmentType.END)).to.deep.equal({ "w:lvlJc": { _attr: { "w:val": "right" } } });
        });

        it("writes the justified alignments as left", () => {
            expect(levelAlignment(AlignmentType.JUSTIFIED)).to.deep.equal({ "w:lvlJc": { _attr: { "w:val": "left" } } });
            expect(levelAlignment(AlignmentType.DISTRIBUTE)).to.deep.equal({ "w:lvlJc": { _attr: { "w:val": "left" } } });
            expect(levelAlignment(AlignmentType.THAI_DISTRIBUTE)).to.deep.equal({ "w:lvlJc": { _attr: { "w:val": "left" } } });
        });
    });

    describe("restartAfterLevel", () => {
        it("should count the level from 1, with 0 for never, after the level's format", () => {
            const restartOf = (restartAfterLevel: number | false): object =>
                new Formatter().format(new Level({ level: 2, format: LevelFormat.DECIMAL, restartAfterLevel }))["w:lvl"][2];
            expect(restartOf(0)).to.deep.equal({ "w:lvlRestart": { _attr: { "w:val": 1 } } });
            expect(restartOf(1)).to.deep.equal({ "w:lvlRestart": { _attr: { "w:val": 2 } } });
            expect(restartOf(false)).to.deep.equal({ "w:lvlRestart": { _attr: { "w:val": 0 } } });
        });
    });

    describe("isLegalNumberingStyle", () => {
        it("should work", () => {
            const concreteNumbering = new Level({
                level: 8,
                isLegalNumberingStyle: true,
            });
            const tree = new Formatter().format(concreteNumbering);
            expect(tree).to.deep.equal({
                "w:lvl": [
                    {
                        "w:start": {
                            _attr: {
                                "w:val": 1,
                            },
                        },
                    },
                    {
                        "w:isLgl": {},
                    },
                    {
                        "w:lvlJc": {
                            _attr: {
                                "w:val": "left",
                            },
                        },
                    },
                    {
                        _attr: {
                            "w:tentative": 1,
                            "w:ilvl": 8,
                        },
                    },
                ],
            });
        });

        it("should create a paragraph style inside w:lvl", () => {
            const concreteNumbering = new Level({
                level: 0,
                style: {
                    style: "my-list-style",
                },
            });
            const tree = new Formatter().format(concreteNumbering);

            expect(tree["w:lvl"]).toContainEqual({
                "w:pStyle": {
                    _attr: {
                        "w:val": "my-list-style",
                    },
                },
            });
        });
    });
});
