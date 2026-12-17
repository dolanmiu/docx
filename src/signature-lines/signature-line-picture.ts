/**
 * The picture of a signature line that hasn't been signed: an X, the line to sign on, and the suggested signer's name
 * and title under it, as Word draws one. Word keeps this picture in the document, as an Enhanced Metafile (EMF), and
 * shows it until the line is signed, when it draws the signature in its place. It doesn't draw the picture from the
 * signature line's setup, so a document has to bring its own.
 *
 * The picture is an EMF, as Word's is, so its text is drawn in the reader's fonts, as sharp as the document's. Its
 * records are a few of those [MS-EMF] defines: a pen and a line, a font and text.
 *
 * Reference: https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-emf/91c257d7-c39d-4a36-9b1f-63e3f73d30ca
 *
 * @module
 */
// cspell:ignore SETBKMODE MOVETOEX EXTCREATEFONTINDIRECTW EXTTEXTOUTW

/** The size of the picture, in points, which is the size Word gives a new signature line */
export const SIGNATURE_LINE_WIDTH = 192;
export const SIGNATURE_LINE_HEIGHT = 96;

// The picture's units are twentieths of a point, on a reference device of 1440 pixels to the inch, so a unit is a pixel
const UNITS_PER_POINT = 20;
const UNITS_PER_INCH = 1440;
const HUNDREDTHS_OF_A_MILLIMETER_PER_INCH = 2540;

// The font of the picture's text, which Office comes with
const FONT = "Calibri";

// Where things are, in points: the line to sign on, the X above its start, and the signer's name and title under it
const LINE_LEFT = 6;
const LINE_RIGHT = SIGNATURE_LINE_WIDTH - 6;
const LINE_TOP = 58;
const LINE_THICKNESS = 0.75;
const LINE_COLOR = 0x404040;
const TEXT_LEFT = 8;
const X_SIZE = 24;
const X_BASELINE = LINE_TOP - 4;
const TEXT_SIZE = 10;
const NAME_BASELINE = LINE_TOP + 14;
const LINE_SPACING = 12;

// The types of the records written, from [MS-EMF] 2.1.1 RecordType
const EMR_HEADER = 1;
const EMR_EOF = 14;
const EMR_SETBKMODE = 18;
const EMR_SETTEXTALIGN = 22;
const EMR_SETTEXTCOLOR = 24;
const EMR_MOVETOEX = 27;
const EMR_SELECTOBJECT = 37;
const EMR_CREATEPEN = 38;
const EMR_LINETO = 54;
const EMR_EXTCREATEFONTINDIRECTW = 82;
const EMR_EXTTEXTOUTW = 84;

// Text is drawn without its background (TRANSPARENT), from its baseline (TA_BASELINE), in GDI's own graphics mode
// (GM_COMPATIBLE), in any character set the font has (DEFAULT_CHARSET)
const TRANSPARENT = 1;
const TA_BASELINE = 24;
const GM_COMPATIBLE = 1;
const DEFAULT_CHARSET = 1;
const FW_NORMAL = 400;
const PS_SOLID = 0;
// The length of a font's name in a LogFont, in UTF-16 code units, including the terminating null
const FACE_NAME_LENGTH = 32;

const units = (points: number): number => Math.round(points * UNITS_PER_POINT);

// The bits of a 32-bit float, to be written as a 32-bit integer
const floatBits = (value: number): number => new Int32Array(new Float32Array([value]).buffer)[0];

/**
 * A record: its type, its size, its fields, each a 32-bit integer, and then text, in UTF-16, in `textBytes` bytes,
 * which are a multiple of four, as each record's size is.
 */
const record = (type: number, fields: readonly number[], text = "", textBytes = Math.ceil(text.length / 2) * 4): Uint8Array => {
    const bytes = new Uint8Array(8 + fields.length * 4 + textBytes);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, type, true);
    view.setUint32(4, bytes.length, true);
    fields.forEach((field, index) => view.setInt32(8 + index * 4, field, true));
    for (let index = 0; index < text.length; index++) {
        view.setUint16(8 + fields.length * 4 + index * 2, text.charCodeAt(index), true);
    }
    return bytes;
};

/**
 * Text, drawn from its baseline (EMR_EXTTEXTOUTW). The reader spaces its characters as the font does, as it is given no
 * widths of its own.
 */
const textRecord = (text: string, left: number, baseline: number): Uint8Array => {
    // The hundredths of a millimeter in each unit, for GM_COMPATIBLE
    const scale = floatBits(HUNDREDTHS_OF_A_MILLIMETER_PER_INCH / UNITS_PER_INCH);
    // The record's fields before its text: its bounds, which aren't worked out, the graphics mode and scales, and the
    // text's EmrText: where it starts, its length, where it is in the record, no options, no clipping rectangle and no
    // character widths
    const fields = [0, 0, -1, -1, GM_COMPATIBLE, scale, scale, units(left), units(baseline), text.length, 76, 0, 0, 0, -1, -1, 0];
    return record(EMR_EXTTEXTOUTW, fields, text);
};

/**
 * A font, made and selected (EMR_EXTCREATEFONTINDIRECTW and EMR_SELECTOBJECT): its handle, and its LogFont, with its
 * height as the height of its characters, which is its size.
 */
const fontRecords = (handle: number, size: number): readonly Uint8Array[] => [
    record(
        EMR_EXTCREATEFONTINDIRECTW,
        // Height, width, escapement, orientation and weight, then the bytes italic, underline, strike out and character set,
        // and out precision, clip precision, quality and pitch and family
        [handle, -units(size), 0, 0, 0, FW_NORMAL, DEFAULT_CHARSET * 0x1000000, 0],
        FONT,
        FACE_NAME_LENGTH * 2,
    ),
    record(EMR_SELECTOBJECT, [handle]),
];

/**
 * What a signature line shows under its line.
 */
export type SignatureLinePictureText = {
    /** The suggested signer's name */
    readonly signer?: string;
    /** The suggested signer's title */
    readonly signerTitle?: string;
};

/**
 * Draws the picture of a signature line that hasn't been signed, as an Enhanced Metafile (EMF), as Word does: an X, the
 * line to sign on, and the suggested signer's name and title under it, in a picture 192 by 96 points.
 *
 * @param text - The suggested signer's name and title
 * @returns The EMF's bytes
 */
export const createSignatureLinePicture = ({ signer, signerTitle }: SignatureLinePictureText): Uint8Array => {
    const lines = [signer, signerTitle].filter((line): line is string => line !== undefined && line !== "");
    const PEN = 1;
    const X_FONT = 2;
    const TEXT_FONT = 3;
    const records = [
        record(EMR_SETBKMODE, [TRANSPARENT]),
        record(EMR_SETTEXTALIGN, [TA_BASELINE]),
        record(EMR_SETTEXTCOLOR, [0]),
        // The line: a solid pen, with its width as a point's x, and the line from its start to its end
        record(EMR_CREATEPEN, [PEN, PS_SOLID, units(LINE_THICKNESS), 0, LINE_COLOR]),
        record(EMR_SELECTOBJECT, [PEN]),
        record(EMR_MOVETOEX, [units(LINE_LEFT), units(LINE_TOP)]),
        record(EMR_LINETO, [units(LINE_RIGHT), units(LINE_TOP)]),
        ...fontRecords(X_FONT, X_SIZE),
        textRecord("X", TEXT_LEFT, X_BASELINE),
        ...fontRecords(TEXT_FONT, TEXT_SIZE),
        ...lines.map((line, index) => textRecord(line, TEXT_LEFT, NAME_BASELINE + index * LINE_SPACING)),
        // The end: no palette, where a palette would be, and the record's size again
        record(EMR_EOF, [0, 16, 20]),
    ];

    const width = units(SIGNATURE_LINE_WIDTH);
    const height = units(SIGNATURE_LINE_HEIGHT);
    const frame = (length: number): number => Math.round((length * HUNDREDTHS_OF_A_MILLIMETER_PER_INCH) / UNITS_PER_INCH);
    // The reference device: 10 inches square, at 1440 pixels to the inch
    const deviceInches = 10;
    const headerSize = 108;
    const size = records.reduce((total, next) => total + next.length, headerSize);
    const header = record(EMR_HEADER, [
        // Its bounds, in pixels, and its frame, in .01 mm, each the picture's edges, inclusive
        0,
        0,
        width - 1,
        height - 1,
        0,
        0,
        frame(width) - 1,
        frame(height) - 1,
        // " EMF", the version, its size, its records, and the handles of its objects, with the handle 0 that isn't used
        0x464d4520,
        0x10000,
        size,
        records.length + 1,
        TEXT_FONT + 1,
        // No description and no palette
        0,
        0,
        0,
        // The reference device, in pixels and millimeters, no pixel format and no OpenGL, and the device in micrometers
        deviceInches * UNITS_PER_INCH,
        deviceInches * UNITS_PER_INCH,
        deviceInches * 25.4,
        deviceInches * 25.4,
        0,
        0,
        0,
        deviceInches * 25_400,
        deviceInches * 25_400,
    ]);

    const picture = new Uint8Array(size);
    let offset = 0;
    for (const next of [header, ...records]) {
        picture.set(next, offset);
        offset += next.length;
    }
    return picture;
};
