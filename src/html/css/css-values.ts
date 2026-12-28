/**
 * Reads CSS values: lengths, with `calc()`, and the words of a value.
 *
 * @module
 */
import { withoutInvalidCharacters } from "../dom";
import { CSS_WIDE_KEYWORD, readAllEscapes, splitTopLevel } from "./css-syntax";

/**
 * A length, as it is written: in points, for the absolute units, or relative to the font size, the root's font size
 * or what a percentage is of, which only the element it is on can work out.
 */
export type Length =
    | { readonly unit: "pt"; readonly value: number }
    | { readonly unit: "em"; readonly value: number }
    | { readonly unit: "rem"; readonly value: number }
    | { readonly unit: "%"; readonly value: number };

/** The size of each absolute unit, in points */
const POINTS: Readonly<Record<string, number>> = {
    px: 0.75,
    pt: 1,
    pc: 12,
    in: 72,
    cm: 72 / 2.54,
    mm: 72 / 25.4,
    q: 72 / 101.6,
};

/** The size of these units, relative to the font size: an `ex` and a `ch` are about half a letter's height and width */
const FONT_RELATIVE: Readonly<Record<string, number>> = { em: 1, ex: 0.5, ch: 0.5, cap: 0.7, ic: 1, lh: 1.2 };

// The largest number read, about browsers' longest length in pixels
const LARGEST = 2 ** 25;

/** A number no larger than the largest one, as browsers read larger ones, or undefined for one too big for JavaScript, such as `1e999` */
const clamped = (value: number): number | undefined => (Number.isFinite(value) ? Math.min(Math.max(value, -LARGEST), LARGEST) : undefined);

const CALC = /^calc\(([^]*)\)$/;

// How many brackets of a `calc()` can be in each other, as in Chromium, so a long chain of them can't run out of stack
const DEEPEST_CALC = 100;

const NUMBER = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)$/i;

/** The words of a value, split at the spaces that aren't in brackets or strings, such as `1px solid rgb(0, 0, 0)` */
export const wordsOf = (value: string): readonly string[] => splitTopLevel(value.trim(), " \t\n\r\f").filter((word) => word !== "");

/** The values of a list, such as the fonts of `font-family`, split at the commas that aren't in brackets or strings */
export const listOf = (value: string): readonly string[] => splitTopLevel(value, ",").map((item) => item.trim());

/**
 * Reads a number, such as `1.5` or `-2e3`, or a `calc()` of numbers, such as `calc(1.25 / 0.875)`, or undefined for
 * anything else.
 */
export const parseNumber = (value: string): number | undefined => {
    const calc = CALC.exec(value.trim().toLowerCase());
    const result = calc ? calculate(calc[1]) : undefined;
    const amount = result?.unit === "" ? result.value : readNumber(value);
    return amount === undefined ? undefined : clamped(amount);
};

/** A number of any size, as the numbers in a `calc()` can be larger than what it comes to */
const readNumber = (value: string): number | undefined => {
    const match = NUMBER.exec(value.trim());
    return match && match[2] === "" ? Number(match[1]) : undefined;
};

/**
 * Reads a length, such as `12px`, `1.5em`, `50%` or `calc(100% - 2em)` with lengths of one kind, or `0` without a
 * unit. Viewport units are undefined, as a document has no viewport.
 */
export const parseLength = (value: string): Length | undefined => {
    const length = readLength(value);
    const amount = length && clamped(length.value);
    return length && amount !== undefined ? { unit: length.unit, value: amount } : undefined;
};

/** A length of any size, as the lengths in a `calc()` can be larger than what it comes to */
const readLength = (value: string): Length | undefined => {
    const text = value.trim().toLowerCase();
    const calc = CALC.exec(text);
    if (calc) {
        const result = calculate(calc[1]);
        return result?.unit === "" ? undefined : result;
    }
    const match = NUMBER.exec(text);
    if (!match) {
        return undefined;
    }
    const [, written, unit] = match;
    const amount = Number(written);
    if (unit === "") {
        return amount === 0 ? { unit: "pt", value: 0 } : undefined;
    }
    if (unit === "%") {
        return { unit: "%", value: amount };
    }
    if (unit === "rem") {
        return { unit: "rem", value: amount };
    }
    if (POINTS[unit] !== undefined) {
        return { unit: "pt", value: amount * POINTS[unit] };
    }
    return FONT_RELATIVE[unit] === undefined ? undefined : { unit: "em", value: amount * FONT_RELATIVE[unit] };
};

/** What a part of a `calc()` comes to: a length, or a number, which has no unit */
type Amount = Length | { readonly unit: ""; readonly value: number };

/**
 * Works out `calc()`: sums and differences of numbers or of lengths of one kind, and products and quotients of them
 * with numbers, in brackets or not. Lengths of different kinds, such as `100% - 2em`, can't be added up without knowing
 * what they are relative to, and are undefined, as is anything else, and brackets too deep in each other.
 *
 * @param expression - What is in the brackets
 * @param depth - How many brackets the expression is in, with the `calc()`'s own
 */
const calculate = (expression: string, depth = 1): Amount | undefined => {
    if (depth > DEEPEST_CALC) {
        return undefined;
    }
    const terms = splitTopLevel(expression.replace(/\s([+-])\s/g, "\u0000$1"), "\u0000");
    let total: Amount | undefined;
    for (const term of terms) {
        const [, sign, rest] = /^([+-]?)([^]*)$/.exec(term.trim())!;
        const amount = product(rest, depth);
        if (amount === undefined || (total !== undefined && total.unit !== amount.unit)) {
            return undefined;
        }
        const value = sign === "-" ? -amount.value : amount.value;
        total = { unit: amount.unit, value: (total?.value ?? 0) + value };
    }
    // A sum too big for a number would come to 0 as a divisor
    return total !== undefined && Number.isFinite(total.value) ? total : undefined;
};

/** Amounts multiplied or divided by numbers, such as `2 * 3em / 4`, or an amount in brackets */
const product = (term: string, depth: number): Amount | undefined => {
    const factors = splitTopLevel(term.replace(/\s*([*/])\s*/g, "\u0001$1"), "\u0001");
    let length: Length | undefined;
    let multiplier = 1;
    for (const factor of factors) {
        const divide = factor.startsWith("/");
        const text = factor.replace(/^[*/]/, "").trim();
        const scalar = readNumber(text);
        const bracketed = /^(?:calc)?\(([^]*)\)$/.exec(text);
        const amount: Amount | undefined =
            scalar !== undefined
                ? { unit: "", value: scalar }
                : bracketed
                  ? calculate(bracketed[1].replaceAll("\u0001", ""), depth + 1)
                  : readLength(text);
        if (amount?.unit === "") {
            multiplier = divide ? multiplier / amount.value : multiplier * amount.value;
            continue;
        }
        if (amount === undefined || divide || length !== undefined) {
            return undefined;
        }
        length = amount;
    }
    if (!Number.isFinite(multiplier)) {
        return undefined;
    }
    return length === undefined ? { unit: "", value: multiplier } : { unit: length.unit, value: length.value * multiplier };
};

/**
 * A length in points: an `em` of the font size, a `rem` of the root's font size and a percentage of what it is
 * relative to, or undefined when a percentage has nothing to be relative to.
 */
export const toPoints = (length: Length, fontSize: number, rootFontSize: number, percentOf?: number): number | undefined => {
    switch (length.unit) {
        case "pt":
            return length.value;
        case "em":
            return clamped(length.value * fontSize);
        case "rem":
            return clamped(length.value * rootFontSize);
        default:
            // A percentage
            return percentOf === undefined ? undefined : (length.value * percentOf) / 100;
    }
};

/** Whether a value is one of CSS's keywords that every property takes */
export const isCssWideKeyword = (value: string): boolean => CSS_WIDE_KEYWORD.test(value.trim());

/** Text with its CSS escapes read, without the characters XML doesn't allow that they stand for */
export const readEscapes = (text: string): string => withoutInvalidCharacters(readAllEscapes(text));

/** A string's text without its quotes, or the value as it is when it isn't a string, with its escapes read */
export const unquote = (value: string): string => {
    const text = value.trim();
    const quoted = /^(["'])([^]*?)\1?$/.exec(text);
    return readEscapes(quoted ? quoted[2] : text);
};
