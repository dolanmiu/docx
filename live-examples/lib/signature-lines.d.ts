import { IContext } from 'docx';
import { IXmlableObject } from 'docx';
import { Run } from 'docx';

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
export declare class SignatureLine extends Run {
    private readonly picture;
    constructor(options?: SignatureLineOptions);
    prepForXml(context: IContext): IXmlableObject | undefined;
}

/**
 * Options for a {@link SignatureLine}, as Word's Signature Setup dialog sets them.
 */
export declare type SignatureLineOptions = {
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

export { }
