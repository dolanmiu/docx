/**
 * Signature line module: a line for someone to sign a document on with a digital signature, as Word's Insert >
 * Signature Line makes one.
 *
 * Reference: https://support.microsoft.com/en-us/office/add-or-remove-a-digital-signature-in-office-files-70d26dc9-be10-46f1-8efa-719c8b3f1a2d
 *
 * @module
 */
import { BuilderElement, type IContext, type IXmlableObject, PackagePart, Run, XmlComponent, uniqueId, uniqueUuid } from "docx";

import { SIGNATURE_LINE_HEIGHT, SIGNATURE_LINE_WIDTH, createSignatureLinePicture } from "./signature-line-picture";

/**
 * Options for a {@link SignatureLine}, as Word's Signature Setup dialog sets them.
 */
export type SignatureLineOptions = {
    /** The name of the person who is to sign, shown under the line, as Word's "Suggested signer" (`o:suggestedsigner`) */
    readonly signer?: string;
    /** The signer's title, shown under their name, as Word's "Suggested signer's title" (`o:suggestedsigner2`) */
    readonly signerTitle?: string;
    /** The signer's email address, which Word keeps with the line, as its "Suggested signer's e-mail address" (`o:suggestedsigneremail`) */
    readonly signerEmail?: string;
    /** Whether the line shows the date it's signed on, once it's signed, as Word's "Show sign date in signature line" (`showsigndate`). Default is true */
    readonly showSignDate?: boolean;
    /** Whether the signer can add comments when they sign, as Word's "Allow the signer to add comments in the Sign dialog" (`allowcomments`). Default is false */
    readonly allowComments?: boolean;
};

type SetupAttributes = {
    readonly extension: string;
    readonly id: string;
    readonly providerId: string;
    readonly signer?: string;
    readonly signerTitle?: string;
    readonly signerEmail?: string;
    readonly showSignDate?: string;
    readonly allowComments?: string;
    readonly isSignatureLine: string;
};

// The text Word gives a signature line for screen readers
const ALT_TEXT = "Microsoft Office Signature Line...";

// The signature provider Word signs with when none is chosen, which is Office's own
const DEFAULT_PROVIDER = "{00000000-0000-0000-0000-000000000000}";

/**
 * The line's shape (`w:pict`), with a shape id and a setup id of its own, so that a line in a document twice is two
 * lines: Word tells the lines of a document apart by their setup ids, and a signature says which line it signs by one.
 */
const createShape = (
    { signer, signerTitle, signerEmail, showSignDate = true, allowComments = false }: SignatureLineOptions,
    relationshipId: string,
): BuilderElement =>
    new BuilderElement({
        name: "w:pict",
        children: [
            new BuilderElement({
                name: "v:shape",
                attributes: {
                    id: { key: "id", value: `SignatureLine${uniqueId()}` },
                    // Office's picture frame, its preset shape 75, which Word and LibreOffice know without the
                    // part defining it (`v:shapetype`), so the line doesn't define it again in a part with an
                    // embedded file or a picture watermark, which would be two elements with the same id
                    type: { key: "type", value: "#_x0000_t75" },
                    alt: { key: "alt", value: ALT_TEXT },
                    style: { key: "style", value: `width:${SIGNATURE_LINE_WIDTH}pt;height:${SIGNATURE_LINE_HEIGHT}pt` },
                    // Neither filled nor outlined, as the picture frame isn't, for an application that doesn't
                    // know it: a shape is white with a black outline by default
                    filled: { key: "filled", value: "f" },
                    stroked: { key: "stroked", value: "f" },
                },
                children: [
                    new BuilderElement({
                        name: "v:imagedata",
                        attributes: {
                            id: { key: "r:id", value: relationshipId },
                            title: { key: "o:title", value: "" },
                        },
                    }),
                    // The edits Word allows a signature line: it can be moved and resized, but not cropped or rotated
                    new BuilderElement({
                        name: "o:lock",
                        attributes: {
                            extension: { key: "v:ext", value: "edit" },
                            ungrouping: { key: "ungrouping", value: "t" },
                            rotation: { key: "rotation", value: "t" },
                            cropping: { key: "cropping", value: "t" },
                            vertices: { key: "verticies", value: "t" },
                            text: { key: "text", value: "t" },
                            grouping: { key: "grouping", value: "t" },
                        },
                    }),
                    new BuilderElement<SetupAttributes>({
                        name: "o:signatureline",
                        attributes: {
                            extension: { key: "v:ext", value: "edit" },
                            id: { key: "id", value: `{${uniqueUuid().toUpperCase()}}` },
                            providerId: { key: "provid", value: DEFAULT_PROVIDER },
                            signer: { key: "o:suggestedsigner", value: signer },
                            signerTitle: { key: "o:suggestedsigner2", value: signerTitle },
                            signerEmail: { key: "o:suggestedsigneremail", value: signerEmail },
                            // Written, as Word writes them, when they aren't Word's defaults
                            showSignDate: { key: "showsigndate", value: showSignDate ? undefined : "f" },
                            allowComments: { key: "allowcomments", value: allowComments ? "t" : undefined },
                            isSignatureLine: { key: "issignatureline", value: "t" },
                        },
                    }),
                ],
            }),
        ],
    });

/**
 * The line's shape, made again each time the line is written.
 */
class SignatureLineShape extends XmlComponent {
    public constructor(
        private readonly options: SignatureLineOptions,
        private readonly picture: PackagePart,
    ) {
        super("w:pict");
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        // The picture's id is the one it has in the package being written, so it is only known now: a line that fills in
        // a document patchDocument filled in before is related to its picture by a new id there
        return createShape(this.options, this.picture.addTo(context)).prepForXml(context);
    }
}

/**
 * Represents a signature line in a WordprocessingML document: a line for someone to sign the document on with a digital
 * signature, as Word's Insert > Signature Line makes one. It shows an X, the line, and the suggested signer's name and
 * title under it.
 *
 * The line isn't signed. The document is ready to be signed in Word for Windows, which signs it when the line is
 * double-clicked, with the signer's certificate, and then shows their signature on the line. Word for Mac shows the line,
 * but can't sign it.
 *
 * Word shows a picture of the line, which it keeps in the document, as an Enhanced Metafile (EMF), until the line is
 * signed: it doesn't draw it from the line's setup. So the line brings a picture of its own, drawn as Word draws one, at
 * Word's size for a new line, 192 by 96 points. The line sits inline with text, in a paragraph.
 *
 * Reference: https://support.microsoft.com/en-us/office/add-or-remove-a-digital-signature-in-office-files-70d26dc9-be10-46f1-8efa-719c8b3f1a2d
 *
 * @publicApi
 *
 * ## XSD Schema
 * The signature line combines several elements:
 * - w:r (run container)
 * - w:pict (picture element containing VML)
 * - v:shape (the line's picture, inline with text, in Office's picture frame)
 * - v:imagedata (the picture of the line)
 * - o:lock (which edits Word allows)
 * - o:signatureline (the line's setup)
 *
 * ```xml
 * <xsd:complexType name="CT_SignatureLine">
 *   <xsd:attributeGroup ref="v:AG_Ext"/>
 *   <xsd:attribute name="issignatureline" type="s:ST_TrueFalse"/>
 *   <xsd:attribute name="id" type="s:ST_Guid"/>
 *   <xsd:attribute name="provid" type="s:ST_Guid"/>
 *   <xsd:attribute name="signinginstructionsset" type="s:ST_TrueFalse"/>
 *   <xsd:attribute name="allowcomments" type="s:ST_TrueFalse"/>
 *   <xsd:attribute name="showsigndate" type="s:ST_TrueFalse"/>
 *   <xsd:attribute name="suggestedsigner" type="xsd:string" form="qualified"/>
 *   <xsd:attribute name="suggestedsigner2" type="xsd:string" form="qualified"/>
 *   <xsd:attribute name="suggestedsigneremail" type="xsd:string" form="qualified"/>
 *   <xsd:attribute name="signinginstructions" type="xsd:string"/>
 *   <xsd:attribute name="addlxml" type="xsd:string"/>
 *   <xsd:attribute name="sigprovurl" type="xsd:string"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new Paragraph({
 *   children: [
 *     new SignatureLine({
 *       signer: "Jane Doe",
 *       signerTitle: "Chief Executive Officer",
 *       signerEmail: "jane@example.com",
 *     }),
 *   ],
 * });
 * ```
 */
export class SignatureLine extends Run {
    private readonly picture: PackagePart;

    public constructor(options: SignatureLineOptions = {}) {
        // A run, so that it can be one of a paragraph's children. It has no formatting, so only the `w:r` is written
        super({});

        // The options as they are now, as the picture is drawn now: a change to the caller's object later would
        // otherwise write a setup that the picture doesn't show
        const setup = { ...options };
        this.picture = new PackagePart({
            folder: "media",
            name: "image",
            extension: "emf",
            contentType: "image/x-emf",
            relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
            content: createSignatureLinePicture(setup),
        });

        // A line that is in the document twice has ids of its own each time, and shares its picture
        this.root.push(new SignatureLineShape(setup, this.picture));
    }
}
