// Phonetic guides (ruby), small text over other text that says how to read it: furigana over kanji, and pinyin over Chinese
// cspell:ignore furigana

import * as fs from "fs";
import { Document, Packer, Paragraph, RubyRun, TextRun } from "docx";

// A Chinese font and language, as the document's are Japanese
const chinese = { font: { ascii: "Calibri", hAnsi: "Calibri", eastAsia: "SimSun" }, language: { eastAsia: "zh-CN" } };

const doc = new Document({
    styles: {
        default: {
            document: {
                run: {
                    font: { ascii: "Calibri", hAnsi: "Calibri", eastAsia: "MS Mincho" },
                    language: { eastAsia: "ja-JP" },
                    size: 24,
                },
            },
        },
    },
    sections: [
        {
            children: [
                // Furigana over the kanji of a sentence, whose kana need none
                new Paragraph({
                    children: [
                        new RubyRun({ text: "東京", ruby: "とうきょう", size: 24 }),
                        new TextRun("に"),
                        new RubyRun({ text: "行", ruby: "い", size: 24 }),
                        new TextRun("く。"),
                    ],
                }),
                // Pinyin over each Chinese character
                new Paragraph({
                    children: [
                        new RubyRun({ text: "你", ruby: "nǐ", size: 24, ...chinese }),
                        new RubyRun({ text: "好", ruby: "hǎo", size: 24, ...chinese }),
                        new TextRun({ text: "，", ...chinese }),
                        new RubyRun({ text: "北", ruby: "běi", size: 24, ...chinese }),
                        new RubyRun({ text: "京", ruby: "jīng", size: 24, ...chinese }),
                        new TextRun({ text: "！", ...chinese }),
                    ],
                }),
                // A guide wider than its text, which takes the guide's width
                new Paragraph({
                    children: [
                        new TextRun("その"),
                        new RubyRun({ text: "志", ruby: "こころざし", size: 24 }),
                        new TextRun("は"),
                        new RubyRun({ text: "高", ruby: "たか", size: 24 }),
                        new TextRun("い。"),
                    ],
                }),
                // The guide is half the size of its text, and goes up with it
                ...[16, 24, 36, 72].map(
                    (size) =>
                        new Paragraph({
                            children: [
                                new TextRun({ text: `${size / 2}pt: `, size }),
                                new RubyRun({ text: "漢字", ruby: "かんじ", size }),
                                new TextRun({ text: "を", size }),
                                new RubyRun({ text: "読", ruby: "よ", size }),
                                new TextRun({ text: "む", size }),
                            ],
                        }),
                ),
                // Text formatting goes on the guide and its text alike
                new Paragraph({
                    children: [
                        new TextRun("A guide in a line of English: "),
                        new RubyRun({ text: "日本", ruby: "にほん", size: 24, bold: true, color: "C00000" }),
                        new TextRun(" is Japan."),
                    ],
                }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
