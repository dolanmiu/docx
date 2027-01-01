import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { DeletedTextRun } from "@file/track-revision";

import { RubyRun } from "./ruby-run";

const value = (val: number | string): object => ({ _attr: { "w:val": val } });
const run = (text: string, ...properties: readonly object[]): object => ({
    "w:r": [...(properties.length > 0 ? [{ "w:rPr": properties }] : []), { "w:t": [{ _attr: { "xml:space": "preserve" } }, text] }],
});

describe("RubyRun", () => {
    it("should write the text with its guide over it, at half its size", () => {
        const size = (halfPoints: number): readonly object[] => [{ "w:sz": value(halfPoints) }, { "w:szCs": value(halfPoints) }];
        expect(new Formatter().format(new RubyRun({ text: "漢字", ruby: "かんじ", size: 24 }))).to.deep.equal({
            "w:r": [
                { "w:rPr": size(24) },
                {
                    "w:ruby": [
                        {
                            "w:rubyPr": [
                                { "w:rubyAlign": value("distributeSpace") },
                                { "w:hps": value(12) },
                                { "w:hpsRaise": value(22) },
                                { "w:hpsBaseText": value(24) },
                                { "w:lid": value("ja-JP") },
                            ],
                        },
                        { "w:rt": [run("かんじ", ...size(12))] },
                        { "w:rubyBase": [run("漢字", ...size(24))] },
                    ],
                },
            ],
        });
    });

    it("should be written as deleted in a DeletedTextRun", () => {
        const change = { id: 1, author: "Author", date: "2024-01-15T10:30:00Z" };
        const tree = new Formatter().format(
            new DeletedTextRun({ ...change, children: [new RubyRun({ text: "漢字", ruby: "かんじ", size: 20 })] }),
        );
        expect(JSON.stringify(tree).match(/w:(t|delText)"/g)).to.deep.equal(['w:delText"', 'w:delText"']);
    });

    it("should take the text's language", () => {
        const propertiesOf = (language: {
            readonly value?: string;
            readonly eastAsia?: string;
            readonly bidirectional?: string;
        }): readonly object[] =>
            new Formatter().format(new RubyRun({ text: "漢字", ruby: "hànzì", size: 20, language }))["w:r"][1]["w:ruby"][0]["w:rubyPr"];
        expect(propertiesOf({ value: "en-US", eastAsia: "zh-CN" })[4]).to.deep.equal({ "w:lid": value("zh-CN") });
        expect(propertiesOf({ value: "zh-TW" })[4]).to.deep.equal({ "w:lid": value("zh-TW") });
        expect(propertiesOf({ bidirectional: "ar" })[4]).to.deep.equal({ "w:lid": value("ar") });
    });
});
