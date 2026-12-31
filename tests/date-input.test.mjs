import test from 'node:test';
import assert from 'node:assert/strict';
import {displayDate,parseDisplayDate} from '../src/lib/date-input.ts';
test('date field displays a fixed English format and preserves ISO storage',()=>{
 assert.equal(displayDate('2026-12-31'),'31.12.2026');
 assert.equal(parseDisplayDate('31.12.2026'),'2026-12-31');
 assert.equal(parseDisplayDate('2026-12-31'),'2026-12-31');
 assert.equal(parseDisplayDate(''),'');
 assert.equal(displayDate(''),'');
});
test('invalid dates are rejected without inventing a date for incomplete input',()=>{
 for(const date of ['31.02.2026','29.02.2025','32.01.2026','01.13.2026','12.','дд.мм.гггг'])assert.equal(parseDisplayDate(date),null,date);
 assert.equal(parseDisplayDate('29.02.2024'),'2024-02-29');
});
