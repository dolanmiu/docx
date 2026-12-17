// cspell:ignore SETBKMODE EXTTEXTOUTW Ünlü
import { describe, expect, it } from "vitest";

import { SIGNATURE_LINE_HEIGHT, SIGNATURE_LINE_WIDTH, createSignatureLinePicture } from "./signature-line-picture";

type EmfRecord = { readonly type: number; readonly view: DataView };

// The records of an EMF, each with its type and its bytes
const recordsOf = (picture: Uint8Array, offset = 0): readonly EmfRecord[] => {
    if (offset >= picture.length) {
        return [];
    }
    const size = new DataView(picture.buffer, picture.byteOffset + offset).getUint32(4, true);
    const view = new DataView(picture.buffer, picture.byteOffset + offset, size);
    return [{ type: view.getUint32(0, true), view }, ...recordsOf(picture, offset + size)];
};

const utf16 = (view: DataView, offset: number, length: number): string =>
    String.fromCharCode(...Array.from({ length }, (_, index) => view.getUint16(offset + index * 2, true)));

// The text of each EMR_EXTTEXTOUTW record, with where it starts
const textsOf = (picture: Uint8Array): readonly { readonly text: string; readonly x: number; readonly y: number }[] =>
    recordsOf(picture)
        .filter(({ type }) => type === 84)
        .map(({ view }) => ({
            text: utf16(view, view.getUint32(48, true), view.getUint32(44, true)),
            x: view.getInt32(36, true),
            y: view.getInt32(40, true),
        }));

// The fonts, with their names without the nulls after them
const withoutNulls = (fonts: readonly { readonly face: string }[]): readonly unknown[] =>
    fonts.map((font) => ({ ...font, face: font.face.replace(/\0+$/, "") }));

const EMR_HEADER = 1;
const EMR_EOF = 14;

describe("createSignatureLinePicture", () => {
    it("should be 192 by 96 points, the size Word gives a new signature line", () => {
        expect([SIGNATURE_LINE_WIDTH, SIGNATURE_LINE_HEIGHT]).toEqual([192, 96]);
    });

    it("should write an EMF header that gives the picture's size, its records and its handles", () => {
        const picture = createSignatureLinePicture({ signer: "Jane Doe", signerTitle: "Chief Executive Officer" });
        const records = recordsOf(picture);
        const { type, view } = records[0];

        expect(type).toBe(EMR_HEADER);
        expect(view.byteLength).toBe(108);
        // Its bounds in pixels of a 1440 dpi device, so twentieths of a point, and its frame in .01 mm
        expect([0, 1, 2, 3].map((index) => view.getInt32(8 + index * 4, true))).toEqual([0, 0, 3839, 1919]);
        expect([0, 1, 2, 3].map((index) => view.getInt32(24 + index * 4, true))).toEqual([0, 0, 6772, 3386]);
        expect(view.getUint32(40, true)).toBe(0x464d4520);
        expect(view.getUint32(44, true)).toBe(0x10000);
        expect(view.getUint32(48, true)).toBe(picture.length);
        expect(view.getUint32(52, true)).toBe(records.length);
        // A pen and two fonts, and the handle 0, which isn't used
        expect(view.getUint16(56, true)).toBe(4);
        // The reference device, 10 inches square, in pixels, millimeters and micrometers
        expect([72, 76, 80, 84, 100, 104].map((offset) => view.getInt32(offset, true))).toEqual([14400, 14400, 254, 254, 254000, 254000]);
    });

    it("should end with an EOF record, and keep every record's size a multiple of four", () => {
        const records = recordsOf(createSignatureLinePicture({ signer: "Odd", signerTitle: "Lengths" }));

        expect(records.at(-1)!.type).toBe(EMR_EOF);
        expect(records.every(({ view }) => view.byteLength % 4 === 0)).toBe(true);
    });

    it("should draw the line, with a solid pen three quarters of a point wide, from just inside one side to the other", () => {
        const records = recordsOf(createSignatureLinePicture({}));
        const pen = records.find(({ type }) => type === 38)!.view;
        const start = records.find(({ type }) => type === 27)!.view;
        const end = records.find(({ type }) => type === 54)!.view;

        expect([pen.getUint32(12, true), pen.getInt32(16, true), pen.getUint32(24, true)]).toEqual([0, 15, 0x404040]);
        expect([start.getInt32(8, true), start.getInt32(12, true)]).toEqual([120, 1160]);
        expect([end.getInt32(8, true), end.getInt32(12, true)]).toEqual([3720, 1160]);
    });

    it("should draw an X above the line, and the signer's name and title under it", () => {
        expect(textsOf(createSignatureLinePicture({ signer: "Jane Doe", signerTitle: "Chief Executive Officer" }))).toEqual([
            { text: "X", x: 160, y: 1080 },
            { text: "Jane Doe", x: 160, y: 1440 },
            { text: "Chief Executive Officer", x: 160, y: 1680 },
        ]);
    });

    it("should draw only the X and the line for a line with no signer, and move the title up for a line with no name", () => {
        expect(textsOf(createSignatureLinePicture({})).map(({ text }) => text)).toEqual(["X"]);
        expect(textsOf(createSignatureLinePicture({ signer: "", signerTitle: "Witness" }))).toEqual([
            { text: "X", x: 160, y: 1080 },
            { text: "Witness", x: 160, y: 1440 },
        ]);
    });

    it("should write the text in UTF-16, so names in any script are kept", () => {
        expect(textsOf(createSignatureLinePicture({ signer: "Zoë Ünlü 名前 😀" }))[1].text).toBe("Zoë Ünlü 名前 😀");
    });

    it("should draw the text from its baseline, without a background, in black", () => {
        const records = recordsOf(createSignatureLinePicture({}));
        const valueOf = (type: number): number => records.find((record) => record.type === type)!.view.getUint32(8, true);

        // EMR_SETBKMODE TRANSPARENT, EMR_SETTEXTALIGN TA_BASELINE and EMR_SETTEXTCOLOR black
        expect([valueOf(18), valueOf(22), valueOf(24)]).toEqual([1, 24, 0]);
    });

    it("should write the text in Calibri, 24 points for the X and 10 for the name and title, in any character set", () => {
        const fonts = recordsOf(createSignatureLinePicture({ signer: "Jane Doe" }))
            .filter(({ type }) => type === 82)
            .map(({ view }) => ({
                handle: view.getUint32(8, true),
                height: view.getInt32(12, true),
                weight: view.getInt32(28, true),
                characterSet: view.getUint8(35),
                face: utf16(view, 40, 32),
            }));

        expect(withoutNulls(fonts)).toEqual([
            { handle: 2, height: -480, weight: 400, characterSet: 1, face: "Calibri" },
            { handle: 3, height: -200, weight: 400, characterSet: 1, face: "Calibri" },
        ]);
    });

    it("should draw the text in GDI's own graphics mode, with the hundredths of a millimeter in each unit as its scales", () => {
        const texts = recordsOf(createSignatureLinePicture({ signer: "Jane Doe" })).filter(({ type }) => type === 84);

        expect(texts.map(({ view }) => view.getUint32(24, true))).toEqual([1, 1]);
        for (const { view } of texts) {
            expect(view.getFloat32(28, true)).toBeCloseTo(2540 / 1440, 6);
            expect(view.getFloat32(32, true)).toBeCloseTo(2540 / 1440, 6);
        }
    });

    it("should give the text no character widths, so the reader spaces it as the font does", () => {
        const texts = recordsOf(createSignatureLinePicture({ signer: "Jane Doe" })).filter(({ type }) => type === 84);

        expect(texts.map(({ view }) => view.getUint32(72, true))).toEqual([0, 0]);
    });
});
