// An email as a document: the confirmation of an order, in the HTML of emails, which place things with tables and with
// the attributes HTML had before CSS. It shows colours without a # (#4021), align="middle" (#4053), tables in the
// middle by the block they are in (#4094) and on the right by align (#4108), borders in the table's bordercolor
// (#4102), images as wide as their cell (#4112), and an empty block that ends a line (#4096). See docs/usage/html.md.

// cspell:ignore bgcolor bordercolor
import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const email = `
<center>
    <table width="560" cellpadding="10" cellspacing="0" border="0">
        <tr><td bgcolor="1f3864" align="middle"><font color="ffffff" size="5"><b>Your order is on its way</b></font></td></tr>
        <tr><td align="center"><img src="logo.png" alt="The shop's logo" width="180" style="display: block"></td></tr>
    </table>
</center>

<p style="margin: 12pt 0 6pt">Hello Ada,</p>
<p style="margin: 0 0 12pt">Thank you for your order. It left our shop <font color="c00000"><b>this morning</b></font>, and should be with you on Friday.</p>

<div align="center">
    <table width="560" border="1" bordercolor="a6a6a6" cellpadding="6" cellspacing="0" style="border-collapse: collapse">
        <tr bgcolor="eeeeee"><th align="left">Item</th><th align="middle">Quantity</th><th align="right">Price</th></tr>
        <tr><td align="left">Bag of dog food</td><td align="middle">2</td><td align="right">£24.00</td></tr>
        <tr><td align="left">Scratching post</td><td align="middle">1</td><td align="right">£31.50</td></tr>
    </table>
</div>
<br>
<table align="right" width="240" border="0" cellpadding="4" style="margin: 0">
    <tr><td>Postage</td><td align="right">£3.50</td></tr>
    <tr bgcolor="e2f0d9"><td><b>Total</b></td><td align="right"><b>£59.00</b></td></tr>
</table>

<p align="middle" style="margin: 18pt 0 6pt"><font size="4">You might also like</font></p>
<center>
    <table width="420" border="0" cellpadding="8" cellspacing="0">
        <tr>
            <td width="200" valign="bottom"><img src="dog.png" alt="A dog" width="100%"></td>
            <td width="200" valign="bottom"><img src="cat.jpg" alt="A cat" width="100%"></td>
        </tr>
        <tr><td align="middle">Beds for dogs</td><td align="middle">Beds for cats</td></tr>
    </table>
</center>

<b>The Pet Shop</b><div class="spacer"></div>1 High Street, London<div class="spacer"></div><a href="mailto:hello@example.com">hello@example.com</a>
`;

const images = {
    "logo.png": fs.readFileSync("./demo/assets/html/logo.png"),
    "dog.png": fs.readFileSync("./demo/assets/images/dog.png"),
    "cat.jpg": fs.readFileSync("./demo/assets/images/cat.jpg"),
};

const doc = new Document({
    sections: [{ children: htmlToContent(email, { images }) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
