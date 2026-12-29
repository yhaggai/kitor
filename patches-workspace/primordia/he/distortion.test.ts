import {test} from 'node:test'
import assert from 'node:assert/strict'
import {display} from './distortion.ts'
test('Goliath keeps marks with letters, padding and stops outside',()=>{
 assert.equal(display('  KNAHT.','  תּוֹדָה.'),'  הדָוֹתּ.')
 assert.equal(display('KNAHT UOY.','תּוֹדָה לְךָ.'),'הדָוֹתּ ךָלְ.')
 assert.equal(display('Luferac eb.','הֱיֵה זָהִיר.'),'ריהִזָ היֵהֱ.')
 assert.equal(display('Thank you.','תּוֹדָה לְךָ.'),'תּוֹדָה לְךָ.')
})
test("Crispin mimics Goliath without reversing the speech cue",()=>{
 assert.equal(display("&480 DIPUTS SI OITAROH.","&480 הוֹרֵישִׁיוֹ טִפֵּשׁ."),"&480 שׁפֵּטִ וֹישִׁירֵוֹה.")
})
