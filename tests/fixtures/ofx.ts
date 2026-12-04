type Line = [fitid: string, date: string, amount: string, name: string, memo?: string];

interface Options {
	account?: string;
	savings?: boolean;
	start?: string;
	end?: string;
	balance: string;
	lines: Line[];
}

const block = ({
	account = '00000000001',
	savings,
	start = '20270301',
	end = '20270331',
	balance,
	lines
}: Options) => `<STMTRS>
<CURDEF>EUR
<BANKACCTFROM>
<BANKID>99999</BANKID>
<BRANCHID>00001</BRANCHID>
<ACCTID>${account}</ACCTID>
<ACCTTYPE>${savings ? 'SAVINGS' : 'CHECKING'}</ACCTTYPE>
</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>${start}
<DTEND>${end}
${lines
	.map(
		([fitid, date, amount, name, memo = '']) => `<STMTTRN>
<DTPOSTED>${date}
<TRNAMT>${amount}
<FITID>${fitid}
<NAME>${name}
<MEMO>${memo}
</STMTTRN>`
	)
	.join('\n')}
</BANKTRANLIST>
<LEDGERBAL>
<BALAMT>${balance}
<DTASOF>${end}
</LEDGERBAL>
</STMTRS>`;

/** Invented statements, in the SGML shape banks produce */
export const statement = (...accounts: Options[]) =>
	`OFXHEADER:100\nDATA:OFXSGML\n\n<OFX>\n${accounts.map(block).join('\n')}\n</OFX>\n`;
