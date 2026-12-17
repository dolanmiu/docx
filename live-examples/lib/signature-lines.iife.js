var docxSignatureLines = (function(exports, docx) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	var UNITS_PER_POINT = 20;
	var UNITS_PER_INCH = 1440;
	var HUNDREDTHS_OF_A_MILLIMETER_PER_INCH = 2540;
	var FONT = "Calibri";
	var LINE_LEFT = 6;
	var LINE_RIGHT = 186;
	var LINE_TOP = 58;
	var LINE_THICKNESS = .75;
	var LINE_COLOR = 4210752;
	var TEXT_LEFT = 8;
	var X_SIZE = 24;
	var X_BASELINE = 54;
	var TEXT_SIZE = 10;
	var NAME_BASELINE = 72;
	var LINE_SPACING = 12;
	var EMR_HEADER = 1;
	var EMR_EOF = 14;
	var EMR_SETBKMODE = 18;
	var EMR_SETTEXTALIGN = 22;
	var EMR_SETTEXTCOLOR = 24;
	var EMR_MOVETOEX = 27;
	var EMR_SELECTOBJECT = 37;
	var EMR_CREATEPEN = 38;
	var EMR_LINETO = 54;
	var EMR_EXTCREATEFONTINDIRECTW = 82;
	var EMR_EXTTEXTOUTW = 84;
	var TRANSPARENT = 1;
	var TA_BASELINE = 24;
	var GM_COMPATIBLE = 1;
	var DEFAULT_CHARSET = 1;
	var FW_NORMAL = 400;
	var PS_SOLID = 0;
	var units = (points) => Math.round(points * UNITS_PER_POINT);
	var floatBits = (value) => new Int32Array(new Float32Array([value]).buffer)[0];
	/**
	* A record: its type, its size, its fields, each a 32-bit integer, and then text, in UTF-16, in `textBytes` bytes,
	* which are a multiple of four, as each record's size is.
	*/
	var record = (type, fields, text = "", textBytes = Math.ceil(text.length / 2) * 4) => {
		const bytes = new Uint8Array(8 + fields.length * 4 + textBytes);
		const view = new DataView(bytes.buffer);
		view.setUint32(0, type, true);
		view.setUint32(4, bytes.length, true);
		fields.forEach((field, index) => view.setInt32(8 + index * 4, field, true));
		for (let index = 0; index < text.length; index++) view.setUint16(8 + fields.length * 4 + index * 2, text.charCodeAt(index), true);
		return bytes;
	};
	/**
	* Text, drawn from its baseline (EMR_EXTTEXTOUTW). The reader spaces its characters as the font does, as it is given no
	* widths of its own.
	*/
	var textRecord = (text, left, baseline) => {
		const scale = floatBits(HUNDREDTHS_OF_A_MILLIMETER_PER_INCH / UNITS_PER_INCH);
		return record(EMR_EXTTEXTOUTW, [
			0,
			0,
			-1,
			-1,
			GM_COMPATIBLE,
			scale,
			scale,
			units(left),
			units(baseline),
			text.length,
			76,
			0,
			0,
			0,
			-1,
			-1,
			0
		], text);
	};
	/**
	* A font, made and selected (EMR_EXTCREATEFONTINDIRECTW and EMR_SELECTOBJECT): its handle, and its LogFont, with its
	* height as the height of its characters, which is its size.
	*/
	var fontRecords = (handle, size) => [record(EMR_EXTCREATEFONTINDIRECTW, [
		handle,
		-units(size),
		0,
		0,
		0,
		FW_NORMAL,
		DEFAULT_CHARSET * 16777216,
		0
	], FONT, 64), record(EMR_SELECTOBJECT, [handle])];
	/**
	* Draws the picture of a signature line that hasn't been signed, as an Enhanced Metafile (EMF), as Word does: an X, the
	* line to sign on, and the suggested signer's name and title under it, in a picture 192 by 96 points.
	*
	* @param text - The suggested signer's name and title
	* @returns The EMF's bytes
	*/
	var createSignatureLinePicture = ({ signer, signerTitle }) => {
		const lines = [signer, signerTitle].filter((line) => line !== void 0 && line !== "");
		const PEN = 1;
		const X_FONT = 2;
		const TEXT_FONT = 3;
		const records = [
			record(EMR_SETBKMODE, [TRANSPARENT]),
			record(EMR_SETTEXTALIGN, [TA_BASELINE]),
			record(EMR_SETTEXTCOLOR, [0]),
			record(EMR_CREATEPEN, [
				PEN,
				PS_SOLID,
				units(LINE_THICKNESS),
				0,
				LINE_COLOR
			]),
			record(EMR_SELECTOBJECT, [PEN]),
			record(EMR_MOVETOEX, [units(LINE_LEFT), units(LINE_TOP)]),
			record(EMR_LINETO, [units(LINE_RIGHT), units(LINE_TOP)]),
			...fontRecords(X_FONT, X_SIZE),
			textRecord("X", TEXT_LEFT, X_BASELINE),
			...fontRecords(TEXT_FONT, TEXT_SIZE),
			...lines.map((line, index) => textRecord(line, TEXT_LEFT, NAME_BASELINE + index * LINE_SPACING)),
			record(EMR_EOF, [
				0,
				16,
				20
			])
		];
		const width = units(192);
		const height = units(96);
		const frame = (length) => Math.round(length * HUNDREDTHS_OF_A_MILLIMETER_PER_INCH / UNITS_PER_INCH);
		const deviceInches = 10;
		const size = records.reduce((total, next) => total + next.length, 108);
		const header = record(EMR_HEADER, [
			0,
			0,
			width - 1,
			height - 1,
			0,
			0,
			frame(width) - 1,
			frame(height) - 1,
			0x464d4520,
			65536,
			size,
			records.length + 1,
			4,
			0,
			0,
			0,
			deviceInches * UNITS_PER_INCH,
			deviceInches * UNITS_PER_INCH,
			deviceInches * 25.4,
			deviceInches * 25.4,
			0,
			0,
			0,
			deviceInches * 25400,
			deviceInches * 25400
		]);
		const picture = new Uint8Array(size);
		let offset = 0;
		for (const next of [header, ...records]) {
			picture.set(next, offset);
			offset += next.length;
		}
		return picture;
	};
	// \0@oxc-project+runtime@0.160.0/helpers/esm/typeof.js
	function _typeof(o) {
		"@babel/helpers - typeof";
		return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
			return typeof o;
		} : function(o) {
			return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
		}, _typeof(o);
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/toPrimitive.js
	function toPrimitive(t, e) {
		if ("object" != _typeof(t) || !t) return t;
		var r;
		if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) {
			var i = r.call(t, e || "default");
			if ("object" != _typeof(i)) return i;
			throw new TypeError("@@toPrimitive must return a primitive value.");
		}
		return ("string" === e ? String : Number)(t);
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/toPropertyKey.js
	function toPropertyKey(t) {
		var i = toPrimitive(t, "string");
		return "symbol" == _typeof(i) ? i : i + "";
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/defineProperty.js
	function _defineProperty(e, r, t) {
		return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
			value: t,
			enumerable: !0,
			configurable: !0,
			writable: !0
		}) : e[r] = t, e;
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/objectSpread2.js
	function ownKeys(e, r) {
		var t = Object.keys(e);
		if (Object.getOwnPropertySymbols) {
			var o = Object.getOwnPropertySymbols(e);
			r && (o = o.filter(function(r) {
				return Object.getOwnPropertyDescriptor(e, r).enumerable;
			})), t.push.apply(t, o);
		}
		return t;
	}
	function _objectSpread2(e) {
		for (var r = 1; r < arguments.length; r++) {
			var t = null != arguments[r] ? arguments[r] : {};
			r % 2 ? ownKeys(Object(t), !0).forEach(function(r) {
				_defineProperty(e, r, t[r]);
			}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function(r) {
				Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r));
			});
		}
		return e;
	}
	// src/signature-lines/signature-line.ts
	/**
	* Signature line module: a line for someone to sign a document on with a digital signature, as Word's Insert >
	* Signature Line makes one.
	*
	* Reference: https://support.microsoft.com/en-us/office/add-or-remove-a-digital-signature-in-office-files-70d26dc9-be10-46f1-8efa-719c8b3f1a2d
	*
	* @module
	*/
	var ALT_TEXT = "Microsoft Office Signature Line...";
	var DEFAULT_PROVIDER = "{00000000-0000-0000-0000-000000000000}";
	/**
	* The line's shape (`w:pict`), with a shape id and a setup id of its own, so that a line in a document twice is two
	* lines: Word tells the lines of a document apart by their setup ids, and a signature says which line it signs by one.
	*/
	var createShape = ({ signer, signerTitle, signerEmail, showSignDate = true, allowComments = false }, relationshipId) => new docx.BuilderElement({
		name: "w:pict",
		children: [new docx.BuilderElement({
			name: "v:shape",
			attributes: {
				id: {
					key: "id",
					value: `SignatureLine${(0, docx.uniqueId)()}`
				},
				type: {
					key: "type",
					value: "#_x0000_t75"
				},
				alt: {
					key: "alt",
					value: ALT_TEXT
				},
				style: {
					key: "style",
					value: `width:192pt;height:96pt`
				},
				filled: {
					key: "filled",
					value: "f"
				},
				stroked: {
					key: "stroked",
					value: "f"
				}
			},
			children: [
				new docx.BuilderElement({
					name: "v:imagedata",
					attributes: {
						id: {
							key: "r:id",
							value: relationshipId
						},
						title: {
							key: "o:title",
							value: ""
						}
					}
				}),
				new docx.BuilderElement({
					name: "o:lock",
					attributes: {
						extension: {
							key: "v:ext",
							value: "edit"
						},
						ungrouping: {
							key: "ungrouping",
							value: "t"
						},
						rotation: {
							key: "rotation",
							value: "t"
						},
						cropping: {
							key: "cropping",
							value: "t"
						},
						vertices: {
							key: "verticies",
							value: "t"
						},
						text: {
							key: "text",
							value: "t"
						},
						grouping: {
							key: "grouping",
							value: "t"
						}
					}
				}),
				new docx.BuilderElement({
					name: "o:signatureline",
					attributes: {
						extension: {
							key: "v:ext",
							value: "edit"
						},
						id: {
							key: "id",
							value: `{${(0, docx.uniqueUuid)().toUpperCase()}}`
						},
						providerId: {
							key: "provid",
							value: DEFAULT_PROVIDER
						},
						signer: {
							key: "o:suggestedsigner",
							value: signer
						},
						signerTitle: {
							key: "o:suggestedsigner2",
							value: signerTitle
						},
						signerEmail: {
							key: "o:suggestedsigneremail",
							value: signerEmail
						},
						showSignDate: {
							key: "showsigndate",
							value: showSignDate ? void 0 : "f"
						},
						allowComments: {
							key: "allowcomments",
							value: allowComments ? "t" : void 0
						},
						isSignatureLine: {
							key: "issignatureline",
							value: "t"
						}
					}
				})
			]
		})]
	});
	/**
	* The line's shape, made again each time the line is written.
	*/
	var SignatureLineShape = class extends docx.XmlComponent {
		constructor(options, relationshipId) {
			super("w:pict");
			_defineProperty(this, "options", void 0);
			_defineProperty(this, "relationshipId", void 0);
			this.options = options;
			this.relationshipId = relationshipId;
		}
		prepForXml(context) {
			return createShape(this.options, this.relationshipId).prepForXml(context);
		}
	};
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
	var SignatureLine = class extends docx.Run {
		constructor(options = {}) {
			super({});
			_defineProperty(this, "picture", void 0);
			const setup = _objectSpread2({}, options);
			this.picture = new docx.PackagePart({
				folder: "media",
				name: "image",
				extension: "emf",
				contentType: "image/x-emf",
				relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
				content: createSignatureLinePicture(setup)
			});
			this.root.push(new SignatureLineShape(setup, this.picture.relationshipId));
		}
		prepForXml(context) {
			this.picture.addTo(context);
			return super.prepForXml(context);
		}
	};
	exports.SignatureLine = SignatureLine;
	return exports;
})({}, docx);
