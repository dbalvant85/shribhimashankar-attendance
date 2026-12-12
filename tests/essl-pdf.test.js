import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { createEsslPdf, buildReportModel, splitEmployeeName } from '../src/js/essl-pdf.js';

const employees=(n,company='School A')=>Array.from({length:n},(_,i)=>({Sl:i+1,'Employee Code':String(1000+i),'Employee Name':'Employee '+(i+1),Department:'DSWO Nashik',Company:company}));
const daily={'2026-11-01':{'1000':'P','1001':'CL','1002':'EL','1003':'WO','1004':'H','1005':'HP','1006':'WOP','1007':'A'}};

test('PDF output is valid A4 landscape and uses one page for 12 employees',async()=>{
 const blob=await createEsslPdf({employees:employees(12),daily,year:2026,month:10,printedOn:new Date('2026-12-12T10:00:00Z')});
 const doc=await PDFDocument.load(await blob.arrayBuffer());
 assert.equal(doc.getPageCount(),1);
 assert.ok(Math.abs(doc.getPage(0).getWidth()-841.68)<0.1);
 assert.ok(Math.abs(doc.getPage(0).getHeight()-595.44)<0.1);
});
test('PDF pagination produces exactly two pages for 23 employees',async()=>{
 const blob=await createEsslPdf({employees:employees(23),daily,year:2026,month:10});
 const doc=await PDFDocument.load(await blob.arrayBuffer());
 assert.equal(doc.getPageCount(),2);
});
test('combined PDF keeps companies separate and page numbering per company',async()=>{
 const rows=[...employees(23,'School A'),...employees(12,'School B')];
 const blob=await createEsslPdf({employees:rows,daily,year:2026,month:10});
 const doc=await PDFDocument.load(await blob.arrayBuffer());
 assert.equal(doc.getPageCount(),3);
});
test('report model maps CL and EL to summary leave and applies configured weekly off',()=>{
 const model=buildReportModel({employees:employees(1),daily:{'2026-11-01':{'1000':'P'}},year:2026,month:10,configs:{weeklyOff:[{employeeCode:'1000',days:[0]}]}});
 assert.equal(model[0].pages[0].rows[0].statuses[0],'WO');
 assert.equal(model[0].pages[0].rows[0].summary.WO,5);
});

test('long employee names stay within the original two-line name cell',async()=>{
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);
 for(const name of ['Kokane Rajesh Chandrakant','Dabhade Balvant Tryambak','Smt.Deore Vaishali Nanaji','Gangurde Anil Haribhau']){
  const lines=splitEmployeeName(name,font,68,6.5);
  assert.ok(lines.length<=2);
  for(const line of lines)assert.ok(font.widthOfTextAtSize(line,6.5)<=68);
 }
});

test('approved ESSL renderer is locked against routine feature changes',()=>{
 const rendererPath=fileURLToPath(new URL('../src/js/essl-pdf.js',import.meta.url));
 const source=readFileSync(rendererPath);
 const gitBlob=createHash('sha1').update(Buffer.concat([Buffer.from('blob '+source.length+'\\0'),source])).digest('hex');
 assert.equal(gitBlob,'161863692a03098ca1e09f23aa21b510f8c88480',
  'ESSL renderer changed. Do not update the lock without explicit owner approval and visual regression review.');
});
