/**
 * Numbering replacer module for substituting numbering placeholders in XML.
 *
 * @module
 */
import type { ConcreteNumbering } from "@file/numbering";
import { listKey } from "@file/numbering/list-key";
import { decodeEntities } from "@util/xml";

/**
 * A list's id as a paragraph writes it, with the list's key, which is escaped as it is in an attribute. It is only looked
 * for where a list's id is, so the same text in a paragraph is left as it is.
 */
const LIST_ID = /(<w:numId w:val=")\{([^"]*)\}"/g;

/**
 * Replaces numbering instance placeholders with actual numbering IDs in XML content.
 *
 * Numbering instances (for bullets and numbered lists) use placeholder tokens during
 * compilation. This class replaces those placeholders with the final numbering IDs
 * that reference the numbering definitions in numbering.xml.
 *
 * @example
 * ```typescript
 * const replacer = new NumberingReplacer();
 * const updatedXml = replacer.replace(xmlString, concreteNumberings);
 * ```
 */
export class NumberingReplacer {
    /**
     * Replaces numbering placeholder tokens with actual numbering IDs.
     *
     * Placeholder format: {reference-instance} where reference identifies the
     * numbering definition and instance is the specific usage.
     *
     * @param xmlData - The XML string containing numbering placeholders
     * @param concreteNumberings - Array of concrete numbering instances to replace
     * @returns XML string with placeholders replaced by numbering IDs
     * @throws If a placeholder's list isn't in the numbering, as Word can't open a document with an id it can't read
     */
    public replace(xmlData: string, concreteNumberings: readonly ConcreteNumbering[]): string {
        const numIds = new Map(
            concreteNumberings.map(({ reference, instance, restartedListId, numId }) => [
                listKey(reference, instance, restartedListId),
                numId,
            ]),
        );
        return xmlData.replace(LIST_ID, (_, start: string, escapedKey: string) => {
            const key = decodeEntities(escapedKey);
            const numId = numIds.get(key);
            if (numId === undefined) {
                const reference = key.replace(/-(restart )?\d+$/, "");
                throw new Error(
                    `A paragraph or style uses the numbering "${reference}", which isn't in the numbering option. Add it there with its levels`,
                );
            }
            return `${start}${numId}"`;
        });
    }
}
