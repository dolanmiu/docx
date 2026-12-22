import { describe, expect, it } from "vitest";

import {
    dateTimeValue,
    decimalNumber,
    hexColorValue,
    hpsMeasureValue,
    longHexNumber,
    measurementOrPercentValue,
    percentageValue,
    positiveUniversalMeasureValue,
    shortHexNumber,
    signedHpsMeasureValue,
    signedTwipsMeasureValue,
    twipsMeasureValue,
    uCharHexNumber,
    universalMeasureToTwips,
    universalMeasureValue,
    unsignedDecimalNumber,
    wholeNumber,
} from "./values";

describe("values", () => {
    describe("universalMeasureValue", () => {
        it("should allow valid values", () => {
            // "-?[0-9]+(\.[0-9]+)?(mm|cm|in|pt|pc|pi)"
            expect(universalMeasureValue("-9mm")).to.eq("-9mm");
            expect(universalMeasureValue("-0.5in")).to.eq("-0.5in");
            expect(universalMeasureValue("20.pt")).to.eq("20pt");
            expect(universalMeasureValue("5.22pc")).to.eq("5.22pc");
            expect(universalMeasureValue("100 pi")).to.eq("100pi");
        });
        it("should allow a sign and an exponent, as numbers written as strings can have", () => {
            expect(universalMeasureValue("+5mm")).to.eq("5mm");
            expect(universalMeasureValue("1e2in")).to.eq("100in");
            expect(universalMeasureValue("1.5E-1cm")).to.eq("0.15cm");
        });
        it("should write very small and very large amounts without an exponent, which the schema doesn't allow", () => {
            expect(universalMeasureValue("0.0000001in")).to.eq("0.0000001in");
            expect(universalMeasureValue("1e-7in")).to.eq("0.0000001in");
            expect(universalMeasureValue(universalMeasureValue("0.0000001in"))).to.eq("0.0000001in");
            expect(universalMeasureValue(`${0.3 - 0.1 - 0.2}cm`)).to.eq("-0.00000000000000002776cm");
            expect(universalMeasureValue("1e21mm")).to.eq("1000000000000000000000mm");
        });
        it("should allow whitespace before the amount, as the type does", () => {
            expect(universalMeasureValue(" 1in" as never)).to.eq("1in");
            expect(universalMeasureValue("\t-2.5 mm" as never)).to.eq("-2.5mm");
        });
        it("should throw on invalid units, empty/non-numeric amounts, or non-strings", () => {
            expect(() => universalMeasureValue("10px" as never)).to.throw();
            expect(() => universalMeasureValue("mm" as never)).to.throw();
            expect(() => universalMeasureValue("   mm" as never)).to.throw();
            /* cspell:disable-next-line */
            expect(() => universalMeasureValue("abcmm" as never)).to.throw();
            /* cspell:disable-next-line */
            expect(() => universalMeasureValue("Infinitymm" as never)).to.throw();
            expect(() => universalMeasureValue(`${"9".repeat(400)}mm` as never)).to.throw();
            expect(() => universalMeasureValue("1e400mm" as never)).to.throw();
            expect(() => universalMeasureValue("1e" as never)).to.throw();
            expect(() => universalMeasureValue("1emm" as never)).to.throw();
            expect(() => universalMeasureValue("0x10pt" as never)).to.throw();
            expect(() => universalMeasureValue("1.2.3in" as never)).to.throw();
            expect(() => universalMeasureValue(["10mm"] as never)).to.throw();
        });
    });

    describe("positiveUniversalMeasureValue", () => {
        it("should allow valid values", () => {
            // "[0-9]+(\.[0-9]+)?(mm|cm|in|pt|pc|pi)"
            expect(positiveUniversalMeasureValue("9mm")).to.eq("9mm");
            expect(positiveUniversalMeasureValue("0.5in")).to.eq("0.5in");
            expect(positiveUniversalMeasureValue("20.pt")).to.eq("20pt");
            expect(positiveUniversalMeasureValue("5.22pc")).to.eq("5.22pc");
            expect(positiveUniversalMeasureValue("100 pi")).to.eq("100pi");
        });
        it("should throw on invalid values", () => {
            expect(() => positiveUniversalMeasureValue("-9mm")).to.throw();
            expect(() => positiveUniversalMeasureValue("-0.5in")).to.throw();
            // Too small to write in 20 decimal places, but negative all the same
            expect(() => positiveUniversalMeasureValue("-1e-21in")).to.throw();
            expect(() => positiveUniversalMeasureValue("10px" as never)).to.throw();
            /* cspell:disable-next-line */
            expect(() => positiveUniversalMeasureValue("abcmm" as never)).to.throw();
        });
    });

    describe("longHexNumber", () => {
        it("should allow valid values", () => {
            expect(longHexNumber("112233FF")).to.eq("112233FF");
        });
        it("should throw on invalid values", () => {
            expect(() => longHexNumber("112233GG")).to.throw();
            expect(() => longHexNumber("112233F")).to.throw();
            expect(() => longHexNumber("112233FFF")).to.throw();
        });
    });

    describe("shortHexNumber", () => {
        it("should allow valid values", () => {
            expect(shortHexNumber("1122")).to.eq("1122");
            expect(shortHexNumber("FFFF")).to.eq("FFFF");
        });
        it("should throw on invalid values", () => {
            expect(() => shortHexNumber("11")).to.throw();
            expect(() => shortHexNumber("112233")).to.throw();
            /* cspell:disable-next-line */
            expect(() => shortHexNumber("FFFG")).to.throw();
        });
    });

    describe("uCharHexNumber", () => {
        it("should throw on a non-string from a JavaScript caller, which RegExp.test would coerce to valid hex and return as-is", () => {
            // uCharHexNumber goes straight to the check, where hexColorValue
            // would throw earlier, at charAt, without reaching it.
            expect(() => uCharHexNumber(["FF"] as unknown as string)).to.throw();
        });
    });

    describe("hexColorValue", () => {
        it("should allow valid values", () => {
            expect(hexColorValue("auto")).to.eq("auto");
            expect(hexColorValue("FF0000")).to.eq("FF0000");
            expect(hexColorValue("aabbcc")).to.eq("aabbcc");
            expect(hexColorValue("#BEEFEE")).to.eq("BEEFEE");
            expect(hexColorValue("abcdef")).to.eq("abcdef");
        });
        it("should throw on invalid values", () => {
            expect(() => hexColorValue("foo")).to.throw();
            expect(() => hexColorValue("fff")).to.throw();
            expect(() => hexColorValue("a")).to.throw();
            expect(() => hexColorValue("abcde")).to.throw();
            expect(() => hexColorValue("---")).to.throw();
            expect(() => hexColorValue("brown")).to.throw();
        });
        it("should throw on values padded with whitespace, which Number() would otherwise accept and write into the XML as-is", () => {
            expect(() => hexColorValue("FF000 ")).to.throw();
            expect(() => hexColorValue("FF000\t")).to.throw();
            expect(() => hexColorValue("FF000\n")).to.throw();
            expect(() => longHexNumber("112233F ")).to.throw();
            expect(() => shortHexNumber("FFF ")).to.throw();
            expect(() => uCharHexNumber("F ")).to.throw();
        });
    });

    describe("decimalNumber", () => {
        it("should floor a number to an integer", () => {
            expect(decimalNumber(10.7)).to.eq(10);
            expect(decimalNumber(-5.3)).to.eq(-6);
        });
        it("should throw on NaN and infinities, which aren't integers ST_DecimalNumber can hold", () => {
            expect(() => decimalNumber(NaN)).to.throw();
            expect(() => decimalNumber(Infinity)).to.throw();
            expect(() => decimalNumber(-Infinity)).to.throw();
        });
    });

    describe("wholeNumber", () => {
        it("should floor a number to an integer", () => {
            expect(wholeNumber(1440 * 1.1)).to.eq(1584);
            expect(wholeNumber(-300.5)).to.eq(-301);
            expect(wholeNumber(0)).to.eq(0);
        });
        it("should throw on NaN and infinities", () => {
            expect(() => wholeNumber(NaN)).to.throw();
            expect(() => wholeNumber(Infinity)).to.throw();
            expect(() => wholeNumber(-Infinity)).to.throw();
        });
        it("should leave anything else as given, as JavaScript callers can pass strings the schema allows", () => {
            expect(wholeNumber("200")).to.eq("200");
            expect(wholeNumber("50%")).to.eq("50%");
            expect(wholeNumber("0.0000001in")).to.eq("0.0000001in");
            expect(wholeNumber(undefined)).to.eq(undefined);
        });
    });

    describe("unsignedDecimalNumber", () => {
        it("should allow valid values", () => {
            expect(unsignedDecimalNumber(1243)).to.eq(1243);
            expect(unsignedDecimalNumber(12.43)).to.eq(12);
            expect(unsignedDecimalNumber(1e10)).to.eq(1e10);
        });
        it("should throw on invalid values", () => {
            expect(() => unsignedDecimalNumber(NaN)).to.throw();
            expect(() => unsignedDecimalNumber(Infinity)).to.throw();
            expect(() => unsignedDecimalNumber(-10)).to.throw();
        });
    });

    describe("signedTwipsMeasureValue", () => {
        it("should allow valid values", () => {
            expect(signedTwipsMeasureValue(1243)).to.eq(1243);
            expect(signedTwipsMeasureValue("-5mm")).to.eq("-5mm");
            expect(signedTwipsMeasureValue("10.in")).to.eq("10in");
        });
        it("should throw on invalid values", () => {
            expect(() => signedTwipsMeasureValue(NaN)).to.throw();
        });
    });

    describe("twipsMeasureValue", () => {
        it("should allow valid values", () => {
            expect(twipsMeasureValue(1243)).to.eq(1243);
            expect(twipsMeasureValue("5mm")).to.eq("5mm");
            expect(twipsMeasureValue("10.in")).to.eq("10in");
        });
        it("should throw on invalid values", () => {
            expect(() => twipsMeasureValue(-12)).to.throw();
            expect(() => twipsMeasureValue(NaN)).to.throw();
            expect(() => twipsMeasureValue("-5mm")).to.throw();
        });
    });

    describe("hpsMeasureValue", () => {
        it("should allow valid values", () => {
            expect(hpsMeasureValue(1243)).to.eq(1243);
            expect(hpsMeasureValue("5mm")).to.eq("5mm");
        });
        it("should throw on invalid values", () => {
            expect(() => hpsMeasureValue(NaN)).to.throw();
            expect(() => hpsMeasureValue("-5mm")).to.throw();
        });
    });

    describe("signedHpsMeasureValue", () => {
        it("should allow valid values", () => {
            expect(signedHpsMeasureValue(1243)).to.eq(1243);
            expect(signedHpsMeasureValue(-1243)).to.eq(-1243);
            expect(signedHpsMeasureValue("5mm")).to.eq("5mm");
            expect(signedHpsMeasureValue("-5mm")).to.eq("-5mm");
        });
        it("should throw on invalid values", () => {
            expect(() => hpsMeasureValue(NaN)).to.throw();
        });
    });

    describe("numbers given as strings, as JavaScript callers can pass them", () => {
        it("should read them as the numbers they are", () => {
            expect(signedTwipsMeasureValue("720" as never)).to.eq(720);
            expect(signedTwipsMeasureValue("-720" as never)).to.eq(-720);
            expect(twipsMeasureValue("0" as never)).to.eq(0);
            expect(hpsMeasureValue("24" as never)).to.eq(24);
            expect(signedHpsMeasureValue("-12" as never)).to.eq(-12);
            expect(measurementOrPercentValue("5000" as never)).to.eq(5000);
        });
        it("should floor them to integers, as numbers are", () => {
            expect(hpsMeasureValue("24.5" as never)).to.eq(24);
            expect(signedTwipsMeasureValue(" -5.5 " as never)).to.eq(-6);
        });
        it("should throw on negative ones where the schema has only positive measures", () => {
            expect(() => twipsMeasureValue("-720" as never)).to.throw();
            expect(() => hpsMeasureValue("-24" as never)).to.throw();
        });
        it("should throw on other strings, and on what isn't a string or a number", () => {
            for (const value of ["", " ", "abc", "0x10", "1.2.3", "1e400", "Infinity", null, true, ["24"]]) {
                expect(() => signedTwipsMeasureValue(value as never)).to.throw();
                expect(() => measurementOrPercentValue(value as never)).to.throw();
            }
        });
    });

    describe("percentageValue", () => {
        it("should allow valid values", () => {
            expect(percentageValue("0%")).to.eq("0%");
            expect(percentageValue("-20%")).to.eq("-20%");
            expect(percentageValue("100%")).to.eq("100%");
            expect(percentageValue("1000%")).to.eq("1000%");
        });
        it("should allow a sign and an exponent, as numbers written as strings can have", () => {
            expect(percentageValue("+5%")).to.eq("5%");
            expect(percentageValue("1.2e3%")).to.eq("1200%");
        });
        it("should write very small amounts without an exponent, which the schema doesn't allow", () => {
            expect(percentageValue("0.0000001%")).to.eq("0.0000001%");
        });
        it("should allow whitespace before the amount, as the type does", () => {
            expect(percentageValue("\t5%" as never)).to.eq("5%");
            expect(percentageValue(" -20 %" as never)).to.eq("-20%");
        });
        it("should throw on missing %, empty/non-numeric amounts, or non-strings", () => {
            expect(() => percentageValue("50" as never)).to.throw();
            expect(() => percentageValue("%" as never)).to.throw();
            expect(() => percentageValue("   %" as never)).to.throw();
            expect(() => percentageValue("abc%" as never)).to.throw();
            expect(() => percentageValue("Infinity%" as never)).to.throw();
            expect(() => percentageValue(`${"9".repeat(400)}%` as never)).to.throw();
            expect(() => percentageValue("1e400%" as never)).to.throw();
            expect(() => percentageValue("0x10%" as never)).to.throw();
            expect(() => percentageValue(["50%"] as never)).to.throw();
        });
    });

    describe("measurementOrPercentValue", () => {
        it("should allow valid values", () => {
            expect(measurementOrPercentValue(1243)).to.eq(1243);
            expect(measurementOrPercentValue(-1243)).to.eq(-1243);
            expect(measurementOrPercentValue("10%")).to.eq("10%");
            expect(measurementOrPercentValue("5mm")).to.eq("5mm");
        });
        it("should throw on invalid values", () => {
            expect(() => measurementOrPercentValue(NaN)).to.throw();
        });
    });

    describe("dateTimeValue", () => {
        it("should allow valid values", () => {
            expect(dateTimeValue(new Date())).to.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:.\d+)?Z/);
        });
    });

    describe("universalMeasureToTwips", () => {
        it("should return numbers unchanged, as they are already twips", () => {
            expect(universalMeasureToTwips(720)).to.equal(720);
            expect(universalMeasureToTwips(0)).to.equal(0);
        });

        it("should convert every supported unit to twips", () => {
            expect(universalMeasureToTwips("1in")).to.equal(1440);
            expect(universalMeasureToTwips("72pt")).to.equal(1440);
            expect(universalMeasureToTwips("6pc")).to.equal(1440);
            expect(universalMeasureToTwips("6pi")).to.equal(1440);
            expect(universalMeasureToTwips("2.54cm")).to.be.closeTo(1440, 1e-9);
            expect(universalMeasureToTwips("25.4mm")).to.be.closeTo(1440, 1e-9);
        });

        it("should keep fractional and negative amounts", () => {
            expect(universalMeasureToTwips("0.5in")).to.equal(720);
            expect(universalMeasureToTwips("-1in")).to.equal(-1440);
        });

        it("should convert an amount with an exponent, as universalMeasureValue writes small and large amounts", () => {
            expect(universalMeasureToTwips("1e-7in")).to.be.closeTo(0.000144, 1e-12);
            expect(universalMeasureToTwips("1e1pt")).to.equal(200);
        });

        it("should convert an amount with whitespace before it", () => {
            expect(universalMeasureToTwips(" 1in" as never)).to.equal(1440);
        });

        it("should throw on an unknown unit or a malformed amount", () => {
            expect(() => universalMeasureToTwips("10px" as never)).to.throw();
            expect(() => universalMeasureToTwips("1.2.3in" as never)).to.throw();
            expect(() => universalMeasureToTwips("mm" as never)).to.throw();
            expect(() => universalMeasureToTwips("   in" as never)).to.throw();
            /* cspell:disable-next-line */
            expect(() => universalMeasureToTwips("Infinityin" as never)).to.throw();
            expect(() => universalMeasureToTwips("0x10pt" as never)).to.throw();
            expect(() => universalMeasureToTwips(["1in"] as never)).to.throw();
            expect(() => universalMeasureToTwips("1e308in" as never)).to.throw();
        });
    });
});
