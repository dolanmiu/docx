// cspell:ignore bgcolor bordercolor
import { Element as DomElement, type Element } from "domhandler";
import { parse } from "parse5";
import { adapter } from "parse5-htmlparser2-tree-adapter";
import { describe, expect, it } from "vitest";

import { descendantsOf } from "../dom";
import { type ComputedStyle, ROOT_STYLE, computeStyle } from "./computed-style";
import { compileUserAgentStyleSheet, createCascade, substituteVariables } from "./css-cascade";
import { expandShorthand } from "./css-shorthands";
import { type StyleRule, isForPrint, parseDeclarations, parseStyleSheet, splitTopLevel, withoutComments } from "./css-syntax";
import { isCssWideKeyword, listOf, parseLength, parseNumber, toPoints, unquote, wordsOf } from "./css-values";
import { presentationalHints } from "./presentational-hints";

/**
 * The style of an element with these declarations, such as `"color: red; font-size: 2em"`, in an element with the
 * parent's style. A property's later declarations are more important than its earlier ones, as in a `style` attribute.
 */
const style = (css: string, parent: ComputedStyle = ROOT_STYLE, language?: string): ComputedStyle => {
    const declarations = [...parseDeclarations(css)].reverse();
    const properties = [...new Set(declarations.map(({ property }) => property))];
    const values = new Map(
        properties.map((property) => [
            property,
            declarations.filter((declaration) => declaration.property === property).map(({ value }) => value),
        ]),
    );
    return computeStyle({ values, rightToLeftValues: values, customProperties: new Map() }, parent, language);
};

/** The elements of parsed HTML by their ids */
const elementsOf = (html: string): ((id: string) => Element) => {
    // The document's own node has no attributes
    const elements = descendantsOf(parse(html, { treeAdapter: adapter }) as unknown as Element).slice(1);
    return (id) => elements.find((element) => element.attribs.id === id)!;
};

describe("CSS", () => {
    describe("syntax", () => {
        it("leaves out comments, which separate what is either side of them, and one that isn't closed", () => {
            expect(withoutComments("a/* x */b 'c/*d*/' /* open")).toBe("a b 'c/*d*/'  ");
        });

        it("keeps strings, with their escapes, and strings that a new line ends", () => {
            expect(withoutComments('"a\\"/*b*/" \'c\nd')).toBe('"a\\"/*b*/" \'c\nd');
        });

        it("splits at separators that aren't in strings or brackets, or escaped", () => {
            expect(splitTopLevel('a;b(c;d);"e;f";g\\;h;[i;j]', ";")).toEqual(["a", "b(c;d)", '"e;f"', "g\\;h", "[i;j]"]);
            expect(splitTopLevel("a)b;c", ";")).toEqual(["a)b", "c"]);
        });

        it("reads declarations, with !important, custom properties' case, and properties in any case", () => {
            expect(parseDeclarations("COLOR: Red; --Accent: Blue ; font-weight: bold ! IMPORTANT")).toEqual([
                { property: "color", value: "Red", important: false },
                { property: "--Accent", value: "Blue", important: false },
                { property: "font-weight", value: "bold", important: true },
            ]);
        });

        it("leaves out declarations without a colon, a property, a value, or with a block in them", () => {
            expect(parseDeclarations("color; :red; 1x: y; color: ; & p { color: red }; a: b {c}")).toEqual([]);
        });

        it("keeps opening braces inside strings, escapes and function arguments", () => {
            expect(parseDeclarations(`list-style-type: '{ '; font-family: "A{B"; --url: url("a{b.png"); --escaped: a\\{b`)).toEqual([
                { property: "list-style-type", value: "'{ '", important: false },
                { property: "font-family", value: '"A{B"', important: false },
                { property: "--url", value: 'url("a{b.png")', important: false },
                { property: "--escaped", value: "a\\{b", important: false },
            ]);
        });

        it("keeps colons in values, such as in a URL", () => {
            expect(parseDeclarations("background: url(http://a.com/x.png)")).toEqual([
                { property: "background", value: "url(http://a.com/x.png)", important: false },
            ]);
        });

        it.each(["\n", "\r\n", "\r", "\f"])("reads %j as a new line, which a string goes on after when it is escaped", (newLine) => {
            expect(parseDeclarations(`font: 12px "Open\\${newLine} Sans"; color: red`)).toEqual([
                { property: "font", value: '12px "Open\\\n Sans"', important: false },
                { property: "color", value: "red", important: false },
            ]);
            // One that ends a character's code is part of its escape
            expect(parseDeclarations(`font: 12px "Open\\20${newLine}Sans"; color: red`)).toEqual([
                { property: "font", value: '12px "Open\\20\nSans"', important: false },
                { property: "color", value: "red", important: false },
            ]);
        });

        it("reads a style sheet's rules, with a block that isn't closed at its end", () => {
            expect(parseStyleSheet("a { color: red } b { color: blue")).toEqual([
                { layer: [], selectors: "a", declarations: [{ property: "color", value: "red", important: false }] },
                { layer: [], selectors: "b", declarations: [{ property: "color", value: "blue", important: false }] },
            ]);
        });

        describe("nested rules", () => {
            // Each rule's selectors, after those of the rules it is nested in, and its declarations as text
            const rulesOf = (css: string): readonly (readonly string[])[] => {
                const pathOf = (rule?: StyleRule): readonly string[] => (rule ? [...pathOf(rule.parent), rule.selectors] : []);
                return parseStyleSheet(css).map((rule) => [
                    ...pathOf(rule),
                    rule.declarations.map(({ property, value }) => `${property}: ${value}`).join("; "),
                ]);
            };

            it("reads them in order with the declarations before, between and after them", () => {
                expect(
                    rulesOf("a { top: 1px; & b { top: 2px; i { top: 3px } } left: 1px; right: 1px; > u { top: 4px } bottom: 1px }"),
                ).toEqual([
                    ["a", "top: 1px"],
                    ["a", "& b", "top: 2px"],
                    ["a", "& b", "i", "top: 3px"],
                    ["a", "left: 1px; right: 1px"],
                    ["a", "> u", "top: 4px"],
                    ["a", "bottom: 1px"],
                ]);
            });

            it("reads those in @supports, @layer and @media for print in a rule, which can have declarations of the rule's own", () => {
                expect(
                    rulesOf("a { @supports (top: 1px) { top: 1px; b { top: 2px } } @media screen { top: 3px } @media print { top: 4px } }"),
                ).toEqual([
                    ["a", "top: 1px"],
                    ["a", "b", "top: 2px"],
                    ["a", "top: 4px"],
                ]);
                expect(parseStyleSheet("a { @layer x { top: 1px } }").map(({ layer, selectors }) => [layer, selectors])).toEqual([
                    [["x"], ""],
                    [["x"], "a"],
                ]);
            });

            it("reads a custom property with a block in its value as a declaration, up to its semicolon", () => {
                expect(rulesOf("a { --x: { top: 1px } top: 2px; left: 1px; --y:{}; right: 1px }")).toEqual([
                    ["a", "left: 1px; right: 1px"],
                ]);
            });

            it("leaves out blocks nested too deep, without running out of stack", () => {
                const nested = (depth: number): string => `${"a{".repeat(depth)}top:1px${"}".repeat(depth)}`;
                expect(rulesOf(nested(32))).toEqual([[..."a".repeat(32), "top: 1px"]]);
                expect(rulesOf(nested(33))).toEqual([]);
                expect(rulesOf(nested(10_000))).toEqual([]);
                expect(rulesOf(`${"@media print{".repeat(10_000)}a{top:1px}`)).toEqual([]);
            });
        });

        it("reads the layers and rules of a very long style sheet", () => {
            const layers = `@layer ${"a,".repeat(149_999)}a;`;
            expect(parseStyleSheet(layers)).toHaveLength(150_000);
            expect(parseStyleSheet(`@media print { ${layers} }`)).toHaveLength(150_000);
        });

        it("leaves out rules with no selector, and statements", () => {
            expect(parseStyleSheet("{ color: red } @charset 'x'; @namespace svg url(x); a { b: c }")).toEqual([
                { layer: [], selectors: "a", declarations: [{ property: "b", value: "c", important: false }] },
            ]);
        });

        it("knows which media are print", () => {
            expect(isForPrint("")).toBe(true);
            expect(isForPrint("print")).toBe(true);
            expect(isForPrint("only print and (orientation: portrait)")).toBe(true);
            expect(isForPrint("ALL")).toBe(true);
            expect(isForPrint("screen, print")).toBe(true);
            expect(isForPrint("screen")).toBe(false);
            expect(isForPrint("all and (min-width: 600px)")).toBe(false);
            expect(isForPrint("not print")).toBe(false);
            expect(isForPrint("not screen")).toBe(true);
            expect(isForPrint("screen, NOT SPEECH")).toBe(true);
            expect(isForPrint("not all")).toBe(false);
            expect(isForPrint("not (color)")).toBe(false);
            expect(isForPrint("only not screen")).toBe(false);
            expect(isForPrint("not /* comment */ screen")).toBe(true);
            expect(isForPrint("not/**/screen")).toBe(true);
            expect(isForPrint("screen, NOT /* comment */ SPEECH")).toBe(true);
            expect(isForPrint("/* first */ not speech /* last */")).toBe(true);
            expect(isForPrint("not /* comment */ print")).toBe(false);
            expect(isForPrint("not /* screen, print */ print")).toBe(false);
            expect(isForPrint("not screen/**/")).toBe(true);
            expect(isForPrint("/* comment only */")).toBe(true);
            expect(isForPrint("no/**/t screen")).toBe(false);
            // cspell:disable-next-line
            expect(isForPrint("not sc/**/reen")).toBe(false);
            expect(isForPrint("not\u00a0screen")).toBe(false);
            expect(isForPrint("not\u2003screen")).toBe(false);
            expect(isForPrint("\u00a0not screen")).toBe(false);
            expect(isForPrint("not\vscreen")).toBe(false);
            expect(isForPrint("not\t\n\f\rscreen")).toBe(true);
            expect(isForPrint("not screen and (color)")).toBe(true);
            expect(isForPrint("not speech and (min-width: 600px)")).toBe(true);
            expect(isForPrint("not screen and")).toBe(false);
        });
    });

    describe("values", () => {
        it("splits a value into its words and its list's items", () => {
            expect(wordsOf(" 1px  solid rgb(0, 0, 0) ")).toEqual(["1px", "solid", "rgb(0, 0, 0)"]);
            expect(listOf("'a, b', c ,d")).toEqual(["'a, b'", "c", "d"]);
        });

        it.each([
            ["0-15px", ["0", "-15px"]],
            ["0 0-.5em", ["0", "0", "-.5em"]],
            ["1px+2px.5px", ["1px", "+2px", ".5px"]],
            ["5%auto", ["5%", "auto"]],
            ["5%0", ["5%", "0"]],
            ["solid#ccc", ["solid", "#ccc"]],
            ["url(a.png)#fff", ["url(a.png)", "#fff"]],
            ["calc(1px + (2px*2))3px", ["calc(1px + (2px*2))", "3px"]],
            ["rgb(0 0 0/50%)url(a.png)no-repeat", ["rgb(0 0 0/50%)", "url(a.png)", "no-repeat"]],
            ["'- 'inside", ["'- '", "inside"]],
            ["url(icon]red ) blue", ["url(icon]red )", "blue"]],
            ['700 12px/1.5"Open Sans",sans-serif', ["700", "12px/1.5", '"Open Sans",sans-serif']],
            ['12px"A\\20\nB" , serif', ["12px", '"A\\20\nB"', ",", "serif"]],
        ])("splits %s where a word ends without a space, as in minified CSS", (value, words) => {
            expect(wordsOf(value)).toEqual(words);
        });

        it.each([
            "1px-2px",
            "1e-3px",
            "-.5e+2em",
            "--main-color",
            "Segoe\\ UI",
            "\\5B8B\\4F53",
            "\\41 rial",
            "宋体",
            "12px/150%",
            "Arial,sans-serif",
            "a(b (c) d)",
        ])("keeps %s as one word", (value) => {
            expect(wordsOf(value)).toEqual([value]);
        });

        it("reads a value with a large image in it", () => {
            const image = `data:image/png;base64,${"A".repeat(20_000_000)}`;
            expect(wordsOf(`url("${image}")red`)).toHaveLength(2);
            expect(wordsOf(`url(${image})red`)).toHaveLength(2);
        });

        it("reads numbers", () => {
            expect(parseNumber("1.5")).toBe(1.5);
            expect(parseNumber("-.5e2")).toBe(-50);
            expect(parseNumber("1px")).toBeUndefined();
            expect(parseNumber("x")).toBeUndefined();
            expect(parseNumber("calc(1.5 / 1)")).toBe(1.5);
            expect(parseNumber(" CALC(2 * (1 + 0.5)) ")).toBe(3);
            expect(parseNumber("calc(1px * 2)")).toBeUndefined();
            expect(parseNumber("calc(x)")).toBeUndefined();
        });

        it.each([
            ["12pt", { unit: "pt", value: 12 }],
            ["16px", { unit: "pt", value: 12 }],
            ["1in", { unit: "pt", value: 72 }],
            ["1pc", { unit: "pt", value: 12 }],
            ["2.54cm", { unit: "pt", value: 72 }],
            ["25.4mm", { unit: "pt", value: 72 }],
            ["4Q", { unit: "pt", value: 72 / 25.4 }],
            ["2em", { unit: "em", value: 2 }],
            ["2ex", { unit: "em", value: 1 }],
            ["2ch", { unit: "em", value: 1 }],
            ["1rem", { unit: "rem", value: 1 }],
            ["50%", { unit: "%", value: 50 }],
            ["0", { unit: "pt", value: 0 }],
            ["2PX", { unit: "pt", value: 1.5 }],
        ])("reads %s", (value, length) => {
            expect(parseLength(value)).toEqual(length);
        });

        it.each(["1", "1e999px", "10vw", "5vh", "x", "", "1 px", "calc()"])("doesn't read %j as a length", (value) => {
            expect(parseLength(value)).toBeUndefined();
        });

        it.each([
            ["calc(10px + 5px)", { unit: "pt", value: 11.25 }],
            ["calc(1in - 36pt)", { unit: "pt", value: 36 }],
            ["calc(2 * 3em / 4)", { unit: "em", value: 1.5 }],
            ["calc((1pt + 2pt) * 2)", { unit: "pt", value: 6 }],
            ["calc((20000000pt + 20000000pt) / 1000000)", { unit: "pt", value: 40 }],
            ["calc(40000000pt / 10000000)", { unit: "pt", value: 4 }],
            ["calc(1pt * 40000000 / 10000000)", { unit: "pt", value: 4 }],
            ["calc(calc(20000000pt + 20000000pt) / 1000000)", { unit: "pt", value: 40 }],
            ["calc((2pt * 3) / 2)", { unit: "pt", value: 3 }],
            ["calc((2pt * 3 + 1pt) * 2)", { unit: "pt", value: 14 }],
            ["calc(2pt * (3 + 1))", { unit: "pt", value: 8 }],
            ["calc(12pt / (2 * (1 + 1)))", { unit: "pt", value: 3 }],
            ["calc(100% / (4))", { unit: "%", value: 25 }],
            ["calc(calc(6 / 2) * calc(2pt * 2))", { unit: "pt", value: 12 }],
            ["calc(-2pt + 3pt)", { unit: "pt", value: 1 }],
            // As long as a length can be
            ["500000in", { unit: "pt", value: 2 ** 25 }],
            ["-99999999em", { unit: "em", value: -(2 ** 25) }],
            ["calc(8192pt * 8192)", { unit: "pt", value: 2 ** 25 }],
            ["calc(50% - 10%)", { unit: "%", value: 40 }],
        ])("works out %s", (value, length) => {
            expect(parseLength(value)).toEqual(length);
        });

        it.each([
            "calc(100% - 2em)",
            "calc(1pt / 0)",
            "calc(2 / 1pt)",
            "calc(2 * 3)",
            "calc((2 + 1))",
            "calc(1pt + (2 * 3))",
            "calc(1pt / (1 - 1))",
            "calc(1pt / (1e308 + 1e308))",
            "calc(2 / (1pt * 2))",
            "calc(1pt * 2pt)",
            "calc(x)",
            "calc(1pt + y)",
            "calc(1e999em - 1e999em)",
        ])("doesn't work out %s", (value) => {
            expect(parseLength(value)).toBeUndefined();
        });

        it("reads a calc() with brackets as deep as browsers do, and none deeper", () => {
            const nested = (value: string, depth: number): string => `calc(${"(".repeat(depth)}${value}${")".repeat(depth)})`;
            expect(parseLength(nested("1pt", 99))).toEqual({ unit: "pt", value: 1 });
            expect(parseNumber(nested("400", 99))).toBe(400);
            for (const depth of [100, 5000]) {
                expect(parseLength(nested("1pt", depth))).toBeUndefined();
                expect(parseNumber(nested("400", depth))).toBeUndefined();
            }
        });

        it.each([
            ["min(20pt, 10pt)", { unit: "pt", value: 10 }],
            ["max(20pt, 10pt, 30pt)", { unit: "pt", value: 30 }],
            ["min(5pt)", { unit: "pt", value: 5 }],
            ["clamp(1em, 2em, 3em)", { unit: "em", value: 2 }],
            ["clamp(1em, 0.5em, 3em)", { unit: "em", value: 1 }],
            ["clamp(1em, 4em, 3em)", { unit: "em", value: 3 }],
            ["clamp(3em, 2em, 1em)", { unit: "em", value: 3 }],
            ["clamp(none, 4em, 3em)", { unit: "em", value: 3 }],
            ["clamp(1em, 0.5em, NONE)", { unit: "em", value: 1 }],
            ["clamp(none, 2em + 1em, none)", { unit: "em", value: 3 }],
            ["MAX(50%, 20%)", { unit: "%", value: 50 }],
            ["max(1pt + 2pt, 2pt * 2)", { unit: "pt", value: 4 }],
            ["calc(min(4pt, 6pt) * 2 + max(1pt, 2pt))", { unit: "pt", value: 10 }],
            ["min(max(1pt, 3pt), calc((1pt + 1pt) * 2))", { unit: "pt", value: 3 }],
            ["calc(2pt * max(1, 3))", { unit: "pt", value: 6 }],
        ])("works out %s", (value, length) => {
            expect(parseLength(value)).toEqual(length);
        });

        it.each([
            ["max(12pt, 1em)", 12],
            ["max(12pt, 2em)", 20],
            ["min(2rem, 2em)", 20],
            ["clamp(1rem, 1em + 4pt, 2rem)", 14],
            ["calc(1em + 2pt)", 12],
            ["calc(3rem - 1em - 1pt)", 25],
            ["min(50%, 1em)", 10],
            ["min(10%, 1em)", 3],
            ["calc(100% - 1em)", 20],
        ])("works out %s, of different kinds of lengths, from what they are relative to", (value, points) => {
            expect(parseLength(value, { fontSize: 10, rootFontSize: 12, percentOf: 30 })).toEqual({ unit: "pt", value: points });
            expect(parseLength(value)).toBeUndefined();
        });

        it("doesn't work out a percentage among other lengths when it isn't known what it is of", () => {
            expect(parseLength("min(100%, 20em)", { fontSize: 10, rootFontSize: 12 })).toBeUndefined();
            expect(parseLength("min(100%, 20%)", { fontSize: 10, rootFontSize: 12 })).toEqual({ unit: "%", value: 20 });
        });

        it.each([
            "min()",
            "max(1pt, )",
            "max(1pt 2pt)",
            "max(0, 1pt)",
            "max(1, 2)",
            "clamp(1pt, 2pt)",
            "clamp(1pt, 2pt, 3pt, 4pt)",
            "clamp(1pt, none, 3pt)",
            "clamp(none, 2pt)",
            "clamp(auto, 2pt, 3pt)",
            "min(none, 2pt)",
            "clamp(1rem, 5vw, 3rem)",
            "min(1pt, x)",
            "min(1pt, 2pt) 3pt",
            "minmax(1pt, 2pt)",
        ])("doesn't work out %s", (value) => {
            expect(parseLength(value, { fontSize: 10, rootFontSize: 12, percentOf: 30 })).toBeUndefined();
        });

        it("reads a min(), max() or clamp() of numbers", () => {
            expect(parseNumber("max(1.2, 1.5)")).toBe(1.5);
            expect(parseNumber("clamp(100, 650, 600)")).toBe(600);
            expect(parseNumber("clamp(none, -2, 1)")).toBe(-2);
            expect(parseNumber("min(1, 2pt)")).toBeUndefined();
        });

        it("turns lengths into points", () => {
            expect(toPoints({ unit: "pt", value: 3 }, 10, 12)).toBe(3);
            expect(toPoints({ unit: "em", value: 2 }, 10, 12)).toBe(20);
            expect(toPoints({ unit: "rem", value: 2 }, 10, 12)).toBe(24);
            expect(toPoints({ unit: "%", value: 50 }, 10, 12, 30)).toBe(15);
            expect(toPoints({ unit: "%", value: 50 }, 10, 12)).toBeUndefined();
        });

        it("knows CSS's keywords for every property, and reads strings", () => {
            expect(["inherit", "INITIAL", " unset ", "revert", "revert-layer"].every(isCssWideKeyword)).toBe(true);
            expect(isCssWideKeyword("auto")).toBe(false);
            expect(unquote(' "a \\"b\\"" ')).toBe('a "b"');
            expect(unquote("'c'")).toBe("c");
            expect(unquote("d")).toBe("d");
        });
    });

    describe("shorthands", () => {
        it("expands margin and padding of one to four values", () => {
            expect(expandShorthand("margin", "1px")).toEqual([
                ["margin-top", "1px"],
                ["margin-right", "1px"],
                ["margin-bottom", "1px"],
                ["margin-left", "1px"],
            ]);
            expect(expandShorthand("padding", "1px 2px 3px")?.map(([, value]) => value)).toEqual(["1px", "2px", "3px", "2px"]);
            expect(expandShorthand("padding", "1px 2px 3px 4px 5px")).toBeUndefined();
            expect(expandShorthand("margin", "")).toBeUndefined();
        });

        it("gives a CSS-wide keyword to each property a shorthand sets", () => {
            expect(expandShorthand("font", "inherit")).toEqual([
                ["font-style", "inherit"],
                ["font-variant-caps", "inherit"],
                ["font-weight", "inherit"],
                ["font-size", "inherit"],
                ["line-height", "inherit"],
                ["font-family", "inherit"],
            ]);
            expect(expandShorthand("border", " INITIAL ")).toHaveLength(12);
            expect(new Set(expandShorthand("border", " INITIAL ")!.map(([, value]) => value))).toEqual(new Set(["INITIAL"]));
            expect(expandShorthand("background", "unset")).toEqual([["background-color", "unset"]]);
            expect(expandShorthand("text-decoration", "revert")).toEqual([
                ["text-decoration-line", "revert"],
                ["text-decoration-style", "revert"],
                ["text-decoration-color", "revert"],
            ]);
            expect(expandShorthand("margin-inline", "inherit")).toEqual([
                ["margin-left", "inherit"],
                ["margin-right", "inherit"],
            ]);
            expect(expandShorthand("white-space", "inherit")).toEqual([["white-space-collapse", "inherit"]]);
            expect(expandShorthand("page-break-before", "inherit")).toEqual([["break-before", "inherit"]]);
            expect(expandShorthand("color", "inherit")).toEqual([["color", "inherit"]]);
        });

        it.each([
            ["normal", "collapse"],
            ["nowrap", "collapse"],
            ["Pre", "preserve"],
            ["pre-wrap", "preserve"],
            ["pre-line", "preserve-breaks"],
            ["break-spaces", "break-spaces"],
            ["collapse", "collapse"],
            ["wrap", "collapse"],
            ["preserve nowrap", "preserve"],
            ["wrap preserve-breaks", "preserve-breaks"],
        ])("expands white-space: %s to white-space-collapse: %s", (value, expected) => {
            expect(expandShorthand("white-space", value)).toEqual([["white-space-collapse", expected]]);
        });

        it.each(["bogus", "pre nowrap", "preserve collapse", "wrap nowrap", "preserve bogus"])("leaves out white-space: %s", (value) => {
            expect(expandShorthand("white-space", value)).toBeUndefined();
        });

        it("expands the logical margins and paddings as those of left-to-right text", () => {
            expect(expandShorthand("margin-inline", "1px 2px")).toEqual([
                ["margin-left", "1px"],
                ["margin-right", "2px"],
            ]);
            expect(expandShorthand("padding-block", "3px")).toEqual([
                ["padding-top", "3px"],
                ["padding-bottom", "3px"],
            ]);
            expect(expandShorthand("margin-block", "8px 9px")).toEqual([
                ["margin-top", "8px"],
                ["margin-bottom", "9px"],
            ]);
            expect(expandShorthand("padding-inline-start", "4px")).toEqual([["padding-left", "4px"]]);
            expect(expandShorthand("margin-inline-end", "5px")).toEqual([["margin-right", "5px"]]);
            expect(expandShorthand("margin-block-start", "6px")).toEqual([["margin-top", "6px"]]);
            expect(expandShorthand("padding-block-end", "7px")).toEqual([["padding-bottom", "7px"]]);
        });

        it.each(["margin-inline", "padding-inline", "margin-block", "padding-block", "overflow"])(
            "leaves out %s without one or two values",
            (property) => {
                expect(expandShorthand(property, "")).toBeUndefined();
                expect(expandShorthand(property, "   ")).toBeUndefined();
                expect(expandShorthand(property, "1px 2px 3px")).toBeUndefined();
                expect(expandShorthand(property, "1px 2px 3px 4px")).toBeUndefined();
            },
        );

        it("expands border in any order, with what it leaves out as its initial value", () => {
            expect(expandShorthand("border-top", "red 2px dashed")).toEqual([
                ["border-top-width", "2px"],
                ["border-top-style", "dashed"],
                ["border-top-color", "red"],
            ]);
            expect(expandShorthand("border-left", "solid")).toEqual([
                ["border-left-width", "medium"],
                ["border-left-style", "solid"],
                ["border-left-color", "currentcolor"],
            ]);
            expect(expandShorthand("border", "thick double")?.length).toBe(12);
        });

        it.each([
            "0.25em",
            ".0625rem",
            "0.2ex",
            "-0px",
            "calc(2 * 0.0625rem)",
            "calc(1px - 2px)",
            "CALC(-1em)",
            "max(1px, 0.1em)",
            "min(-1px, 1px)",
        ])("reads a border's width of %s", (width) => {
            expect(expandShorthand("border-left", `${width} solid red`)).toEqual([
                ["border-left-width", width],
                ["border-left-style", "solid"],
                ["border-left-color", "red"],
            ]);
        });

        it("doesn't expand a border with two of a part, or a part it can't read", () => {
            expect(expandShorthand("border", "1px 2px solid")).toBeUndefined();
            expect(expandShorthand("border", "solid dotted")).toBeUndefined();
            expect(expandShorthand("border", "red blue")).toBeUndefined();
            expect(expandShorthand("border", "1px solid nonsense")).toBeUndefined();
            expect(expandShorthand("border", "10% solid")).toBeUndefined();
            expect(expandShorthand("border", "max(10%, 1px) solid")).toBeUndefined();
            expect(expandShorthand("border", "1px 1em solid")).toBeUndefined();
            expect(expandShorthand("border", "-1px solid")).toBeUndefined();
            expect(expandShorthand("border", "-1em dashed blue")).toBeUndefined();
            expect(expandShorthand("border", "calc(1e999em - 1e999em) solid")).toBeUndefined();
            expect(expandShorthand("border", "")).toBeUndefined();
        });

        it("expands the logical borders, and the borders' widths, styles and colours", () => {
            expect(expandShorthand("border-inline-start", "1px solid")?.[0]).toEqual(["border-left-width", "1px"]);
            expect(expandShorthand("border-inline-end", "1px solid")?.[0]).toEqual(["border-right-width", "1px"]);
            expect(expandShorthand("border-block-start", "1px solid")?.[0]).toEqual(["border-top-width", "1px"]);
            expect(expandShorthand("border-block-end", "1px solid")?.[0]).toEqual(["border-bottom-width", "1px"]);
            expect(expandShorthand("border-inline", "1px solid red")).toEqual([
                ["border-left-width", "1px"],
                ["border-left-style", "solid"],
                ["border-left-color", "red"],
                ["border-right-width", "1px"],
                ["border-right-style", "solid"],
                ["border-right-color", "red"],
            ]);
            expect(expandShorthand("border-block", "1px solid")?.map(([property]) => property)).toEqual([
                "border-top-width",
                "border-top-style",
                "border-top-color",
                "border-bottom-width",
                "border-bottom-style",
                "border-bottom-color",
            ]);
            expect(expandShorthand("border-inline-start-color", "red")).toEqual([["border-left-color", "red"]]);
            expect(expandShorthand("border-inline-end-width", "2px")).toEqual([["border-right-width", "2px"]]);
            expect(expandShorthand("border-block-start-style", "solid")).toEqual([["border-top-style", "solid"]]);
            expect(expandShorthand("border-inline-width", "1px 2px")).toEqual([
                ["border-left-width", "1px"],
                ["border-right-width", "2px"],
            ]);
            expect(expandShorthand("border-block-color", "red")).toEqual([
                ["border-top-color", "red"],
                ["border-bottom-color", "red"],
            ]);
            expect(expandShorthand("border-inline-style", "")).toBeUndefined();
            expect(expandShorthand("border-inline-color", "red blue green")).toBeUndefined();
            expect(expandShorthand("border-inline-style", "inherit")).toEqual([
                ["border-left-style", "inherit"],
                ["border-right-style", "inherit"],
            ]);
            expect(expandShorthand("border-block", "inherit")?.[0]).toEqual(["border-top-width", "inherit"]);
            expect(expandShorthand("border-color", "red blue")).toEqual([
                ["border-top-color", "red"],
                ["border-right-color", "blue"],
                ["border-bottom-color", "red"],
                ["border-left-color", "blue"],
            ]);
            expect(expandShorthand("border-style", "solid")?.[3]).toEqual(["border-left-style", "solid"]);
            expect(expandShorthand("border-width", "1px 2px 3px 4px")?.[3]).toEqual(["border-left-width", "4px"]);
        });

        it("expands font, with its style, variant and weight in any order, its size and line height, and its families", () => {
            expect(expandShorthand("font", "italic small-caps 600 12px / 1.5 'Open Sans', sans-serif")).toEqual([
                ["font-style", "italic"],
                ["font-variant-caps", "small-caps"],
                ["font-weight", "600"],
                ["font-size", "12px"],
                ["line-height", "1.5"],
                ["font-family", "'Open Sans', sans-serif"],
            ]);
            expect(expandShorthand("font", "x-large Georgia")).toEqual([
                ["font-style", "normal"],
                ["font-variant-caps", "normal"],
                ["font-weight", "normal"],
                ["font-size", "x-large"],
                ["line-height", "normal"],
                ["font-family", "Georgia"],
            ]);
            expect(expandShorthand("font", "normal bolder 1em/2em a")?.[2]).toEqual(["font-weight", "bolder"]);
        });

        it.each([
            ["calc(12pt / 2) serif", "calc(12pt / 2)", "normal"],
            ["calc(12pt / 2) / 1.5 serif", "calc(12pt / 2)", "1.5"],
            ["12pt / calc(36pt / 2) serif", "12pt", "calc(36pt / 2)"],
            ["max(100%, 1rem / 2)/1.5 serif", "max(100%, 1rem / 2)", "1.5"],
        ])("reads a slash in the brackets of a calc() in font: %s as a division", (value, size, lineHeight) => {
            expect(expandShorthand("font", value)?.slice(3)).toEqual([
                ["font-size", size],
                ["line-height", lineHeight],
                ["font-family", "serif"],
            ]);
        });

        it("doesn't expand a font without a size and a family, or a system font", () => {
            expect(expandShorthand("font", "bold Arial")).toBeUndefined();
            expect(expandShorthand("font", "12px")).toBeUndefined();
            expect(expandShorthand("font", "caption")).toBeUndefined();
        });

        it("expands font-variant into small caps or not", () => {
            expect(expandShorthand("font-variant", "small-caps")).toEqual([["font-variant-caps", "small-caps"]]);
            expect(expandShorthand("font-variant", "all-small-caps oldstyle-nums")).toEqual([["font-variant-caps", "small-caps"]]);
            expect(expandShorthand("font-variant", "normal")).toEqual([["font-variant-caps", "normal"]]);
        });

        it("expands background into its last layer's colour, or transparent", () => {
            expect(expandShorthand("background", "url(a.png) no-repeat, #fff url(b.png)")).toEqual([["background-color", "#fff"]]);
            expect(expandShorthand("background", "url(a.png)")).toEqual([["background-color", "transparent"]]);
            expect(expandShorthand("background", "")).toEqual([["background-color", "transparent"]]);
        });

        it("expands text-decoration's lines, style and colour", () => {
            expect(expandShorthand("text-decoration", "underline line-through wavy red")).toEqual([
                ["text-decoration-line", "underline line-through"],
                ["text-decoration-style", "wavy"],
                ["text-decoration-color", "red"],
            ]);
            expect(expandShorthand("text-decoration", "none")).toEqual([
                ["text-decoration-line", "none"],
                ["text-decoration-style", "solid"],
                ["text-decoration-color", "currentcolor"],
            ]);
            expect(expandShorthand("text-decoration", "solid")?.[0]).toEqual(["text-decoration-line", "none"]);
            expect(expandShorthand("text-decoration", "underline 2px red")?.[2]).toEqual(["text-decoration-color", "red"]);
            expect(expandShorthand("text-decoration", "from-font #00f underline")?.[2]).toEqual(["text-decoration-color", "#00f"]);
            expect(expandShorthand("text-decoration", "underline 10%")?.[2]).toEqual(["text-decoration-color", "currentcolor"]);
            expect(expandShorthand("text-decoration", "underline auto")?.[2]).toEqual(["text-decoration-color", "currentcolor"]);
            for (const thickness of [
                "1vw",
                "0",
                "0.0",
                ".0",
                "-0e0",
                ".5e1Q",
                "-2rlh",
                "max(1px, 0.1em)",
                "min(1px,\n1em)",
                "clamp(1px, 1em, 3px)",
                "calc(1px +\n1px)",
            ]) {
                expect(expandShorthand("text-decoration", `underline red ${thickness}`)?.[2]).toEqual(["text-decoration-color", "red"]);
            }
            // Numbers that aren't lengths
            for (const word of ["5", "0.5", "2bogus", "1deg"]) {
                expect(expandShorthand("text-decoration", `underline ${word}`)).toBeUndefined();
            }
        });

        it("expands list-style into its type", () => {
            expect(expandShorthand("list-style", "url(x.png) square inside")).toEqual([["list-style-type", "square"]]);
            expect(expandShorthand("list-style", "none outside")).toEqual([["list-style-type", "none"]]);
            expect(expandShorthand("list-style", "none url(x.png)")).toEqual([["list-style-type", "none"]]);
            expect(expandShorthand("list-style", "inside")).toEqual([["list-style-type", "disc"]]);
            expect(expandShorthand("list-style", "url(x.png)")).toEqual([["list-style-type", "disc"]]);
        });

        it("expands the page-break properties into the break properties", () => {
            expect(expandShorthand("page-break-before", "always")).toEqual([["break-before", "page"]]);
            expect(expandShorthand("page-break-after", "Left")).toEqual([["break-after", "page"]]);
            expect(expandShorthand("page-break-inside", "avoid")).toEqual([["break-inside", "avoid"]]);
            expect(expandShorthand("page-break-after", "auto")).toEqual([["break-after", "auto"]]);
            expect(expandShorthand("page-break-after", "other")).toEqual([["break-after", "other"]]);
        });

        it.each([
            ["margin", "0 10"],
            ["margin", "1 px"],
            ["margin", "1px inherit"],
            ["margin", "0 -moz-calc(1px + 1px)"],
            ["margin", "0 auto !ie"],
            ["margin-inline", "1px red"],
            ["padding", "0 auto"],
            ["padding", "1px -1px"],
            ["padding-block", "1px 10"],
            ["border-width", "1px 5%"],
            ["border-width", "thin -1px"],
            ["border-inline-width", "1px solid"],
            ["border-style", "solid red"],
            ["border-block-style", "solid 1px"],
            ["border-color", "red #ff"],
            ["border-inline-color", "red none"],
            ["background", "red blue"],
            ["background", "#ff"],
            ["background", "red, blue"],
            ["background", "red, url(a.png)"],
            ["background", "-moz-linear-gradient(top, #fff, #000)"],
            ["text-decoration", "bold"],
            ["text-decoration", "underline none"],
            ["text-decoration", "underline underline"],
            ["text-decoration", "underline red blue"],
            ["text-decoration", "underline solid wavy"],
            ["font", "underline 12px Arial"],
            ["font", "bold 700 12px Arial"],
            ["font", "1001 12px Arial"],
            ["font", "-12px Arial"],
            ["font", "12px/-1 Arial"],
            ["font", "12px/1px2 Arial"],
            ["font", "12px/1.5 inherit"],
            ["font", "12px 1.5 Arial"],
            ["font", "12px Arial,"],
            ["font", '12px "Open Sans" Arial'],
            ["font", "12px 23"],
            ["font", "oblique calc(12px) 12px Arial"],
            ["font", "oblique bold calc(5deg) 12px Arial"],
            ["font", "5deg oblique 12px Arial"],
            ["font", "12px oblique 5deg"],
        ])("leaves out %s: %s, as a browser does", (property, value) => {
            expect(expandShorthand(property, value)).toBeUndefined();
        });

        it.each([
            ["margin", "auto 5vw -1rem 0", ["auto", "5vw", "-1rem", "0"]],
            ["margin-block", "calc(1px - 5px) round(1.5px, 1px)", ["calc(1px - 5px)", "round(1.5px, 1px)"]],
            ["padding", "-0 5% calc(1px - 5px)", ["-0", "5%", "calc(1px - 5px)", "5%"]],
            ["border-width", "Thin 0 calc(1px - 5px) 1cqw", ["Thin", "0", "calc(1px - 5px)", "1cqw"]],
            [
                "border-color",
                "red light-dark(red, blue) ButtonText",
                ["red", "light-dark(red, blue)", "ButtonText", "light-dark(red, blue)"],
            ],
            ["background", "url(a.png) left 10px top 5vw / auto 50% repeat-x fixed border-box, Canvas", ["Canvas"]],
            ["background", "-webkit-linear-gradient(top, red, blue)", ["transparent"]],
            ["background", "rgb(from red r g b) center/cover", ["rgb(from red r g b)"]],
            ["text-decoration", "wavy Overline 1vw underline GrayText", ["Overline underline", "wavy", "GrayText"]],
            ["font", "Bolder italic larger/2em serif", ["italic", "normal", "bolder", "larger", "2em", "serif"]],
            ["font", "12px \\31 23, A\\20 4", ["normal", "normal", "normal", "12px", "normal", "\\31 23, A\\20 4"]],
            ["font", "OBLIQUE CALC(5deg + 5deg) bold 12px a", ["oblique", "normal", "bold", "12px", "normal", "a"]],
            ["font", "oblique calc(atan(1)) calc(1em + 2px) a", ["oblique", "normal", "normal", "calc(1em + 2px)", "normal", "a"]],
            ["font", "oblique calc(1em + 2px) a", ["oblique", "normal", "normal", "calc(1em + 2px)", "normal", "a"]],
            [
                "font",
                "normal semi-condensed oblique 10deg 550 small-caps 0/normal Source\\ Sans_3 Pro, 'A B', -apple-system, 宋体",
                ["oblique", "small-caps", "550", "0", "normal", "Source\\ Sans_3 Pro, 'A B', -apple-system, 宋体"],
            ],
        ])("expands %s: %s, which a browser can read", (property, value, values) => {
            expect(expandShorthand(property, value)?.map(([, longhand]) => longhand)).toEqual(values);
        });

        it("keeps a property that isn't a shorthand as it is", () => {
            expect(expandShorthand("color", "red")).toEqual([["color", "red"]]);
        });
    });

    describe("cascade", () => {
        const cascadeOf = (html: string, css: readonly string[] = []) => {
            const element = elementsOf(html);
            return {
                element,
                cascade: createCascade(compileUserAgentStyleSheet("b { font-weight: bold } p { color: gray }"), css, presentationalHints),
            };
        };

        it("gives a declaration's values in order of how important they are", () => {
            const { element, cascade } = cascadeOf('<p id="a" style="color: red; color: blue">x</p>', [
                "#a { color: green } p { color: yellow }",
            ]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["blue", "red", "green", "yellow", "gray"]);
        });

        it("ranks :where() as not specific, and :is(), :not() and :has() as their most specific selector", () => {
            const { element, cascade } = cascadeOf('<p id="a" class="c"><b>x</b></p>', [
                ":where(#a) { color: a } p { color: b } :is(.c, #a) { color: c } :not(.d) { color: d } :has(> b) { color: e }",
            ]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["c", "d", "e", "b", "a", "gray"]);
        });

        it.each([
            ["div { p { color: x } }", true],
            ["div { & p { color: x } }", true],
            ["div { > .b { color: x } }", true],
            ["div { > i { color: x } }", false],
            ["i { + p { color: x } }", true],
            ["p { div & { color: x } }", true],
            ["p { i + & { color: x } }", true],
            ["i, p { &.b { color: x } }", true],
            [".b { p& { color: x } }", true],
            ["i { :is(&, .b) { color: x } }", true],
            ["i { :not(&) { color: x } }", true],
            ["div { p { &.b { color: x } } }", true],
            ["p { @supports (color: x) { @media print { &.b { color: x } } } }", true],
            // An & in a string, or an escaped one, is a character of it
            [`div { [title="&"] { color: x } }`, true],
            [`p { [title="&"] { color: x } }`, false],
            ["div { .\\& { color: x } }", true],
            // It isn't valid before a type, and never matches a pseudo-element
            ["div { &p { color: x } }", false],
            ["p::before { & { color: x } }", false],
            ["p { &:hover { color: x } }", false],
            ["p { &:nth-child { color: x } }", false],
            ["i, p { b, + & { color: x } }", true],
            [`div { [title='&'] { color: x } }`, true],
            ["p { --x: { & { color: x } } }", false],
            ["p { b, { color: x } }", false],
            ["p:nope { & { color: x } }", false],
        ])("reads the nested rule in %s: %s", (css, isMatched) => {
            const { element, cascade } = cascadeOf('<div><i></i><p id="a" class="b &amp;" title="&amp;">x</p></div>', [css]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual([...(isMatched ? ["x"] : []), "gray"]);
        });

        it("ranks an & as the most specific selector of its rule, even one that matches nothing, but not the rule's own declarations", () => {
            const { element, cascade } = cascadeOf('<p id="a" class="c">x</p>', [
                "p, #x:hover { & { color: a } color: b } .c { color: c }",
            ]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["a", "c", "b", "gray"]);
        });

        it("doesn't count a selector for a pseudo-element in what an & is as specific as", () => {
            const { element, cascade } = cascadeOf('<p id="a" class="c">x</p>', ["p, #x::before { & { color: a } } .c { color: c }"]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["c", "a", "gray"]);
        });

        it("ranks an & in :is(), and one two rules up, as it does any other", () => {
            const { element, cascade } = cascadeOf('<p id="a" class="c">x</p>', [
                "p, #x { :is(&) { color: a } & { & { color: b } } } .c { color: c }",
            ]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["b", "a", "c", "gray"]);
        });

        it("ranks :nth-child() and :nth-last-child() as a class, and as the most specific selector of their list too", () => {
            const { element, cascade } = cascadeOf('<div><p id="a" class="c">x</p></div>', [
                ":nth-child(1 of i, #a) { color: a } :nth-last-child(1 OF p) { color: b } .c { color: c } :nth-child(odd) { color: d }",
            ]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["a", "b", "d", "c", "gray"]);
        });

        it.each(["#a { :nth-child(1 of &) { color: x } }", "#a { :nth-last-child(1 of i, &) { color: x } }"])(
            "ranks the & in the list of %s as it does any other",
            (css) => {
                const { element, cascade } = cascadeOf('<div><p id="a" class="c">x</p></div>', [`${css} .c { color: c }`]);
                expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["x", "c", "gray"]);
            },
        );

        it("leaves out a selector too deep to read", () => {
            const { element, cascade } = cascadeOf('<p id="a">x</p>', [`${":not(".repeat(2000)}p${")".repeat(2000)} { color: x }`]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["gray"]);
        });

        it("matches the rules around a nested rule once for each element", () => {
            const { element, cascade } = cascadeOf('<p id="a">x</p>', [`p{${"&&{".repeat(31)}color:x${"}".repeat(32)}`]);
            expect(cascade(element("a"), new Map()).values.get("color")).toEqual(["x", "gray"]);
        });

        it("works out custom properties, with those it inherits, and var() in their values", () => {
            const { element, cascade } = cascadeOf('<p id="a" style="--b: var(--a) 2px; color: var(--b)">x</p>');
            const { values, customProperties } = cascade(element("a"), new Map([["--a", "1px"]]));
            expect(customProperties).toEqual(
                new Map([
                    ["--a", "1px"],
                    ["--b", "1px 2px"],
                ]),
            );
            expect(values.get("color")).toEqual(["1px 2px", "gray"]);
        });

        it("expands shorthands with var() in them after working them out", () => {
            const { element, cascade } = cascadeOf('<p id="a" style="--w: 3px; border: var(--w) solid">x</p>');
            expect(cascade(element("a"), new Map()).values.get("border-top-width")).toEqual(["3px"]);
        });

        it("gives the logical properties of a right-to-left element the other sides, in the order of the others", () => {
            const { element, cascade } = cascadeOf(
                '<p id="a" style="padding-inline-start: 1px; padding-right: 2px; padding-inline: 3px 4px; border-inline-end: 5px solid">x</p>',
            );
            const { values, rightToLeftValues } = cascade(element("a"), new Map());
            expect(values.get("padding-left")).toEqual(["3px", "1px"]);
            expect(values.get("padding-right")).toEqual(["4px", "2px"]);
            expect(values.get("border-right-width")).toEqual(["5px"]);
            expect(rightToLeftValues.get("padding-left")).toEqual(["4px"]);
            expect(rightToLeftValues.get("padding-right")).toEqual(["3px", "2px", "1px"]);
            expect(rightToLeftValues.get("border-left-width")).toEqual(["5px"]);
            expect(rightToLeftValues.get("color")).toEqual(["gray"]);
        });

        it("gives the logical properties of a right-to-left table, and its cells', the other sides too", () => {
            const { element, cascade } = cascadeOf(
                '<table id="a" style="margin-inline-start: 1px"><tr><td id="b" style="padding-inline-start: 2px">x</td></tr></table>',
            );
            expect(cascade(element("a"), new Map()).rightToLeftValues.get("margin-right")).toEqual(["1px"]);
            expect(cascade(element("b"), new Map()).rightToLeftValues.get("padding-right")).toEqual(["2px"]);
        });

        it("replaces each var() in a value, its fallbacks' too, and none it can't", () => {
            const variables = new Map([
                ["--a", "1"],
                ["--b", "2"],
            ]);
            const lookUp = (name: string): string | undefined => variables.get(name);
            expect(substituteVariables("var(--a) var( --b ) VAR(--c, var(--a))", lookUp)).toBe("1 2 1");
            expect(substituteVariables("var(--c, 3, 4)", lookUp)).toBe("3, 4");
            expect(substituteVariables("var(--c)", lookUp)).toBeUndefined();
            expect(substituteVariables("plain", lookUp)).toBe("plain");
            expect(substituteVariables("var(--a", lookUp)).toBe("1");
        });

        it.each([
            ["var(--a)0", "1px 0"],
            ["var(--a)var(--b)var(--a)", "1px 2 1px"],
            ["var(--a)url(a.png)", "1px url(a.png)"],
            ["url(a.png)var(--a)", "url(a.png) 1px"],
            ['12px/var(--b)"Open Sans"', '12px/2 "Open Sans"'],
            ["rgb(var(--b),var(--b) var(--b)/var(--b))", "rgb(2,2 2/2)"],
            ["calc(-1*var(--a))", "calc(-1* 1px)"],
            ["var(--b)px", "2 px"],
            ["var(--a)-1px", "1px -1px"],
            ["var(--a)+.5px", "1px +.5px"],
            ["calc(var(--a) - var(--a))", "calc(1px - 1px)"],
        ])("keeps what replaces the var()s of %s apart from what is next to it", (value, substituted) => {
            expect(substituteVariables(value, (name) => (name === "--a" ? "1px" : "2"))).toBe(substituted);
        });

        it.each(["-var(--a)", "my-var(--a)", "#var(--a)", "0var(--a)", "\\;var(--a)", '"var(--a)"', '"var(--a)', "'\\'var(--a)'"])(
            "leaves %s as it is, as it has no var()",
            (value) => {
                expect(substituteVariables(value, () => "1px")).toBe(value);
            },
        );

        it.each(["VAR(--a)", "\\var(--a)", "\\76 ar(--a)", "v\\61r(--a)"])(
            "replaces %s, as an escape in a name stands for a letter",
            (value) => {
                expect(substituteVariables(value, () => "1px")).toBe("1px");
            },
        );

        it.each([
            "+var(--a)",
            "calc(1px +var(--a))",
            "calc(var(--a)+ 1px)",
            "calc(var(--a)- 1px)",
            "calc(var(--a)-(1px))",
            "calc(1px+var(--a))",
        ])("leaves out %s, as a sign that isn't a number's needs spaces around it", (value) => {
            expect(substituteVariables(value, () => "1px")).toBeUndefined();
        });

        it("doesn't read an escaped quote as the start of a string, which a var() after it would be in", () => {
            const lookUp = (name: string): string | undefined => (name === "--a" ? "1px" : undefined);
            expect(substituteVariables('A\\" var(--a) ""', lookUp)).toBe('A\\" 1px ""');
            expect(substituteVariables('A\\" var(--missing) ""', lookUp)).toBeUndefined();
            expect(substituteVariables("A\\' var(--missing) ''", lookUp)).toBeUndefined();
        });

        it("reads a long value quickly, whatever quotes it has", () => {
            for (const quote of ['"', "'", '\\"', "\\'", "\\"]) {
                expect(substituteVariables(quote.repeat(30_000), () => undefined)).toBe(quote.repeat(30_000));
                expect(substituteVariables(quote.repeat(1_000_000), () => undefined)).toBeUndefined();
            }
            expect(substituteVariables(`url("data:image/png;base64,${"A".repeat(20_000_000)}")`, () => undefined)).toBeUndefined();
        });

        it("doesn't replace the var()s in what it puts in a value, as custom properties' values have theirs replaced", () => {
            expect(substituteVariables("var(--a) var(--b)", (name) => (name === "--a" ? "var(--b)" : "2"))).toBe("var(--b) 2");
        });

        it("replaces many var()s, and fallbacks in each other, without running out of stack, and leaves out ones too deep", () => {
            const lookUp = (name: string): string | undefined => (name === "--a" ? "1" : undefined);
            expect(substituteVariables("var(--a)".repeat(30_000), lookUp)).toBe("1 ".repeat(30_000).trim());
            const nested = (depth: number): string => `${"var(--x, ".repeat(depth)}1${")".repeat(depth)}`;
            expect(substituteVariables(nested(32), lookUp)).toBe("1");
            expect(substituteVariables(nested(33), lookUp)).toBeUndefined();
            expect(substituteVariables(nested(5_000), lookUp)).toBeUndefined();
        });

        it("leaves out a value longer than browsers allow, as one that refers to custom properties many times would be", () => {
            const lookUp = (): string => "x".repeat(1_000);
            expect(substituteVariables(Array.from({ length: 65 }, () => "var(--a)").join(","), lookUp)).toHaveLength(65_064);
            expect(substituteVariables(Array.from({ length: 66 }, () => "var(--a)").join(","), lookUp)).toBeUndefined();
            expect(substituteVariables(`var(--a)${"y".repeat(65_000)}`, lookUp)).toBeUndefined();
        });

        it("works out custom properties that double each other once each, leaving out those that grow too long", () => {
            const declarations = Array.from({ length: 41 }, (_, index) =>
                index === 0 ? "--a0: x" : `--a${index}: var(--a${index - 1}) var(--a${index - 1})`,
            );
            const { element, cascade } = cascadeOf(`<p id="a" style="${declarations.join("; ")}; color: var(--a40, red)">x</p>`);
            // Worked out more than once each, they would take far longer than the test's time
            const { values, customProperties } = cascade(element("a"), new Map());
            expect(customProperties.get("--a10")).toHaveLength(2 ** 11 - 1);
            expect(customProperties.has("--a16")).toBe(false);
            expect(customProperties.has("--a40")).toBe(false);
            expect(values.get("color")).toEqual(["red", "gray"]);
        });

        it("leaves out a custom property that is initial, so a var() of it falls back, and inherits one that is inherit, unset or revert", () => {
            const { element, cascade } = cascadeOf(
                '<p id="a" style="--tone: initial; --a: inherit; --b: UNSET; --c: revert ; --d: inherit; color: var(--tone, blue)">x</p>',
            );
            const { values, customProperties } = cascade(
                element("a"),
                new Map([
                    ["--tone", "red"],
                    ["--a", "1"],
                    ["--b", "2"],
                    ["--c", "3"],
                ]),
            );
            expect(customProperties).toEqual(
                new Map([
                    ["--a", "1"],
                    ["--b", "2"],
                    ["--c", "3"],
                ]),
            );
            expect(values.get("color")).toEqual(["blue", "gray"]);
        });

        it("leaves out each custom property in a cycle, though it has a fallback, and keeps those that fall back past it", () => {
            const { element, cascade } = cascadeOf(
                '<p id="a" style="--a: var(--b, 1); --b: var(--c); --c: var(--a); --d: var(--a, 2); --e: 3">x</p>',
            );
            expect(cascade(element("a"), new Map()).customProperties).toEqual(
                new Map([
                    ["--d", "2"],
                    ["--e", "3"],
                ]),
            );
        });

        it("works out a long chain of custom properties without running out of stack, leaving out those too deep", () => {
            const declarations = Array.from({ length: 2_000 }, (_, index) =>
                index === 0 ? "--c0: 1" : `--c${index}: var(--c${index - 1})`,
            );
            const { element, cascade } = cascadeOf(`<p id="a" style="${declarations.join("; ")}">x</p>`);
            const { customProperties } = cascade(element("a"), new Map());
            expect(customProperties.get("--c0")).toBe("1");
            expect(customProperties.get("--c1999")).toBeUndefined();
        });
    });

    describe("presentational hints", () => {
        it("reads font sizes of 1 to 7, relative ones, and none that aren't numbers", () => {
            const element = elementsOf('<font id="a" size="9">x</font><font id="b" size="-9">y</font><font id="c" size="big">z</font>');
            expect(presentationalHints(element("a"))).toEqual([{ property: "font-size", value: "xxx-large", important: false }]);
            expect(presentationalHints(element("b"))).toEqual([{ property: "font-size", value: "x-small", important: false }]);
            expect(presentationalHints(element("c"))).toEqual([]);
        });

        it.each([
            ["red", "red"],
            [" Navy ", "Navy"],
            ["#f80", "#f80"],
            ["#eeeeee", "#eeeeee"],
            // Without its #
            ["eeeeee", "#eeeeee"],
            ["FF8000", "#FF8000"],
            // Other numbers of digits: a third for each of red, green and blue
            ["f80", "#0f0800"],
            ["#ff", "#0f0f00"],
            ["#ff800080", "#ff0080"],
            ["#00ff008000ff", "#ff80ff"],
            ["123456789abcdef", "#1267bc"],
            // Characters that aren't hex digits
            ["rgb(1,2,3)", "#001030"],
            ["nonsense", "#00e0e0"],
            // A system colour, which is a colour in CSS, but not a colour's name in HTML
            ["windowtext", "#0d0e00"],
            ["😀", "#000000"],
            ["#", "#000000"],
            [" ", "#000000"],
            // White space that isn't ASCII
            ["\u00a0eeeeee", "#0eeee0"],
            ["eeeeee\u00a0", "#eeee00"],
            // Only the first 128 characters count
            [`${"1".repeat(64)}${"2".repeat(64)}${"3".repeat(64)}`, "#112222"],
            [`#${"1".repeat(64)}${"2".repeat(64)}${"3".repeat(64)}`, "#112222"],
        ])("reads the colour %j as HTML does", (color, expected) => {
            const element = elementsOf(`<table><tr><td id="a" bgcolor="${color}"><font id="b" color="${color}">x</font></td></tr></table>`);
            expect(presentationalHints(element("a"))).toEqual([{ property: "background-color", value: expected, important: false }]);
            expect(presentationalHints(element("b"))).toEqual([{ property: "color", value: expected, important: false }]);
        });

        it.each(["", "transparent", "Transparent"])("reads no colour from %j", (color) => {
            const element = elementsOf(`<font id="a" color="${color}">x</font>`);
            expect(presentationalHints(element("a"))).toEqual([]);
        });

        it("gives cells their table's borders and padding, and none to a cell that isn't in a table", () => {
            const element = elementsOf('<table border="3" cellpadding="4"><tr><td id="a">x</td></tr></table>');
            expect(presentationalHints(element("a"))).toEqual([
                { property: "border", value: "1px solid", important: false },
                { property: "border-color", value: "inherit", important: false },
                { property: "padding", value: "4px", important: false },
            ]);
        });

        it("reads a table's bordercolor as its borders' colour", () => {
            const element = elementsOf(
                '<table id="a" border="0" bordercolor="ff0000"><tr><td id="b" bordercolor="blue">x</td></tr></table>',
            );
            expect(presentationalHints(element("a"))).toEqual([
                { property: "border", value: "none", important: false },
                { property: "border-color", value: "#ff0000", important: false },
            ]);
            expect(presentationalHints(element("b"))).toEqual([{ property: "border", value: "none", important: false }]);
        });

        it("reads widths and heights as pixels or percentages, and leaves out those that aren't numbers", () => {
            const element = elementsOf('<img id="a" width="50%" height="20.5"><img id="b" width="wide">');
            expect(presentationalHints(element("a"))).toEqual([
                { property: "width", value: "50%", important: false },
                { property: "height", value: "20.5px", important: false },
            ]);
            expect(presentationalHints(element("b"))).toEqual([]);
        });

        it("gives a cell that isn't in a table no borders or padding", () => {
            expect(presentationalHints(new DomElement("td", {}))).toEqual([]);
        });

        it.each([
            ["h1", "center"],
            ["caption", "center"],
            // A <p> and a <div> centre the blocks in them too
            ["p", "-webkit-center"],
            ["div", "-webkit-center"],
        ])("centres the text of a <%s> for align=middle, as browsers do", (name, value) => {
            expect(presentationalHints(new DomElement(name, { align: "Middle" }))).toEqual([
                { property: "text-align", value, important: false },
            ]);
        });

        it("reads align=middle on table parts, but not on a table", () => {
            const element = elementsOf('<table id="a" align="middle"><tr id="b" align="middle"><td>x</td></tr></table>');
            expect(presentationalHints(element("a"))).toEqual([]);
            expect(presentationalHints(element("b"))).toEqual([{ property: "text-align", value: "-webkit-center", important: false }]);
        });

        it("leaves out align values it doesn't know, and attributes on elements they aren't for", () => {
            const element = elementsOf('<p id="a" align="sideways" bgcolor="red" valign="top">x</p><span id="b" width="10">y</span>');
            expect(presentationalHints(element("a"))).toEqual([]);
            expect(presentationalHints(element("b"))).toEqual([]);
        });
    });

    describe("computed style", () => {
        it("has nothing the HTML doesn't say, so the document's styles decide it", () => {
            expect(style("")).toEqual({
                ...ROOT_STYLE,
                display: "inline",
                margin: {},
                padding: { top: 0, right: 0, bottom: 0, left: 0 },
                border: {},
            });
        });

        it.each([
            ["bolder", 300, 400],
            ["bolder", 500, 700],
            ["bolder", 700, 900],
            ["lighter", 300, 100],
            ["lighter", 600, 400],
            ["lighter", 800, 700],
            ["0", 400, 400],
            ["1001", 400, 400],
        ])("works out font-weight: %s of a parent's %i as %i", (weight, parent, expected) => {
            expect(style(`font-weight: ${weight}`, { ...ROOT_STYLE, fontWeight: parent }).fontWeight).toBe(expected);
        });

        it("leaves out negative font sizes, and keeps sizes within Word's", () => {
            expect(style("font-size: -2px").fontSize).toBeUndefined();
            expect(style("font-size: 5000pt").fontSize).toBe(1638);
            expect(style("font-size: 0.1pt").fontSize).toBe(1);
        });

        it("reads border widths' keywords, and leaves out a border of a transparent colour", () => {
            expect(style("border-top-style: solid; border-top-width: thick").border.top).toEqual({
                style: "solid",
                width: 3.75,
                color: "000000",
            });
            expect(style("border-top-style: solid; border-top-width: medium").border.top?.width).toBe(2.25);
            expect(style("border-top-style: solid").border.top?.width).toBe(2.25);
            expect(style("border-top-style: solid; border-top-color: transparent").border.top).toBeUndefined();
            expect(style("border-top-style: hidden").border.top).toBeUndefined();
        });

        it("reads text decoration lines, and leaves out those it doesn't know", () => {
            expect(style("text-decoration-line: overline").decorations).toEqual({ overline: { style: "solid" } });
            expect(style("text-decoration-line: underline sideways").decorations).toEqual({});
            expect(style("text-decoration-line: underline; text-decoration-color: transparent").decorations).toEqual({
                underline: { style: "solid" },
            });
        });

        it("reads breaks before and after columns and pages, and passes over those it doesn't know", () => {
            expect(style("break-before: column; break-after: recto")).toMatchObject({ breakBefore: "column", breakAfter: "page" });
            expect(style("break-before: avoid-column; break-before: sideways").breakBefore).toBeUndefined();
            expect(style("break-inside: avoid-column").breakInside).toBe("avoid");
            expect(style("break-inside: auto").breakInside).toBeUndefined();
        });

        it("reads float's logical values", () => {
            expect(style("float: inline-start").float).toBe("left");
            expect(style("float: inline-end").float).toBe("right");
            expect(style("float: none").float).toBeUndefined();
        });

        it("reads float's logical values in the direction of the block the element is in, not its own", () => {
            const rightToLeft = style("display: block; direction: rtl");
            expect(style("float: inline-start", rightToLeft).float).toBe("right");
            expect(style("float: inline-end", rightToLeft).float).toBe("left");
            expect(style("float: inline-start; direction: ltr", rightToLeft).float).toBe("right");
            expect(style("float: inline-start; direction: rtl").float).toBe("left");
            expect(style("float: left", rightToLeft).float).toBe("left");
            // An inline element, or one with no box, isn't a block that the element is in
            for (const display of ["inline", "contents"]) {
                const inLeftToRight = style(`display: ${display}; direction: rtl`, style("display: block"));
                expect(style("float: inline-start", inLeftToRight).float, display).toBe("left");
                const inRightToLeft = style(`display: ${display}; direction: ltr`, rightToLeft);
                expect(style("float: inline-start", inRightToLeft).float, display).toBe("right");
            }
            expect(style("float: inline-start", style("display: inline-block; direction: rtl")).float).toBe("right");
        });

        it("reads float's logical values in the direction of an inline element that is a block, as it floats or is positioned", () => {
            const floatIn = (declarations: string, parent = style("display: block")): string | undefined =>
                style("float: inline-start", style(`display: inline; direction: rtl; ${declarations}`, parent)).float;
            for (const declarations of ["float: right", "position: absolute", "position: fixed"]) {
                expect(floatIn(declarations), declarations).toBe("right");
            }
            for (const declarations of ["float: none", "position: relative", "position: static"]) {
                expect(floatIn(declarations), declarations).toBe("left");
            }
            // The items of a flex or grid container are blocks as well, and those in an element with no box in it
            for (const display of ["flex", "inline-grid"]) {
                const container = style(`display: ${display}`);
                expect(floatIn("", container), display).toBe("right");
                expect(floatIn("", style("display: contents", container)), display).toBe("right");
            }
            // An element with no box doesn't float
            expect(floatIn("display: contents; float: right")).toBe("left");
        });

        it("reads vertical-align's keywords for text, and raises by percentages of the line", () => {
            expect(style("vertical-align: text-top").verticalAlign).toBe("top");
            expect(style("vertical-align: text-bottom").verticalAlign).toBe("bottom");
            expect(style("vertical-align: baseline").verticalAlign).toBeUndefined();
            expect(style("vertical-align: 50%; font-size: 10pt").verticalAlign).toEqual({ raise: 5 });
            expect(style("vertical-align: sideways").verticalAlign).toBeUndefined();
        });

        it("leaves out a negative line height, and inherits a multiple", () => {
            expect(style("line-height: -1").lineHeight).toBeUndefined();
            expect(style("line-height: -1px").lineHeight).toBeUndefined();
            expect(style("", style("line-height: 2")).lineHeight).toEqual({ multiple: 2 });
        });

        it("reads text-align: match-parent as its parent's", () => {
            expect(style("text-align: match-parent", style("text-align: right")).textAlign).toBe("right");
            expect(style("text-align: -moz-center").textAlign).toBe("center");
        });

        it("reads letter-spacing: normal as none, and a text indent's length", () => {
            expect(style("letter-spacing: normal").letterSpacing).toBe(0);
            expect(style("text-indent: 1em hanging; font-size: 10pt").textIndent).toBe(10);
            expect(style("text-indent: ").textIndent).toBeUndefined();
        });

        it("reads list-style-type's keywords and strings, and passes over other values", () => {
            expect(style("list-style-type: Lower-Roman").listStyleType).toBe("lower-roman");
            expect(style("list-style-type: '-'").listStyleType).toBe("'-'");
            expect(style("list-style-type: '\\2013\n '").listStyleType).toBe("'\\2013\n '");
            expect(style("list-style-type: '{\\' '").listStyleType).toBe("'{\\' '");
            expect(style("list-style-type: square; list-style-type: '{ ' invalid").listStyleType).toBe("square");
            expect(style("list-style-type: symbols(cyclic '*')").listStyleType).toBeUndefined();
        });

        it("reads sizes, and leaves out negative ones", () => {
            expect(style("width: 50%; height: 2em; max-width: none; min-height: -1px")).toMatchObject({
                width: { percent: 50 },
                height: { points: 24 },
                maxWidth: undefined,
                minHeight: undefined,
            });
        });

        it("inherits non-inherited properties with inherit, and gives them their initial values with initial", () => {
            const parent = style("background-color: red; margin-left: 1pt");
            expect(style("background-color: inherit; margin-left: inherit", parent)).toMatchObject({
                backgroundColor: "FF0000",
                margin: { left: 1 },
            });
            expect(
                style("font-weight: initial; white-space-collapse: initial", style("font-weight: bold; white-space-collapse: preserve")),
            ).toMatchObject({
                fontWeight: 400,
                whiteSpaceCollapse: "collapse",
            });
            expect(style("font-style: initial", style("font-style: italic")).italic).toBe(false);
        });

        it("keeps the text's language from lang, or its parent's", () => {
            expect(style("", style("", ROOT_STYLE, "fr"), undefined).language).toBe("fr");
        });

        it("writes a background of currentcolor in the text's colour, or black", () => {
            expect(style("background-color: currentcolor; color: red").backgroundColor).toBe("FF0000");
            expect(style("background-color: currentcolor").backgroundColor).toBe("000000");
            expect(style("color: currentcolor").color).toBeUndefined();
            expect(style("color: transparent").color).toBeUndefined();
        });

        it("mixes the text's colour for a currentcolor in color-mix(), or its parent's in the text's own colour", () => {
            const half = "color-mix(in srgb, currentcolor, transparent)";
            const css = `background-color: ${half}; border-top-style: solid; border-top-color: ${half};
                text-decoration-line: underline; text-decoration-color: ${half}`;
            expect(style(`color: #0000ff; ${css}`)).toMatchObject({
                backgroundColor: "8080FF",
                border: { top: { color: "8080FF" } },
                decorations: { underline: { color: "8080FF" } },
            });
            expect(style(css)).toMatchObject({ backgroundColor: "808080", border: { top: { color: "808080" } } });
            expect(style(`color: ${half}`, style("color: #0000ff")).color).toBe("8080FF");
        });

        it("reads a margin of auto, and leaves out a padding it can't read", () => {
            expect(style("margin-left: AUTO; padding-left: x")).toMatchObject({ margin: { left: "auto" }, padding: { left: 0 } });
        });

        it("reads table-layout", () => {
            expect(style("table-layout: fixed").tableLayout).toBe("fixed");
            expect(style("table-layout: auto").tableLayout).toBeUndefined();
        });

        it("reads font families, passing over empty ones and those a system has, and generic ones Word has none for", () => {
            expect(style("font-family: '', system-ui, fangsong, Georgia").fontFamily).toBe("Georgia");
            expect(style("font-family: system-ui").fontFamily).toBeUndefined();
            expect(style('font-family: "serif"').fontFamily).toBe("serif");
            expect(style("font-family: cursive").fontFamily).toBe("Comic Sans MS");
            expect(style("font-family: fantasy").fontFamily).toBe("Impact");
            expect(style("font-family: ui-monospace").fontFamily).toBe("Courier New");
        });
    });
});
