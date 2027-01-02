/**
 * Reads CSS values: lengths, with `calc()`, `min()`, `max()` and `clamp()`, and the words of a value.
 *
 * @module
 */
import { withoutInvalidCharacters } from "../dom";
import { CLOSING_BRACKETS, CSS_WIDE_KEYWORD, readAllEscapes, splitTopLevel } from "./css-syntax";

/**
 * A length, as it is written: in points, for the absolute units, or relative to the font size, the root's font size
 * or what a percentage is of, which only the element it is on can work out.
 */
export type Length =
    | { readonly unit: "pt"; readonly value: number }
    | { readonly unit: "em"; readonly value: number }
    | { readonly unit: "rem"; readonly value: number }
    | { readonly unit: "%"; readonly value: number };

/** What relative lengths are of, in points: an `em`, a `rem`, and a percentage, where it has something to be of */
export type RelativeTo = { readonly fontSize: number; readonly rootFontSize: number; readonly percentOf?: number };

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

/** The functions that work out a number or a length, each with what is in its brackets */
const MATH_FUNCTION = /^(calc|min|max|clamp)\(([^]*)\)$/;

/** Whether a value is one of CSS's math functions, such as `calc(1px + 2px)` */
export const isMathFunction = (value: string): boolean => MATH_FUNCTION.test(value.trim().toLowerCase());

// How many brackets of a `calc()` can be in each other, as in Chromium, so a long chain of them can't run out of stack
const DEEPEST_CALC = 100;

const NUMBER = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)$/i;

// An escape: a character's code in hex, with a space that ends it, or a character
const ESCAPE = String.raw`\\(?:[0-9a-f]{1,6}[ \t\n]?|[^])`;
const NAME = String.raw`(?:[\w\u0080-\uffff-]+|${ESCAPE})+`;
// CSS's tokens: spaces, and what can be a word of its own, which is a string, a number with its unit or `%`, a name, or a
// name after a `#`. Anything else is one character: https://www.w3.org/TR/css-syntax-3/#tokenization
const TOKENS = new RegExp(
    String.raw`([ \t\r\n\f]+)|("(?:[^"\\\n]+|${ESCAPE})*"?|'(?:[^'\\\n]+|${ESCAPE})*'?|[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?(?:%|(?!-?\.?\d)${NAME})?|#?${NAME})|[^]`,
    "gi",
);

/**
 * The words of a value, such as `1px`, `solid` and `rgb(0, 0, 0)`, split at the spaces that aren't in brackets or strings.
 *
 * They are also split where CSS needs no space, as minified CSS has none there: `0-15px`, `5%auto`, `12px"Open Sans"` and
 * `url(a.png)#fff` are two words each. What a slash or a comma is between is one, such as `12px/1.5`.
 */
export const wordsOf = (value: string): readonly string[] => {
    // What closes each of the brackets the next token is in, the innermost last, and whether a word can have ended before it
    const closing: string[] = [];
    let isAfterWord = false;
    return value
        .replace(TOKENS, (text: string, space: string | undefined, word: string | undefined) => {
            const isSplit = closing.length === 0 && (space !== undefined || (word !== undefined && isAfterWord));
            const closer = CLOSING_BRACKETS.get(text);
            // A closing bracket of another kind is skipped over, such as one in the address of a url()
            const isEnd = text === closing[closing.length - 1];
            if (closer !== undefined) {
                // eslint-disable-next-line functional/immutable-data
                closing.push(closer);
            } else if (isEnd) {
                // eslint-disable-next-line functional/immutable-data
                closing.pop();
            }
            isAfterWord = word !== undefined || isEnd;
            return isSplit ? `\u0000${word ?? ""}` : text;
        })
        .split("\u0000")
        .filter((word) => word !== "");
};

/** A list marker's keyword or complete quoted string, rather than a value with another token after it. */
export const listStyleTypeOf = (value: string): string | undefined => {
    const text = value.trim();
    const quoted = /^(['"])(?:(?!\1)[^\\\r\n\f]|\\(?:[\da-f]{1,6}[\r\n\f]|[^]))*\1$/i;
    return quoted.test(text) ? text : /^[a-z-]+$/i.test(text) ? text.toLowerCase() : undefined;
};

/** The values of a list, such as the fonts of `font-family`, split at the commas that aren't in brackets or strings */
export const listOf = (value: string): readonly string[] => splitTopLevel(value, ",").map((item) => item.trim());

/**
 * Reads a number, such as `1.5` or `-2e3`, or a math function of numbers, such as `calc(1.25 / 0.875)`, or undefined
 * for anything else.
 */
export const parseNumber = (value: string): number | undefined => {
    const math = MATH_FUNCTION.exec(value.trim().toLowerCase());
    const result = math ? workOut(math[1], math[2]) : undefined;
    const amount = result?.unit === "" ? result.value : readNumber(value);
    return amount === undefined ? undefined : clamped(amount);
};

/** A number of any size, as the numbers in a `calc()` can be larger than what it comes to */
const readNumber = (value: string): number | undefined => {
    const match = NUMBER.exec(value.trim());
    return match && match[2] === "" ? Number(match[1]) : undefined;
};

/**
 * Reads a length, such as `12px`, `1.5em`, `50%`, `calc(1em + 2px)` or `max(12px, 1em)`, or `0` without a unit. Viewport
 * units are undefined, as a document has no viewport.
 *
 * @param value - The length
 * @param relativeTo - What relative lengths are of, which a math function with lengths of different kinds needs
 */
export const parseLength = (value: string, relativeTo?: RelativeTo): Length | undefined => {
    const length = readLength(value, relativeTo);
    const amount = length && clamped(length.value);
    return length && amount !== undefined ? { unit: length.unit, value: amount } : undefined;
};

/** A length of any size, as the lengths in a `calc()` can be larger than what it comes to */
const readLength = (value: string, relativeTo?: RelativeTo): Length | undefined => {
    const text = value.trim().toLowerCase();
    const math = MATH_FUNCTION.exec(text);
    if (math) {
        const result = workOut(math[1], math[2], relativeTo);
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
 * Amounts in one unit, to be added up or compared: their own, or points when they are of different kinds, such as
 * `1em` and `12px`. They are undefined when one is, when numbers are among lengths, and when what a length is relative
 * to isn't known, such as a percentage of a width.
 */
const inOneUnit = (amounts: readonly (Amount | undefined)[], relativeTo?: RelativeTo): readonly Amount[] | undefined => {
    const known = amounts.filter((amount) => amount !== undefined);
    if (known.length < amounts.length) {
        return undefined;
    }
    if (known.every(({ unit }) => unit === known[0].unit)) {
        return known;
    }
    const points = known.map((amount) =>
        relativeTo && amount.unit !== "" ? toPoints(amount, relativeTo.fontSize, relativeTo.rootFontSize, relativeTo.percentOf) : undefined,
    );
    return points.includes(undefined) ? undefined : points.map((value) => ({ unit: "pt", value: value! }));
};

/**
 * Works out a math function: the sum in a `calc()`, the smallest of the sums in a `min()`, the largest of those in a
 * `max()`, or the second of the three in a `clamp()`, which is no smaller than the first and no larger than the third.
 *
 * @param name - The function's name
 * @param content - What is in its brackets
 * @param relativeTo - What relative lengths are of
 * @param depth - How many brackets the content is in, with the function's own
 */
const workOut = (name: string, content: string, relativeTo?: RelativeTo, depth = 1): Amount | undefined => {
    if (name === "calc") {
        return calculate(content, relativeTo, depth);
    }
    const sums = listOf(content);
    if (name === "clamp" && sums.length !== 3) {
        return undefined;
    }
    // Only the bounds of clamp() can be "none". With one bound it is a min() or a max(), with neither just the sum.
    const terms = name === "clamp" ? sums.filter((sum, i) => i === 1 || sum !== "none") : sums;
    const amounts = inOneUnit(
        terms.map((sum) => calculate(sum, relativeTo, depth)),
        relativeTo,
    );
    if (amounts === undefined) {
        return undefined;
    }
    const smaller = (a: Amount, b: Amount): Amount => (b.value < a.value ? b : a);
    const larger = (a: Amount, b: Amount): Amount => (b.value > a.value ? b : a);
    if (name === "clamp") {
        if (sums[0] === "none") {
            return amounts.reduce(smaller);
        }
        if (sums[2] === "none") {
            return amounts.reduce(larger);
        }
        const [smallest, preferred, largest] = amounts;
        return larger(smallest, smaller(preferred, largest));
    }
    return amounts.reduce(name === "min" ? smaller : larger);
};

/**
 * Works out the sum in a math function: sums and differences of numbers or of lengths, and products and quotients of
 * them with numbers, in brackets or not. Anything else is undefined, as are brackets too deep in each other, and lengths
 * of different kinds, such as `100% - 2em`, without knowing what they are relative to.
 *
 * @param expression - What is in the brackets
 * @param relativeTo - What relative lengths are of
 * @param depth - How many brackets the expression is in, with the function's own
 */
const calculate = (expression: string, relativeTo: RelativeTo | undefined, depth: number): Amount | undefined => {
    if (depth > DEEPEST_CALC) {
        return undefined;
    }
    const terms = splitTopLevel(expression.replace(/\s([+-])\s/g, "\u0000$1"), "\u0000");
    let total: Amount | undefined;
    for (const term of terms) {
        const [, sign, rest] = /^([+-]?)([^]*)$/.exec(term.trim())!;
        const amount = product(rest, relativeTo, depth);
        const amounts = inOneUnit(total === undefined ? [amount] : [total, amount], relativeTo);
        if (amounts === undefined) {
            return undefined;
        }
        const { unit, value } = amounts[amounts.length - 1];
        total = { unit, value: (amounts.length > 1 ? amounts[0].value : 0) + (sign === "-" ? -value : value) };
    }
    // A sum too big for a number would come to 0 as a divisor
    return total !== undefined && Number.isFinite(total.value) ? total : undefined;
};

/** Amounts multiplied or divided by numbers, such as `2 * 3em / 4`, or an amount in brackets */
const product = (term: string, relativeTo: RelativeTo | undefined, depth: number): Amount | undefined => {
    const factors = splitTopLevel(term.replace(/\s*([*/])\s*/g, "\u0001$1"), "\u0001");
    let length: Length | undefined;
    let multiplier = 1;
    for (const factor of factors) {
        const divide = factor.startsWith("/");
        const text = factor.replace(/^[*/]/, "").trim();
        const scalar = readNumber(text);
        const bracketed = MATH_FUNCTION.exec(text.startsWith("(") ? `calc${text}` : text);
        const amount: Amount | undefined =
            scalar !== undefined
                ? { unit: "", value: scalar }
                : bracketed
                  ? workOut(bracketed[1], bracketed[2].replaceAll("\u0001", ""), relativeTo, depth + 1)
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
