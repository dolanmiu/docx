/**
 * CSS's cascade: the values each element's properties are given, by the style sheets' rules that match it, the styles
 * its attributes stand for, such as `align`, and its `style` attribute, with the most important first.
 *
 * Rules are matched with css-select. A rule whose selector it can't match, such as one with `::before` or `:hover`, is
 * left out, as it styles no element of the document.
 *
 * @module
 */
// cspell:ignore bgcolor
import { compile } from "css-select";
import { type PseudoSelector, type Selector, parse as parseSelectors } from "css-what";
import type { Element } from "domhandler";

import { expandShorthand } from "./css-shorthands";
import {
    type Declaration,
    type LayerPath,
    type StyleRule,
    indexOfTopLevel,
    parseDeclarations,
    parseStyleSheet,
    readAllEscapes,
    splitTopLevel,
} from "./css-syntax";
import { isCssWideKeyword } from "./css-values";

/**
 * Where a declaration comes from, from the least important: a browser's own style sheet, the styles an element's
 * attributes stand for, such as `align` and `bgcolor`, the document's style sheets, and the element's `style`
 */
export const Origin = {
    UserAgent: 0,
    Presentational: 1,
    Author: 2,
    Inline: 3,
} as const;

/** How important an origin is: one of `Origin`'s values */
type OriginRank = (typeof Origin)[keyof typeof Origin];

/** An element's properties' values, before they are worked out */
export type CascadedStyle = {
    /** Each property's values, the one that wins first, then those it wins over, which are used if it isn't valid */
    readonly values: ReadonlyMap<string, readonly string[]>;
    /** The same when the element is right-to-left, which has its logical properties, such as `margin-inline-start`, on the other sides */
    readonly rightToLeftValues: ReadonlyMap<string, readonly string[]>;
    /** The element's custom properties, such as `--accent`, its own and those it inherits, with `var()` worked out */
    readonly customProperties: ReadonlyMap<string, string>;
};

/**
 * How important a cascade layer is: its place among the layers beside it, after those of the layers it is in, from the
 * least important. It is empty for what is in no layer
 */
type LayerRank = readonly number[];

type CompiledRule = {
    readonly origin: OriginRank;
    readonly layer: LayerRank;
    readonly specificity: number;
    readonly order: number;
    readonly declarations: readonly Declaration[];
} & {
    /** Whether the rule's selector matches an element */
    readonly matches: (element: Element) => boolean;
};

/** A declaration with what decides how important it is */
type Candidate = {
    readonly declaration: Declaration;
    readonly origin: OriginRank;
    readonly layer: LayerRank;
    readonly specificity: number;
    readonly order: number;
};

const ID = 1_000_000;
const CLASS = 1_000;
const TYPE = 1;

// The pseudo-class an `&` is read as, which matches the elements of the rule that its rule is nested in
const NESTING = "-docx-nesting";
// An escape, a string or an `&`
const NESTING_SELECTOR = /\\[^]|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|&/g;

/**
 * A nested rule's selector, with its `&`s read. One that starts with a combinator, or has no `&`, has one before it:
 * https://www.w3.org/TR/css-nesting-1/#syntax
 */
const readNesting = (selector: string): string => {
    const read = selector.replace(NESTING_SELECTOR, (text) => (text === "&" ? `:${NESTING}` : text));
    return read === selector || /^\s*[>+~]/.test(read) ? `:${NESTING} ${read}` : read;
};

/** The selectors in the list of an `:nth-child(2n + 1 of .a, .b)`, which css-what gives as text, so it's read as css-select does */
const nthListOf = ({ name, data }: PseudoSelector): readonly Selector[][] => {
    const list = name === "nth-child" || name === "nth-last-child" ? /^.+?\s+of\s+(.+)$/is.exec(String(data)) : null;
    return list ? parseSelectors(list[1]) : [];
};

/**
 * A selector's specificity, as one number: its ids, then its classes, attributes and pseudo-classes, then its types.
 * `nesting` is that of an `&`
 */
const specificityOf = (selector: readonly Selector[], nesting: number = 0): number =>
    selector.reduce((total, token) => {
        switch (token.type) {
            case "attribute":
                return total + (token.name === "id" && token.action === "equals" ? ID : CLASS);
            case "pseudo":
                // :is(), :not() and :has() are as specific as their most specific selector, and :where() isn't at all
                if (token.name === "where") {
                    return total;
                }
                if (token.name === NESTING) {
                    return total + nesting;
                }
                if (Array.isArray(token.data)) {
                    return total + Math.max(...token.data.map((data) => specificityOf(data, nesting)));
                }
                // :nth-child() and :nth-last-child() are as specific as the most specific selector of their list too
                return total + CLASS + Math.max(0, ...nthListOf(token).map((data) => specificityOf(data, nesting)));
            case "tag":
                return total + TYPE;
            default:
                return total;
        }
    }, 0);

/** The layers in a layer, or in none, by their names, in the order they are first named */
type Layers = Map<string | symbol, { readonly index: number; readonly layers: Layers }>;

/** A layer's rank, which adds the layer, and those it is in, after the ones named before it */
const rankOf = (path: LayerPath, outermost: Layers): LayerRank => {
    let siblings = outermost;
    return path.map((written) => {
        const name = typeof written === "string" ? readAllEscapes(written) : written;
        const layer = siblings.get(name) ?? { index: siblings.size, layers: new Map() };
        // eslint-disable-next-line functional/immutable-data
        siblings.set(name, layer);
        siblings = layer.layers;
        return layer.index;
    });
};

/** What an `&` stands for: the elements that a rule matches, with the specificity of its most specific selector */
type Nesting = Pick<CompiledRule, "matches" | "specificity">;

/** A rule's selectors, each with its specificity. Those that can't be read, or match no element, such as `::before`, are left out */
const selectorsOf = (
    { selectors, parent }: StyleRule,
    nesting?: Nesting,
): readonly { readonly selector: Selector[]; readonly specificity: number }[] =>
    splitTopLevel(selectors, ",").flatMap((text) => {
        try {
            return parseSelectors(parent && text.trim() !== "" ? readNesting(text) : text)
                .filter((selector) => !selector.some((token) => token.type === "pseudo-element"))
                .map((selector) => ({ selector, specificity: specificityOf(selector, nesting?.specificity) }));
        } catch {
            return [];
        }
    });

/** What tells whether a selector matches an element. It is undefined for one that css-select can't match */
const matcherOf = (selector: Selector[], nesting?: Nesting): CompiledRule["matches"] | undefined => {
    try {
        return compile<Element, Element>([selector], { xmlMode: false, pseudos: nesting && { [NESTING]: nesting.matches } });
    } catch {
        return undefined;
    }
};

/** What an `&` in the rules nested in a rule stands for, which is worked out once, and once for each element */
const nestingOf = (rule: StyleRule, nestings: Map<StyleRule, Nesting>): Nesting => {
    const known = nestings.get(rule);
    if (known) {
        return known;
    }
    const outer = rule.parent && nestingOf(rule.parent, nestings);
    const selectors = selectorsOf(rule, outer);
    const matchers = selectors.flatMap(({ selector }) => matcherOf(selector, outer) ?? []);
    const matched = new WeakMap<Element, boolean>();
    const nesting = {
        matches: (element: Element): boolean => {
            const isMatched = matched.get(element) ?? matchers.some((matches) => matches(element));
            // Without it, each & would ask the rules that its rule is in again. One in no other rule has none to ask
            if (outer) {
                matched.set(element, isMatched);
            }
            return isMatched;
        },
        specificity: selectors.reduce((most, { specificity }) => Math.max(most, specificity), 0),
    };
    // eslint-disable-next-line functional/immutable-data
    nestings.set(rule, nesting);
    return nesting;
};

/** Compiles the style rules of style sheets, in order, each selector of a rule on its own, as each has a specificity */
const compileRules = (
    styleSheets: readonly { readonly css: string; readonly origin: OriginRank }[],
    firstOrder: number,
): readonly CompiledRule[] => {
    let order = firstOrder;
    const layers: Layers = new Map();
    const nestings = new Map<StyleRule, Nesting>();
    return styleSheets.flatMap(({ css, origin }) =>
        parseStyleSheet(css).flatMap((rule) => {
            order++;
            const layer = rankOf(rule.layer, layers);
            const ruleOrder = order;
            const nesting = rule.parent && nestingOf(rule.parent, nestings);
            return selectorsOf(rule, nesting).flatMap(({ selector, specificity }): readonly CompiledRule[] => {
                const matches = matcherOf(selector, nesting);
                return matches ? [{ matches, origin, layer, specificity, order: ruleOrder, declarations: rule.declarations }] : [];
            });
        }),
    );
};

// More declarations than a rule has, so a rule's declarations' orders are between its order and the next rule's
const DECLARATIONS = 100_000;

/**
 * Whether a layer is more important than another: a later layer is, and what is in no layer, or not in one of the
 * layers inside a layer, is more important than what is
 */
const compareLayers = (a: LayerRank, b: LayerRank): number => {
    const depth = Array.from({ length: Math.max(a.length, b.length) }).findIndex((_, index) => a[index] !== b[index]);
    return depth === -1 ? 0 : (b[depth] ?? Infinity) - (a[depth] ?? Infinity);
};

/** Whether a candidate is more important than another: `!important`, then its origin, layer, specificity and order */
const compareCandidates = (a: Candidate, b: Candidate): number =>
    Number(b.declaration.important) - Number(a.declaration.important) ||
    // Of important declarations, those of a browser's own style sheet are the most important, but it has none
    b.origin - a.origin ||
    // Of important declarations, those of the least important layer are the most important
    (a.declaration.important ? compareLayers(b.layer, a.layer) : compareLayers(a.layer, b.layer)) ||
    b.specificity - a.specificity ||
    b.order - a.order;

// The longest a value can be with its var()s replaced. A longer one is invalid, as browsers limit them, so custom
// properties that refer to each other many times can't make a value grow without end
const LONGEST_VALUE = 65_536;
// How many custom properties can refer to each other in turn, so a long chain of them can't run out of stack, and how
// many var()s can be in each other's fallbacks, so a value takes as long to read as a few times its length. Deeper ones
// are invalid
const DEEPEST_REFERENCE = 256;
const DEEPEST_FALLBACK = 32;

// What a word can come right after, and right before, and still be a word of its own
const BEFORE_WORD = " \t\n\r\f(,/";
const AFTER_WORD = " \t\n\r\f),/";
// A + or - that isn't part of a number or a name after it
const LONE_SIGN = /^(?:\+(?!\.?\d)|-(?![\w.\u0080-\uffff\\-]))/;
// What is between a var()'s value and a + or - right next to it: a character that CSS can't have
const NO_SPACE = "\0";

/**
 * A value with each `var()` replaced by the custom property's value, or its fallback when the element has no such
 * property, or undefined when it has neither, as the value is then invalid, as is one longer than browsers allow.
 *
 * What replaces a `var()` is words of its own, whatever is next to it, so it gets a space on each side that needs one:
 * `var(--gap)0` is `1em 0` when `--gap` is `1em`. A `+` or `-` right next to it gets `NO_SPACE`, as it isn't the same as
 * one with a space. In a string there are no `var()`s, and `-var()` is another function.
 *
 * @param value - The value, such as `1px solid var(--border-color, black)`
 * @param variableOf - The value of each of the element's custom properties, by its name, with its own `var()`s replaced
 * @param depth - How many fallbacks the value is in
 */
const replaceVariables = (value: string, variableOf: (name: string) => string | undefined, depth = 0): string | undefined => {
    // Each var() is replaced in turn, without reading the values put in its place again, as theirs are replaced already.
    // Strings and names, with their escapes, are each read whole, so a value takes as long to read as it is long
    const names = /"(?:[^"\\\n]+|\\[^])*"?|'(?:[^'\\\n]+|\\[^])*'?|(?:[\w\u0080-\uffff#-]+|\\(?:[0-9a-f]{1,6}[ \t\r\n\f]?|[^]))+\(?/gi;
    let substituted = "";
    let from = 0;
    for (let match = names.exec(value); match; match = names.exec(value)) {
        if (readAllEscapes(match[0]).toLowerCase() !== "var(") {
            continue;
        }
        const start = match.index + match[0].length;
        const end = indexOfTopLevel(value, start, ")");
        const inside = value.slice(start, end);
        // The name, and its fallback after the first comma, if it has one
        const comma = indexOfTopLevel(inside, 0, ",");
        const replacement =
            variableOf(inside.slice(0, comma).trim()) ??
            (comma < inside.length && depth < DEEPEST_FALLBACK
                ? replaceVariables(inside.slice(comma + 1).trim(), variableOf, depth + 1)
                : undefined);
        if (replacement === undefined) {
            return undefined;
        }
        const before =
            match.index === from || BEFORE_WORD.includes(value[match.index - 1]) ? "" : value[match.index - 1] === "+" ? NO_SPACE : " ";
        const next = value.slice(end + 1, end + 4);
        const after = next === "" || AFTER_WORD.includes(next[0]) ? "" : LONE_SIGN.test(next) ? NO_SPACE : " ";
        substituted += value.slice(from, match.index) + before + replacement + after;
        if (substituted.length > LONGEST_VALUE) {
            return undefined;
        }
        from = end + 1;
        // eslint-disable-next-line functional/immutable-data
        names.lastIndex = from;
    }
    substituted += value.slice(from);
    return substituted.length > LONGEST_VALUE ? undefined : substituted;
};

/**
 * The value of a property with each `var()` replaced, or undefined when it is invalid: also with a `+` or `-` right next to
 * a `var()`, here or in a custom property, as a `calc()` needs spaces around them, and no other value has them.
 *
 * @param value - The value, such as `1px solid var(--border-color, black)`
 * @param variableOf - The value of each of the element's custom properties, by its name, with its own `var()`s replaced
 */
export const substituteVariables = (value: string, variableOf: (name: string) => string | undefined): string | undefined => {
    const substituted = replaceVariables(value, variableOf);
    return substituted?.includes(NO_SPACE) ? undefined : substituted;
};

/**
 * The custom properties an element has: those it inherits, and its own, whose `var()`s are worked out with each other,
 * each once. Those that refer to each other in a cycle are invalid, and left out, as are those more than 256 references
 * deep, those longer than browsers allow, and those that are `initial`. One that is `inherit`, `unset` or `revert` is
 * the one it inherits.
 */
const customPropertiesOf = (own: ReadonlyMap<string, string>, inherited: ReadonlyMap<string, string>): ReadonlyMap<string, string> => {
    const resolved = new Map<string, string | undefined>();
    // The properties being worked out, each referring to the next, and those found to be in a cycle
    const resolving: string[] = [];
    const cyclic = new Set<string>();
    const resolve = (name: string): string | undefined => {
        const value = own.get(name);
        if (value === undefined) {
            return inherited.get(name);
        }
        if (isCssWideKeyword(value)) {
            // `initial` is a custom property's initial value, which is invalid, so a var() of it falls back. The others
            // are its parent's value, as custom properties are inherited, and browsers have none of their own
            return value.trim().toLowerCase() === "initial" ? undefined : inherited.get(name);
        }
        if (resolved.has(name)) {
            return resolved.get(name);
        }
        const index = resolving.indexOf(name);
        if (index !== -1) {
            for (const member of resolving.slice(index)) {
                // eslint-disable-next-line functional/immutable-data
                cyclic.add(member);
            }
            return undefined;
        }
        if (resolving.length >= DEEPEST_REFERENCE) {
            return undefined;
        }
        // eslint-disable-next-line functional/immutable-data
        resolving.push(name);
        const substituted = replaceVariables(value, resolve);
        // eslint-disable-next-line functional/immutable-data
        resolving.pop();
        const result = cyclic.has(name) ? undefined : substituted;
        // eslint-disable-next-line functional/immutable-data
        resolved.set(name, result);
        return result;
    };
    return new Map(
        [...new Set([...inherited.keys(), ...own.keys()])].flatMap((name): readonly (readonly [string, string])[] => {
            const value = resolve(name);
            return value === undefined ? [] : [[name, value]];
        }),
    );
};

/**
 * Creates the cascade of a document: its style sheets' rules, after a browser's own, are compiled once, and matched
 * against each element it is asked for.
 *
 * @param userAgentStyleSheet - The styles a browser gives elements of its own
 * @param styleSheets - The document's style sheets, in order
 * @param presentationalHints - The declarations an element's attributes stand for, such as `align="center"`
 */
export const createCascade = (
    userAgentStyleSheet: CompiledStyleSheet,
    styleSheets: readonly string[],
    presentationalHints: (element: Element) => readonly Declaration[],
): ((element: Element, inherited: ReadonlyMap<string, string>) => CascadedStyle) => {
    const rules = [
        ...userAgentStyleSheet,
        ...compileRules(
            styleSheets.map((css) => ({ css, origin: Origin.Author })),
            1_000_000,
        ),
    ];

    return (element, inherited) => {
        const candidates = [
            ...rules
                .filter((rule) => rule.matches(element))
                .flatMap(({ declarations, origin, layer, specificity, order }) =>
                    // A rule's later declarations come after its earlier ones
                    declarations.map((declaration, index) => ({
                        declaration,
                        origin,
                        layer,
                        specificity,
                        order: order + index / DECLARATIONS,
                    })),
                ),
            ...presentationalHints(element).map((declaration, order) => ({
                declaration,
                origin: Origin.Presentational,
                layer: [],
                specificity: 0,
                order,
            })),
            ...parseDeclarations(element.attribs.style ?? "").map((declaration, order) => ({
                declaration,
                origin: Origin.Inline,
                layer: [],
                specificity: 0,
                order,
            })),
        ].sort(compareCandidates);

        const custom = new Map<string, string>();
        for (const { declaration } of candidates) {
            if (declaration.property.startsWith("--") && !custom.has(declaration.property)) {
                // eslint-disable-next-line functional/immutable-data
                custom.set(declaration.property, declaration.value);
            }
        }
        const customProperties = customPropertiesOf(custom, inherited);

        const values = new Map<string, readonly string[]>();
        const rightToLeftValues = new Map<string, readonly string[]>();
        for (const { declaration } of candidates) {
            const value = declaration.property.startsWith("--")
                ? undefined
                : substituteVariables(declaration.value, (name) => customProperties.get(name));
            // A value that is empty once its var()s are replaced, such as `var(--x,)`, is invalid
            for (const [property, longhandValue] of (value?.trim() ? expandShorthand(declaration.property, value) : undefined) ?? []) {
                // eslint-disable-next-line functional/immutable-data
                values.set(property, [...(values.get(property) ?? []), longhandValue]);
                const rightToLeftProperty = declaration.property.includes("-inline")
                    ? property.replace(/left|right/, (side) => (side === "left" ? "right" : "left"))
                    : property;
                // eslint-disable-next-line functional/immutable-data
                rightToLeftValues.set(rightToLeftProperty, [...(rightToLeftValues.get(rightToLeftProperty) ?? []), longhandValue]);
            }
        }
        return { values, rightToLeftValues, customProperties };
    };
};

/** A style sheet compiled for the cascade, such as a browser's own, which is compiled once for every document */
export type CompiledStyleSheet = readonly CompiledRule[];

/** Compiles a browser's own style sheet */
export const compileUserAgentStyleSheet = (css: string): CompiledStyleSheet => compileRules([{ css, origin: Origin.UserAgent }], 0);
