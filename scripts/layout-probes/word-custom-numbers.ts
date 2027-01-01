// cspell:ignore αϡϟθ
/**
 * Probes of how Word writes list numbers in custom number formats (`w:numFmt` of `custom`, with the format's first numbers
 * in `w:format`), as docx's `customFormat` gives them. Each list has one paragraph, whose text names its probe and the
 * number it starts at.
 *
 * Z2 to Z5: zeros in front, up to 2, 3, 4 and 5 digits
 * Z6: up to 6 digits, which isn't a format of Word's
 * ZE, ZN: 4 digits, written with an ellipsis character, and with no dots, unlike Word's own
 * NO: a custom format that doesn't say which
 * DF: a decimal format with the first numbers of a custom one
 * GL, GU: Greek numerals, lowercase and uppercase
 *
 * `word-custom-numbers.docx` is the document saved from Word 16 for Mac on 2027-01-01. Word put the formats of Z3 to
 * Z5, GL and GU in an `mc:AlternateContent` with `decimal` as its fallback, and wrote Z2's as `decimalZero`.
 * `word-custom-numbers.applescript` reads the numbers from Word: it writes the zeros of Z2 to Z5, and 0 as 00, 000 and so on, with nothing in front of a longer number, such as 12345.
 * Z6, ZE, ZN, NO and DF are decimal numbers. GL 6 is στ and GL 999 is ϡϟθ. GL 0 is a space, GL 1000 is ,α, GL 1999 is
 * ,αϡϟθ and GL 10000 is α again. GU is the same in capitals.
 *
 * Usage: npm run run-ts -- scripts/layout-probes/word-custom-numbers.ts, which writes
 * build/word-probes/word-custom-numbers.docx
 */
import * as fs from "fs";
import { AlignmentType, Document, LevelFormat, Packer, Paragraph } from "docx";

const ZEROS = [0, 1, 2, 9, 10, 11, 99, 100, 101, 999, 1000, 9999, 10000, 12345, 32767];
const FEW = [1, 10, 100];
const GREEK = [
    0,
    ...Array.from({ length: 9 }, (_, index) => index + 1),
    11,
    16,
    ...Array.from({ length: 9 }, (_, index) => (index + 1) * 10),
    ...Array.from({ length: 9 }, (_, index) => (index + 1) * 100),
    101,
    666,
    999,
    1000,
    1999,
    10000,
];

const PROBES: readonly {
    readonly id: string;
    readonly format?: (typeof LevelFormat)[keyof typeof LevelFormat];
    readonly customFormat?: string;
    readonly starts: readonly number[];
}[] = [
    { id: "Z2", customFormat: "01, 02, 03, ...", starts: ZEROS },
    { id: "Z3", customFormat: "001, 002, 003, ...", starts: ZEROS },
    { id: "Z4", customFormat: "0001, 0002, 0003, ...", starts: ZEROS },
    { id: "Z5", customFormat: "00001, 00002, 00003, ...", starts: ZEROS },
    { id: "Z6", customFormat: "000001, 000002, 000003, ...", starts: FEW },
    { id: "ZE", customFormat: "0001, 0002, 0003, …", starts: FEW },
    { id: "ZN", customFormat: "0001, 0002, 0003", starts: FEW },
    { id: "NO", starts: FEW },
    { id: "DF", format: LevelFormat.DECIMAL, customFormat: "0001, 0002, 0003, ...", starts: FEW },
    { id: "GL", customFormat: "α, β, γ, ...", starts: GREEK },
    { id: "GU", customFormat: "Α, Β, Γ, ...", starts: GREEK },
];

const lists = PROBES.flatMap(({ starts, ...probe }) => starts.map((start) => ({ ...probe, start, reference: `${probe.id} ${start}` })));

const doc = new Document({
    numbering: {
        config: lists.map(({ reference, format = LevelFormat.CUSTOM, customFormat, start }) => ({
            reference,
            levels: [{ level: 0, format, customFormat, start, text: "[%1]", alignment: AlignmentType.START }],
        })),
    },
    sections: [{ children: lists.map(({ reference }) => new Paragraph({ text: reference, numbering: { reference, level: 0 } })) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.mkdirSync("build/word-probes", { recursive: true });
    fs.writeFileSync("build/word-probes/word-custom-numbers.docx", buffer);
});
