import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { type ISettingsOptions, Settings } from "./settings";

describe("Settings", () => {
    describe("#constructor", () => {
        it("should create a empty Settings with correct rootKey", () => {
            const settings = new Settings({});
            const tree = new Formatter().format(settings);

            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");
        });

        it("should add updateFields setting", () => {
            const settings = new Settings({
                updateFields: true,
            });

            const tree = new Formatter().format(settings);
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");

            expect(tree["w:settings"]).to.deep.include({
                "w:updateFields": {},
            });
        });

        it("should indicate modern word compatibility by default", () => {
            const settings = new Settings({});

            const tree = new Formatter().format(settings);
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");

            const compat = tree["w:settings"][3];
            expect(compat).to.be.an("object").with.keys("w:compat");
            expect(compat["w:compat"]).to.deep.include({
                "w:compatSetting": {
                    _attr: {
                        "w:val": 15,
                        "w:uri": "http://schemas.microsoft.com/office/word",
                        "w:name": "compatibilityMode",
                    },
                },
            });
        });

        it("should add embedTrueTypeFonts setting", () => {
            const settings = new Settings({
                embedFonts: true,
            });

            const tree = new Formatter().format(settings);
            expect(tree["w:settings"]).to.deep.include({
                "w:embedTrueTypeFonts": {},
            });
        });

        it.each([
            [{ hideSpellingErrors: true }, [{ "w:hideSpellingErrors": {} }]],
            [{ hideSpellingErrors: false }, [{ "w:hideSpellingErrors": { _attr: { "w:val": false } } }]],
            [{ hideGrammaticalErrors: true }, [{ "w:hideGrammaticalErrors": {} }]],
            [{ hideGrammaticalErrors: false }, [{ "w:hideGrammaticalErrors": { _attr: { "w:val": false } } }]],
            [{}, []],
        ] as const)("should write the proofing settings for %j", (options, expected) => {
            const tree = new Formatter().format(new Settings(options));
            const proofingSettings = (tree["w:settings"] as readonly Record<string, unknown>[]).filter(
                (child) => "w:hideSpellingErrors" in child || "w:hideGrammaticalErrors" in child,
            );
            expect(proofingSettings).to.deep.equal(expected);
        });

        it("should write the proofing settings between mirrorMargins and trackRevisions", () => {
            const settings = new Settings({
                multiplePages: { type: "mirrorMargins" },
                hideSpellingErrors: true,
                hideGrammaticalErrors: true,
                trackRevisions: true,
            });

            const tree = new Formatter().format(settings);
            expect(tree["w:settings"].slice(2, 6)).to.deep.equal([
                { "w:mirrorMargins": {} },
                { "w:hideSpellingErrors": {} },
                { "w:hideGrammaticalErrors": {} },
                { "w:trackRevisions": {} },
            ]);
        });

        it("should add trackRevisions setting", () => {
            const settings = new Settings({
                trackRevisions: true,
            });

            const tree = new Formatter().format(settings);
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");

            expect(tree["w:settings"]).to.deep.include({
                "w:trackRevisions": {},
            });
        });

        it("should protect the document", () => {
            const settings = new Settings({
                protection: { type: "comments" },
            });

            const tree = new Formatter().format(settings);
            expect(tree["w:settings"]).to.deep.include({
                "w:documentProtection": { _attr: { "w:edit": "comments", "w:enforcement": true } },
            });
        });

        it("should write each choice of Word's Multiple pages as its setting, and nothing for Normal", () => {
            const elementsOf = (settings: Settings): readonly string[] =>
                (new Formatter().format(settings)["w:settings"] as readonly Record<string, unknown>[]).map(
                    (child) => Object.keys(child)[0],
                );
            const without = elementsOf(new Settings({}));

            expect(elementsOf(new Settings({ multiplePages: { type: "normal" } }))).to.deep.equal(without);
            expect(new Formatter().format(new Settings({ multiplePages: { type: "mirrorMargins" } }))["w:settings"]).to.deep.include({
                "w:mirrorMargins": {},
            });
            expect(new Formatter().format(new Settings({ multiplePages: { type: "twoPagesPerSheet" } }))["w:settings"]).to.deep.include({
                "w:printTwoOnOne": {},
            });
            const bookFold = new Formatter().format(new Settings({ multiplePages: { type: "bookFold", sheetsPerBooklet: 8 } }))[
                "w:settings"
            ];
            expect(bookFold).to.deep.include({ "w:bookFoldPrinting": {} });
            expect(bookFold).to.deep.include({ "w:bookFoldPrintingSheets": { _attr: { "w:val": 8 } } });
            expect(new Formatter().format(new Settings({ multiplePages: { type: "reverseBookFold" } }))["w:settings"]).to.deep.include({
                "w:bookFoldRevPrinting": {},
            });
        });

        it("should write a whole number of pages in each booklet", () => {
            const settings = new Settings({ multiplePages: { type: "bookFold", sheetsPerBooklet: 8.5 } });
            expect(new Formatter().format(settings)["w:settings"]).to.deep.include({
                "w:bookFoldPrintingSheets": { _attr: { "w:val": 8 } },
            });
        });

        it("should leave out the number of pages in each booklet, and all the pages are in one, unless it is given", () => {
            const elements = (
                new Formatter().format(new Settings({ multiplePages: { type: "bookFold" } }))["w:settings"] as readonly Record<
                    string,
                    unknown
                >[]
            ).map((child) => Object.keys(child)[0]);

            expect(elements).to.include("w:bookFoldPrinting");
            expect(elements).to.not.include("w:bookFoldPrintingSheets");
        });

        it("should add compatibility setting with default compatability version", () => {
            const settings = new Settings({
                compatibility: {},
            });

            const tree = new Formatter().format(settings);
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");

            expect(tree["w:settings"]).to.deep.include({
                "w:compat": [
                    {
                        "w:compatSetting": {
                            _attr: {
                                "w:name": "compatibilityMode",
                                "w:uri": "http://schemas.microsoft.com/office/word",
                                "w:val": 15,
                            },
                        },
                    },
                ],
            });
        });

        it("should add compatibility setting with version", () => {
            const settings = new Settings({
                compatibility: {
                    version: 99,
                },
            });

            const tree = new Formatter().format(settings);
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");

            expect(tree["w:settings"]).to.deep.include({
                "w:compat": [
                    {
                        "w:compatSetting": {
                            _attr: {
                                "w:name": "compatibilityMode",
                                "w:uri": "http://schemas.microsoft.com/office/word",
                                "w:val": 99,
                            },
                        },
                    },
                ],
            });
        });

        it("should write a half-inch defaultTabStop when none is given, as Pages puts no tab stops without one", () => {
            const tree = new Formatter().format(new Settings({}));
            expect(tree["w:settings"]).to.deep.include({
                "w:defaultTabStop": {
                    _attr: {
                        "w:val": 720,
                    },
                },
            });
        });

        it("should add defaultTabStop setting with version", () => {
            const settings = new Settings({
                defaultTabStop: 100,
            });

            const tree = new Formatter().format(settings);
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");
            expect(tree["w:settings"]).to.deep.include({
                "w:defaultTabStop": {
                    _attr: {
                        "w:val": 100,
                    },
                },
            });
        });

        it("should write whole numbers for the default tab stop and hyphenation", () => {
            const settings = new Settings({
                defaultTabStop: 708.66,
                hyphenation: { hyphenationZone: 425.2, consecutiveHyphenLimit: 2.5 },
            });

            const tree = new Formatter().format(settings);
            expect(tree["w:settings"]).to.deep.include({ "w:defaultTabStop": { _attr: { "w:val": 708 } } });
            expect(tree["w:settings"]).to.deep.include({ "w:hyphenationZone": { _attr: { "w:val": 425 } } });
            expect(tree["w:settings"]).to.deep.include({ "w:consecutiveHyphenLimit": { _attr: { "w:val": 2 } } });
        });

        it("should write strings as given for the default tab stop and hyphenation, as JavaScript callers can pass them", () => {
            const settings = new Settings({
                defaultTabStop: "0.0000001in",
                hyphenation: { hyphenationZone: "425", consecutiveHyphenLimit: "2" },
            } as never);

            const tree = new Formatter().format(settings);
            expect(tree["w:settings"]).to.deep.include({ "w:defaultTabStop": { _attr: { "w:val": "0.0000001in" } } });
            expect(tree["w:settings"]).to.deep.include({ "w:hyphenationZone": { _attr: { "w:val": "425" } } });
            expect(tree["w:settings"]).to.deep.include({ "w:consecutiveHyphenLimit": { _attr: { "w:val": "2" } } });
        });

        it.each(["doNotCompress", "compressPunctuation", "compressPunctuationAndJapaneseKana"] as const)(
            "should write characterSpacingControl %s",
            (characterSpacingControl) => {
                const tree = new Formatter().format(new Settings({ characterSpacingControl }));
                expect(tree["w:settings"]).to.deep.include({
                    "w:characterSpacingControl": { _attr: { "w:val": characterSpacingControl } },
                });
            },
        );

        it("should add autoHyphenation setting", () => {
            const options = {
                hyphenation: {
                    autoHyphenation: true,
                },
            };

            const tree = new Formatter().format(new Settings(options));
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");
            expect(tree["w:settings"]).to.deep.include({
                "w:autoHyphenation": {},
            });
        });

        it("should add doNotHyphenateCaps setting", () => {
            const options = {
                hyphenation: {
                    doNotHyphenateCaps: true,
                },
            };

            const tree = new Formatter().format(new Settings(options));
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");
            expect(tree["w:settings"]).to.deep.include({
                "w:doNotHyphenateCaps": {},
            });
        });

        it("should add hyphenationZone setting", () => {
            const options = {
                hyphenation: {
                    hyphenationZone: 200,
                },
            };

            const tree = new Formatter().format(new Settings(options));
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");
            expect(tree["w:settings"]).to.deep.include({
                "w:hyphenationZone": {
                    _attr: {
                        "w:val": 200,
                    },
                },
            });
        });

        it("should add consecutiveHyphenLimit setting", () => {
            const options = {
                hyphenation: {
                    consecutiveHyphenLimit: 3,
                },
            };

            const tree = new Formatter().format(new Settings(options));
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");
            expect(tree["w:settings"]).to.deep.include({
                "w:consecutiveHyphenLimit": {
                    _attr: {
                        "w:val": 3,
                    },
                },
            });
        });

        it("should write every setting in the schema's order, whatever order the options are given in", () => {
            const settings = new Settings({
                updateFields: true,
                multiplePages: { type: "twoPagesPerSheet" },
                characterSpacingControl: "compressPunctuation",
                evenAndOddHeaders: true,
                hyphenation: {
                    doNotHyphenateCaps: true,
                    hyphenationZone: 200,
                    consecutiveHyphenLimit: 3,
                    autoHyphenation: true,
                },
                defaultTabStop: 100,
                protection: { type: "readOnly" },
                trackRevisions: true,
                embedFonts: true,
            });

            const tree = new Formatter().format(settings);
            const elements = (tree["w:settings"] as readonly Record<string, unknown>[]).map((child) => Object.keys(child)[0]);
            expect(elements).to.deep.equal([
                "_attr",
                "w:displayBackgroundShape",
                "w:embedTrueTypeFonts",
                "w:trackRevisions",
                "w:documentProtection",
                "w:defaultTabStop",
                "w:autoHyphenation",
                "w:consecutiveHyphenLimit",
                "w:hyphenationZone",
                "w:doNotHyphenateCaps",
                "w:evenAndOddHeaders",
                "w:characterSpacingControl",
                "w:printTwoOnOne",
                "w:updateFields",
                "w:compat",
            ]);
        });

        it("should write the Multiple pages settings at their places in the schema's order", () => {
            const elementsOf = (multiplePages: ISettingsOptions["multiplePages"]): readonly string[] =>
                (
                    new Formatter().format(
                        new Settings({
                            multiplePages,
                            embedFonts: true,
                            trackRevisions: true,
                            evenAndOddHeaders: true,
                            updateFields: true,
                        }),
                    )["w:settings"] as readonly Record<string, unknown>[]
                )
                    .map((child) => Object.keys(child)[0])
                    .filter((name) => name !== "_attr" && name !== "w:displayBackgroundShape" && name !== "w:defaultTabStop");

            expect(elementsOf({ type: "mirrorMargins" })).to.deep.equal([
                "w:embedTrueTypeFonts",
                "w:mirrorMargins",
                "w:trackRevisions",
                "w:evenAndOddHeaders",
                "w:updateFields",
                "w:compat",
            ]);
            expect(elementsOf({ type: "bookFold", sheetsPerBooklet: 4 })).to.deep.equal([
                "w:embedTrueTypeFonts",
                "w:trackRevisions",
                "w:evenAndOddHeaders",
                "w:bookFoldPrinting",
                "w:bookFoldPrintingSheets",
                "w:updateFields",
                "w:compat",
            ]);
            expect(elementsOf({ type: "reverseBookFold", sheetsPerBooklet: 4 })).to.deep.equal([
                "w:embedTrueTypeFonts",
                "w:trackRevisions",
                "w:evenAndOddHeaders",
                "w:bookFoldRevPrinting",
                "w:bookFoldPrintingSheets",
                "w:updateFields",
                "w:compat",
            ]);
            expect(elementsOf({ type: "twoPagesPerSheet" })).to.deep.equal([
                "w:embedTrueTypeFonts",
                "w:trackRevisions",
                "w:evenAndOddHeaders",
                "w:printTwoOnOne",
                "w:updateFields",
                "w:compat",
            ]);
        });

        it("should write the languages of the theme's fonts after the compatibility settings, in the schema's order", () => {
            const tree = new Formatter().format(
                new Settings({ themeFontLanguage: { value: "en-US", eastAsia: "ja-JP", bidirectional: "ar-SA" } }),
            );
            expect(tree["w:settings"].slice(-2).map((child: object) => Object.keys(child)[0])).to.deep.equal([
                "w:compat",
                "w:themeFontLang",
            ]);
            expect(tree["w:settings"].at(-1)).to.deep.equal({
                "w:themeFontLang": { _attr: { "w:val": "en-US", "w:eastAsia": "ja-JP", "w:bidi": "ar-SA" } },
            });
        });

        // TODO: Remove when deprecating compatibilityModeVersion
        it("should add compatibility setting with legacy version", () => {
            const settings = new Settings({
                compatibilityModeVersion: 99,
            });

            const tree = new Formatter().format(settings);
            expect(Object.keys(tree)).has.length(1);
            expect(tree["w:settings"]).to.be.an("array");

            expect(tree["w:settings"]).to.deep.include({
                "w:compat": [
                    {
                        "w:compatSetting": {
                            _attr: {
                                "w:name": "compatibilityMode",
                                "w:uri": "http://schemas.microsoft.com/office/word",
                                "w:val": 99,
                            },
                        },
                    },
                ],
            });
        });
    });
});
