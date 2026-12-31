/**
 * Comment module for WordprocessingML documents.
 *
 * This module provides support for comments (annotations) in documents. Comments
 * consist of comment ranges (start/end markers), comment references, and the
 * actual comment content.
 *
 * Reference: http://officeopenxml.com/WPrun.php
 *
 * @module
 */
import { fillPartPageNumbers } from "@file/document/body/page-numbers";
import type { FileChild } from "@file/file-child";
import { Relationships } from "@file/relationships";
import { type IContext, type IXmlableObject, XmlAttributeComponent, XmlComponent } from "@file/xml-components";

/**
 * Options for creating a single comment.
 *
 * @property id - Unique identifier for the comment
 * @property children - Content of the comment (typically paragraphs)
 * @property initials - Initials of the comment author
 * @property author - Name of the comment author
 * @property date - Date and time the comment was created
 */
export type ICommentOptions = {
    /** Unique identifier for the comment */
    readonly id: number;
    /** Content of the comment (typically paragraphs) */
    readonly children: readonly FileChild[];
    /** Initials of the comment author */
    readonly initials?: string;
    /** Name of the comment author */
    readonly author?: string;
    /** Date and time the comment was created */
    readonly date?: Date;
    /** ID of the parent comment for reply threading */
    readonly parentId?: number;
    /** Whether the comment thread is marked as resolved */
    readonly resolved?: boolean;
    /** Stable comment id written to word/commentsIds.xml (w16cid:durableId). Preserved by Word across edits, unlike w:id. */
    readonly durableId?: string;
};

/**
 * Options for creating a comments container.
 *
 * @property children - Array of comment definitions
 */
export type ICommentsOptions = {
    /** Array of comment definitions */
    readonly children: readonly ICommentOptions[];
};

/**
 * @internal
 */
class CommentAttributes extends XmlAttributeComponent<{
    readonly id: number;
    readonly initials?: string;
    readonly author?: string;
    readonly date?: string;
}> {
    protected readonly xmlKeys = { id: "w:id", initials: "w:initials", author: "w:author", date: "w:date" };
}

/**
 * @internal
 */
class CommentRangeAttributes extends XmlAttributeComponent<{ readonly id: number }> {
    protected readonly xmlKeys = { id: "w:id" };
}

/**
 * @internal
 */
class RootCommentsAttributes extends XmlAttributeComponent<{
    readonly "xmlns:wpc"?: string;
    readonly "xmlns:cx"?: string;
    readonly "xmlns:cx1"?: string;
    readonly "xmlns:cx2"?: string;
    readonly "xmlns:cx3"?: string;
    readonly "xmlns:cx4"?: string;
    readonly "xmlns:cx5"?: string;
    readonly "xmlns:cx6"?: string;
    readonly "xmlns:cx7"?: string;
    readonly "xmlns:cx8"?: string;
    readonly "xmlns:mc"?: string;
    readonly "xmlns:aink"?: string;
    readonly "xmlns:am3d"?: string;
    readonly "xmlns:o"?: string;
    readonly "xmlns:r"?: string;
    readonly "xmlns:m"?: string;
    readonly "xmlns:v"?: string;
    readonly "xmlns:wp14"?: string;
    readonly "xmlns:wp"?: string;
    readonly "xmlns:w10"?: string;
    readonly "xmlns:w"?: string;
    readonly "xmlns:w14"?: string;
    readonly "xmlns:w15"?: string;
    readonly "xmlns:w16cex"?: string;
    readonly "xmlns:w16cid"?: string;
    readonly "xmlns:w16"?: string;
    readonly "xmlns:w16sdtdh"?: string;
    readonly "xmlns:w16se"?: string;
    readonly "xmlns:wpg": string;
    readonly "xmlns:wpi"?: string;
    readonly "xmlns:wne"?: string;
    readonly "xmlns:wps"?: string;
    readonly "mc:Ignorable"?: string;
}> {
    protected readonly xmlKeys = {
        "xmlns:wpc": "xmlns:wpc",
        "xmlns:cx": "xmlns:cx",
        "xmlns:cx1": "xmlns:cx1",
        "xmlns:cx2": "xmlns:cx2",
        "xmlns:cx3": "xmlns:cx3",
        "xmlns:cx4": "xmlns:cx4",
        "xmlns:cx5": "xmlns:cx5",
        "xmlns:cx6": "xmlns:cx6",
        "xmlns:cx7": "xmlns:cx7",
        "xmlns:cx8": "xmlns:cx8",
        "xmlns:mc": "xmlns:mc",
        "xmlns:aink": "xmlns:aink",
        "xmlns:am3d": "xmlns:am3d",
        "xmlns:o": "xmlns:o",
        "xmlns:r": "xmlns:r",
        "xmlns:m": "xmlns:m",
        "xmlns:v": "xmlns:v",
        "xmlns:wp14": "xmlns:wp14",
        "xmlns:wp": "xmlns:wp",
        "xmlns:w10": "xmlns:w10",
        "xmlns:w": "xmlns:w",
        "xmlns:w14": "xmlns:w14",
        "xmlns:w15": "xmlns:w15",
        "xmlns:w16cex": "xmlns:w16cex",
        "xmlns:w16cid": "xmlns:w16cid",
        "xmlns:w16": "xmlns:w16",
        "xmlns:w16sdtdh": "xmlns:w16sdtdh",
        "xmlns:w16se": "xmlns:w16se",
        "xmlns:wpg": "xmlns:wpg",
        "xmlns:wpi": "xmlns:wpi",
        "xmlns:wne": "xmlns:wne",
        "xmlns:wps": "xmlns:wps",
        "mc:Ignorable": "mc:Ignorable",
    };
}

/**
 * Represents the start of a comment range in a WordprocessingML document.
 *
 * Marks the beginning of a region of text that is associated with a comment.
 * Must be paired with a CommentRangeEnd with the same ID.
 *
 * Reference: http://officeopenxml.com/WPrun.php
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_MarkupRange">
 *   <xsd:attribute name="id" type="ST_DecimalNumber" use="required"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new CommentRangeStart(0);
 * ```
 */
export class CommentRangeStart extends XmlComponent {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "CommentRangeStart";

    public constructor(id: number) {
        super("w:commentRangeStart");

        this.root.push(new CommentRangeAttributes({ id }));
    }
}

/**
 * Represents the end of a comment range in a WordprocessingML document.
 *
 * Marks the end of a region of text that is associated with a comment.
 * Must be paired with a CommentRangeStart with the same ID.
 *
 * Reference: http://officeopenxml.com/WPrun.php
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_MarkupRange">
 *   <xsd:attribute name="id" type="ST_DecimalNumber" use="required"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new CommentRangeEnd(0);
 * ```
 */
export class CommentRangeEnd extends XmlComponent {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "CommentRangeEnd";

    public constructor(id: number) {
        super("w:commentRangeEnd");

        this.root.push(new CommentRangeAttributes({ id }));
    }
}

/**
 * Represents a reference to a comment in a WordprocessingML document.
 *
 * This element is placed within a run to create a link to a comment.
 * It should be placed after the CommentRangeEnd element.
 *
 * Reference: http://officeopenxml.com/WPrun.php
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Markup">
 *   <xsd:attribute name="id" type="ST_DecimalNumber" use="required"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new CommentReference(0);
 * ```
 */
export class CommentReference extends XmlComponent {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "CommentReference";

    public constructor(id: number) {
        super("w:commentReference");

        this.root.push(new CommentRangeAttributes({ id }));
    }
}

/**
 * Represents a single comment in a WordprocessingML document.
 *
 * Contains the actual content of a comment, including author information
 * and the comment text (typically paragraphs).
 *
 * Reference: http://officeopenxml.com/WPrun.php
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Comment">
 *   <xsd:sequence>
 *     <xsd:group ref="EG_BlockLevelElts" minOccurs="0" maxOccurs="unbounded"/>
 *   </xsd:sequence>
 *   <xsd:attribute name="initials" type="s:ST_String"/>
 *   <xsd:attribute name="author" type="s:ST_String"/>
 *   <xsd:attribute name="date" type="s:ST_DateTime"/>
 *   <xsd:attribute name="id" type="ST_DecimalNumber" use="required"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new Comment({
 *   id: 0,
 *   author: "John Doe",
 *   initials: "JD",
 *   children: [new Paragraph("This is a comment")],
 * });
 * ```
 */
export class Comment extends XmlComponent {
    // Only in the type: its own member is optional, so without this, any component, such as a Paragraph, would type
    // check as one
    declare private readonly brand: "Comment";
    private readonly paraId?: string;

    public constructor({ id, initials, author = "", date = new Date(), children }: ICommentOptions, paraId?: string) {
        super("w:comment");

        this.paraId = paraId;

        this.root.push(
            new CommentAttributes({
                id,
                initials,
                author,
                date: date.toISOString(),
            }),
        );

        for (const child of children) {
            this.root.push(child);
        }
    }

    /**
     * Serializes this comment to XML, injecting w14:paraId and w14:textId into the last
     * direct paragraph when a paragraph ID is assigned. The ID links the comment to its
     * entries in commentsExtended.xml or commentsIds.xml.
     */
    public prepForXml(context: IContext): IXmlableObject | undefined {
        const result = super.prepForXml(context);
        if (!result || !this.paraId) {
            return result;
        }

        const commentChildren = result["w:comment"];
        if (!Array.isArray(commentChildren)) {
            return result;
        }

        for (let i = commentChildren.length - 1; i >= 0; i--) {
            const child = commentChildren[i];
            if (child && typeof child === "object" && "w:p" in child) {
                const paragraph = child["w:p"];
                const children: readonly IXmlableObject[] = Array.isArray(paragraph) ? paragraph : [];
                const leadingAttributes = children[0]?._attr;
                const attributes = {
                    _attr: { ...(leadingAttributes ?? paragraph._attr), "w14:paraId": this.paraId, "w14:textId": this.paraId },
                };
                const elements = leadingAttributes ? children.slice(1) : children;
                // The comment's children array is fresh, but the paragraph can be reused.
                // eslint-disable-next-line functional/immutable-data
                commentChildren[i] = { ...child, "w:p": elements.length ? [attributes, ...elements] : attributes };
                break;
            }
        }

        return result;
    }
}

/**
 * Thread data for a single comment, used to build commentsExtended.xml.
 */
export type ICommentThreadData = {
    /** 8-character uppercase hex identifier linking to w14:paraId on the comment's paragraph */
    readonly paraId: string;
    /** paraId of the parent comment for reply threading (maps to w15:paraIdParent) */
    readonly parentParaId?: string;
    /** Whether the thread is resolved (maps to w15:done: "1"/"0") */
    readonly done?: boolean;
};

/**
 * Comment id data for a single comment, used to build commentsIds.xml.
 */
export type ICommentIdData = {
    /** 8-character uppercase hex identifier linking to w14:paraId on the comment's paragraph */
    readonly paraId: string;
    /** Stable comment id preserved by Word across edits (maps to w16cid:durableId) */
    readonly durableId: string;
};

/**
 * Converts a comment ID to a deterministic 8-character uppercase hex paraId.
 */
export const commentIdToParaId = (id: number): string => (id + 1).toString(16).toUpperCase().padStart(8, "0");

/**
 * Represents the comments container in a WordprocessingML document.
 *
 * This is the root element for the comments.xml file that stores all
 * comment definitions in the document. Thread data is generated for commentsExtended.xml
 * when any comment uses `parentId` or has `resolved: true`.
 *
 * Reference: http://officeopenxml.com/WPrun.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="comments" type="CT_Comments"/>
 * <xsd:complexType name="CT_Comments">
 *   <xsd:sequence>
 *     <xsd:element name="comment" type="CT_Comment" minOccurs="0" maxOccurs="unbounded"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new Comments({
 *   children: [
 *     {
 *       id: 0,
 *       author: "John Doe",
 *       children: [new Paragraph("First comment")],
 *     },
 *     {
 *       id: 1,
 *       author: "Jane Smith",
 *       parentId: 0,
 *       children: [new Paragraph("Reply to first comment")],
 *     },
 *   ],
 * });
 * ```
 */
export class Comments extends XmlComponent {
    private readonly relationships: Relationships;
    private readonly threadData?: readonly ICommentThreadData[];
    private readonly commentIdsData?: readonly ICommentIdData[];
    private readonly isEmpty: boolean;

    public constructor({ children }: ICommentsOptions) {
        super("w:comments");

        this.isEmpty = children.length === 0;

        this.root.push(
            new RootCommentsAttributes({
                "xmlns:wpc": "http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas",
                "xmlns:cx": "http://schemas.microsoft.com/office/drawing/2014/chartex",
                "xmlns:cx1": "http://schemas.microsoft.com/office/drawing/2015/9/8/chartex",
                "xmlns:cx2": "http://schemas.microsoft.com/office/drawing/2015/10/21/chartex",
                "xmlns:cx3": "http://schemas.microsoft.com/office/drawing/2016/5/9/chartex",
                "xmlns:cx4": "http://schemas.microsoft.com/office/drawing/2016/5/10/chartex",
                "xmlns:cx5": "http://schemas.microsoft.com/office/drawing/2016/5/11/chartex",
                "xmlns:cx6": "http://schemas.microsoft.com/office/drawing/2016/5/12/chartex",
                "xmlns:cx7": "http://schemas.microsoft.com/office/drawing/2016/5/13/chartex",
                "xmlns:cx8": "http://schemas.microsoft.com/office/drawing/2016/5/14/chartex",
                "xmlns:mc": "http://schemas.openxmlformats.org/markup-compatibility/2006",
                "xmlns:aink": "http://schemas.microsoft.com/office/drawing/2016/ink",
                "xmlns:am3d": "http://schemas.microsoft.com/office/drawing/2017/model3d",
                "xmlns:o": "urn:schemas-microsoft-com:office:office",
                "xmlns:r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
                "xmlns:m": "http://schemas.openxmlformats.org/officeDocument/2006/math",
                "xmlns:v": "urn:schemas-microsoft-com:vml",
                "xmlns:wp14": "http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing",
                "xmlns:wp": "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
                "xmlns:w10": "urn:schemas-microsoft-com:office:word",
                "xmlns:w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
                "xmlns:w14": "http://schemas.microsoft.com/office/word/2010/wordml",
                "xmlns:w15": "http://schemas.microsoft.com/office/word/2012/wordml",
                "xmlns:w16cex": "http://schemas.microsoft.com/office/word/2018/wordml/cex",
                "xmlns:w16cid": "http://schemas.microsoft.com/office/word/2016/wordml/cid",
                "xmlns:w16": "http://schemas.microsoft.com/office/word/2018/wordml",
                "xmlns:w16sdtdh": "http://schemas.microsoft.com/office/word/2020/wordml/sdtdatahash",
                "xmlns:w16se": "http://schemas.microsoft.com/office/word/2015/wordml/symex",
                "xmlns:wpg": "http://schemas.microsoft.com/office/word/2010/wordprocessingGroup",
                "xmlns:wpi": "http://schemas.microsoft.com/office/word/2010/wordprocessingInk",
                "xmlns:wne": "http://schemas.microsoft.com/office/word/2006/wordml",
                "xmlns:wps": "http://schemas.microsoft.com/office/word/2010/wordprocessingShape",
                // The comments' paragraphs have w14:paraId and w14:textId, which applications that don't know them skip
                "mc:Ignorable": "w14 w15 wp14",
            }),
        );

        // Generate paraIds for all comments when any comment is a reply, is resolved, or carries a durableId.
        // paraIds link comments to commentsExtended.xml (replies and resolution) and commentsIds.xml (durable IDs).
        const hasThreading = children.some((child) => child.parentId !== undefined || child.resolved === true);
        const hasDurableIds = children.some((child) => child.durableId !== undefined);

        if (hasThreading || hasDurableIds) {
            const idToParaId = new Map<number, string>(children.map((child) => [child.id, commentIdToParaId(child.id)]));

            for (const child of children) {
                this.root.push(new Comment(child, idToParaId.get(child.id)));
            }

            if (hasThreading) {
                this.threadData = children.map((child) => ({
                    paraId: idToParaId.get(child.id)!,
                    parentParaId: child.parentId !== undefined ? idToParaId.get(child.parentId) : undefined,
                    done: child.resolved,
                }));
            }

            if (hasDurableIds) {
                this.commentIdsData = children.map((child) => ({
                    paraId: idToParaId.get(child.id)!,
                    durableId: child.durableId ?? idToParaId.get(child.id)!,
                }));
            }
        } else {
            for (const child of children) {
                this.root.push(new Comment(child));
            }
        }

        this.relationships = new Relationships();
    }

    public get Relationships(): Relationships {
        return this.relationships;
    }

    /** Thread data for commentsExtended.xml, or undefined when no comment is a reply or resolved. */
    public get ThreadData(): readonly ICommentThreadData[] | undefined {
        return this.threadData;
    }

    /** Comment id data for commentsIds.xml, or undefined when no comments carry a durableId. */
    public get CommentIdsData(): readonly ICommentIdData[] | undefined {
        return this.commentIdsData;
    }

    /** Whether there are no comments, in which case the document has no comments.xml part. */
    public get IsEmpty(): boolean {
        return this.isEmpty;
    }

    /**
     * Formats the comments, with the page numbers worked out for their document written into their fields, when the
     * document's body is written with an estimate of its pages.
     */
    public override prepForXml(context: IContext): IXmlableObject | undefined {
        const xml = super.prepForXml(context);
        fillPartPageNumbers(xml, context);
        return xml;
    }
}
