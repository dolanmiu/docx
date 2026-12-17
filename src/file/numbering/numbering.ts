/**
 * Numbering module for WordprocessingML documents.
 *
 * Numbering provides support for numbered and bulleted lists.
 *
 * Reference: http://officeopenxml.com/WPnumbering.php
 *
 * @see https://stackoverflow.com/questions/58622437/purpose-of-abstractnum-and-numberinginstance
 *
 * @module
 */
import { AlignmentType } from "@file/paragraph";
import {
    type BaseXmlComponent,
    type IContext,
    type IXmlableObject,
    ImportedRootElementAttributes,
    type ImportedXmlComponent,
    XmlComponent,
    convertToXmlComponent,
} from "@file/xml-components";
import {
    type UniqueNumericIdCreator,
    abstractNumUniqueNumericIdGen,
    concreteNumUniqueNumericIdGen,
    convertInchesToTwip,
} from "@util/convenience-functions";
import { decimalNumber } from "@util/values";
import { type XmlElement, parseXml } from "@util/xml";

import { type DocumentAttributeNamespace, DocumentAttributeNamespaces, DocumentAttributes } from "../document/document-attributes";
import { AbstractNumbering } from "./abstract-numbering";
import { type ILevelsOptions, LevelFormat } from "./level";
import { BULLET_LIST_REFERENCE, listKey } from "./list-key";
import { ConcreteNumbering } from "./num";

/**
 * A list's definition: its reference and its levels.
 *
 * A document's `numbering` option has a definition for each of its lists. A paragraph can also be given a list's
 * definition as its `numbering`'s `reference`, for a list the document's `numbering` option doesn't have, which is added
 * to the document's numbering when the paragraph is written.
 *
 * @see {@link Numbering}
 */
export type NumberingDefinition = {
    /** Array of level definitions for this numbering configuration. */
    readonly levels: readonly ILevelsOptions[];
    /** Unique reference name for this numbering configuration. */
    readonly reference: string;
};

/**
 * Options for configuring numbering definitions.
 *
 * @property config - Array of numbering configurations
 *
 * @see {@link Numbering}
 */
export type INumberingOptions = {
    /** Array of numbering configurations, each with levels and a reference name. */
    readonly config: readonly NumberingDefinition[];
};

// The namespaces of the numbering part, and those of them that are ignorable, which the definitions docx writes use
const NAMESPACES: readonly DocumentAttributeNamespace[] = [
    "wpc",
    "mc",
    "o",
    "r",
    "m",
    "v",
    "wp14",
    "wp",
    "w10",
    "w",
    "w14",
    "w15",
    "wpg",
    "wpi",
    "wne",
    "wps",
];
const IGNORABLE = ["w14", "w15", "wp14"];

/**
 * The lists of a numbering part made elsewhere, such as in Word: its definitions (`w:abstractNum`) and its lists
 * (`w:num`), as elements, and the attributes of its root, which declare the namespaces they use. Its picture bullets
 * (`w:numPicBullet`) are left out, as their pictures are in the part's relationships, which aren't given, and so are
 * the levels' references to them (`w:lvlPicBulletId`), which Word can't open the document with when they refer to none.
 * Such a level is then bulleted with its text (`w:lvlText`), the bullet Word gives it for applications without pictures.
 */
type ExternalNumbering = {
    readonly attributes: XmlElement["attributes"];
    readonly definitions: readonly XmlElement[];
    readonly lists: readonly XmlElement[];
};

/** An element without the references to picture bullets in it, at any depth */
const withoutPictureBullets = (element: XmlElement): XmlElement =>
    element.elements === undefined
        ? element
        : {
              ...element,
              elements: element.elements.filter((child) => child.name !== "w:lvlPicBulletId").map(withoutPictureBullets),
          };

const readExternalNumbering = (xml: string): ExternalNumbering => {
    const root = parseXml(xml).elements?.find((element) => element.name === "w:numbering");
    if (root === undefined) {
        throw new Error("externalNumbering has no numbering element (w:numbering). Give it the contents of a numbering.xml");
    }
    const children = root.elements ?? [];
    return {
        attributes: root.attributes,
        definitions: children.filter((element) => element.name === "w:abstractNum").map(withoutPictureBullets),
        // A list can give a level of its own, in an override
        lists: children.filter((element) => element.name === "w:num").map(withoutPictureBullets),
    };
};

/** The highest id that elements have in an attribute, or 0 when there are none */
const highestIdOf = (elements: readonly XmlElement[], attribute: string): number =>
    elements.reduce((highest, element) => Math.max(highest, Number(element.attributes![attribute])), 0);

/**
 * The attributes of the numbering part: docx's, or with external numbering, its own, with those of docx's that its
 * definitions use and it doesn't declare, such as w15's
 */
const rootAttributesOf = (external?: ExternalNumbering): BaseXmlComponent =>
    external === undefined
        ? new DocumentAttributes(NAMESPACES, IGNORABLE.join(" "))
        : new ImportedRootElementAttributes({
              ...Object.fromEntries(NAMESPACES.map((prefix) => [`xmlns:${prefix}`, DocumentAttributeNamespaces[prefix]])),
              ...external.attributes,
              "mc:Ignorable": [...new Set([...String(external.attributes?.["mc:Ignorable"] ?? "").split(" "), ...IGNORABLE])]
                  .filter((prefix) => prefix !== "")
                  .join(" "),
          });

/**
 * Represents the numbering definitions in a WordprocessingML document.
 *
 * The numbering element contains abstract numbering definitions and their
 * concrete instances, which are referenced by paragraphs to create lists.
 * Each numbering configuration includes a default bullet list and any
 * custom numbering schemes defined by the user.
 *
 * Reference: http://officeopenxml.com/WPnumbering.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="numbering" type="CT_Numbering"/>
 *
 * <xsd:complexType name="CT_Numbering">
 *   <xsd:sequence>
 *     <xsd:element name="numPicBullet" type="CT_NumPicBullet" minOccurs="0" maxOccurs="unbounded"/>
 *     <xsd:element name="abstractNum" type="CT_AbstractNum" minOccurs="0" maxOccurs="unbounded"/>
 *     <xsd:element name="num" type="CT_Num" minOccurs="0" maxOccurs="unbounded"/>
 *     <xsd:element name="numIdMacAtCleanup" type="CT_DecimalNumber" minOccurs="0"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * // Create numbering with custom decimal list
 * const numbering = new Numbering({
 *   config: [
 *     {
 *       reference: "my-decimal-list",
 *       levels: [
 *         {
 *           level: 0,
 *           format: LevelFormat.DECIMAL,
 *           text: "%1.",
 *           alignment: AlignmentType.LEFT,
 *           start: 1,
 *           style: {
 *             paragraph: {
 *               indent: { left: 720, hanging: 360 },
 *             },
 *           },
 *         },
 *         {
 *           level: 1,
 *           format: LevelFormat.LOWER_LETTER,
 *           text: "%2)",
 *           alignment: AlignmentType.LEFT,
 *           style: {
 *             paragraph: {
 *               indent: { left: 1440, hanging: 360 },
 *             },
 *           },
 *         },
 *       ],
 *     },
 *   ],
 * });
 * ```
 */
export class Numbering extends XmlComponent {
    private readonly abstractNumberingMap = new Map<string, AbstractNumbering>();
    private readonly concreteNumberingMap = new Map<string, ConcreteNumbering>();
    private readonly referenceConfigMap = new Map<string, readonly ILevelsOptions[]>();
    private readonly abstractNumUniqueNumericId: UniqueNumericIdCreator;
    private readonly concreteNumUniqueNumericId: UniqueNumericIdCreator;
    // The definitions and lists of the external numbering, which are written before docx's own, with their own ids
    private readonly externalDefinitions: readonly ImportedXmlComponent[];
    private readonly externalLists: readonly ImportedXmlComponent[];

    /**
     * Creates a new numbering definition collection.
     *
     * Initializes the numbering with a default bullet list configuration and
     * any custom numbering configurations provided in the options.
     *
     * @param options - Configuration options for numbering definitions
     * @param externalNumbering - The contents of a numbering part made elsewhere, such as the `numbering.xml` of a Word
     * document, whose definitions and lists are written with their own ids, so styles that refer to its lists, such as
     * that document's, keep their numbering. docx's own definitions and lists are given the ids after theirs
     */
    public constructor(options: INumberingOptions, externalNumbering?: string) {
        super("w:numbering");
        const external = externalNumbering === undefined ? undefined : readExternalNumbering(externalNumbering);
        const { definitions = [], lists = [] } = external ?? {};
        this.root.push(rootAttributesOf(external));
        this.externalDefinitions = definitions.map((element) => convertToXmlComponent(element) as ImportedXmlComponent);
        this.externalLists = lists.map((element) => convertToXmlComponent(element) as ImportedXmlComponent);
        // docx's own definitions and lists take the ids after the external numbering's
        const highestListId = highestIdOf(lists, "w:numId");
        this.abstractNumUniqueNumericId = abstractNumUniqueNumericIdGen(highestIdOf(definitions, "w:abstractNumId"));
        this.concreteNumUniqueNumericId = concreteNumUniqueNumericIdGen(highestListId);

        const abstractNumbering = new AbstractNumbering(this.abstractNumUniqueNumericId(), [
            {
                level: 0,
                format: LevelFormat.BULLET,
                text: "\u25CF",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: convertInchesToTwip(0.5), hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
            {
                level: 1,
                format: LevelFormat.BULLET,
                text: "\u25CB",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: convertInchesToTwip(1), hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
            {
                level: 2,
                format: LevelFormat.BULLET,
                text: "\u25A0",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: 2160, hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
            {
                level: 3,
                format: LevelFormat.BULLET,
                text: "\u25CF",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: 2880, hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
            {
                level: 4,
                format: LevelFormat.BULLET,
                text: "\u25CB",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: 3600, hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
            {
                level: 5,
                format: LevelFormat.BULLET,
                text: "\u25A0",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: 4320, hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
            {
                level: 6,
                format: LevelFormat.BULLET,
                text: "\u25CF",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: 5040, hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
            {
                level: 7,
                format: LevelFormat.BULLET,
                text: "\u25CF",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: 5760, hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
            {
                level: 8,
                format: LevelFormat.BULLET,
                text: "\u25CF",
                alignment: AlignmentType.LEFT,
                style: {
                    paragraph: {
                        indent: { left: 6480, hanging: convertInchesToTwip(0.25) },
                    },
                },
            },
        ]);

        // eslint-disable-next-line functional/immutable-data
        this.concreteNumberingMap.set(
            BULLET_LIST_REFERENCE,
            new ConcreteNumbering({
                // The id the id generator reserves for it
                numId: highestListId + 1,
                abstractNumId: abstractNumbering.id,
                reference: BULLET_LIST_REFERENCE,
                instance: 0,
                overrideLevels: [
                    {
                        num: 0,
                        start: 1,
                    },
                ],
            }),
        );

        // eslint-disable-next-line functional/immutable-data
        this.abstractNumberingMap.set(BULLET_LIST_REFERENCE, abstractNumbering);

        for (const con of options.config) {
            // eslint-disable-next-line functional/immutable-data
            this.abstractNumberingMap.set(con.reference, new AbstractNumbering(this.abstractNumUniqueNumericId(), con.levels));
            // eslint-disable-next-line functional/immutable-data
            this.referenceConfigMap.set(con.reference, con.levels);
        }
    }

    /**
     * Prepares the numbering definitions for XML serialization.
     *
     * Adds all abstract and concrete numbering definitions to the XML tree.
     *
     * @param context - The XML context
     * @returns The prepared XML object
     */
    public prepForXml(context: IContext): IXmlableObject | undefined {
        // Replace the definitions written before, after the attributes, so a document packed again doesn't repeat them.
        // The definitions come before the lists, as CT_Numbering has them
        this.root.splice(
            1,
            this.root.length - 1,
            ...this.externalDefinitions,
            ...this.abstractNumberingMap.values(),
            ...this.externalLists,
            ...this.concreteNumberingMap.values(),
        );
        return super.prepForXml(context);
    }

    /**
     * Creates a concrete numbering instance from an abstract numbering definition.
     *
     * This method creates a new concrete numbering instance that references an
     * abstract numbering definition. It's used internally when paragraphs reference
     * numbering configurations.
     *
     * @param reference - The reference name of the abstract numbering definition
     * @param instance - The instance number for this concrete numbering
     * @param definition - The list's definition, for a list a paragraph gives its own definition of. It is added with
     * its reference, unless the numbering already has a list with that reference, such as one of the document's
     * `numbering` option, which is kept
     * @param restartedListId - For a list a paragraph starts again with `restart`, the id of that restart. The list is
     * then that restart's own, not the `instance`'s
     */
    public createConcreteNumberingInstance(
        reference: string,
        instance: number,
        definition?: NumberingDefinition,
        restartedListId?: number,
    ): void {
        if (definition && !this.abstractNumberingMap.has(definition.reference)) {
            // eslint-disable-next-line functional/immutable-data
            this.abstractNumberingMap.set(
                definition.reference,
                new AbstractNumbering(this.abstractNumUniqueNumericId(), definition.levels),
            );
            // eslint-disable-next-line functional/immutable-data
            this.referenceConfigMap.set(definition.reference, definition.levels);
        }

        const abstractNumbering = this.abstractNumberingMap.get(reference);

        if (!abstractNumbering) {
            return;
        }

        const fullReference = listKey(reference, instance, restartedListId);

        if (this.concreteNumberingMap.has(fullReference)) {
            return;
        }

        const referenceConfigLevels = this.referenceConfigMap.get(reference) ?? [{ level: 0 }];

        // Every configured level starts over in a new instance, not only the first, so a list restarts at each of its levels.
        // Each starts at the number its level is written with, as `Level` writes it
        const concreteNumberingSettings = {
            numId: this.concreteNumUniqueNumericId(),
            abstractNumId: abstractNumbering.id,
            reference,
            instance,
            restartedListId,
            overrideLevels: referenceConfigLevels.map(({ level, start = 1 }) => ({
                num: level,
                start: decimalNumber(start),
            })),
        };

        // eslint-disable-next-line functional/immutable-data
        this.concreteNumberingMap.set(fullReference, new ConcreteNumbering(concreteNumberingSettings));
    }

    /**
     * Gets all concrete numbering instances.
     *
     * @returns An array of all concrete numbering instances
     */
    public get ConcreteNumbering(): readonly ConcreteNumbering[] {
        return Array.from(this.concreteNumberingMap.values());
    }

    /**
     * Gets all reference configurations.
     *
     * @returns An array of all numbering reference configurations
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public get ReferenceConfig(): readonly Record<string, any>[] {
        return Array.from(this.referenceConfigMap.values());
    }
}
