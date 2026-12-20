import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseCsvText, gridToObjects } from "../lib/spreadsheet.ts";

describe("B09-D3-R2 Spreadsheet Import Compatibility", () => {
  it("parses RFC-4180 CSV with quoted commas and escaped quotes", () => {
    const csv = '\uFEFFName,Phone,Tags,Notes\r\n"Sharma, Priya",+919876543210,"VIP,Enterprise","Said ""Hello"""\r\n';
    const rows = parseCsvText(csv);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].Name, "Sharma, Priya");
    assert.equal(rows[0].Phone, "+919876543210");
    assert.equal(rows[0].Tags, "VIP,Enterprise");
    assert.equal(rows[0].Notes, 'Said "Hello"');
  });

  it("maps 2D workbook grids cleanly and skips blank rows", () => {
    const rows = gridToObjects([
      ["Name", "Phone", "Email"],
      ["Ravi", "+919811111111", "ravi@example.com"],
      ["", "", ""],
    ]);
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      Name: "Ravi",
      Phone: "+919811111111",
      Email: "ravi@example.com",
    });
  });
});
