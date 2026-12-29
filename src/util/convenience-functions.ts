/**
 * Convenience utility functions for unit conversion and unique ID generation.
 *
 * This module provides:
 * - Unit conversion functions (millimeters/inches to TWIP)
 * - Unique ID generators for various document elements
 * - Hash and UUID generation utilities
 *
 * @module
 */
import { customAlphabet, nanoid } from "nanoid/non-secure";

import { sha1 } from "./sha";

/**
 * Rounds a number of twips down to a whole one.
 *
 * Decimals can't be worked out exactly: 0.3 inches comes to 431.99999999999994 twips, which is 432, not 431. So a
 * billionth of a twip is added first, which is more than such errors and far less than any measurement.
 */
const wholeTwips = (twips: number): number => Math.floor(twips + 1e-9);

/**
 * Converts millimeters to TWIP (twentieths of a point).
 *
 * TWIP is a common unit in Office Open XML where 1 inch = 1440 TWIP.
 *
 * @param millimeters - The measurement in millimeters to convert
 * @returns The equivalent measurement in TWIP
 *
 * @example
 * ```typescript
 * const width = convertMillimetersToTwip(25.4); // Returns 1440 (1 inch)
 * ```
 *
 * @publicApi
 */
export const convertMillimetersToTwip = (millimeters: number): number => wholeTwips((millimeters / 25.4) * 72 * 20);

/**
 * Converts inches to TWIP (twentieths of a point).
 *
 * TWIP is a common unit in Office Open XML where 1 inch = 1440 TWIP.
 *
 * @param inches - The measurement in inches to convert
 * @returns The equivalent measurement in TWIP
 *
 * @example
 * ```typescript
 * const width = convertInchesToTwip(1); // Returns 1440
 * ```
 *
 * @publicApi
 */
export const convertInchesToTwip = (inches: number): number => wholeTwips(inches * 72 * 20);

/**
 * A function that generates unique sequential numeric IDs.
 */
export type UniqueNumericIdCreator = () => number;

/**
 * Creates a unique numeric ID generator with sequential numbering.
 *
 * @param initial - The initial value to start counting from (default: 0)
 * @returns A function that returns incrementing numbers on each call
 *
 * @example
 * ```typescript
 * const idGen = uniqueNumericIdCreator(10);
 * console.log(idGen()); // 11
 * console.log(idGen()); // 12
 * console.log(idGen()); // 13
 * ```
 */
export const uniqueNumericIdCreator = (initial = 0): UniqueNumericIdCreator => {
    let currentCount = initial;

    return () => ++currentCount;
};

/**
 * Creates a unique numeric ID generator for abstract numbering definitions.
 *
 * Abstract numbering definitions define the appearance and behavior of lists.
 *
 * @param highestTakenId - The highest id definitions already have, such as those of a numbering part made in Word. The
 * ids start after it
 * @returns A function that generates sequential IDs starting from 1, or from the one after `highestTakenId`
 *
 * @example
 * ```typescript
 * const idGen = abstractNumUniqueNumericIdGen();
 * const id = idGen(); // Returns 1
 * ```
 */
export const abstractNumUniqueNumericIdGen = (highestTakenId = 0): UniqueNumericIdCreator => uniqueNumericIdCreator(highestTakenId);

/**
 * Creates a unique numeric ID generator for concrete numbering instances.
 *
 * Concrete numbering instances reference abstract numbering definitions and are
 * used to apply numbering to paragraphs. Initial value is 1 because ID 1 is
 * reserved for "default-bullet-numbering".
 *
 * @param highestTakenId - The highest id lists already have, such as those of a numbering part made in Word. The id
 * after it is then the one reserved for "default-bullet-numbering", and the ids start after that
 * @returns A function that generates sequential IDs starting from 2, or from two after `highestTakenId`
 *
 * @example
 * ```typescript
 * const idGen = concreteNumUniqueNumericIdGen();
 * const id = idGen(); // Returns 2 (1 is reserved)
 * ```
 */
export const concreteNumUniqueNumericIdGen = (highestTakenId = 0): UniqueNumericIdCreator => uniqueNumericIdCreator(highestTakenId + 1);

/**
 * Creates a unique numeric ID generator for document properties.
 *
 * @returns A function that generates sequential IDs starting from 1
 *
 * @example
 * ```typescript
 * const idGen = docPropertiesUniqueNumericIdGen();
 * const id = idGen(); // Returns 1
 * ```
 */
export const docPropertiesUniqueNumericIdGen = (): UniqueNumericIdCreator => uniqueNumericIdCreator();

/**
 * Returns the next drawing ID from a single counter shared by every drawing.
 *
 * Drawing IDs (`wp:docPr` and `wps:cNvPr`) must be unique within a document,
 * and Word reports unreadable content when two drawings share one. A drawing
 * is created before it belongs to a document, so all drawings draw from this
 * one counter rather than a generator per instance. The Packer numbers the
 * drawings of each document again from 1, so the ids it writes don't depend on
 * the drawings made before the document.
 *
 * @returns A number no earlier call has returned
 *
 * @example
 * ```typescript
 * const first = docPropertiesUniqueNumericId();
 * const second = docPropertiesUniqueNumericId(); // first + 1
 * ```
 */
export const docPropertiesUniqueNumericId: UniqueNumericIdCreator = docPropertiesUniqueNumericIdGen();

/**
 * Creates a unique numeric ID generator for bookmarks.
 *
 * Bookmarks are used to mark specific locations in a document for navigation
 * and cross-referencing.
 *
 * @returns A function that generates sequential IDs starting from 1
 *
 * @example
 * ```typescript
 * const idGen = bookmarkUniqueNumericIdGen();
 * const id = idGen(); // Returns 1
 * ```
 */
export const bookmarkUniqueNumericIdGen = (): UniqueNumericIdCreator => uniqueNumericIdCreator();

/**
 * Returns the next bookmark ID from a single counter shared by every bookmark.
 *
 * Bookmark IDs must be unique within a document, but a bookmark is created
 * before it belongs to one, so all bookmarks draw from this one counter rather
 * than a generator per instance.
 *
 * @returns A number no earlier call has returned
 *
 * @example
 * ```typescript
 * const first = bookmarkUniqueNumericId();
 * const second = bookmarkUniqueNumericId(); // first + 1
 * ```
 */
export const bookmarkUniqueNumericId: UniqueNumericIdCreator = bookmarkUniqueNumericIdGen();

const fitTextUniqueNumericIdGen = uniqueNumericIdCreator();

/**
 * Returns the next ID for text fitted to a width on its own (`w:fitText`), from a single counter shared by every run.
 *
 * Word fits runs one after the other with the same ID together, and runs without one unreliably, so a run fitted
 * without a group is given an ID no other run has. The IDs count down from -1, as Word's own are negative, so they
 * don't meet the groups people give, which count up.
 *
 * @returns A negative number no earlier call has returned
 *
 * @example
 * ```typescript
 * const first = fitTextUniqueNumericId(); // -1
 * const second = fitTextUniqueNumericId(); // -2
 * ```
 */
export const fitTextUniqueNumericId: UniqueNumericIdCreator = (): number => -fitTextUniqueNumericIdGen();

/**
 * Generates a unique lowercase alphanumeric ID using nanoid.
 *
 * The ID is suitable for use as a relationship ID or other unique identifier
 * within a document.
 *
 * @returns A unique lowercase string ID
 */
export const uniqueId = (): string => nanoid().toLowerCase();

/**
 * Generates a SHA-1 hash of the provided data.
 *
 * Useful for generating deterministic IDs based on content, such as for
 * image references or revision tracking.
 *
 * @param data - The data to hash (Buffer, string, Uint8Array, or ArrayBuffer)
 * @returns A hexadecimal string representation of the SHA-1 hash
 *
 * @example
 * ```typescript
 * const hash = hashedId("Hello World"); // Returns "0a4d55a8d778e5022fab701977c5d840bbc486d0"
 * ```
 */
export const hashedId = (data: Buffer | string | Uint8Array | ArrayBuffer): string =>
    Array.from(sha1(typeof data === "string" ? encodeUtf8(data) : ArrayBuffer.isView(data) ? data : new Uint8Array(data)), (byte) =>
        byte.toString(16).padStart(2, "0"),
    ).join("");

/**
 * Generates a random hexadecimal string of specified length.
 *
 * @param count - The number of hexadecimal characters to generate
 * @returns A random hexadecimal string
 */
const generateUuidPart = (count: number): string => customAlphabet("1234567890abcdef", count)();

/**
 * Generates a UUID v4-style unique identifier.
 *
 * The UUID follows the format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
 *
 * @returns A UUID string
 *
 * @example
 * ```typescript
 * const uuid = uniqueUuid(); // Returns "a3bb189e-8bf9-3888-9912-ace4e6543002"
 * ```
 */
export const uniqueUuid = (): string =>
    `${generateUuidPart(8)}-${generateUuidPart(4)}-${generateUuidPart(4)}-${generateUuidPart(4)}-${generateUuidPart(12)}`;

/**
 * Encode a string to UTF-8 bytes.
 *
 * The copy via `new Uint8Array()` ensures the returned array uses the
 * current module's Uint8Array constructor, avoiding cross-realm issues
 * in test environments (jsdom) where TextEncoder returns a different
 * realm's Uint8Array that fails `instanceof Uint8Array` checks.
 */
export const encodeUtf8 = (str: string): Uint8Array => new Uint8Array(new TextEncoder().encode(str));
