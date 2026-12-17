# Signature Lines

A signature line is a line for someone to sign a document on with a digital signature, as Word's **Insert > Signature Line** makes one. It shows an X, the line, and the name and title of the person who is to sign under it. The document is written unsigned, ready to be signed.

`SignatureLine` makes one. It comes with the `docx` package, from `docx/signature-lines`, and goes in a paragraph, as an `ImageRun` does:

```ts
import { Document, Packer, Paragraph } from "docx";
import { SignatureLine } from "docx/signature-lines";
```

In a page without a bundler, load `dist/signature-lines.umd.cjs` after `dist/index.umd.cjs` (or `dist/signature-lines.iife.js` after `dist/index.iife.js`). It adds a `docxSignatureLines` global, such as `new docxSignatureLines.SignatureLine({ ... })`.

?> `docx/signature-lines` needs docx 9.18.0, which isn't released yet.

## Example

```ts live
import * as fs from "fs";
import { Document, Packer, Paragraph } from "docx";
import { SignatureLine } from "docx/signature-lines";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph("Agreed and signed:"),
                new Paragraph({
                    children: [
                        new SignatureLine({
                            signer: "Jane Doe",
                            signerTitle: "Chief Executive Officer",
                            signerEmail: "jane@example.com",
                        }),
                    ],
                }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
```

## Options

These are the options of Word's **Signature Setup** dialog:

| Property        | Type      | Notes    | Description                                                                                                                                                  |
| --------------- | --------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `signer`        | `string`  | Optional | The name of the person who is to sign, shown under the line, as Word's **Suggested signer** (`o:suggestedsigner`)                                            |
| `signerTitle`   | `string`  | Optional | The signer's title, shown under their name, as Word's **Suggested signer's title** (`o:suggestedsigner2`)                                                    |
| `signerEmail`   | `string`  | Optional | The signer's email address, which Word keeps with the line but doesn't show, as its **Suggested signer's e-mail address** (`o:suggestedsigneremail`)         |
| `showSignDate`  | `boolean` | Optional | Whether the line shows the date it's signed on, once it's signed, as Word's **Show sign date in signature line** (`showsigndate`). Default is `true`         |
| `allowComments` | `boolean` | Optional | Whether the signer can add a comment when they sign, as Word's **Allow the signer to add comments in the Sign dialog** (`allowcomments`). Default is `false` |

Word's **Instructions to the signer** aren't an option. Word reads them only as `o:signinginstructions`, which isn't in the standard's schema, so the Open XML SDK's validator rejects a document that has them.

## Signing

docx writes the line unsigned. The signer signs it in Word for Windows, with their own digital certificate: they double-click the line, or right-click it and choose **Sign**, as Microsoft's [Add or remove a digital signature](https://support.microsoft.com/en-us/office/add-or-remove-a-digital-signature-in-office-files-70d26dc9-be10-46f1-8efa-719c8b3f1a2d) describes. Word then shows their signature on the line.

Word for Mac shows the line, and keeps it when it saves the document, but has no command to sign it, or to make one. LibreOffice reads it as a signature line too, with its signer, their title and email, and its options.

## The picture

Word keeps a picture of a signature line in the document, an Enhanced Metafile (EMF), and shows it until the line is signed. It doesn't draw it from the line's options, so `SignatureLine` draws one as Word does: an X, the line, and the signer's name and title under it, in Calibri, at Word's size for a new line, 192 by 96 points. Once the line is signed, Word draws the signature in its place.

The picture's text has no font to fall back on, so characters Calibri doesn't have, such as Chinese or Japanese, show as boxes, or not at all, until the line is signed.

A signature line goes anywhere a run does: in a table, a header, a footer or a footnote, and in a document `patchDocument` fills in.

## Examples

### An agreement for two people to sign, and a witness

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/signature-lines/signature-lines.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/signature-lines/signature-lines.ts_
